import { approvedDemoRefs } from './withdrawn-showcases.mjs';
import withdrawn from '../config/withdrawn-showcases.json' with { type: 'json' };
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { officialReturns } from './official-return.mjs';
import { createPreviewServer } from './test-transport.mjs';
const read=async p=>JSON.parse(await readFile(new URL('../config/'+p,import.meta.url),'utf8'));
const catalog=await read('catalog.json'),ledger=await read('stage-releases.json');
const refs = [...approvedDemoRefs(catalog, ledger)];
const live=process.argv[2]==='--live',server=live?null:await createPreviewServer(resolve(process.argv[2]||'dist')),base=server?.url||'https://showcase.xplorekaleidoscope.com';
let browser;
try{
 for (const slug of withdrawn.slugs) {
  const path = '/demo-return/' + slug + '/';
  const response = await fetch(base + path, {redirect:'manual'});
  assert.equal(response.status, 404, path);
  await response.body?.cancel();
 }
 browser=await chromium.launch();
 for(const width of [390,1440]){
  for(const slug of refs){
   const page=await browser.newPage({viewport:{width,height:844}});
   try{
   const path='/demo-return/'+slug+'/';
   assert((await page.goto(base+path))?.ok(),path);
   const nav=page.getByRole('navigation',{name:'返回官方網站'});
   assert.deepEqual(await nav.getByRole('link').evaluateAll(a=>a.map(n=>n.href)),officialReturns.map(x=>x[1]));
   await Promise.all([page.waitForURL(base+'/'+slug+'/',{waitUntil:'load'}),page.getByRole('link',{name:'開啟展示 Demo'}).click()]);
   assert.equal(new URL(page.url()).pathname,'/'+slug+'/');
   await page.goBack({waitUntil:'domcontentloaded'});await page.waitForURL(base+path);assert.equal(new URL(page.url()).pathname,path);
   }finally{await page.close()}
  }
  for(const [label,url] of officialReturns){
   const page=await browser.newPage({viewport:{width,height:844}});
   try{
   await page.goto(base+'/');
   const link=page.getByRole('navigation',{name:'返回官方網站'}).getByRole('link',{name:label,exact:true});
   await link.focus();
   await Promise.all([page.waitForURL(u=>u.origin===new URL(url).origin&&u.pathname===new URL(url).pathname,{waitUntil:'load'}),page.keyboard.press('Enter')]);
   assert.equal(new URL(page.url()).pathname,new URL(url).pathname);
   await page.waitForLoadState('load');
   await page.goBack({waitUntil:'domcontentloaded'});
   await page.waitForURL(u=>u.origin===base&&u.pathname==='/',{timeout:15000});
   assert.equal(new URL(page.url()).origin,base);
   assert((await page.request.get(url)).ok(),url);
   }finally{await page.close()}
  }
  console.log('SC-006 return navigation passed '+width+'px '+(live?'live':'preview'));
 }
}finally{await browser?.close();await server?.close()}
