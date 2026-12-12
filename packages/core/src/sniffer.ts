import { parse as parseToml } from 'smol-toml';
import { parse as parseYaml } from 'yaml';
import { parseGithubRepoUrl } from './target-parser.js';
import type {
  ConfigSchemaItem,
  InstallSnippets,
  NormalizedManifest,
  Runtime,
} from './types.js';

export interface SnifferFiles {
  /** Map of filename (relative to plugin root / subpath) -> UTF-8 content */
  files: Record<string, string>;
  repoUrl?: string;
  defaultBranch?: string;
  /** Verified package lookup callback from npm / PyPI adapters */
  verifyPackage?: (registry: 'npm' | 'pypi', name: string) => Promise<boolean>;
}

const CHROME_OR_PWA_KEYS = new Set([
  'manifest_version',
  'background',
  'content_scripts',
  'browser_action',
  'page_action',
  'short_name',
  'start_url',
  'display',
  'theme_color',
  'icons',
]);

const EXPLICIT_PLUGIN_MARKER_KEYS = [
  'tools',
  'capabilities',
  'harness',
  'harness_compat',
  'deepseek_harness',
  'entrypoint',
  'commands',
  'mcpServers',
] as const;

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}

function asString(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim() : undefined;
}

function asStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
}

/**
 * Gold-standard check for genuine DeepSeek Harness Cordis plugins:
 * package.json MUST declare `dsh.bundle` (e.g. `{ "dsh": { "bundle": { "patch": "./cordis.patch.yml" } } }`).
 */
export function isDshBundlePackageJson(parsed: Record<string, unknown> | null | undefined): boolean {
  if (!parsed) return false;
  const dsh = asRecord(parsed.dsh);
  if (!dsh) return false;
  return Boolean(asRecord(dsh.bundle) || typeof dsh.bundle === 'string' || dsh.bundle === true);
}

export function extractDshHarnessCompat(parsed: Record<string, unknown>): string | undefined {
  const engines = asRecord(parsed.engines);
  const direct = asString(engines?.dsh);
  if (direct) return direct;

  const peers = asRecord(parsed.peerDependencies);
  if (peers) {
    for (const [pkg, range] of Object.entries(peers)) {
      if (pkg.startsWith('@deepseek-ai/dsh-') && typeof range === 'string' && range.trim()) {
        return range.trim();
      }
    }
  }
  return undefined;
}

export function buildRealDshCliCommand(params: {
  npmPackageName?: string;
  npmVerified?: boolean;
  releaseTgzUrl?: string;
  repoUrl?: string;
  subpath?: string;
  defaultBranch?: string;
  profile?: string;
}): string | undefined {
  const profile = params.profile || 'web';
  if (params.npmVerified && params.npmPackageName) {
    return `dsh plugin --profile ${profile} add ${params.npmPackageName}`;
  }
  if (params.releaseTgzUrl) {
    return `dsh plugin --profile ${profile} add -w "${params.releaseTgzUrl}"`;
  }
  if (params.repoUrl) {
    const gh = parseGithubRepoUrl(params.repoUrl);
    if (gh) {
      const sub = (params.subpath ?? gh.subpath ?? '').replace(/^\/+|\/+$/g, '');
      if (sub) {
        return `dsh plugin --profile ${profile} add "github:${gh.owner}/${gh.repo}#path:/${sub}"`;
      }
      const branch = params.defaultBranch || 'main';
      return `dsh plugin --profile ${profile} add "github:${gh.owner}/${gh.repo}#${branch}"`;
    }
  }
  if (params.npmPackageName) {
    return `dsh plugin --profile ${profile} add ${params.npmPackageName}`;
  }
  return undefined;
}

function isValidPluginManifestJson(parsed: Record<string, unknown>): boolean {
  const schema = asString(parsed.$schema)?.toLowerCase() ?? '';
  if (schema.includes('deepseek') || schema.includes('plugin') || schema.includes('mcp')) {
    return true;
  }

  if (
    'manifest_version' in parsed &&
    ('content_scripts' in parsed || 'action' in parsed || 'permissions' in parsed)
  ) {
    const hasExplicitMarker = EXPLICIT_PLUGIN_MARKER_KEYS.some((k) => k in parsed);
    if (!hasExplicitMarker) return false;
  }

  let chromePwaHits = 0;
  for (const key of Object.keys(parsed)) {
    if (CHROME_OR_PWA_KEYS.has(key)) chromePwaHits++;
  }

  const hasMarker = EXPLICIT_PLUGIN_MARKER_KEYS.some((k) => k in parsed);
  if (hasMarker) return true;
  if (chromePwaHits >= 2) return false;

  return false;
}

