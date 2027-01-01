import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { verifyDeployedShowcases, verifyWorkflow } from '../scripts/verify-deployed-showcases.mjs';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const workflow = await read('.github/workflows/deploy.yml');
const sites = JSON.parse(await read('config/showcases.json'));
const retained = [1, 9, 10, 16, 20, 21].map(id => sites[id - 1]);
const page = '<html><head><meta content="noindex, nofollow" name="robots"></head></html>';
const home = page + retained.map(({ slug }) => '<a href="./' + slug + '/">Demo</a>').join('');

function fixture() {
  const manifest = retained.map(({ slug, repository, ref, staticArtifact }) => ({
    slug, repository, sha: ref, staticArtifact: structuredClone(staticArtifact),
  }));
  const files = new Map([['/', home], ['/manifest.json', JSON.stringify(manifest)]]);
  for (const path of ['products', 'clients', 'templates', 'labs', 'products/xk-shop',
    'products/xk-shop/m1', 'products/xk-shop/latest']) files.set('/' + path + '/', page);
  for (const { slug } of retained) {
    files.set('/' + slug + '/', page);
    files.set('/' + slug + '/_showcase-preview.jpg', 'jpg');
  }
  return { files, manifest };
}

function verify(overrides = {}, options = {}) {
  const { files } = fixture();
  return verifyDeployedShowcases({
    fetchImpl(url, { redirect, signal }) {
      assert.equal(redirect, 'manual');
      assert.ok(signal instanceof AbortSignal);
      const path = url.pathname;
      if (Object.hasOwn(overrides, path)) return overrides[path](signal);
      return files.has(path) ? new Response(files.get(path)) : new Response(null, { status: 404 });
    },
    ...options,
  });
}

test('six retained sites and all four paths for each withdrawn site', async () => {
  const seen = [];
  const overrides = {};
  for (const site of sites.filter(site => !retained.includes(site))) {
    for (const path of ['/' + site.slug + '/', '/' + site.slug + '/index.html',
      '/' + site.slug + '/_showcase-preview.jpg', '/demo-return/' + site.slug + '/']) {
      overrides[path] = () => {
        seen.push(path);
        return new Response(null, { status: 404 });
      };
    }
  }
  await verify(overrides);
  assert.equal(new Set(seen).size, 76);
});

for (const [path, status] of [
  ['/carpentry/', 404], ['/logistics/', 500], ['/rotaract/_showcase-preview.jpg', 404],
  ['/little-me-shop/', 200], ['/honest/index.html', 301],
  ['/rui-cafe/_showcase-preview.jpg', 403], ['/demo-return/shengfengyang/', 500],
]) {
  test(path + ' rejects ' + status, async () => {
    await assert.rejects(verify({ [path]: () => new Response(null, { status }) }),
      error => error.message.startsWith(path + ':') && error.message.endsWith('got ' + status));
  });
}

for (const [path, body, reason] of [
  ['/rotaract/', '   ', /empty HTML/],
  ['/logistics/', '<html>noindex</html>', /robots noindex/],
  ['/clients/', '<!--' + page + '-->', /robots noindex/],
  ['/carpentry/_showcase-preview.jpg', '', /empty preview/],
  ['/', home.replace('./logistics/', './longtong-logistics/'), /longtong-logistics/],
  ['/', home.replace('./logistics/', './other/'), /missing link to \/logistics\//],
  ['/products/xk-shop/m1/', page + '<a href="/little-me-shop/">shop</a>', /little-me-shop/],
]) {
  test(path + ' rejects ' + reason, async () => {
    await assert.rejects(verify({ [path]: () => new Response(body) }), reason);
  });
}

for (const [reason, change] of [
  [/unexpected slug/, rows => rows.push({ slug: 'little-me-shop' })],
  [/missing slug/, rows => rows.pop()],
  [/duplicate slug/, rows => rows.push(rows[0])],
  [/SHA mismatch/, rows => { rows[0].sha = '0'.repeat(40); }],
  [/SHA-256 mismatch/, rows => { rows[0].staticArtifact.sha256 = '0'.repeat(64); }],
]) {
  test('manifest rejects ' + reason, async () => {
    const { manifest } = fixture();
    change(manifest);
    await assert.rejects(verify({ '/manifest.json': () => Response.json(manifest) }), reason);
  });
}

test('network errors still fail after bounded retries', async () => {
  const waits = [];
  let calls = 0;
  await assert.rejects(verify({ '/honest/': () => { calls++; throw new Error('offline'); } },
    { attempts: 3, wait: ms => waits.push(ms) }), /\/honest\/: offline/);
  assert.equal(calls, 3);
  assert.deepEqual(waits, [2000, 4000]);
});

test('request timeout is not a 404', async () => {
  await assert.rejects(verify({
    '/honest/': signal => new Promise((resolve, reject) => {
      const timer = setTimeout(() => resolve(new Response(null, { status: 404 })), 1000);
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(signal.reason);
      }, { once: true });
    }),
  }, { timeoutMs: 10 }), /\/honest\/: .*timeout/i);
});

test('only verify-shop is subject to the workflow contract', () => {
  verifyWorkflow(workflow);
  const start = workflow.indexOf('  verify-shop:');
  const end = workflow.indexOf('  verify-stage:', start);
  const job = workflow.slice(start, end);
  const run = '        run: node scripts/verify-deployed-showcases.mjs --live';
  for (const changed of [
    '', job.replace(run, '        run: node shop/tests/e2e/pages-demo.cjs https://showcase.xplorekaleidoscope.com/little-me-shop/'),
    job.replace('Verify retained', 'Verify honest and retained'), job.replace(run, ''),
    job.replace(run, '        continue-on-error: true\n' + run), job.replace(run, run + ' || true'),
    job.replace('needs: deploy', 'if: false\n    needs: deploy'),
    job.replace('needs: deploy', 'needs: build'),
    job.replace('contents: read', 'contents: read\n      actions: write'),
    job.replace('persist-credentials:', 'repository: another/repo\n          persist-credentials:'),
  ]) {
    assert.throws(() => verifyWorkflow(workflow.slice(0, start) + changed + workflow.slice(end)), /verify-shop/);
  }
});

function cli(...args) {
  return spawnSync(process.execPath, ['scripts/verify-deployed-showcases.mjs', ...args], {
    cwd: new URL('../', import.meta.url), encoding: 'utf8', timeout: 15000,
  });
}

test('CLI rejects missing or conflicting arguments', () => {
  for (const args of [[], ['--dist'], ['--live', '--dist'], ['--unknown']]) {
    assert.equal(cli(...args).status, 1);
  }
});

test('CLI serves dist without fallback and detects restored #23', async t => {
  const root = await mkdtemp(join(tmpdir(), 'verify-showcases-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  async function put(path, body) {
    const file = join(root, path, path.endsWith('/') ? 'index.html' : '');
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, body);
  }
  for (const [path, body] of fixture().files) await put(path, body);
  const good = cli('--dist', root);
  assert.equal(good.status, 0, good.stderr);
  await put('/little-me-shop/index.html', page);
  const bad = cli('--dist', root);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /\/little-me-shop\/: expected HTTP 404, got 200/);
});
