import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { renderCatalog,collectionNav } from '../scripts/catalog-pages.mjs';
const fixture=JSON.parse(await readFile(new URL('./fixtures/catalog.synthetic.json',import.meta.url),'utf8'));
const catalog=()=>structuredClone(fixture);
const destinations = ['/products/', '/clients/', '/templates/', '/labs/'];
const listings = ['products/index.html', 'clients/index.html', 'templates/index.html', 'labs/index.html'];

function checkNav(html, expected) {
  const navs = [...html.matchAll(/<nav aria-label="展示目的"[^>]*>([\s\S]*?)<\/nav>/g)];
  assert.equal(navs.length, 1);
  assert.deepEqual([...navs[0][1].matchAll(/<a href="([^"]*)"/g)].map(m => m[1]), expected);
}

function checkTypes(html, expected) {
  assert.equal(html.split('id="site-type"').length - 1, 1);
  const select = html.match(/<select id="site-type">([\s\S]*?)<\/select>/)[1];
  assert.deepEqual([...select.matchAll(/<option value="([^"]*)"/g)].map(m => m[1]), ['', ...expected]);
  assert.match(select, /^<option value="">全部種類<\/option>/);
  if (!expected.length) assert.match(html, /<p id="empty-filter" >目前沒有符合條件的公開案例，展示內容籌備中。<\/p>/);
}

test('empty catalog keeps all routes and noindex with no links or types', () => {
  const pages = renderCatalog({schemaVersion:1,entries:[]}, []);
  assert.deepEqual([...pages.keys()], listings);
  checkNav(collectionNav(), destinations);
  checkNav(collectionNav([]), []);
  for (const html of pages.values()) {
    checkNav(html, []);
    checkTypes(html, []);
    assert.match(html, /noindex,nofollow/);
    assert.doesNotMatch(html, /fixture-/);
  }
});

test('home and listings omit draft-only collections and scope types to public cards', async () => {
  const config = async file => JSON.parse(await readFile(new URL('../config/'+file, import.meta.url), 'utf8'));
  const data = await config('catalog.json');
  const pages = renderCatalog(data, await config('showcases.json'), [], {stageLedger:await config('stage-releases.json')});
  const expected = ['/products/', '/templates/', '/labs/'];
  checkNav(collectionNav(data.entries), expected);
  const types = [['APP','SHOP'], [], ['LP','CORP'], ['SHOP']];
  for (const [i, file] of listings.entries()) {
    checkNav(pages.get(file), expected);
    checkTypes(pages.get(file), types[i]);
  }
  checkNav(pages.get('products/xk-shop/index.html'), destinations);
  checkNav(pages.get('products/xk-shop/m1/index.html'), destinations);
});

test('adding and removing a public entry restores navigation and only its own type', () => {
  const data = catalog();
  const client = data.entries[1];
  const draft = structuredClone(client);
  Object.assign(draft, {id:'draft-client', slug:'draft-client', visibility:'draft', siteType:'AI'});
  draft.milestones[0].visibility = 'draft';
  data.entries[1] = draft;
  function check(visible) {
    const pages = renderCatalog(data, [], [], {fixture:true});
    const links = visible ? destinations : ['/products/', '/templates/', '/labs/'];
    checkNav(collectionNav(data.entries), links);
    for (const file of listings) checkNav(pages.get(file), links);
    checkTypes(pages.get('clients/index.html'), visible ? ['BRAND'] : []);
    checkTypes(pages.get('products/index.html'), ['APP']);
    checkNav(pages.get('products/fixture-products/index.html'), destinations);
  }
  check(false);
  data.entries.push(client);
  check(true);
  data.entries.pop();
  check(false);
});

test('synthetic product, anonymous proposal, archived and draft states',()=>{
 const x=catalog();x.entries[0].title='<synthetic>';x.entries[3].status='archived';x.entries[2].visibility='draft';x.entries[2].milestones[0].visibility='draft';
 const pages=renderCatalog(x,[],[],{fixture:true});
 assert.match(pages.get('products/fixture-products/index.html'),/&lt;synthetic&gt;/);
 assert.match(pages.get('clients/fixture-clients/index.html'),/概念提案/);
 assert.match(pages.get('clients/fixture-clients/index.html'),/匿名案例/);
 assert.match(pages.get('labs/fixture-labs/index.html'),/歷史封存/);
 assert(!pages.has('templates/fixture-templates/index.html'));
 assert(![...pages.values()].some(x=>x.includes('fixture-templates')));
 assert.doesNotMatch(pages.get('products/fixture-products/index.html'),/href="\/fixture-products\//);
});
test('approved screenshot and linked milestone, explicit client consent',()=>{
 const x=catalog(), p=x.entries[0],m=p.milestones[0],c=x.entries[1];
 Object.assign(p,{status:'approved-demo',publishedDemoRef:p.slug,screenshot:{path:'/'+p.slug+'/_showcase-preview.jpg',alt:'合成截圖',source:p.slug,rights:'synthetic-fixture'}});
 Object.assign(m,{status:'approved-demo',releaseDate:'2026-11-30',acceptanceSummary:'合成驗收',demoRefs:[p.slug],sourceReleaseRefs:[p.slug],screenshots:[p.screenshot]});
 const registry=[{slug:p.slug,indexable:false},{slug:c.slug,indexable:false}];
 const html=renderCatalog(x,registry,[],{fixture:true}).get('products/fixture-products/index.html');
 assert.match(html,/href="\/fixture-products\//);assert.match(html,/alt="合成截圖"/);assert.match(html,/最新已核准階段/);
 c.title='Synthetic client';c.brand='Synthetic';
 assert.throws(()=>renderCatalog(x,registry,[],{fixture:true}),/anonymous client/);
 c.presentation.clientConsent='approved';c.presentation.caseKind='delivered';
 assert.throws(()=>renderCatalog(x,registry,[],{fixture:true}),/delivered claim/);
 c.status='released';c.publishedDemoRef=c.slug;
 assert.match(renderCatalog(x,registry,[],{fixture:true}).get('clients/fixture-clients/index.html'),/已交付案例/);
});
test('reserved production route collision rejected',()=>assert.throws(()=>renderCatalog({schemaVersion:1,entries:[]},[{slug:'products'}]),/conflicts/));
