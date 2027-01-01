import { isWithdrawn } from './withdrawn-showcases.mjs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { createPreviewServer } from './test-transport.mjs';
import { readStageLedger, validateStageReleases } from './stage-releases.mjs';
const origin='https://showcase.xplorekaleidoscope.com';
const registry=JSON.parse(await readFile(new URL('../config/showcases.json',import.meta.url),'utf8'));
const ledger=await readStageLedger();
validateStageReleases(ledger,registry);
if(!ledger.releases.length){console.log('Stage ledger empty: no real roles to verify');process.exit(0)}
const local=process.argv[2]!=='--live';
const server=local?await createPreviewServer(resolve(process.argv[2]||'dist')):null;
const base=server?.url||origin;
let browser;
try{
 const manifest=await (await fetch(base+'/manifest.json',{cache:'no-store'})).json();
 for(const r of ledger.releases)for(const role of r.roles){
  const actual=manifest.find(x=>x.slug===role.slug);
  if (isWithdrawn(role.slug)) {
   assert.equal(actual, undefined, role.slug);
   const response = await fetch(base+'/'+role.slug+'/', { redirect:'manual', cache:'no-store' });
   assert.equal(response.status, 404, role.slug);
   await response.body?.cancel();
   continue;
  }
  browser ??= await (await import('playwright')).chromium.launch();
  assert.equal(actual?.sha,role.sourceSha);assert.equal(actual?.staticArtifact?.sha256,role.sha256);
  const prefix='/'+role.slug+'/';
  for(const width of [390,1440]){
   const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});
   const denied=[],errors=[];
   await context.route('**/*',route=>{
    const url=new URL(route.request().url()),type=route.request().resourceType();
    if(url.origin===base&&url.pathname==='/favicon.ico')return route.abort();
    if(url.origin!==base||!url.pathname.startsWith(prefix)||['fetch','xhr','websocket'].includes(type)){denied.push(url.pathname);return route.abort()}
    return route.continue();
   });
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
   const response=await page.goto(base+prefix,{waitUntil:'networkidle'});
   assert(response?.ok());await page.locator('h1').first().waitFor();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert((await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')).includes("connect-src 'none'"));
   await page.reload({waitUntil:'networkidle'});await page.locator('h1').first().waitFor();
   if(r.milestone==='m1'&&r.revision===1){
    if(role.role==='shop'){
     await page.locator('#collection').getByRole('link').first().click();
     await page.getByRole('heading',{name:'尺寸表'}).waitFor();
     await page.getByRole('button',{name:'灰杏'}).click();
     assert(await page.getByRole('button',{name:'M · 售完'}).isDisabled());
    }else{
     await page.goto(base+prefix+'?view=products',{waitUntil:'networkidle'});
     await page.getByRole('button',{name:'新增商品',exact:true}).first().click();
     await page.getByRole('dialog',{name:'建立一件新商品'}).waitFor();
     await page.getByLabel('款名 *',{exact:true}).fill('M1 合成驗收');
    }
   }
   assert.deepEqual(denied,[]);assert.deepEqual(errors,[]);
   await context.close();
   console.log('Stage offline browser smoke: '+role.slug+' '+width);
  }
 }
}finally{await browser?.close();await server?.close()}
