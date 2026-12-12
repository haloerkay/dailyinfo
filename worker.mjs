const sources=[
[2,'OpenAI','https://openai.com/news/rss.xml'],
[2,'Google AI','https://blog.google/technology/ai/rss/'],
[3,'联合国新闻','https://news.un.org/feed/subscribe/zh/news/all/rss.xml'],
[4,'中国政府网','https://www.gov.cn/zhengce/zuixin/ZUIXINZHENGCE.json'],
[5,'美联储','https://www.federalreserve.gov/feeds/press_all.xml'],
[6,'CoinDesk','https://www.coindesk.com/arc/outboundfeeds/rss/'],
[8,'arXiv','https://rss.arxiv.org/rss/cs.AI'],
[13,'Hacker News','https://hnrss.org/frontpage?points=100']]
const clean=x=>x.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim()
async function get(url){
 const headers={'User-Agent':'DailyInfo/1.0'}
 if(url.startsWith('https://api.github.com/')&&globalThis.process?.env?.GH_READ)headers.Authorization='Bearer '+globalThis.process.env.GH_READ
 const r=await fetch(url,{headers,redirect:headers.Authorization?'error':'follow',signal:AbortSignal.timeout(9000)})
 if(!r.ok)throw Error('source')
 return r
}
export function parse(xml,[k,name]){
 let items=[]
 for(const m of xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)){
  const body=m[2],tag=t=>clean(body.match(new RegExp('<'+t+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+t+'>','i'))?.[1]||'')
  let link=tag('link')||body.match(/<link[^>]*href="([^"]+)"/)?.[1],title=tag('title')
  let at=Date.parse(tag('pubDate')||tag('published')||tag('updated')||tag('dc:date'))
  if(!title||!/^https:\/\//i.test(link)||!at||at>Date.now()+3600000||Date.now()-at>7*86400000)continue
  items.push({k,name,link,title:title.slice(0,200),at})
  if(items.length===12)break
 }
 return items
}
export async function collect(){
 let now=Date.now(),status={},market=[],repos=[]
 let jobs=sources.map(async s=>{
 const res=await get(s[2])
 if(s[0]===4){
 const rows=(await res.json()).slice(0,10).map(r=>({k:4,name:s[1],link:r.URL,title:r.TITLE,at:Date.parse(r.DOCRELPUBTIME+'T00:00:00+08:00')})).filter(a=>a.at&&a.at<=now&&a.link.startsWith('https://www.gov.cn/'))
 status[s[1]]=rows.length?'截至 '+new Date(rows[0].at+28800000).toISOString().slice(0,10):'暂无条目'
 return rows
 }
 let a=parse(await res.text(),s);status[s[1]]=a.length?'已获取':'近一周无可用条目';return a})
 jobs.push((async()=>{
 let json=await(await get('https://api.github.com/search/repositories?q=created:>'+new Date(now-7*86400000).toISOString().slice(0,10)+'&sort=stars&order=desc&per_page=10')).json()
 repos=json.items.map(r=>({repo:r.full_name,count:r.stargazers_count,lang:r.language,link:r.html_url,license:r.license?.spdx_id,update:r.pushed_at}))
 status.GitHub='已获取'
 return repos.map((r,i)=>({k:7,name:'GitHub',link:r.link,title:r.repo,desc:[r.lang,r.count+' ★',r.license,json.items[i].description?.slice(0,160)].filter(Boolean).join(' · '),at:Date.parse(json.items[i].created_at)}))
 })())
 jobs.push((async()=>{
 let data=(await(await get('https://www.okx.com/api/v5/market/tickers?instType=SPOT')).json()).data
 market=data.filter(d=>['BTC-USDT','ETH-USDT','SOL-USDT'].includes(d.instId)&&+d.open24h>0).map(d=>[d.instId,+d.last,100*(d.last/d.open24h-1),+d.ts])
 status.OKX=market.length?'已获取':'暂无报价';return []
 })())
 const blocks=await Promise.allSettled(jobs)
 const all=blocks.flatMap((r,i)=>{if(r.status==='fulfilled')return r.value;status[sources[i]?.[1]||['GitHub','OKX'][i-sources.length]]='获取失败';return []})
 const seen=new Set(),topics=new Set()
 let articles=all.sort((a,b)=>b.at-a.at).filter(a=>{let key=a.title.toLowerCase().replace(/\s/g,'');if(seen.has(key))return false;seen.add(key);return true})
 for(const a of articles){a.priority=(now-a.at>7*86400000?-100:!topics.has(a.k)?50:0)+(/政策|条例|决议|重大|紧急|release|launch|rates|inflation|agent|retrieval/i.test(a.title)?12:0)+Math.max(0,24-(now-a.at)/3600000);topics.add(a.k)}
 return {now,articles:articles.sort((a,b)=>b.priority-a.priority),status,market,repos}
}
export default {async fetch(req,env,ctx){
 const url=new URL(req.url)
 if(req.method!=='GET')return new Response('',{status:405})
 if(url.pathname==='/feed'){
 try{
 const res=await get('https://raw.githubusercontent.com/haloerkay/dailyinfo/master/data/latest.json')
 const data=await res.json()
 if(data.articles?.length)return Response.json(data,{headers:{'Cache-Control':'public,max-age=180'}})
 }catch{}
 return Response.json({...INITIAL,fallback:true},{headers:{'Cache-Control':'no-store'}})
 }
 if(url.pathname==='/archive'){
 try{return Response.json(await (await get('https://raw.githubusercontent.com/haloerkay/dailyinfo/master/data/archive.json')).json(),{headers:{'Cache-Control':'public,max-age=300'}})}catch{return Response.json([])}
 }
 if(url.pathname==='/manifest.webmanifest')return Response.json({name:'DailyInfo 蓝简',short_name:'蓝简',start_url:'/',display:'standalone',theme_color:'#322653',icons:[{src:'/mark.svg',sizes:'any',type:'image/svg+xml'}]})
 if(url.pathname==='/mark.svg')return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="26" fill="#6849d4"/><path fill="white" d="M22 20H82L67 35H22ZM22 43H75L60 58H22ZM22 66H67L52 81H22Z"/></svg>',{headers:{'Content-Type':'image/svg+xml'}})
 if(url.pathname==='/sw.js')return new Response("self.addEventListener('install',e=>e.waitUntil(caches.open('bb1').then(c=>c.add('/'))));self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith(fetch(e.request).catch(()=>caches.match('/')))})",{headers:{'Content-Type':'application/javascript'}})
 return new Response(PAGE,{headers:{'Content-Type':'text/html;charset=utf-8','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}})
}}
