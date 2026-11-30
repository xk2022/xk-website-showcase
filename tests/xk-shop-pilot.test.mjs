import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { renderCatalog } from '../scripts/catalog-pages.mjs';
const catalog=JSON.parse(await readFile(new URL('../config/catalog.json',import.meta.url),'utf8'));
const registry=JSON.parse(await readFile(new URL('../config/showcases.json',import.meta.url),'utf8'));
const stageLedger=JSON.parse(await readFile(new URL('../config/stage-releases.json',import.meta.url),'utf8'));
test('XK SHOP pilot describes each stage but never links unapproved demos',()=>{
 const p=renderCatalog(catalog,registry,[],{stageLedger});
 for(const stage of ['m1','m2','m3','latest']){
  const page=p.get('products/xk-shop/'+stage+'/index.html');
  assert(page);assert.match(page,/noindex,nofollow/);
  if(stage==='m1'){
   assert(page.includes('src="/little-me-shop/"'));
   assert(page.includes('/little-me-owner-demo/'));
   assert.equal(registry.find(s=>s.slug==='little-me-shop').ref,'94d8e925b4ece72e21fe6185f424916da2f2c257');
   assert.equal(registry.find(s=>s.slug==='little-me-owner-demo').ref,'00b33e7ffd36cc366495635488e5f0efd3d4db49');
  }else assert(!page.includes('href="/little-me-'));assert(!page.includes('href="/xk-shop-m'));
  assert(!p.has('products/xk-shop/'+stage+'/shop/index.html'));
 }
 assert.match(p.get('products/xk-shop/latest/index.html'),/待發布/);
 assert.match(p.get('products/xk-shop/index.html'),/href="\/products\/xk-shop\/m1\//);
});
test('XK SHOP stage promotion fails until SC-007 is implemented',()=>{
 const x=structuredClone(catalog),e=x.entries.find(x=>x.id==='xk-shop');
 e.status='approved-demo';e.publishedDemoRef='little-me-shop';
 assert.throws(()=>renderCatalog(x,registry,[],{stageLedger}),/SC-007/);
});
