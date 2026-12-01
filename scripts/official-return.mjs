export const officialReturns=Object.freeze([
 ['品牌入口','https://www.xplorekaleidoscope.com/'],
 ['了解解決方案','https://www.xplorekaleidoscope.com/solutions/'],
 ['方案試算','https://www.xplorekaleidoscope.com/quotation/'],
 ['聯絡我們','https://www.xplorekaleidoscope.com/contact/']
].map(Object.freeze));
export function officialReturnNav(){
 return '<nav aria-label="返回官方網站" class="official-return"><p>前往 XK SYSTEM 官方網站（外站）</p><ul>'+officialReturns.map(([label,url])=>'<li><a rel="noreferrer" href="'+url+'">'+label+'</a></li>').join('')+'</ul></nav>';
}

export function demoReturnPage(slug,style='') {
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw new Error('Invalid demo slug');
 return '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>展示與返回入口｜XK SYSTEM</title><style>'+style+'\nbody{margin:0;background:var(--showcase-bg);color:var(--showcase-text);font:16px/1.65 system-ui}main,footer{max-width:960px;margin:auto;padding:24px}a{color:var(--showcase-accent)}a:focus-visible{outline:3px solid #60a5fa;outline-offset:3px}</style></head><body><main><h1>展示與返回入口</h1><p>開啟展示後，可使用瀏覽器返回本頁。展示不代表正式營運。</p><p><a href="/'+slug+'/">開啟展示 Demo</a></p><p><a href="/">返回展示中心</a></p></main><footer>'+officialReturnNav()+'</footer></body></html>';
}
