import { isAvailable, isWithdrawn, publicEntry } from './withdrawn-showcases.mjs';
import { officialReturnNav } from './official-return.mjs';
import { mkdir, writeFile, access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { validateStageReleases, approvedStage, latestStage } from './stage-releases.mjs';
import { validateCatalog } from './catalog.mjs';
import { escape, origin } from './static-export.mjs';

export const collections = Object.freeze({products:'自主產品',clients:'客戶案例',templates:'設計模板',labs:'技術實驗'});
const types = ['LP','BRAND','CORP','APP','SHOP','AI'];
const labels = {'planned':'規劃中','in-development':'開發中','approved-demo':'已核准展示','released':'已發布展示','archived':'歷史封存'};
const ready = e => ['approved-demo','released'].includes(e.status) && e.visibility==='public';
const route = e => '/'+e.collection+'/'+e.slug+'/';
const e = escape;
const list = (items=[]) => items.length ? '<ul>'+items.map(x=>'<li>'+e(x)+'</li>').join('')+'</ul>' : '<p>尚未提供公開摘要。</p>';
const block = (title,text) => '<section><h2>'+e(title)+'</h2><p>'+e(text || '尚未提供公開摘要。')+'</p></section>';
const shot = s => s ? '<img loading="lazy" src="'+e(s.path)+'" alt="'+e(s.alt)+'" width="960" height="540">' : '';
const link = (ref,label='查看展示 Demo') => '<a class="button" href="/'+e(ref)+'/">'+e(label)+'</a> <a href="/demo-return/'+e(ref)+'/">展示與返回入口</a>';
export function collectionNav(entries = []) {
  const links = Object.entries(collections)
    .filter(([key]) => entries.some(x => publicEntry(x) && x.collection === key))
    .map(([key, label]) => '<a href="/'+key+'/">'+label+'</a>');
  return '<nav aria-label="展示目的" class="collection-nav">'+links.join('')+'</nav>';
}
export const sharedStyle = await readFile(new URL('../src/showcase-shared.css',import.meta.url),'utf8');
const style=sharedStyle+'\n'+await readFile(new URL('../src/catalog.css',import.meta.url),'utf8');
const collectionIcons = `<link rel="icon" type="image/svg+xml" href="/_brand/v2/icon.svg">
<link rel="icon" type="image/x-icon" href="/_brand/v2/favicon.ico">
<link rel="apple-touch-icon" href="/_brand/v2/apple-icon.png">`;
function page(title,path,body,icons='',navEntries){
  return '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+e(title)+'｜XK SYSTEM Showcase</title><meta name="robots" content="noindex,nofollow"><link rel="canonical" href="'+origin+e(path)+'">'+icons+'<style>'+style+'</style></head><body><main><nav class="return-nav" aria-label="返回導航"><a href="/">返回展示中心</a></nav>'+collectionNav(navEntries)+body+'</main><footer>'+officialReturnNav()+'</footer></body></html>';
}
const unavailable = '<p>目前未提供可操作的展示。</p>';
const filterScript = '<script>(()=>{const t=document.querySelector("#site-type"),b=document.querySelector("#brand-filter"),rows=[...document.querySelectorAll("[data-case]")],empty=document.querySelector("#empty-filter");function apply(update){let n=0;for(const r of rows){r.hidden=!!((t.value&&r.dataset.type!==t.value)||(b.value&&r.dataset.brand!==b.value));if(!r.hidden)n++}empty.hidden=n>0;document.querySelector("#result-count").textContent=n+" 件";if(update){const u=new URL(location.href);for(const [k,v] of [["type",t.value],["brand",b.value]]){if(v)u.searchParams.set(k,v);else u.searchParams.delete(k)}history.replaceState(null,"",u)}}const q=new URLSearchParams(location.search);for(const [el,k] of [[t,"type"],[b,"brand"]]){const v=q.get(k);if([...el.options].some(o=>o.value===v))el.value=v}t.addEventListener("change",()=>apply(true));b.addEventListener("change",()=>apply(true));document.querySelector("#reset-filter").addEventListener("click",()=>{t.value="";b.value="";apply(true)});apply(false)})()</script>';
function listing(key,publicEntries,eligible){
  const entries = publicEntries.filter(x => x.collection === key);
  const visibleTypes = types.filter(type => entries.some(x => x.siteType === type));
  const option=(value,label=value)=>'<option value="'+e(value)+'">'+e(label)+'</option>';
  const cards=entries.map(x=>'<article class="card" data-case data-type="'+e(x.siteType)+'" data-brand="'+e(x.brand)+'">'+shot(x.screenshot)+'<p class="badge">'+e(x.siteType)+' · '+e(labels[x.status])+'</p><h2><a href="'+route(x)+'">'+e(x.title)+'</a></h2><p>'+e(x.summary)+'</p></article>').join('');
  return page(collections[key],'/'+key+'/','<header><h1>'+collections[key]+'</h1><p>依網站種類與品牌探索已核准公開的展示內容。</p></header><div class="controls"><label>網站種類<select id="site-type">'+option('','全部種類')+visibleTypes.map(x=>option(x)).join('')+'</select></label><label>品牌<select id="brand-filter">'+option('','全部品牌')+eligible.map(x=>option(x)).join('')+'</select></label><button id="reset-filter" type="button">清除篩選</button><p id="result-count" role="status">'+entries.length+' 件</p></div><p id="empty-filter" '+(entries.length?'hidden':'')+'>目前沒有符合條件的公開案例，展示內容籌備中。</p><div class="grid">'+cards+'</div>'+filterScript,collectionIcons,publicEntries);
}
function detail(x,registry,entries,manifest){
  const p=x.presentation||{};
  const v=ref=>manifest.find(m=>m.slug===ref)?.sha || registry.find(m=>m.slug===ref)?.ref || '';
  const approved=ready(x);
  const caseLabel=x.collection==='clients'?(p.caseKind==='delivered'?'已交付案例（公開摘要）':'概念提案／需求探索，非正式委託聲明'):'產品／技術展示，非正式營運承諾';
  const publicMilestones=x.milestones.filter(m=>m.visibility==='public');
  const latest=publicMilestones.filter(ready).sort((a,b)=>b.releaseDate.localeCompare(a.releaseDate))[0];
  const timeline=publicMilestones.map(m=>{const meta=m.demoPresentation||{};return '<li><h3>'+(x.id==='xk-shop'?'<a href="'+route(x)+m.id+'/">'+e(m.label)+'</a>':e(m.label))+' · '+e(labels[m.status])+(m===latest?' · 最新已核准階段':'')+'</h3><p>'+e(m.goal)+'</p>'+list(m.scope)+'<p>'+e(m.publicSummary)+'</p>'+ (ready(m)?'<p>發布日：'+e(m.releaseDate)+'｜版本：'+e(meta.versionLabel||'依目前核准發布參照')+'</p><p>驗收摘要：'+e(m.acceptanceSummary)+'</p>'+m.demoRefs.filter(ref => !isWithdrawn(ref)).map(ref=>'<p>目前來源版本：'+e(v(ref)||'未提供')+'</p>'+link(ref)).join('')+m.screenshots.filter(image => !isWithdrawn(image.source)).map(shot).join(''):'<p>尚無可公開操作的階段版本。</p>')+'<h4>限制</h4>'+list([...m.limitations,...(meta.limitations||[])])+'<h4>支援角色</h4>'+list(meta.roles||[])+'</li>'}).join('');
  const related=x.relatedIds.map(id=>entries.find(r=>r.id===id)).filter(Boolean).map(r=>'<li><a href="'+route(r)+'">'+e(r.title)+'</a></li>').join('');
  return page(x.title,route(x),'<p><a href="/'+x.collection+'/">返回'+collections[x.collection]+'</a></p><header><p class="badge">'+e(x.siteType)+' · '+e(labels[x.status])+'</p><h1>'+e(x.title)+'</h1><p>'+e(caseLabel)+'</p><p>'+e(x.summary)+'</p>'+ (approved?link(x.publishedDemoRef):'<p>尚無已核准 Demo。</p>')+shot(x.screenshot)+'</header>'+block('產品定位',x.summary)+block('目標使用者',x.audience)+block(x.collection==='clients'?'客戶需求摘要與痛點':'痛點',x.problem)+block('解決方案',p.solution||x.value)+block('展示價值／開發成果',x.value)+'<section><h2>核心功能</h2>'+list(p.features)+'</section>'+block('架構摘要',p.architecture)+'<section><h2>設計決策</h2>'+list(p.decisions)+'</section><section><h2>開發歷程與驗收摘要</h2><p>以核准發布紀錄為準，封存或規劃階段不提供未核准連結。</p>'+(timeline?'<ol class="timeline">'+timeline+'</ol>':'<p>里程碑籌備中。</p>')+(x.id==='xk-shop'?'<p><a href="'+route(x)+'latest/">最新核准版本</a></p>':'')+'</section><section><h2>Demo 與正式系統差異</h2><p>展示僅使用合成資料，不連線正式營運、金流或真實客戶服務。</p>'+ (approved?'<p>目前來源版本：'+e(v(x.publishedDemoRef)||'未提供')+'</p>':'')+'<h3>支援角色</h3>'+list(p.roles)+'<h3>操作限制</h3>'+list(p.limitations)+'</section><section><h2>後續規劃</h2>'+list(p.nextSteps)+'</section>'+(related?'<section><h2>相關案例</h2><ul>'+related+'</ul></section>':'')+'<section><h2>洽詢</h2><a class="button" href="https://www.xplorekaleidoscope.com/">前往 XK SYSTEM 官方網站</a></section>','',entries);
}
export function renderCatalog(catalog,registry,manifest=[],options={}){
  validateCatalog(catalog,registry,options);
  const stageLedger=options.stageLedger||{schemaVersion:1,releases:[],latest:null};
  validateStageReleases(stageLedger,registry);
  for(const s of registry)if(Object.hasOwn(collections,s.slug))throw new Error('Collection route conflicts with registry: '+s.slug);
  for (const x of catalog.entries) {
    if (x.id !== 'xk-shop' || x.visibility !== 'public') continue;
    if(x.collection!=='products'||x.slug!=='xk-shop'||x.status!=='in-development'||x.publishedDemoRef!==null||x.indexPolicy!=='noindex')throw new Error('XK SHOP release promotion requires SC-007 implementation');
  }
  const entries = catalog.entries.filter(publicEntry).map(entry => {
    if (entry.id !== 'xk-shop') return entry;
    const releases = approvedStage(stageLedger, 'm1');
    if (releases.some(r => r.roles.some(isAvailable))) return entry;
    // The original M1 summary and roadmap advertise the withdrawn r1 demos.
    return {
      ...entry,
      presentation: {...entry.presentation,
        nextSteps: entry.presentation?.nextSteps?.filter(step => !step.includes('M1 r1'))},
      milestones: entry.milestones.map(m => m.id !== 'm1' ? m : {
        ...m, publicSummary: '目前未提供可操作的展示。',
        limitations: m.limitations.filter(text => !text.includes('固定 r1')),
      }),
    };
  });
  const counts=new Map();for(const x of entries)if(x.brand!=='匿名')counts.set(x.brand,(counts.get(x.brand)||0)+1);
  const eligible=[...counts].filter(([,n])=>n>=2).map(([b])=>b).sort();
  const pages=new Map();
  for(const key of Object.keys(collections))pages.set(key+'/index.html',listing(key,entries,eligible));
  for(const x of entries){
    pages.set(route(x).slice(1)+'index.html',detail(x,registry,entries,manifest));
    if(x.id!=='xk-shop')continue;
    const visible=x.milestones.filter(m=>m.visibility==='public');
    if(visible.length!==3||visible.map(m=>m.id).join(',')!=='m1,m2,m3'||visible.some(m=>!['planned','in-development'].includes(m.status)))throw new Error('XK SHOP pilot requires three unapproved planning stages');
    const back='<p><a href="'+route(x)+'">返回 XK SHOP 產品頁</a></p>';
    const versionLinks=r=>!r.roles.some(isAvailable)?unavailable:'<section><h2>'+e(r.milestone.toUpperCase())+' · r'+r.revision+'</h2><p>已核准固定展示版本，只使用合成資料，角色間未必同步。</p>'+r.roles.filter(isAvailable).map(v=>'<p>'+link(v.slug,v.role==='shop'?'顧客端 Demo':'店主端 Demo')+'</p>'+list(v.limitations)).join('')+'</section>';
    for(const m of visible){
      const releases = approvedStage(stageLedger,m.id).filter(r => r.roles.some(isAvailable));
      const selected = releases[0];
      const path=route(x)+m.id+'/';
      pages.set(path.slice(1)+'index.html',page(m.label,path,back+'<h1>'+e(m.label)+'</h1><p class="badge">'+e(selected?'已核准展示':labels[m.status])+'</p><p>'+e(m.publicSummary)+'</p>'+block('階段目標',m.goal)+'<section><h2>雙角色操作與驗收規格</h2>'+list(m.scope)+'</section><section><h2>操作限制</h2>'+list(m.limitations)+'</section>'+(selected?releases.map(versionLinks).join(''):m.id==='m1'?'':'<p>顧客端與店主端 Demo 待固定版本核准及公開驗收；目前不提供操作連結。</p>'),'',entries));
    }
    const latest=route(x)+'latest/';
    pages.set(latest.slice(1)+'index.html',page('XK SHOP｜最新核准版本',latest,back+'<h1>最新核准版本</h1>'+(latestStage(stageLedger)?versionLinks(latestStage(stageLedger)):'<p>待發布：尚無通過雙端驗收與版本發布核准的里程碑。</p><p>既有獨立展示不代表階段驗收完成。</p>'),'',entries));
  }
  return pages;
}
export async function writeCatalogPages(root,catalog,registry,manifest,options){
  const pages=renderCatalog(catalog,registry,manifest,options);
  for(const [path,html] of pages){
    const target=join(root,path);
    try{await access(target);throw new Error('Catalog output already exists: '+path)}catch(error){if(error.code!=='ENOENT')throw error}
    await mkdir(join(target,'..'),{recursive:true});
    await writeFile(target,html);
  }
  return pages;
}
