import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { renderCatalog } from '../scripts/catalog-pages.mjs';
const catalog=JSON.parse(await readFile(new URL('../config/catalog.json',import.meta.url),'utf8'));
const registry=JSON.parse(await readFile(new URL('../config/showcases.json',import.meta.url),'utf8'));
const stageLedger=JSON.parse(await readFile(new URL('../config/stage-releases.json',import.meta.url),'utf8'));
test('XK SHOP pilot exposes only approved fixed stage links',()=>{
 const p=renderCatalog(catalog,registry,[],{stageLedger});
 for(const stage of ['m1','m2','m3','latest']){
  const page=p.get('products/xk-shop/'+stage+'/index.html');
  assert(page);assert.match(page,/noindex,nofollow/);
  if(stage==='m1'){
   const approved=stageLedger.releases.find(r=>r.milestone==='m1'&&r.status==='approved');
   assert(page.includes('src="/'+(approved?approved.roles[0].slug:'little-me-shop')+'/"'));
   assert(page.includes('/'+(approved?approved.roles[1].slug:'little-me-owner-demo')+'/'));
   if(approved)assert(!page.includes('src="/little-me-shop/"'));
   assert.equal(registry.find(s=>s.slug==='little-me-shop').ref,'94d8e925b4ece72e21fe6185f424916da2f2c257');
   assert.equal(registry.find(s=>s.slug==='little-me-owner-demo').ref,'00b33e7ffd36cc366495635488e5f0efd3d4db49');
  }else if(stage!=='latest'){assert(!page.includes('href="/little-me-'));if(!stageLedger.releases.some(r=>r.milestone===stage&&r.status==='approved'))assert(!page.includes('href="/xk-shop-m'));}
  assert(!p.has('products/xk-shop/'+stage+'/shop/index.html'));
 }
 const latest=p.get('products/xk-shop/latest/index.html');
 if(stageLedger.latest){const v=stageLedger.releases.find(r=>r.milestone+'-r'+r.revision===stageLedger.latest);assert(latest.includes('/'+v.roles[0].slug+'/'));assert(latest.includes('/'+v.roles[1].slug+'/'));}else assert.match(latest,/待發布/);
 assert.match(p.get('products/xk-shop/index.html'),/href="\/products\/xk-shop\/m1\//);
});
test('XK SHOP stage promotion fails until SC-007 is implemented',()=>{
 const x=structuredClone(catalog),e=x.entries.find(x=>x.id==='xk-shop');
 e.status='approved-demo';e.publishedDemoRef='little-me-shop';
 assert.throws(()=>renderCatalog(x,registry,[],{stageLedger}),/SC-007/);
});
