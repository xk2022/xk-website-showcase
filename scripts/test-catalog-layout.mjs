import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { chromium, webkit } from 'playwright';
import { createPreviewServer } from './test-transport.mjs';
const listings=new Set(['/','/products/','/clients/','/templates/','/labs/']);
const destinations=['/products/','/clients/','/templates/','/labs/'];
const catalog=JSON.parse(await readFile(new URL('../config/catalog.json',import.meta.url),'utf8'));
const publicLinks=destinations.filter(path=>catalog.entries.some(x=>x.visibility==='public'&&'/'+x.collection+'/'===path));
const preview=await createPreviewServer(resolve(process.argv[2]||'dist'));
const output=resolve('.release/catalog-layout');
await mkdir(output,{recursive:true});
const routes=['/','/products/','/clients/','/templates/','/labs/','/products/xk-shop/','/products/xk-shop/m1/','/products/xk-shop/m2/','/products/xk-shop/m3/','/products/xk-shop/latest/'];
try {
 for(const engine of [{name:'chromium',driver:chromium,widths:[320,390,520,600,768,1440]},{name:'webkit',driver:webkit,widths:[390,1440]}]){
  const browser=await engine.driver.launch();
  try{
   for(const width of engine.widths){
    const page=await browser.newPage({viewport:{width,height:844}});
    await page.route('**/*',r=>new URL(r.request().url()).origin===preview.url?r.continue():r.abort());
    for(const path of routes){
     const response=await page.goto(preview.url+path,{waitUntil:'domcontentloaded'});
     assert(response?.ok(),path);
     await page.locator('h1').first().waitFor();
     const layout=await page.evaluate(()=>{
      const nav=document.querySelector('nav[aria-label="展示目的"]');
      const links=[...nav.querySelectorAll('a')].map(a=>{const r=a.getBoundingClientRect();return {href:a.getAttribute('href'),x:r.x,y:r.y,width:r.width,height:r.height}});
      const ret=document.querySelector('.return-nav');
      const section=document.querySelector('main > section');
      const h2=section?.querySelector('h2');
      return {overflow:document.documentElement.scrollWidth>innerWidth,links,columns:getComputedStyle(nav).gridTemplateColumns.split(' ').length,
       returnGap:ret?nav.getBoundingClientRect().top-ret.getBoundingClientRect().bottom:null,
       cardPadding:section?parseFloat(getComputedStyle(section).paddingTop):null,
       titleMargin:h2?parseFloat(getComputedStyle(h2).marginTop):null,
       background:getComputedStyle(document.body).backgroundColor};
     });
     const where=engine.name+' '+width+'px '+path;
     assert(!layout.overflow,'horizontal overflow: '+where);
     assert.equal(layout.columns,width<=600?2:4,'nav columns: '+where);
     assert.equal(new URL(page.url()).pathname,path);
     const expected=listings.has(path)?publicLinks:destinations;
     assert.equal(layout.links.length,expected.length,where);
     assert.deepEqual(layout.links.map(link=>link.href),expected,where);
     assert(layout.links.every(x=>x.height>=44&&Math.abs(x.width-layout.links[0].width)<=1),'equal touch targets: '+where);
     for(const [i,link] of layout.links.entries()){
      const column=i%layout.columns;
      const first=layout.links[i-column];
      assert(Math.abs(link.y-first.y)<1&&Math.abs(link.height-first.height)<1,'equal row heights: '+where);
      if(column)assert(link.x>layout.links[i-1].x,'column order: '+where);
      if(i>=layout.columns)assert(link.y>layout.links[i-layout.columns].y,'row order: '+where);
     }
     if(path!=='/')assert(layout.returnGap>=10,'return nav gap: '+where);
     if(path==='/products/xk-shop/m1/'){
      assert.equal(layout.cardPadding,width<=600?16:20);
      assert.equal(layout.titleMargin,0);
      assert.equal(layout.background,'rgb(16, 24, 39)');
     }
     if([390,1440].includes(width)&&['/','/products/','/products/xk-shop/m1/'].includes(path)){
      await page.screenshot({path:join(output,engine.name+'-'+width+'-'+(path==='/'?'home':path.split('/').filter(Boolean).at(-1))+'.png'),fullPage:true});
     }
    }
    await page.close();console.log('Catalog layout passed: '+engine.name+' '+width+'px');
   }
  }finally{await browser.close()}
 }
}finally{await preview.close()}
