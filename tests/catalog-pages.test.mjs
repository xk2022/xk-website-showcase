import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { renderCatalog,collectionNav } from '../scripts/catalog-pages.mjs';
const fixture=JSON.parse(await readFile(new URL('./fixtures/catalog.synthetic.json',import.meta.url),'utf8'));
const catalog=()=>structuredClone(fixture);
test('empty production catalog renders all four destinations without synthetic data',()=>{
 const pages=renderCatalog({schemaVersion:1,entries:[]},[]);
 assert.equal(pages.size,4);
 assert.match(collectionNav(),/href="\/products\//);
 for(const html of pages.values()){assert.match(html,/展示內容籌備中/);assert.match(html,/noindex,nofollow/);assert.doesNotMatch(html,/fixture-/);}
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