function extractConfigSchemaFromEnv(envObj: Record<string, unknown> | null): ConfigSchemaItem[] {
  if (!envObj) return [];
  return Object.entries(envObj).map(([key, val]) => {
    const rec = asRecord(val);
    if (rec) {
      return {
        key,
        required: Boolean(rec.required ?? true),
        default: asString(rec.default) ?? null,
        description: asString(rec.description) ?? '',
      };
    }
    return {
      key,
      required: !val || String(val).startsWith('${') || String(val).includes('YOUR_'),
      default:
        typeof val === 'string' && !val.includes('YOUR_') && !val.startsWith('${') ? val : null,
      description: '',
    };
  });
}

function parseConfigSchemaArray(raw: unknown): ConfigSchemaItem[] {
  if (!Array.isArray(raw)) return [];
  const items: ConfigSchemaItem[] = [];
  for (const item of raw) {
    const rec = asRecord(item);
    const key = rec ? asString(rec.key ?? rec.name) : undefined;
    if (!rec || !key) continue;
    items.push({
      key,
      required: Boolean(rec.required ?? false),
      default: rec.default != null ? String(rec.default) : null,
      description: asString(rec.description) ?? '',
    });
  }
  return items;
}

function detectRuntimeFromCommand(cmd?: string, transport?: string): Runtime {
  const lowerTransport = (transport ?? '').toLowerCase();
  if (
    lowerTransport === 'http' ||
    lowerTransport === 'streamable-http' ||
    lowerTransport === 'mcp-http'
  ) {
    return 'mcp-http';
  }
  if (lowerTransport === 'sse' || lowerTransport === 'mcp-sse') {
    return 'mcp-sse';
  }
  const lowerCmd = (cmd ?? '').toLowerCase();
  if (
    lowerCmd.includes('npx') ||
    lowerCmd.includes('node') ||
    lowerCmd.includes('tsx') ||
    lowerCmd.includes('bun')
  ) {
    return 'node';
  }
  if (lowerCmd.includes('uvx') || lowerCmd.includes('python') || lowerCmd.includes('pip')) {
    return 'python';
  }
  if (lowerCmd.includes('docker')) return 'docker';
  if (lowerCmd) return 'binary';
  return 'unknown';
}

function findFileCaseInsensitive(
  files: Record<string, string>,
  candidates: readonly string[],
): { filename: string; content: string } | null {
  const lowerMap = new Map<string, { filename: string; content: string }>();
  for (const [k, v] of Object.entries(files)) {
    lowerMap.set(k.toLowerCase(), { filename: k, content: v });
  }
  for (const c of candidates) {
    const hit = lowerMap.get(c.toLowerCase());
    if (hit) return hit;
  }
  return null;
}

function safeParseJsonOrYaml(filename: string, content: string): Record<string, unknown> | null {
  try {
    const parsed = filename.toLowerCase().endsWith('.json')
      ? JSON.parse(content)
      : parseYaml(content);
    return asRecord(parsed);
  } catch {
    return null;
  }
}

/**
 * Adaptive Metadata Sniffer:
 * Tier 1A (Gold Standard): package.json declaring `dsh.bundle` (DeepSeek Harness Cordis protocol)
 * Tier 1B: Explicit deepseek-plugin.json / plugin.json / manifest.yaml / validated manifest.json
 * Tier 2: MCP manifests (mcp.json / smithery.yaml / server.json)
 * Tier 3: Generic package.json / pyproject.toml with registry verification
 * Tier 4: Fallback
 */
