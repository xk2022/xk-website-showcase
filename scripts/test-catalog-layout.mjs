import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { chromium, webkit } from 'playwright';
import { createPreviewServer } from './test-transport.mjs';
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
      const nav=document.querySelector('.collection-nav');
      const links=[...nav.querySelectorAll('a')].map(a=>{const r=a.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}});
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
     assert.equal(layout.links.length,4);
     assert(layout.links.every(x=>x.height>=44&&Math.abs(x.width-layout.links[0].width)<=1),'equal touch targets: '+where);
     assert(Math.abs(layout.links[0].y-layout.links[1].y)<1,'first row: '+where);
     if(width<=600){assert(layout.links[2].y>layout.links[0].y);assert(Math.abs(layout.links[2].y-layout.links[3].y)<1);}
     else assert(layout.links.every(x=>Math.abs(x.y-layout.links[0].y)<1));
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
