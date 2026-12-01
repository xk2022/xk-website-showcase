import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import axe from 'axe-core';
import { createPreviewServer } from './test-transport.mjs';
const catalog=JSON.parse(await readFile(new URL('../config/catalog.json',import.meta.url),'utf8'));
const ledger=JSON.parse(await readFile(new URL('../config/stage-releases.json',import.meta.url),'utf8'));
const refs=[...new Set([...catalog.entries.filter(e=>e.visibility==='public'&&e.publishedDemoRef).map(e=>e.publishedDemoRef),...ledger.releases.filter(r=>r.status==='approved').flatMap(r=>r.roles.map(v=>v.slug))])];
const paths=['/','/products/','/clients/','/templates/','/labs/',...catalog.entries.filter(e=>e.visibility==='public').map(e=>'/'+e.collection+'/'+e.slug+'/'),...['m1','m2','m3','latest'].map(s=>'/products/xk-shop/'+s+'/')];
paths.push(...refs.map(s=>'/demo-return/'+s+'/'));
const server=await createPreviewServer(resolve(process.argv[2]||'dist'));
const report=[];let browser;
try{
 browser=await chromium.launch();
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:844}});
  await page.route('**/*',r=>new URL(r.request().url()).origin===server.url?r.continue():r.abort());
  for(const path of paths){
   assert((await page.goto(server.url+path,{waitUntil:'networkidle'}))?.ok(),path);
   const links=await page.getByRole('navigation',{name:'返回官方網站'}).getByRole('link').evaluateAll(nodes=>nodes.map(n=>({href:n.href,rel:n.rel,target:n.target})));
   assert.deepEqual(links,['/','/solutions/','/quotation/','/contact/'].map(p=>({href:'https://www.xplorekaleidoscope.com'+p,rel:'noreferrer',target:''})));
   await page.addScriptTag({content:axe.source});
   const result=await page.evaluate(async()=>window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']},iframes:false}));
   report.push({path,width,violations:result.violations,incomplete:result.incomplete,passes:result.passes.map(r=>r.id)});
  }
  await page.close();
 }
 assert.equal(report.reduce((n,r)=>n+r.violations.length,0),0,'axe violations; see retained report');
}finally{
 await mkdir('.release',{recursive:true});
 await writeFile('.release/catalog-accessibility.json',JSON.stringify(report,null,2));
 await browser?.close();await server.close();
}