export async function sniffPluginManifest(input: SnifferFiles): Promise<NormalizedManifest> {
  // --- Tier 1A: Official DeepSeek Harness `dsh.bundle` in package.json ---
  const pkgJsonFile = findFileCaseInsensitive(input.files, ['package.json']);
  const parsedPkgJson = pkgJsonFile
    ? safeParseJsonOrYaml(pkgJsonFile.filename, pkgJsonFile.content)
    : null;

  if (pkgJsonFile && parsedPkgJson && isDshBundlePackageJson(parsedPkgJson)) {
    const name = asString(parsedPkgJson.name);
    const version = asString(parsedPkgJson.version);
    const isPrivate = parsedPkgJson.private === true;
    const dshObj = asRecord(parsedPkgJson.dsh);
    const dshClient = asRecord(dshObj?.client);
    const dshPlatform = asString(dshClient?.platform) ?? 'web';
    const harnessCompat = extractDshHarnessCompat(parsedPkgJson);
    const depsObj = asRecord(parsedPkgJson.dependencies);
    const peerObj = asRecord(parsedPkgJson.peerDependencies);
    const dependencies = [
      ...(depsObj ? Object.keys(depsObj) : []),
      ...(peerObj ? Object.keys(peerObj) : []),
    ];

    let packageVerified = false;
    if (!isPrivate && name) {
      packageVerified = input.verifyPackage
        ? await input.verifyPackage('npm', name)
        : false;
    }

    const cli = buildRealDshCliCommand({
      npmPackageName: !isPrivate ? name : undefined,
      npmVerified: packageVerified,
      repoUrl: input.repoUrl,
      defaultBranch: input.defaultBranch,
      profile: dshPlatform,
    });

    return {
      tier: 1,
      isDshBundle: true,
      dshPlatform,
      sourceFile: pkgJsonFile.filename,
      name,
      version,
      runtime: 'node',
      harnessCompat,
      packageVerified,
      installSnippets: {
        ...(cli ? { cli } : {}),
      },
      configSchema: [],
      dependencies: Array.from(new Set(dependencies)),
      rawManifest: parsedPkgJson,
    };
  }

  // --- Tier 1B: Explicit plugin manifest files ---
  const tier1File = findFileCaseInsensitive(input.files, [
    'deepseek-plugin.json',
    'plugin.json',
    'manifest.yaml',
    'manifest.yml',
    'manifest.json',
  ]);
  if (tier1File) {
    const parsed = safeParseJsonOrYaml(tier1File.filename, tier1File.content);
    const isGenericManifest = tier1File.filename.toLowerCase() === 'manifest.json';
    if (parsed && (!isGenericManifest || isValidPluginManifestJson(parsed))) {
      const name = asString(parsed.name);
      const version = asString(parsed.version);
      const installObj = asRecord(parsed.install);
      const runtimeRaw = asString(parsed.runtime);
      const runtime: Runtime =
        runtimeRaw &&
        ['node', 'python', 'binary', 'mcp-http', 'mcp-sse', 'docker', 'unknown'].includes(runtimeRaw)
          ? (runtimeRaw as Runtime)
          : detectRuntimeFromCommand(
              asString(parsed.command ?? installObj?.cli),
              asString(parsed.transport),
            );

      const cli =
        asString(installObj?.cli ?? parsed.install_command) ??
        buildRealDshCliCommand({
          npmPackageName: name,
          repoUrl: input.repoUrl,
          defaultBranch: input.defaultBranch,
        });

      const snippets: InstallSnippets = {
        ...(cli ? { cli } : {}),
        ...(asString(installObj?.npx) ? { npx: asString(installObj?.npx) } : {}),
        ...(asString(installObj?.uvx) ? { uvx: asString(installObj?.uvx) } : {}),
        ...(typeof installObj?.mcp_json === 'string'
          ? { mcp_json: installObj.mcp_json }
          : installObj?.mcp_json
            ? { mcp_json: JSON.stringify(installObj.mcp_json, null, 2) }
            : {}),
      };

      const configSchema =
        parseConfigSchemaArray(parsed.config_schema ?? parsed.config).length > 0
          ? parseConfigSchemaArray(parsed.config_schema ?? parsed.config)
          : extractConfigSchemaFromEnv(asRecord(parsed.env));

      return {
        tier: 1,
        isDshBundle: false,
        sourceFile: tier1File.filename,
        name,
        version,
        runtime,
        harnessCompat: asString(parsed.harness_compat ?? parsed.harnessCompat),
        packageVerified: false,
        installSnippets: snippets,
        configSchema,
        dependencies: asStringArray(parsed.dependencies),
        rawManifest: parsed,
      };
    }
  }

  // --- Tier 2: MCP ecosystem manifests ---
  const tier2File = findFileCaseInsensitive(input.files, [
    'mcp.json',
    'smithery.yaml',
    'smithery.yml',
    'server.json',
  ]);
  if (tier2File) {
    const parsed = safeParseJsonOrYaml(tier2File.filename, tier2File.content);
    if (parsed) {
      const mcpServers = asRecord(parsed.mcpServers);
      const firstServerKey = mcpServers ? Object.keys(mcpServers)[0] : undefined;
      const firstServer = firstServerKey ? asRecord(mcpServers?.[firstServerKey]) : null;
      const startCommand = asRecord(parsed.startCommand);

      const name = asString(parsed.name) ?? firstServerKey;
      const version = asString(parsed.version);
      const command = asString(firstServer?.command ?? parsed.command);
      const args = asStringArray(firstServer?.args ?? parsed.args);
      const transport = asString(
        firstServer?.transport ?? startCommand?.type ?? parsed.transport,
      );
      const envObj = asRecord(firstServer?.env ?? parsed.env);
      const configSchemaProps = asRecord(asRecord(startCommand?.configSchema)?.properties);
      const configRequired = new Set(asStringArray(asRecord(startCommand?.configSchema)?.required));

      let configSchema = extractConfigSchemaFromEnv(envObj);
      if (configSchema.length === 0 && configSchemaProps) {
        configSchema = Object.entries(configSchemaProps).map(([key, prop]) => {
          const propRec = asRecord(prop);
          return {
            key,
            required: configRequired.has(key),
            default: propRec?.default != null ? String(propRec.default) : null,
            description: asString(propRec?.description) ?? '',
          };
        });
      }

      const mcpJsonObj = mcpServers
        ? { mcpServers }
        : command
          ? {
              mcpServers: {
                [name ?? 'plugin']: {
                  command,
                  args,
                  ...(envObj ? { env: envObj } : {}),
                },
              },
            }
          : undefined;

      const runtime = detectRuntimeFromCommand(command, transport);
      return {
        tier: 2,
        isDshBundle: false,
        sourceFile: tier2File.filename,
        name,
        version,
        runtime,
        packageVerified: false,
        installSnippets: {
          ...(mcpJsonObj ? { mcp_json: JSON.stringify(mcpJsonObj, null, 2) } : {}),
        },
        configSchema,
        dependencies: asStringArray(parsed.dependencies),
        rawManifest: parsed,
      };
    }
  }

  // --- Tier 3: Generic language package manager manifests ---
  if (pkgJsonFile && parsedPkgJson) {
    const name = asString(parsedPkgJson.name);
    const version = asString(parsedPkgJson.version);
    const isPrivate = parsedPkgJson.private === true;
    const hasBin =
      (typeof parsedPkgJson.bin === 'string' && parsedPkgJson.bin.trim().length > 0) ||
      (asRecord(parsedPkgJson.bin) !== null &&
        Object.keys(asRecord(parsedPkgJson.bin)!).length > 0);
    const depsObj = asRecord(parsedPkgJson.dependencies);
    const dependencies = depsObj ? Object.keys(depsObj) : [];

    let packageVerified = false;
    if (!isPrivate && hasBin && name) {
      packageVerified = input.verifyPackage
        ? await input.verifyPackage('npm', name)
        : false;
    }

    const snippets: InstallSnippets = {};
    if (packageVerified && name) {
      const verSuffix = version ? `@${version}` : '';
      snippets.npx = `npx -y ${name}${verSuffix}`;
      snippets.mcp_json = JSON.stringify(
        {
          mcpServers: {
            [name.replace(/^@[^/]+\//, '')]: {
              command: 'npx',
              args: ['-y', `${name}${verSuffix}`],
            },
          },
        },
        null,
        2,
      );
    }

    return {
      tier: 3,
      isDshBundle: false,
      sourceFile: pkgJsonFile.filename,
      name,
      version,
      runtime: 'node',
      packageVerified,
      installSnippets: snippets,
      configSchema: [],
      dependencies,
      rawManifest: parsedPkgJson,
    };
  }

  const pyprojectFile = findFileCaseInsensitive(input.files, ['pyproject.toml']);
  if (pyprojectFile) {
    try {
      const parsed = asRecord(parseToml(pyprojectFile.content));
      const project = asRecord(parsed?.project);
      if (project) {
        const name = asString(project.name);
        const version = asString(project.version);
        const scripts = asRecord(project.scripts);
        const hasScripts = Boolean(scripts && Object.keys(scripts).length > 0);
        const dependencies = asStringArray(project.dependencies);

        let packageVerified = false;
        if (hasScripts && name) {
          packageVerified = input.verifyPackage
            ? await input.verifyPackage('pypi', name)
            : false;
        }

        const snippets: InstallSnippets = {};
        if (packageVerified && name) {
          const verSuffix = version ? `==${version}` : '';
          snippets.uvx = `uvx ${name}${verSuffix}`;
          snippets.mcp_json = JSON.stringify(
            {
              mcpServers: {
                [name]: {
                  command: 'uvx',
                  args: [`${name}${verSuffix}`],
                },
              },
            },
            null,
            2,
          );
        }

        return {
          tier: 3,
          isDshBundle: false,
          sourceFile: pyprojectFile.filename,
          name,
          version,
          runtime: 'python',
          packageVerified,
          installSnippets: snippets,
          configSchema: [],
          dependencies,
          rawManifest: parsed ?? undefined,
        };
      }
    } catch {
      // Fall through to Tier 4 on malformed TOML
    }
  }

  // --- Tier 4: Fallback ---
  return {
    tier: 4,
    isDshBundle: false,
    runtime: 'unknown',
    packageVerified: false,
    installSnippets: {},
    configSchema: [],
    dependencies: [],
  };
}
