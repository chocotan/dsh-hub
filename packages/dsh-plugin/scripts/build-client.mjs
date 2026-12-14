#!/usr/bin/env node
/**
 * Builds packages/dsh-plugin/client/client.js wrapped in DeepSeek Harness's
 * window.__ModuleLoader__.load({ id, factory }) contract.
 *
 * Uses classic React JSX (`React.createElement`) so the only required host
 * module externals are `react` and `react-dom` — compatible across DSH 0.1.x,
 * 0.2.x, and 0.3.x without relying on unstable ui-primitives internals.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const repoRootPkg = JSON.parse(readFileSync(resolve(root, '../../package.json'), 'utf8'));
const subPkgId = pkg.name;
const rootPkgId = repoRootPkg.name;
const outDir = resolve(root, 'client');

mkdirSync(outDir, { recursive: true });

async function buildBundleForId(moduleId, filename) {
  const outFile = resolve(outDir, filename);
  const banner = `window.__ModuleLoader__.load({ id: ${JSON.stringify(moduleId)}, factory: (require) => { var module = { exports: {} }; var exports = module.exports;`;
  const footer = 'return module.exports; } });';

  await esbuild.build({
    entryPoints: [resolve(root, 'src/client/index.ts')],
    outfile: outFile,
    bundle: true,
    format: 'cjs',
    platform: 'browser',
    target: ['es2022'],
    jsx: 'transform',
    jsxFactory: 'React.createElement',
    jsxFragment: 'React.Fragment',
    external: ['react', 'react-dom'],
    splitting: false,
    sourcemap: false,
    minify: false,
    legalComments: 'none',
    banner: { js: banner },
    footer: { js: footer },
  });

  const code = readFileSync(outFile, 'utf8');
  const expectedPrefix = `window.__ModuleLoader__.load({ id: ${JSON.stringify(moduleId)}, factory: (require) => {`;
  if (!code.startsWith(expectedPrefix)) {
    throw new Error(`${filename} header mismatch — expected prefix: ${expectedPrefix}`);
  }
  const normalizedRoot = root.replaceAll('\\', '/');
  if (code.includes(normalizedRoot)) {
    writeFileSync(outFile, code.replaceAll(normalizedRoot, '.'));
  }
  console.log(`build-client ok: ${outFile} [id=${moduleId}] (${(Buffer.byteLength(code, 'utf8') / 1024).toFixed(1)} KiB)`);
}

await buildBundleForId(subPkgId, 'client.js');
if (rootPkgId && rootPkgId !== subPkgId) {
  await buildBundleForId(rootPkgId, 'client.root.js');
}
