import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve,join } from 'node:path';
import { chromium } from 'playwright';
import { createPreviewServer } from './test-transport.mjs';
const base=resolve(process.argv[2]);
const out=resolve('.release/m1-stage-evidence');await mkdir(out,{recursive:true});
const server=await createPreviewServer(base);const browser=await chromium.launch();
try{
 for(const width of [390,1440]){
  for(const role of ['shop','admin']){
   const prefix='/xk-shop-m1-r1-'+role+'/';
   const ctx=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});
   const denied=[],errors=[];
   await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===server.url&&u.pathname==='/favicon.ico')return r.abort();if(u.origin!==server.url||!u.pathname.startsWith(prefix)||['fetch','xhr','websocket'].includes(r.request().resourceType())){denied.push(u.pathname);return r.abort()}return r.continue()});
   const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
   const res=await p.goto(server.url+prefix+(role==='admin'?'?view=products':''),{waitUntil:'networkidle'});assert(res.ok());
   if(role==='shop'){
    await p.locator('#collection').getByRole('link').first().click();
    await p.getByRole('heading',{name:'尺寸表'}).waitFor();
    await p.getByRole('button',{name:'灰杏'}).click();
    assert(await p.getByRole('button',{name:'M · 售完'}).isDisabled());
   }else{
    await p.getByRole('button',{name:'新增商品',exact:true}).first().click();
    await p.getByRole('dialog',{name:'建立一件新商品'}).waitFor();
    await p.getByLabel('款名 *',{exact:true}).fill('M1 合成驗收');
   }
   await p.screenshot({path:join(out,role+'-'+width+'.png'),fullPage:true});
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.deepEqual(denied,[]);assert.deepEqual(errors,[]);
   await ctx.close();
  }
 }
}finally{await browser.close();await server.close()}
