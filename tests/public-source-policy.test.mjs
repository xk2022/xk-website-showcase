import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import sites from '../config/showcases.json' with { type: 'json' };
import withdrawals from '../config/withdrawn-showcases.json' with { type: 'json' };
import ledger from '../config/stage-releases.json' with { type: 'json' };
import snapshot from '../config/logistics-snapshot.json' with { type: 'json' };
import { auditSources, assertPublicAPI, readSnapshot } from '../scripts/public-source-policy.mjs';
import { resolveSources, validateHubRegistry, validateResolvedSources } from '../scripts/release.mjs';
import { enforceHubRobots, validateExport } from '../scripts/static-export.mjs';
import { materializeStaticArtifact } from '../scripts/static-artifact.mjs';
import { verifyStageSources } from '../scripts/stage-releases.mjs';
import { retained } from '../scripts/withdrawn-showcases.mjs';
import { inspectTransportSync, transportGate } from '../scripts/transport-sync.mjs';
import { assertManifest } from '../scripts/verify-publication.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const text = path => readFileSync(path, 'utf8');
const contents = dir => Object.fromEntries(readdirSync(dir).map(name => [name, text(join(dir, name))]));
const logistics = sites[19];
const zip = logistics.staticArtifact.path;
const plan = validateHubRegistry(sites).map(site => ({ ...site, sha: site.ref }));
const offline = () => assert.fail('Unexpected request');
function temporary(t) {
  const dir = mkdtempSync(join(tmpdir(), 'public-sources-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('reviewed workflow permissions, script URLs, registry and tracked ZIP', () => {
  const workflows = contents('.github/workflows');
  const scripts = contents('scripts');
  const tracked = git('ls-files', '--', zip).split('\n');
  const check = changes => auditSources({ workflows, scripts, sites, withdrawals, tracked, ...changes });
  check();
  assert.throws(() => check({ tracked: [] }), /Untracked/);
  for (const addition of ['- uses: actions/checkout@v4\n  with:\n    repository: xk2022/xk-shop-little-me',
    'GH_TOKEN: ${{ secrets.PRIVATE_TOKEN }}', 'run: GH_TOKEN=${{ github.token }} node scripts/build-showcases.mjs']) {
    assert.throws(() => check({ workflows: { ...workflows, 'deploy.yml': workflows['deploy.yml'] + addition } }), /workflow/);
  }
  for (const bad of ['repos/xk2022/xk-shop-little-me/actions', 'https://github.com/xk2022/xk-app-logistics.git',
    'https://github.com/private/source/releases/download/v1/archive.zip']) {
    assert.throws(() => check({ scripts: { ...scripts, new: bad } }), /repository read/);
  }
  assert.throws(() => assertPublicAPI('repos/xk2022/xk-shop-little-me/commits/main'));
});

test('snapshot extraction is offline and its entire export and manifest identity match', async t => {
  const target = join(temporary(t), 'logistics');
  assert.equal(logistics.releaseGate, undefined);
  assert.equal(snapshot.sourceSha, logistics.ref);
  assert.equal(snapshot.sha256, logistics.staticArtifact.sha256);
  assert.equal(snapshot.repository, logistics.repository);
  await materializeStaticArtifact(logistics, target, { fetchImpl: offline });
  await validateExport(target, logistics);
  const files = readdirSync(target, { recursive: true }).filter(name => name !== 'assets');
  assert.equal(files.length, 7);
  assert.deepEqual(files.sort(), Object.keys(snapshot.files).sort());
  for (const file of files) {
    const data = readFileSync(join(target, file));
    assert.deepEqual({ bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') }, snapshot.files[file]);
  }
  const audit = await enforceHubRobots(target);
  assert.equal(audit.length, 1);
  assert.equal(audit[0].after, snapshot.files['index.html'].sha256);
  const local = plan.filter(site => site.staticArtifact);
  assert.deepEqual(await resolveSources(local.map(({ sha, ...site }) => site), offline), local);
  assertManifest(plan, plan);
  for (const key of ['path', 'sourceSha', 'sha256']) {
    const changed = structuredClone(plan);
    delete changed[4].staticArtifact[key];
    assert.throws(() => assertManifest(changed, plan));
  }
});

test('preflight rejects all unsafe sources before #21, and rejects stale plans', async () => {
  assert.deepEqual(plan.map(s => s.slug), retained);
  validateResolvedSources(sites, plan);
  for (const mutate of [
    rows => { delete rows[19].staticArtifact; },
    rows => { rows[20].repository = 'xk2022/xk-app-unknown'; },
    rows => { rows[0].staticArtifact.url = rows[0].staticArtifact.url.replace('xk-website-showcase', 'private'); },
    rows => { rows[0].staticArtifact = logistics.staticArtifact; },
    rows => { rows[19].staticArtifact.url = rows[0].staticArtifact.url; },
    rows => { rows[19].staticArtifact.extra = true; },
    rows => { rows[19].staticArtifact.path = '../' + zip; },
    rows => { rows[19].staticArtifact.path = resolve(zip); },
    rows => { rows[22].ref = '..'; },
  ]) {
    const rows = structuredClone(sites);
    mutate(rows);
    let calls = 0;
    await assert.rejects(resolveSources(rows, async () => { calls++; }));
    assert.equal(calls, 0);
  }
  for (const bad of [plan.slice(1), [...plan, sites[22]], [plan[1], ...plan.slice(1)],
    [{ ...plan[0], listed: false }, ...plan.slice(1)], [...plan].reverse()]) {
    assert.throws(() => validateResolvedSources(sites, bad));
  }
});

test('only identical withdrawn history skips CI, transport cannot resume private sync', async () => {
  const calls = [];
  const record = path => calls.push(path);
  await verifyStageSources(ledger, sites, ledger, record);
  const candidate = structuredClone(ledger);
  candidate.latest = null;
  Object.assign(candidate.releases[0], { approval: null, status: 'candidate' });
  await assert.rejects(verifyStageSources(candidate, sites, { releases: [] }, record), /Disallowed/);
  for (const mutate of [l => { l.releases = []; l.latest = null; }, l => { l.releases[0].dataset = 'synthetic-other'; }]) {
    const changed = structuredClone(ledger);
    mutate(changed);
    await assert.rejects(verifyStageSources(changed, changed.releases.length ? sites : sites.slice(0, 23), ledger, record), /historical/);
  }
  const input = { hubSha: logistics.ref, registryBlobSha: logistics.ref, originalRegistry: JSON.stringify(sites) };
  assert.equal((await inspectTransportSync(input, record)).changed, false);
  const rows = structuredClone(sites);
  delete rows[9].staticArtifact;
  rows[9].releaseGate = transportGate;
  await assert.rejects(inspectTransportSync({ ...input, originalRegistry: JSON.stringify(rows) }, record), /Disallowed/);
  assert.deepEqual(calls, []);
});

// Record first so catching a rejected operation cannot erase an attempted read.
const preload = String.raw`
const cp = require('node:child_process');
const record = event => require('node:fs').appendFileSync(process.env.LOG, JSON.stringify(event) + '\n');
global.fetch = async (url, options) => {
  const auth = new Headers(options?.headers).has('authorization');
  record(['fetch', String(url), auth]);
  if (auth || process.env.OFFLINE || String(url) !== process.env.ALLOWED) throw Error('blocked ' + url);
  return Response.json({ sha: process.env.SHA });
};
for (const name of ['execFileSync','execFile','execSync','exec','spawnSync','spawn','fork']) {
  const original = cp[name];
  cp[name] = function(cmd, args, ...rest) {
    record([cmd, ...(Array.isArray(args) ? args : [])]);
    if (cmd === 'git' && ['ls-tree','show'].includes(args[0])) return original(cmd, args, ...rest);
    throw Error('blocked child process');
  };
}
require('node:module').syncBuiltinESMExports();
`;

function harness(t) {
  const dir = temporary(t);
  const log = join(dir, 'attempts');
  const hook = join(dir, 'hook.cjs');
  writeFileSync(hook, preload);
  const sha = sites[20].ref;
  const allowed = 'https://api.github.com/repos/xk2022/codex-xk-apparel-store/commits/' + sha;
  const expected = [['fetch', allowed, false]];
  function run(script, args, offline = false) {
    writeFileSync(log, '');
    const result = spawnSync(process.execPath, [script, ...args], {
      encoding: 'utf8', timeout: 15000,
      env: { PATH: process.env.PATH, HOME: dir, LOG: log, ALLOWED: allowed, SHA: sha,
        NODE_OPTIONS: '--require=' + hook, OFFLINE: offline ? '1' : '', GIT_TERMINAL_PROMPT: '0' },
    });
    assert.ifError(result.error);
    const events = text(log).split('\n').filter(Boolean).map(line => JSON.parse(line));
    return { ...result, events };
  }
  return { dir, run, expected };
}

test('actual stage and resolution CLIs only read local Git history and anonymous public #21', t => {
  const { dir, run, expected } = harness(t);
  const base = git('rev-parse', 'HEAD');
  const output = join(dir, 'resolved.json');
  for (const offline of [false, true]) {
    const stage = run('scripts/stage-releases.mjs', [base], offline);
    assert.equal(stage.status, 0, stage.stderr);
    assert.deepEqual(stage.events, [['git', 'ls-tree', base, '--', 'config/stage-releases.json'],
      ['git', 'show', base + ':config/stage-releases.json']]);
    const result = run('scripts/resolve-sources.mjs', [output], offline);
    assert.deepEqual(result.events, expected);
    if (offline) {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /blocked https:.*codex-xk-apparel-store/);
    } else {
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(JSON.parse(text(output)), plan);
    }
  }
});

test('the CLI recorder detects reintroduced stage and #23 requests even when swallowed', t => {
  const { dir, run, expected } = harness(t);
  for (const name of ['scripts', 'config']) cpSync(name, join(dir, name), { recursive: true });
  mkdirSync(join(dir, 'artifacts'));
  cpSync(zip, join(dir, zip));
  const base = git('rev-parse', 'HEAD');
  const config = join(dir, 'config/withdrawn-showcases.json');
  writeFileSync(config, JSON.stringify({ slugs: withdrawals.slugs.filter(slug => slug !== 'xk-shop-m1-r1-shop') }));
  const active = run(join(dir, 'scripts/stage-releases.mjs'), [base], true);
  assert.equal(active.status, 1);
  assert.match(active.stderr, /Disallowed Git source/);
  assert.deepEqual(active.events.map(event => event.slice(0, 2)), [['git', 'ls-tree'], ['git', 'show']]);
  writeFileSync(config, JSON.stringify(withdrawals));
  for (const stage of [true, false]) {
    const script = join(dir, 'scripts', stage ? 'stage-releases.mjs' : 'resolve-sources.mjs');
    const repo = stage ? 'ledger.releases[0].roles[0]' : "sites.find(site => site.slug === 'little-me-shop')";
    const marker = stage ? 'await verifyStageSources(ledger,registry,previous);' : 'const resolved =';
    const suffix = stage ? 'actions/runs' : 'commits/main';
    const injected = "await fetch('https://api.github.com/repos/' + " + repo + ".repository + '/" + suffix + "').catch(() => {});\n";
    writeFileSync(script, text(script).replace(marker, injected + marker));
    const result = run(script, [stage ? base : join(dir, 'out')]);
    assert.equal(result.status, 0, result.stderr);
    const requests = result.events.filter(e => e[0] === 'fetch');
    assert.match(requests[0][1], /xk-shop-little-me/);
    assert.throws(() => assert.deepEqual(requests, stage ? [] : expected), assert.AssertionError);
  }
});

test('both build entry points fail before remote operations on missing, corrupt, linked or private inputs', t => {
  const { dir, run } = harness(t);
  for (const name of ['scripts', 'config', 'src']) cpSync(name, join(dir, name), { recursive: true });
  mkdirSync(join(dir, 'artifacts'));
  const file = join(dir, zip);
  const resolved = join(dir, 'plan.json');
  writeFileSync(resolved, JSON.stringify(plan));
  function reject(reason, argsList = [[], [resolved]]) {
    for (const args of argsList) {
      const result = run(join(dir, 'scripts/build-showcases.mjs'), args, true);
      assert.deepEqual(result.events, []);
      assert.equal(result.status, 1);
      assert.match(result.stderr, reason);
    }
  }
  reject(/ENOENT.*zip/);
  writeFileSync(file, 'corrupt');
  reject(/SHA256 mismatch/);
  rmSync(file);
  symlinkSync(resolve(zip), file);
  reject(/regular snapshot/);
  rmSync(file);
  writeFileSync(file, readSnapshot(logistics));
  writeFileSync(resolved, JSON.stringify([...plan, sites[22]]));
  reject(/plan does not match/, [[resolved]]);
  writeFileSync(resolved, JSON.stringify(plan));
  const rows = structuredClone(sites);
  rows[20].repository = 'xk2022/xk-app-private';
  writeFileSync(join(dir, 'config/showcases.json'), JSON.stringify(rows));
  reject(/Disallowed Git/);
});
