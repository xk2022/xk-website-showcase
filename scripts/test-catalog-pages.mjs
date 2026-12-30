import assert from 'node:assert/strict';
import { readFile, mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { createPreviewServer } from './test-transport.mjs';
import { collections, writeCatalogPages } from './catalog-pages.mjs';

const fixture=JSON.parse(await readFile(new URL('../tests/fixtures/catalog.synthetic.json',import.meta.url),'utf8'));
const tmp=await mkdtemp(join(tmpdir(),'sc003-fixture-'));
let browser, live, synthetic;
try {
  const root=resolve(process.argv[2]||'dist');
  live=await createPreviewServer(root);
  const p=fixture.entries[0], m=p.milestones[0];
  Object.assign(p,{status:'approved-demo',publishedDemoRef:p.slug,screenshot:{path:'/'+p.slug+'/_showcase-preview.jpg',alt:'合成截圖',source:p.slug,rights:'synthetic-fixture'}});
  Object.assign(m,{status:'approved-demo',releaseDate:'2026-11-30',acceptanceSummary:'合成驗收',demoRefs:[p.slug],sourceReleaseRefs:[p.slug],screenshots:[p.screenshot]});
  Object.assign(fixture.entries[2], {collection:'products', brand:'Other'});
  fixture.entries[3].status='archived';
  const registry=[{slug:p.slug,indexable:false}];
  await mkdir(join(tmp,p.slug));
  await writeFile(join(tmp,p.slug,'index.html'),'<h1>合成 Demo</h1>');
  await writeFile(join(tmp,p.slug,'_showcase-preview.jpg'),Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jB1sAAAAASUVORK5CYII=','base64'));
  await writeFile(join(tmp,'index.html'),'<h1>合成首頁</h1>');
  await writeCatalogPages(tmp,fixture,registry,[],{fixture:true});
  synthetic=await createPreviewServer(tmp);
  browser=await chromium.launch();
  for(const width of [390,1440]){
    const page=await browser.newPage({viewport:{width,height:844}});
    await page.route('**/*',r=>[live.url,synthetic.url].includes(new URL(r.request().url()).origin)?r.continue():r.abort());
    const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow '+page.url());
    const production=JSON.parse(await readFile(new URL('../config/catalog.json',import.meta.url),'utf8'));
    const routes={products:'/products/',clients:'/clients/',templates:'/templates/',labs:'/labs/'};
    const visible=production.entries.filter(x=>x.visibility==='public');
    const links=Object.keys(routes).filter(key=>visible.some(x=>x.collection===key)).map(key=>routes[key]);
    const nav=page.locator('nav[aria-label="展示目的"]');
    const checkNav=async()=>{
      assert.equal(await nav.count(),1);
      assert.deepEqual(await nav.locator('a').evaluateAll(items=>items.map(a=>a.getAttribute('href'))),links);
    };
    const types=page.locator('#site-type');
    const checkTypes=async expected=>{
      assert.equal(await types.count(),1);
      assert.deepEqual(await types.locator('option').evaluateAll(items=>items.map(o=>o.value)),expected);
    };
    await page.goto(live.url+'/');
    for(const [key,path] of Object.entries(routes)){
      assert.equal(new URL(page.url()).pathname,'/');
      await checkNav();
      const rows=visible.filter(x=>x.collection===key);
      const link=nav.getByRole('link',{name:collections[key],exact:true});
      if(rows.length) await link.click();
      else {
        assert.equal(await link.count(),0);
        await page.goto(live.url+path);
        await page.getByText('目前沒有符合條件的公開案例，展示內容籌備中。',{exact:true}).waitFor();
      }
      assert.equal(new URL(page.url()).pathname,path);
      await page.getByRole('heading',{name:collections[key],exact:true}).waitFor();await fit();
      await checkNav();
      await checkTypes(['',...['LP','BRAND','CORP','APP','SHOP','AI'].filter(t=>rows.some(x=>x.siteType===t))]);
      assert.equal(await page.locator('[data-case]').count(),rows.length);
      await page.getByRole('link',{name:'返回展示中心'}).click();
    }
    for(const entry of production.entries.filter(e=>e.visibility==='public'&&e.publishedDemoRef)){
      await page.goto(live.url+'/'+entry.collection+'/');
      await page.getByLabel('網站種類').selectOption(entry.siteType);
      const card=page.getByRole('link',{name:entry.title,exact:true});await card.focus();await page.keyboard.press('Enter');
      await page.getByRole('heading',{name:entry.title,exact:true}).waitFor();await fit();
      assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex,nofollow');
      const href=await page.getByRole('link',{name:'查看展示 Demo'}).getAttribute('href');assert.equal(href,'/'+entry.publishedDemoRef+'/');
      assert((await page.request.get(live.url+href)).ok());
      await page.getByRole('link',{name:'返回展示中心'}).click();assert.equal(new URL(page.url()).pathname,'/');
    }
    const stageLedger=JSON.parse(await readFile(new URL('../config/stage-releases.json',import.meta.url),'utf8'));
    const approved=stageLedger.releases.filter(r=>r.milestone==='m1'&&r.status==='approved').sort((a,b)=>b.revision-a.revision)[0];
    await page.goto(live.url+'/products/xk-shop/');
    for(const stage of ['m1','m2','m3','latest']){
      await page.locator('a[href="/products/xk-shop/'+stage+'/"]').click();
      if(stage==='m1'){
        const frame=page.frameLocator('#little-me-m1 iframe');
        await frame.locator('#collection a').first().click();
        await frame.getByRole('heading',{name:'奶油羅紋針織衫'}).waitFor();
        await frame.getByRole('button',{name:'灰杏'}).click();
        assert(await frame.getByRole('button',{name:'M · 售完'}).isDisabled());
        await page.getByRole('button',{name:'店主後台',exact:true}).click();
        await frame.getByRole('button',{name:'新增商品',exact:true}).first().click();
        await frame.getByRole('dialog',{name:'建立一件新商品'}).waitFor();
        await frame.getByLabel('款名 *',{exact:true}).fill('M1 示範');
        assert.equal(new URL(await page.getByRole('link',{name:'另開後台'}).getAttribute('href'),live.url).pathname,approved?'/'+approved.roles[1].slug+'/':'/little-me-owner-demo/');
        await fit();
      }
      await fit();assert(!await page.getByRole('link',{name:'查看展示 Demo'}).count());
      await page.getByRole('link',{name:'返回 XK SHOP 產品頁'}).click();
    }
    await page.goto(synthetic.url+'/products/?type=BRAND');
    assert.equal(new URL(page.url()).pathname,'/products/');
    await checkTypes(['','LP','APP']);
    assert.equal(await types.inputValue(),'');
    assert.equal(await page.locator('[data-case]:visible').count(),2);
    await page.getByLabel('品牌').selectOption('Synthetic');
    await types.selectOption('LP');
    await page.getByText('目前沒有符合條件的公開案例，展示內容籌備中。',{exact:true}).waitFor();
    assert.equal(await page.locator('[data-case]:visible').count(),0);
    await page.getByRole('button',{name:'清除篩選'}).click();
    assert.equal(await types.inputValue(),'');
    assert.equal(await page.getByLabel('品牌').inputValue(),'');
    assert.equal(await page.locator('[data-case]:visible').count(),2);
    await page.getByLabel('品牌').selectOption('Synthetic');
    await page.getByRole('link',{name:p.title}).focus();await page.keyboard.press('Enter');
    await page.getByRole('heading',{name:p.title,exact:true}).waitFor();await fit();
    assert.equal(await page.getByAltText('合成截圖').count(),2);
    await page.getByAltText('合成截圖').first().scrollIntoViewIfNeeded();
    assert(await page.getByAltText('合成截圖').first().evaluate(async img=>{await img.decode();return img.naturalWidth>0}));
    await page.getByText('最新已核准階段',{exact:false}).waitFor();
    await page.getByRole('link',{name:'查看展示 Demo'}).first().click();await page.getByRole('heading',{name:'合成 Demo'}).waitFor();
    await page.goto(synthetic.url+'/clients/fixture-clients/');
    await page.getByRole('heading',{name:'匿名案例'}).waitFor();await fit();
    assert.equal(await page.getByRole('link',{name:'查看展示 Demo'}).count(),0);
    await page.goto(synthetic.url+'/labs/fixture-labs/');
    await page.getByText('歷史封存',{exact:false}).waitFor();await fit();
    await page.close();
    console.log('SC-003 Chromium passed at '+width+'px');
  }
} finally {await browser?.close();await live?.close();await synthetic?.close();await rm(tmp,{recursive:true,force:true});}
