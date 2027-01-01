import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { retained, validateWithdrawals } from './withdrawn-showcases.mjs';
import withdrawals from '../config/withdrawn-showcases.json' with { type: 'json' };

export const hub = 'xk2022/xk-website-showcase';
export const apparel = 'xk2022/codex-xk-apparel-store';
export const assetHosts = Object.freeze(['release-assets.githubusercontent.com', 'objects.githubusercontent.com']);
const digest = 'a40465207ac8b6e79226cf60961227433df4ccdafc603350b84a766dff8434b2';
const logisticsSource = '01fb1bae59c6b6ec4010ef65524fc32bc9e6a2bf';

export function assertPublicGit(repository) {
  if (repository !== apparel) throw new Error('Disallowed Git source: ' + repository);
}

export function assertPublicAPI(path) {
  const url = new URL('https://api.github.com/' + path);
  if (url.pathname !== '/' + path.split('?')[0] || ![hub, apparel].some(repo => url.pathname.startsWith('/repos/' + repo + '/'))) {
    throw new Error('Disallowed GitHub API source');
  }
}

export function assertSnapshot(site) {
  const a = site.staticArtifact;
  if (site.slug !== 'logistics' || site.repository !== 'xk2022/xk-app-logistics' ||
      site.ref !== logisticsSource || site.releaseGate !== undefined || !a ||
      Object.keys(a).sort().join(',') !== 'path,sha256,sourceSha' ||
      a.sourceSha !== logisticsSource || a.sha256 !== digest || a.path !== 'artifacts/' + digest + '.zip') {
    throw new Error('Invalid pinned static artifact: ' + site.slug);
  }
}

export function readSnapshot(site, root = new URL('../', import.meta.url)) {
  assertSnapshot(site);
  const file = new URL(site.staticArtifact.path, root);
  if (!lstatSync(new URL('artifacts', root)).isDirectory() ||
      !lstatSync(file).isFile()) throw new Error('Expected regular snapshot file');
  const bytes = readFileSync(file);
  if (createHash('sha256').update(bytes).digest('hex') !== digest) throw new Error('Logistics snapshot SHA256 mismatch');
  return bytes;
}

// Call after offline registration validation, before scheduling even one request.
export function publicSites(sites, config = withdrawals) {
  const removed = validateWithdrawals(config, sites);
  const active = sites.filter(site => !removed.has(site.slug));
  if (sites.length !== 25 || removed.size !== 19 || active.length !== retained.length ||
      active.some((site, i) => site.slug !== retained[i])) throw new Error('Unexpected public registry');
  for (const site of active) {
    if (site.slug === 'logistics') readSnapshot(site);
    else if (site.slug === 'apparel-store') {
      assertPublicGit(site.repository);
      if (site.staticArtifact) throw new Error('Expected public Git source');
    } else if (!site.staticArtifact?.url?.startsWith('https://github.com/' + hub + '/releases/download/')) {
      throw new Error('Expected public Hub release: ' + site.slug);
    }
  }
  return active;
}

// The reviewed workflows pin the checkout targets, credentials and job boundaries.
// Any workflow change needs a fresh review of those privileges.
const reviewedWorkflows = {
  'deploy.yml': '607c7c5ecac62be4c55e32bb2f25f5e6b6291376595393f04b5ccbf81decde96',
  'sync-transport.yml': '10a1effb4ad86a679f073af49db014d60cb2db805c452467467beb3046cfb995',
};

export function auditSources({ workflows, scripts, tracked, sites, withdrawals }) {
  publicSites(sites, withdrawals);
  const path = sites.find(site => site.slug === 'logistics').staticArtifact.path;
  if (!tracked.includes(path)) throw new Error('Untracked logistics ZIP');
  if (Object.keys(workflows).length !== Object.keys(reviewedWorkflows).length) throw new Error('Unexpected workflow set');
  for (const [name, text] of Object.entries(workflows)) {
    if (/secrets\s*(?:\.|\[)/i.test(text) || createHash('sha256').update(text).digest('hex') !== reviewedWorkflows[name]) {
      throw new Error('Unreviewed workflow credentials or steps: ' + name);
    }
  }
  for (const [name, text] of Object.entries(scripts)) {
    for (const [, repo] of text.matchAll(/(?:github\.com[/:]|repos\/)([\w.-]+\/[\w.-]+)/gi)) {
      if (![hub, apparel].includes(repo.replace(/\.git$/, ''))) throw new Error('Unexpected repository read in ' + name);
    }
  }
}
