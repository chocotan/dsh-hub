#!/usr/bin/env node
/**
 * Real DeepSeek Harness (dsh@0.2.2-rc.5) End-to-End Acceptance Verification.
 *
 * Boots a REAL isolated `dsh web` instance, installs `dsh-store-plugin` via
 * `dsh plugin --profile web add link:...`, connects it to our local
 * `http://127.0.0.1:8787` registry, verifies host auth, CSRF, SSRF, catalog,
 * AI Overview detail, favorites, backup, and a real install + uninstall cycle!
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PLUGIN_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DSH_VERSION = process.env.DSH_E2E_VERSION ?? '0.2.2-rc.5';
const REGISTRY_URL = process.env.DSH_STORE_REGISTRY_URL ?? 'http://127.0.0.1:8787';
const HOST_DIR = join(tmpdir(), 'dsh-e2e-host-0.2.2-rc.5');

function getFreePort() {
  return new Promise((resolvePort, reject) => {
    const srv = createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolvePort(port));
    });
    srv.on('error', reject);
  });
}

function ensureDshBinary() {
  const binPath = join(HOST_DIR, 'node_modules', '.bin', 'dsh');
  if (existsSync(binPath)) {
    console.log(`[e2e] Reusing installed @deepseek-ai/dsh@${DSH_VERSION} at ${HOST_DIR}`);
    return binPath;
  }

  console.log(`[e2e] Installing real @deepseek-ai/dsh@${DSH_VERSION} into ${HOST_DIR}...`);
  rmSync(HOST_DIR, { recursive: true, force: true });
  mkdirSync(HOST_DIR, { recursive: true });
  writeFileSync(
    join(HOST_DIR, 'package.json'),
    JSON.stringify(
      {
        private: true,
        dependencies: { '@deepseek-ai/dsh': DSH_VERSION },
      },
      null,
      2,
    ),
  );
  // P0-7: pnpm v11 reads nodeLinker, strictDepBuilds, minimumReleaseAge from pnpm-workspace.yaml
  writeFileSync(
    join(HOST_DIR, 'pnpm-workspace.yaml'),
    [
      'packages:',
      '  - .',
      'nodeLinker: hoisted',
      'strictDepBuilds: false',
      'minimumReleaseAge: 0',
      '',
    ].join('\n'),
  );

  const res = spawnSync('pnpm', ['install', '--no-frozen-lockfile'], {
    cwd: HOST_DIR,
    stdio: 'inherit',
  });
  if (res.status !== 0) {
    throw new Error(`Failed to install @deepseek-ai/dsh@${DSH_VERSION} (exit ${res.status})`);
  }
  assert.ok(existsSync(binPath), `Expected dsh binary at ${binPath}`);
  return binPath;
}

async function waitForTaskDone(authedFetch, timeoutMs = 150_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await authedFetch('/dsh-store/task');
    assert.equal(res.status, 200);
    const task = await res.json();
    if (task.status !== 'running') return task;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('Timed out waiting for DSH plugin task to finish');
}

async function main() {
  // 0. Verify local registry is alive
  const regProbe = await fetch(`${REGISTRY_URL}/api/catalog?limit=5`);
  assert.equal(regProbe.status, 200, `Local registry ${REGISTRY_URL}/api/catalog must return 200`);
  const regData = await regProbe.json();
  assert.ok(Array.isArray(regData.items) && regData.items.length > 0, 'Local registry must have indexed plugins');
  console.log(`[e2e] Local registry OK (${regData.total} plugins at ${REGISTRY_URL})`);

  // 1. Provision real DSH CLI
  const dshBin = ensureDshBinary();
  const verOut = spawnSync(dshBin, ['--version'], { encoding: 'utf8' });
  console.log(`[e2e] Real DSH CLI version: ${(verOut.stdout || verOut.stderr).trim()}`);

  // 2. Create isolated DSH_HOME & install our built plugin via `dsh plugin add link:...`
  const dshHome = mkdtempSync(join(tmpdir(), 'dsh-e2e-home-'));
  let child = null;

  try {
    console.log(`[e2e] Installing dsh-store-plugin into isolated DSH_HOME=${dshHome}...`);
    const addRes = spawnSync(
      dshBin,
      ['plugin', '--profile', 'web', 'add', `link:${PLUGIN_DIR}`],
      {
        env: { ...process.env, DSH_HOME: dshHome, CI: 'true' },
        encoding: 'utf8',
      },
    );
    if (addRes.status !== 0) {
      console.error('--- dsh plugin add stdout ---\n', addRes.stdout);
      console.error('--- dsh plugin add stderr ---\n', addRes.stderr);
      throw new Error(`dsh plugin add failed with exit code ${addRes.status}`);
    }
    console.log('[e2e] `dsh plugin --profile web add link:...` succeeded!');

    const profilePkg = JSON.parse(
      readFileSync(join(dshHome, 'profiles', 'web', 'package.json'), 'utf8'),
    );
    assert.ok(profilePkg.dependencies?.['dsh-store-plugin'], 'dsh-store-plugin must appear in web profile package.json');

    // 3. Boot real `dsh web --no-open --port <port>`
    const port = await getFreePort();
    const origin = `http://127.0.0.1:${port}`;
    console.log(`[e2e] Starting real dsh web on ${origin}...`);

    let launchUrl = null;
    let bootLogs = '';

    child = spawn(
      dshBin,
      ['web', '--no-open', '--port', String(port)],
      {
        env: {
          ...process.env,
          DSH_HOME: dshHome,
          DSH_STORE_REGISTRY_URL: REGISTRY_URL,
          CI: 'true',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );

    const onLog = (chunk) => {
      const text = chunk.toString('utf8');
      bootLogs += text;
      for (const line of text.split(/\r?\n/)) {
        const m = /https?:\/\/127\.0\.0\.1:\d+\/\S*/.exec(line);
        if (m && line.includes('dsh web:')) {
          launchUrl = m[0].trim();
        }
      }
    };
    child.stdout.on('data', onLog);
    child.stderr.on('data', onLog);

    const deadline = Date.now() + 45_000;
    while (!launchUrl && Date.now() < deadline) {
      if (child.exitCode !== null) {
        throw new Error(`dsh web exited prematurely (${child.exitCode}):\n${bootLogs}`);
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    assert.ok(launchUrl, `Did not observe dsh web launch URL within 45s. Logs:\n${bootLogs}`);
    console.log(`[e2e] Real dsh web booted cleanly! (launch token redacted)`);

    // Wait briefly for connection service & plugin routes to settle
    await new Promise((r) => setTimeout(r, 1000));

    // 4. Verify unauthenticated requests are REJECTED (P0-1)
    const unauthHealth = await fetch(`${origin}/dsh-store/health`);
    assert.ok(
      unauthHealth.status === 401 || unauthHealth.status === 403,
      `Expected unauthenticated GET /dsh-store/health to be rejected (401/403), got ${unauthHealth.status}`,
    );
    const unauthPost = await fetch(`${origin}/dsh-store/install`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({ id: 'dshmarket' }),
    });
    assert.ok(
      unauthPost.status === 401 || unauthPost.status === 403,
      `Expected unauthenticated POST /dsh-store/install to be rejected (401/403), got ${unauthPost.status}`,
    );
    console.log(`[e2e] Host auth gate verified: unauthenticated GET=${unauthHealth.status}, POST=${unauthPost.status}`);

    // 5. Exchange real DSH launch token -> session cookie (P1-4: redirect: 'manual')
    const loginRes = await fetch(launchUrl, { redirect: 'manual' });
    const setCookies = loginRes.headers.getSetCookie();
    assert.ok(setCookies.length > 0, `Expected Set-Cookie from launch URL exchange (status ${loginRes.status})`);
    const cookieHeader = setCookies.map((c) => c.split(';')[0]).join('; ');
    console.log('[e2e] Exchanged DSH launch token for signed HttpOnly session cookie!');

    const authedFetch = (path, init = {}) =>
      fetch(`${origin}${path}`, {
        ...init,
        headers: {
          cookie: cookieHeader,
          ...(init.method === 'POST' ? { origin, 'content-type': 'application/json' } : {}),
          ...(init.headers ?? {}),
        },
      });

    // 6. Health check
    const healthRes = await authedFetch('/dsh-store/health');
    assert.equal(healthRes.status, 200, `Expected 200 on /dsh-store/health, got ${healthRes.status}`);
    const health = await healthRes.json();
    assert.equal(health.pluginName, 'dsh-store-plugin');
    assert.equal(health.profileName, 'web');
    assert.equal(health.registryUrl, REGISTRY_URL);
    console.log(`[e2e] /dsh-store/health OK: mode=${health.installerMode}, profile=${health.profileName}, installed=${health.installedCount}`);

    // 7. Catalog check against local 8787
    const catRes = await authedFetch('/dsh-store/catalog');
    assert.equal(catRes.status, 200);
    const cat = await catRes.json();
    assert.ok(cat.items.length >= 10, `Expected >=10 real DSH plugins from registry, got ${cat.items.length}`);
    console.log(`[e2e] /dsh-store/catalog OK: ${cat.items.length} real DSH plugins loaded from ${REGISTRY_URL}`);

    // 8. Detail prefix route check with real slash slug (P0-2)
    const sampleWithOverview = cat.items.find((i) => i.hasOverview) ?? cat.items[0];
    const encodedSlug = sampleWithOverview.slug.split('/').map((s) => encodeURIComponent(s)).join('/');
    const detailRes = await authedFetch(`/dsh-store/plugin/${encodedSlug}`);
    assert.equal(detailRes.status, 200, `Expected 200 for /dsh-store/plugin/${encodedSlug}, got ${detailRes.status}`);
    const detail = await detailRes.json();
    assert.equal(detail.slug, sampleWithOverview.slug);
    assert.ok(detail.npmInstallCmd || detail.githubInstallCmd, 'Detail must include install command');
    console.log(
      `[e2e] /dsh-store/plugin/${sampleWithOverview.slug} OK: hasOverviewZh=${Boolean(detail.overviewZh)}, versions=${detail.versions.length}`,
    );

    // 9. Installed check
    const instRes = await authedFetch('/dsh-store/installed');
    assert.equal(instRes.status, 200);
    const inst = await instRes.json();
    assert.ok(
      inst.items.some((p) => p.name === 'dsh-store-plugin'),
      'Expected dsh-store-plugin in /dsh-store/installed',
    );
    console.log(`[e2e] /dsh-store/installed OK: ${inst.items.map((i) => i.name).join(', ')}`);

    // 10. Security negative assertions against real running DSH
    const crossOrigin = await fetch(`${origin}/dsh-store/favorites`, {
      method: 'POST',
      headers: { cookie: cookieHeader, origin: 'http://evil.example', 'content-type': 'application/json' },
      body: JSON.stringify({ key: 'dshmarket' }),
    });
    assert.equal(crossOrigin.status, 403, 'Cross-origin POST must be 403');

    const travRes = await authedFetch('/dsh-store/plugin/..%2Fapi%2Finternal');
    assert.equal(travRes.status, 400, 'Slug traversal must be 400');

    const ssrfRes = await authedFetch('/dsh-store/config', {
      method: 'POST',
      body: JSON.stringify({ registryUrl: 'http://169.254.169.254/latest/meta-data' }),
    });
    assert.equal(ssrfRes.status, 400, 'SSRF metadata URL must be 400');

    const bogusInstall = await authedFetch('/dsh-store/install', {
      method: 'POST',
      body: JSON.stringify({ id: 'totally-fake-unlisted-plugin' }),
    });
    assert.equal(bogusInstall.status, 404, 'Unlisted plugin install must be 404');
    console.log('[e2e] Security negative checks PASSED (CSRF=403, traversal=400, SSRF=400, unlisted=404)');

    // 11. Favorites persistence & backup export
    const favRes = await authedFetch('/dsh-store/favorites', {
      method: 'POST',
      body: JSON.stringify({ key: sampleWithOverview.npmName ?? sampleWithOverview.slug, enabled: true }),
    });
    assert.equal(favRes.status, 200);
    const backupRes = await authedFetch('/dsh-store/backup');
    assert.equal(backupRes.status, 200);
    const backup = await backupRes.json();
    assert.equal(backup.format, 1);
    assert.ok(backup.favorites.length === 1);
    console.log('[e2e] Favorites & Backup export PASSED');

    // 12. Real Plugin Install & Uninstall through our plugin inside real DSH!
    const testCandidate =
      cat.items.find((i) => i.npmName === 'dsh-pet') ??
      cat.items.find((i) => i.npmName === 'dsh-cost-meter') ??
      cat.items.find((i) => i.npmName && i.npmName !== 'dsh-store-plugin');

    if (testCandidate?.npmName) {
      console.log(`[e2e] Running REAL install of ${testCandidate.npmName} via POST /dsh-store/install...`);
      const startInstall = await authedFetch('/dsh-store/install', {
        method: 'POST',
        body: JSON.stringify({ id: testCandidate.npmName }),
      });
      assert.equal(startInstall.status, 202, `Expected 202 on install start, got ${startInstall.status}`);
      const installDone = await waitForTaskDone(authedFetch);
      assert.equal(
        installDone.status,
        'succeeded',
        `Expected install of ${testCandidate.npmName} to succeed, got ${installDone.status}: ${installDone.error}\nLogs:\n${installDone.logs.join('\n')}`,
      );
      console.log(`[e2e] REAL install succeeded! application=${installDone.application}`);

      const afterInstall = await (await authedFetch('/dsh-store/installed')).json();
      assert.ok(
        afterInstall.items.some((p) => p.name === testCandidate.npmName),
        `${testCandidate.npmName} must appear in /dsh-store/installed after install`,
      );

      console.log(`[e2e] Running REAL uninstall of ${testCandidate.npmName} via POST /dsh-store/uninstall...`);
      const startUninstall = await authedFetch('/dsh-store/uninstall', {
        method: 'POST',
        body: JSON.stringify({ name: testCandidate.npmName }),
      });
      assert.equal(startUninstall.status, 202);
      const uninstallDone = await waitForTaskDone(authedFetch);
      assert.equal(
        uninstallDone.status,
        'succeeded',
        `Expected uninstall of ${testCandidate.npmName} to succeed, got ${uninstallDone.status}: ${uninstallDone.error}`,
      );

      const afterUninstall = await (await authedFetch('/dsh-store/installed')).json();
      assert.ok(
        !afterUninstall.items.some((p) => p.name === testCandidate.npmName),
        `${testCandidate.npmName} must be removed from /dsh-store/installed after uninstall`,
      );
      console.log(`[e2e] REAL uninstall succeeded! Profile clean.`);
    }

    // 13. Check client bundle is exposed by real DSH web host
    const rootHtmlRes = await authedFetch('/');
    assert.equal(rootHtmlRes.status, 200);
    const rootHtml = await rootHtmlRes.text();
    assert.ok(rootHtml.includes('<html') || rootHtml.includes('<!doctype html') || rootHtml.includes('<!DOCTYPE html'), 'Real DSH Web UI root served HTML');
    console.log('[e2e] Real DSH Web UI HTML served 200 OK');

    // Optional pause mode for live browser inspection when KEEP_ALIVE_MS is set
    const keepMs = Number.parseInt(process.env.KEEP_ALIVE_MS ?? '0', 10);
    if (keepMs > 0) {
      console.log(`[e2e] Keeping real DSH web alive at ${origin} for ${keepMs}ms...`);
      await new Promise((r) => setTimeout(r, keepMs));
    }

    console.log('\n✅ ALL REAL DSH E2E ACCEPTANCE CHECKS PASSED!');
  } finally {
    if (child && child.exitCode === null) {
      child.kill('SIGTERM');
      await new Promise((r) => setTimeout(r, 500));
      if (child.exitCode === null) child.kill('SIGKILL');
    }
    rmSync(dshHome, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('\n❌ REAL DSH E2E FAILED:', err);
  process.exit(1);
});
