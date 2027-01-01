import test from 'node:test';
import assert from 'node:assert/strict';
import sites from '../config/showcases.json' with {type:'json'};
import catalog from '../config/catalog.json' with {type:'json'};
import stageLedger from '../config/stage-releases.json' with {type:'json'};
import config from '../config/withdrawn-showcases.json' with {type:'json'};
import fixture from './fixtures/catalog.synthetic.json' with {type:'json'};
import { approvedDemoRefs, isAvailable, isWithdrawn, publicEntry, retained, validateWithdrawals } from '../scripts/withdrawn-showcases.mjs';
import { collectionNav, renderCatalog } from '../scripts/catalog-pages.mjs';
import { renderNotFound, renderGallery, buildRobots, sha256 } from '../scripts/static-export.mjs';
import { validateResolvedSources } from '../scripts/release.mjs';
import { verifyPublication } from '../scripts/verify-publication.mjs';

test('withdrawals use complete registered slugs only', () => {
  assert.equal(validateWithdrawals(config).size, 19);
  assert.throws(() => validateWithdrawals({slugs:['unknown']}), /Unknown/);
  assert.throws(() => validateWithdrawals({slugs:['honest','honest']}), /Duplicate/);
  for (const slug of retained) assert.throws(() => validateWithdrawals({slugs:[slug]}), /retained/);
  assert(!isWithdrawn('honest-two'));
  assert(!isWithdrawn('logistics'));
  assert(isWithdrawn('longtong-logistics'));
});

test('validate the full registry and only the retained plan', () => {
  const candidate = structuredClone(sites);
  const plan = candidate.map(site => ({...site, sha:site.ref, ...(site.releaseGate ? {
    release:{...site.releaseGate, sha:site.ref, run_id:1, run_attempt:1},
  } : {})}));
  assert.throws(() => validateResolvedSources(candidate, plan), /plan/);
  assert.equal(plan.length, 25);
  assert.deepEqual(plan.filter(isAvailable).map(s => s.slug), retained);
  const active = plan.filter(isAvailable);
  validateResolvedSources(candidate, active);
  active[0].ref = 'main';
  assert.throws(() => validateResolvedSources(candidate, active), /registration changed/);
});

test('all public pages omit withdrawn roles, client navigation and Vite fallbacks', () => {
  const pages = renderCatalog(catalog, sites, [], {stageLedger});
  assert(pages.has('clients/index.html'));
  assert(pages.has('products/xk-shop/index.html'));
  for (const key of ['m1','latest']) {
    const page = pages.get('products/xk-shop/'+key+'/index.html');
    assert.match(page, /目前未提供可操作的展示。/);
    assert.doesNotMatch(page, /iframe|<script|M1 r1|固定 r1/i);
  }
  const output = [...pages.keys(), ...pages.values(), renderGallery(sites), renderNotFound(sites)].join('\n');
  for (const slug of config.slugs) {
    assert(!output.includes(slug), slug);
    assert(!approvedDemoRefs(catalog, stageLedger).has(slug));
  }
  for (const html of pages.values()) assert(!html.includes('href="/clients/"'));
});

test('a new public client restores navigation until withdrawn by id, slug or demo ref', () => {
  const client = fixture.entries.find(e => e.collection === 'clients');
  assert.match(collectionNav([client]), /href="\/clients\/">客戶案例/);
  for (const key of ['id','slug','publishedDemoRef']) {
    const entry = {...client, [key]:'honest'};
    assert(!publicEntry(entry));
    assert.doesNotMatch(collectionNav([entry]), /客戶案例/);
  }
  const data = structuredClone(fixture);
  data.entries.find(e => e.collection === 'clients').slug = 'honest';
  const pages = renderCatalog(data, [], [], {fixture:true});
  assert(!pages.has('clients/honest/index.html'));
  assert.doesNotMatch(pages.get('clients/index.html'), /href="\/clients\/"/);
});

test('mixed milestone keeps only available links, versions and screenshots', () => {
  const data = structuredClone(fixture);
  const product = data.entries[0];
  const refs = ['carpentry','honest'];
  Object.assign(product, {status:'approved-demo', publishedDemoRef:'carpentry'});
  Object.assign(product.milestones[0], {status:'approved-demo', releaseDate:'2026-12-01',
    acceptanceSummary:'合成驗收', demoRefs:refs, sourceReleaseRefs:refs,
    screenshots:refs.map(source => ({source, path:'/'+source+'/_showcase-preview.jpg', alt:'合成截圖', rights:'synthetic-fixture'}))});
  const page = renderCatalog(data, sites, [], {fixture:true, stageLedger}).get('products/fixture-products/index.html');
  for (const slug of refs) {
    for (const value of ['/'+slug+'/', '/'+slug+'/_showcase-preview.jpg', sites.find(s=>s.slug===slug).ref]) {
      assert.equal(page.includes(value), slug === 'carpentry', value);
    }
  }
});

test('public verification rejects HTTP 200 on an unlisted withdrawn role', async () => {
  const role = sites.find(s => s.slug === 'xk-shop-m1-r1-shop');
  await assert.rejects(verifyPublication({sites:[{...role, sha:role.ref}],
    fetchImpl: async url => url.pathname === '/manifest.json' ? Response.json([]) : new Response('SPA')
  }), /Withdrawn route still published/);
});

test('current publication checks all removed roots and rejects stale manifests', async () => {
  const removed = sites.filter(site => isWithdrawn(site.slug)).map(site => ({...site, sha:site.ref}));
  const requested = new Set();
  const html = '<html><head><meta name="robots" content="noindex,nofollow"></head></html>';
  const hash = sha256(Buffer.from(html));
  const audit = ['/', '/404.html'].map(path => ({path, before:hash, after:hash}));
  const fetchImpl = async url => {
    requested.add(url.pathname);
    if (url.pathname === '/manifest.json') return Response.json([]);
    if (url.pathname === '/robots.txt') return new Response(buildRobots());
    if (url.pathname === '/robots-audit.json') return Response.json(audit);
    if (audit.some(row => row.path === url.pathname)) return new Response(html);
    return new Response(null, {status:404});
  };
  assert.equal((await verifyPublication({sites:removed, fetchImpl})).sites, 0);
  for (const {slug} of removed) assert(requested.has('/'+slug+'/'));
  await assert.rejects(verifyPublication({sites:removed, fetchImpl:async () => Response.json(removed)}),
    /Published manifest does not match/);
});
