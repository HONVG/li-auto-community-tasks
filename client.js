import {SiteClock,activityPhase} from './activity-clock.mjs';
import {compareCompleted} from './progress-core.mjs';
(()=>{
if(!location.hash||location.hash==='#')history.replaceState({},'','#/');
const data=[...window.activitySeed],root=document.getElementById('lx-side'),q=s=>root.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const safe=(s,allowed)=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&allowed.includes(u.hostname)?u.href:''}catch{return ''}};
const a=(v,label,hosts)=>{const u=safe(v,hosts);return u?'<a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>':''};
const date=s=>s.length===5?'2026-'+s.replace('/','-'):s;
const clock=new SiteClock();let currentDay=clock.today();root.dataset.today=currentDay;
let order='end',message='';
function target(){return location.hash.slice(1).match(/^\/activity\/([A-Za-z0-9_-]+)$/)?.[1]}
function go(path){if(location.hash!=='#'+path)history.pushState({},'','#'+path);render();if(path!=='/')window.scrollTo(0,0);}
function details(r){
 const duration=r.rule??[r.ota&&'OTA '+r.ota,r.seconds&&'视频 ≥'+r.seconds+' 秒',r.graphics&&'图文 ≥'+r.graphics[0]+' 张＋'+r.graphics[1]+' 字',r.limited&&'仅限公告指定车辆，参加前请查看原公告'].filter(Boolean).join('；');
 const topics=(r.topics?.length?r.topics:[r.name,'全家人的理想座驾']).map(t=>'#'+t).join('　');
 const platform=r.platforms?.length?r.platforms.join('、'):r.communityFourth?'小红书、抖音、视频号、理想社区':r.stack?'小红书、抖音、视频号、微博、理想社区':'小红书、抖音、视频号、微博';
 const reg=r.reg?.startsWith('https://')?r.reg:r.reg?'https://lx.jinshuju.com/f/'+r.reg:'';
 const ideas=r.sections?.length?r.sections.map(([t,v])=>'<h4>'+esc(t)+'</h4><p>'+esc(v)+'</p>').join(''):r.evidence?.length?'<ul>'+r.evidence.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul><p>查看原公告了解各方向的完整说明。</p>':'<p>具体创作方向见原公告。</p>';
 const special={'2667039':'使用前登录车机高德账号，并开启理想同学的专家模式。','2656308':'理想社区话题入口显示「我的电池体验报告」；站外按规则使用「我的电池体检报告」。'}[r.id];
 const tiers=[r.one&&'单平台 '+r.one+' 积分',r.four&&'四平台 '+r.four+' 积分'].filter(Boolean).join('；');
 const rewardNote=r.stack?'三个赛道可分别参加并累加，同一赛道两个档位不相加。':'单平台和四平台为不同档位，不相加。';
 const extra=r.extra?.length?'<p class="points">万阅额外奖励：'+r.extra.map(n=>esc(n)+' 积分').join('、')+'</p><p>'+esc(r.extraRule??'以原公告具体门槛为准')+'</p>':'';
 const reward=r.rewardDescription?'<p>'+esc(r.rewardDescription)+'</p>':'<p>'+esc(r.stack?'每个赛道：':'')+esc(tiers)+'</p><p>'+esc(rewardNote)+'</p>'+extra;
 const phase=activityPhase(r,currentDay),phaseTag=phase==='expired'?'<span class="activity-phase expired">已截止</span>':phase==='upcoming'?'<span class="activity-phase upcoming">未开始</span>':'';
 const notes=(r.notes??[]).filter(n=>r.id!=='2667039'||!['同一用户不可重复获奖','要求本人原创','请在不影响驾驶安全'].some(text=>n.includes(text))).map(n=>'<li>'+esc(n)+'</li>').join('');
 return '<div class="summary"><div class="eyebrow hero-note">有奖话题 / 活动详情</div><h2>'+esc(r.name)+'</h2>'+phaseTag+'<span class="meta">活动时间 · '+esc(date(r.from))+' 至 '+esc(date(r.end))+'　·　</span>'+(r.cap?'<span class="points">最高 '+esc(r.cap)+' 积分</span>':r.rewardDescription?'<span class="points">实物或电卡奖励</span>':'')+'</div>'+
 '<section><h3>创作灵感</h3>'+ideas+'</section><section><h3>活动奖励</h3>'+reward+'</section>'+
 '<section><h3>活动要求</h3><p>'+esc(duration)+'</p><p><b>发布平台：</b>'+esc(platform)+'</p><p><b>关联话题：</b>'+esc(topics)+'</p>'+(special?'<p>'+esc(special)+'</p>':'')+(notes?'<ul>'+notes+'</ul>':'')+
 '</section><section><h3>'+(r.sourceKind==='registration'?'登记与活动规则':'登记与原公告')+'</h3><p>'+[a(reg,'站外作品登记',['lx.jinshuju.com','lx.jsjform.com']),a(r.topic,'理想社区话题',['li.auto']),a(r.url??'https://www.lixiang.com/community/detail/article/'+r.id+'.html',r.sourceKind==='registration'?'活动规则原页':'理想社区原公告',r.sourceKind==='registration'?['lx.jinshuju.com','lx.jsjform.com']:['www.lixiang.com'])].filter(Boolean).join('　')+'</p></section>';
}
const completed=id=>['done','received'].includes(window.ownerProgressSeed.tasks[id]?.status);
// 广场已显示但尚未取得公告的活动，不参与积分计算。
const previews=[
 {name:'2026年度最爱用的OTA功能',end:'2026-12-31',points:300},
 {name:'有理想一起造！',end:'2027-01-04',points:20}
];
const previewKey=s=>s.normalize('NFKC').replace(/^有奖话题\s*[|:]/,'').replace(/[!\s]/g,'').toLowerCase();
const knownNames=new Set(data.map(r=>previewKey(r.name)));
function showPreviews(){
 const pending=previews.filter(r=>currentDay<=r.end&&!knownNames.has(previewKey(r.name)));
 if(!pending.length)return;
 q('#lx-list').insertAdjacentHTML('beforeend','<section aria-label="广场新活动" style="margin:12px 8px;padding-top:12px;border-top:1px solid var(--line);line-height:1.55;font-size:14px"><strong>广场新活动 · 规则待核实</strong>'+
 pending.map(r=>'<div style="margin-top:10px">'+esc(r.name)+'<br><small>'+r.end+' 截止 · '+r.points+' 积分</small></div>').join('')+
 '<p class="meta">均支持图文或视频。积分按小程序展示，参与条件请查看微信「有理想的活动」。</p></section>');
}
function render(){
 const importing=location.hash==='#/import',mine=location.hash==='#/my',current=target();
 if(mine)order='done';else if(location.hash==='#/highest')order='cap';else if(!current)order='end';
 if(current&&completed(current))order='done';
 const doneMode=order==='done';root.dataset.completed=String(doneMode);
 const rr=data.filter(r=>completed(r.id)===doneMode&&(doneMode||activityPhase(r,currentDay)!=='expired')).sort((a,b)=>order==='done'?compareCompleted(a,b,window.ownerProgressSeed.tasks):(order==='cap'?(b.cap??0)-(a.cap??0):0)||date(a.end).localeCompare(date(b.end))||(b.cap??0)-(a.cap??0)||date(a.from).localeCompare(date(b.from))||a.id.localeCompare(b.id));
 const row=current?data.find(x=>x.id===current):rr[0];
 root.dataset.reading=String(Boolean(current));q('.shell').hidden=importing||mine;q('#lx-import').hidden=!importing;q('#lx-url-btn').hidden=importing;q('#lx-navigation').hidden=importing;q('#lx-earned').hidden=false;
 q('#lx-list').innerHTML=rr.map(r=>'<button class="activity" data-id="'+esc(r.id)+'" aria-pressed="'+String(r.id===row?.id)+'"><span>'+esc(r.name)+'</span><small>'+esc(order==='end'?date(r.end).slice(5)+'（'+(r.rewardDescription?'实物或电卡':r.cap==null?'积分待核对':r.cap+'分')+'）':r.rewardDescription?'实物或电卡':r.cap==null?'待核对':r.cap+' 分')+'</small></button>').join('');
 if(!doneMode)showPreviews();
 const expired=data.filter(r=>!completed(r.id)&&activityPhase(r,currentDay)==='expired').sort((a,b)=>b.end.localeCompare(a.end)||(b.cap??0)-(a.cap??0));
 q('#lx-expired').hidden=doneMode||!expired.length;
 q('#lx-expired-count').textContent=expired.length;
 q('#lx-expired-list').innerHTML=expired.map(r=>'<button class="activity expired-activity" data-id="'+esc(r.id)+'"><span>'+esc(r.name)+'</span><small>'+esc(r.end.slice(5))+' · 已截止</small></button>').join('');
 q('#lx-feedback').textContent=message;q('#lx-feedback').hidden=!message;
 q('#lx-article').innerHTML=row?details(row):current?'<p>未找到这项活动。</p>':'<p>暂无可参加的活动。</p>';
 for(const b of root.querySelectorAll('[data-sort]'))b.setAttribute('aria-pressed',String(b.dataset.sort===order));
 dispatchEvent(new Event('lx:render'));
}
root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.sort){order=b.dataset.sort;message='';go(order==='done'?'/my':order==='cap'?'/highest':'/');}
 if(b.dataset.id){message='';go('/activity/'+b.dataset.id);}
 if(b.id==='lx-url-btn'){go('/import');q('#lx-input').focus();}
 if(b.id==='lx-cancel'||b.id==='lx-back'){message='';go(order==='done'?'/my':order==='cap'?'/highest':'/');}
});
addEventListener('popstate',()=>{message='';render();});
addEventListener('hashchange',render);
q('#lx-url-form').addEventListener('submit',async e=>{
 e.preventDefault();
 const status=q('#lx-status'),input=q('#lx-input');
 let u,m;
 try{u=new URL(input.value.trim());m=u.pathname.match(/^\/(?:app\/)?community\/detail\/article\/(\d{5,18})\.html$/);
 if(u.origin!=='https://www.lixiang.com'||u.username||u.password||!m)throw Error();}
 catch{status.textContent='请输入理想官网的活动文章链接。';return;}
 const existing=data.find(r=>r.id===m[1]);
 if(existing){message='此活动已收录。';status.textContent='';go('/activity/'+existing.id);return;}
 input.value=u.origin+u.pathname;
 try{await navigator.clipboard.writeText(input.value);status.textContent='链接已复制。请通过微信发给管理员审核，尚未提交或收录。';}
 catch{input.select();status.textContent='请手动复制链接，通过微信发给管理员审核。';}
});
async function loadVisitorCount(){
 const counter=q('#lx-visitor-count');
 if(!counter?.dataset.api)return;
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),5000);
 try{
  const response=await fetch(counter.dataset.api,{method:'POST',credentials:'omit',cache:'no-store',signal:controller.signal,referrerPolicy:'no-referrer'});
  if(!response.ok)return;
  const {total}=await response.json();
  if(!Number.isSafeInteger(total)||total<0)return;
  counter.querySelector('[data-total]').textContent=new Intl.NumberFormat('zh-CN').format(total);
  counter.hidden=false;
 }catch{
  // Keep the activity page usable while the counter is unavailable.
 }finally{
  clearTimeout(timeout);
 }
}
function refreshClock(){
 const day=clock.today();
 if(day!==currentDay){currentDay=day;root.dataset.today=day;render();}
}
async function syncClock(){await clock.sync(new URL('./index.html',location.href).href);refreshClock();}
addEventListener('online',()=>void syncClock());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){refreshClock();void syncClock();}});
setInterval(()=>{if(document.visibilityState==='visible')refreshClock();},30000);
setInterval(()=>{if(document.visibilityState==='visible')void syncClock();},15*60*1000);
render();void syncClock();
void loadVisitorCount();
})();
