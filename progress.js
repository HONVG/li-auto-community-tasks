import {cleanTask,points,payout,totals,compareCompleted} from './progress-core.mjs';
const root=document.getElementById('lx-side'),panel=document.getElementById('lx-personal'),rows=window.activitySeed,rules=window.payoutSeed,calendar=window.workdaySeed,progress=window.ownerProgressSeed;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function taskPoints(r){
 const t=cleanTask(progress.tasks[r.id],r);if(!['done','received'].includes(t.status))return '';
 return '<p class="task-points"><span>'+(t.status==='received'?'已到账积分':'预计积分')+'</span><strong>'+esc(t.status==='received'?t.receivedPoints??points(r,t):points(r,t))+'</strong><span>分</span></p>';
}
function officialLink(value,label,hosts){
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port||!hosts.includes(u.hostname))return '';return '<a href="'+esc(u.href)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>';}catch{return '';}
}
function taskDetails(r){
 const t=cleanTask(progress.tasks[r.id],r),p=payout(r,t,rules,calendar);
 const links=[officialLink(r.reg,'站外作品登记',['lx.jinshuju.com','lx.jsjform.com']),officialLink(r.topic,'理想社区话题',['li.auto']),officialLink(r.url,r.sourceKind==='registration'?'活动规则原页':'理想社区原公告',r.sourceKind==='registration'?['lx.jinshuju.com','lx.jsjform.com']:['www.lixiang.com'])].filter(Boolean).join('');
 return '<div class="task-summary"><div class="task-registration"><h4>登记与原公告</h4><div class="task-source-links">'+links+'</div></div><div class="task-deadline"><b>预计最晚发放：'+esc(p.label)+'</b></div></div>';
}
function completionControl(r){
 const t=cleanTask(progress.tasks[r.id],r);
 if(['done','received'].includes(t.status))return '<button class="completion-button" type="button" disabled>已完成</button>';
 const choices=r.one==null&&r.four==null?'':Array.from({length:r.tracks??1},(_,i)=>'<label>'+(r.tracks>1?'赛道 '+(i+1)+' · ':'')+'参与档位<select name="tier'+i+'"'+(r.tracks>1?'':' required')+'><option value="">'+(r.tracks>1?'未参加此赛道':'请选择')+'</option>'+['one','four'].filter(k=>r[k]!=null).map(k=>'<option value="'+k+'"'+(k===(progress.defaults?.tier??'four')?' selected':'')+'>'+(k==='four'?'四平台':'单平台')+' · '+r[k]+'积分</option>').join('')+'</select></label>').join('');
 return '<button class="completion-button" type="button" data-complete-toggle="'+esc(r.id)+'" aria-expanded="false">已完成</button><form class="completion-request" data-complete-form="'+esc(r.id)+'" hidden>'+choices+(r.extra?.length?'<label class="completion-bonus"><input type="checkbox" name="bonus">已满足额外奖励条件</label><p class="meta">'+esc(r.extraRule)+'</p>':'')+'<button type="submit">生成更新请求</button><p class="completion-status" role="status"></p><textarea aria-label="完成更新请求" readonly hidden></textarea></form>';
}
function render(){
 const mine=location.hash==='#/my';panel.hidden=!mine;
 for(const old of root.querySelectorAll('.personal-inline'))old.remove();
 for(const button of root.querySelectorAll('button.activity[data-id]')){button.querySelector('.completion-badge')?.remove();const status=progress.tasks[button.dataset.id]?.status;if(['done','received'].includes(status)){const tag=document.createElement('small');tag.className='completion-badge';tag.textContent=status==='received'?'已到账':'已完成';button.querySelector('span')?.append(tag);}}
 const s=totals(rows,progress.tasks,rules,calendar),visible=rows.filter(r=>['done','received'].includes(progress.tasks[r.id]?.status)).sort((a,b)=>compareCompleted(a,b,progress.tasks));
 document.getElementById('lx-earned').innerHTML='<span>已完成任务积分</span><div class="earned-number"><strong>'+esc(s.pending+s.received)+'</strong><span>分</span></div>';
 panel.innerHTML='<div class="personal-task-list">'+visible.map(r=>'<section class="personal-task"><h3><a href="#/activity/'+esc(r.id)+'">'+esc(r.name)+'</a></h3>'+taskPoints(r)+'<p class="meta">活动截止 '+esc(r.end)+'</p>'+taskDetails(r)+'</section>').join('')+(visible.length?'':'<p>还没有已完成活动。</p>')+'</div>';
 if(!mine){const id=location.hash.match(/^#\/activity\/([\w-]+)$/)?.[1]??root.querySelector('button.activity[aria-pressed="true"]')?.dataset.id,r=rows.find(x=>x.id===id);if(r)root.querySelector('#lx-article')?.insertAdjacentHTML('beforeend','<section class="personal-inline">'+completionControl(r)+'</section>');}
}
addEventListener('lx:render',render);render();

root.addEventListener('click',e=>{const b=e.target.closest('[data-complete-toggle]');if(!b)return;const form=root.querySelector('form[data-complete-form="'+b.dataset.completeToggle+'"]');form.hidden=!form.hidden;b.setAttribute('aria-expanded',String(!form.hidden));if(!form.hidden)form.querySelector('select,button')?.focus();});
root.addEventListener('submit',async e=>{
 const f=e.target.closest('form[data-complete-form]');if(!f)return;e.preventDefault();
 const r=rows.find(x=>x.id===f.dataset.completeForm),v=new FormData(f),tiers=Array.from({length:r.tracks??1},(_,i)=>v.get('tier'+i)??''),status=f.querySelector('.completion-status');
 if((r.one!=null||r.four!=null)&&!tiers.some(Boolean)){status.textContent='请先选择实际参与档位。';return;}
 const t=cleanTask({status:'done',tiers,bonus:v.get('bonus')==='on'},r);
 const tierText=tiers.map((k,i)=>k?(tiers.length>1?'赛道'+(i+1)+'：':'')+(k==='four'?'四平台':'单平台'):'').filter(Boolean).join('；');
 const text='请更新我的活动进度：'+r.name+'（'+r.id+'），已完成、待到账。'+(tierText?'参与档位：'+tierText+'。':'')+(t.bonus?'已满足额外奖励条件。':'')+(r.one==null&&r.four==null?'奖励为实物或电卡。':'预计积分：'+points(r,t)+'。');
 const output=f.querySelector('textarea');output.value=text;output.hidden=false;
 try{await navigator.clipboard.writeText(text);status.textContent='已复制，请粘贴到聊天中发给我更新。网站进度尚未变更。';}
 catch{status.textContent='请复制下方内容，发到聊天中更新。网站进度尚未变更。';output.select();}
});
