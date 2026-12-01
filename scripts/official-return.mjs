export const officialReturns=Object.freeze([
 ['品牌入口','https://www.xplorekaleidoscope.com/'],
 ['了解解決方案','https://www.xplorekaleidoscope.com/solutions/'],
 ['方案試算','https://www.xplorekaleidoscope.com/quotation/'],
 ['聯絡我們','https://www.xplorekaleidoscope.com/contact/']
].map(Object.freeze));
export function officialReturnNav(){
 return '<nav aria-label="返回官方網站" class="official-return"><p>前往 XK SYSTEM 官方網站（外站）</p><ul>'+officialReturns.map(([label,url])=>'<li><a rel="noreferrer" href="'+url+'">'+label+'</a></li>').join('')+'</ul></nav>';
}
