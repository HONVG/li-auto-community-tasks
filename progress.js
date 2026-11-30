import {states,cleanTask,points,payout,totals,formatCode} from './progress-core.mjs';
import {ProgressStore} from './progress-store.mjs';
const root=document.getElementById('lx-side'),panel=document.getElementById('lx-personal'),rows=window.activitySeed,rules=window.payoutSeed,calendar=window.workdaySeed;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
let store;try{store=new ProgressStore(rows,window.progressConfig);}catch{panel.innerHTML='<p>个人进度配置异常，请联系站点管理员。</p>';throw Error('Invalid progress configuration');}
let filter='all',notice='',acting=false,reveal=false;
const statusOptions=t=>Object.entries(states).map(([k,v])=>'<option value="'+k+'"'+(t.status===k?' selected':'')+'>'+v+'</option>').join('');
function taskForm(r){
 const t=cleanTask(store.profile.tasks[r.id],r),p=payout(r,t,rules,calendar),n=points(r,t);
 const tiers=t.tiers.map((k,i)=>'<label>'+(t.tiers.length>1?'赛道 '+(i+1)+' · ':'')+'实际参与档位<select name="tier'+i+'"><option value="">请选择</option>'+['one','four'].filter(key=>r[key]!=null).map(key=>'<option value="'+key+'"'+(k===key?' selected':'')+'>'+(key==='one'?'单平台':'四平台')+' · '+r[key]+'积分</option>').join('')+'</select></label>').join('');
 return '<form class="task-form" data-task="'+esc(r.id)+'"><label>完成状态<select name="status">'+statusOptions(t)+'</select></label>'+(['done','received'].includes(t.status)?(r.one!=null||r.four!=null?tiers:'<p class="meta">此活动为实物或电卡奖励，不计入积分。</p>')+(r.extra?.length?'<label class="bonus"><input type="checkbox" name="bonus"'+(t.bonus?' checked':'')+'> 我已满足万阅额外奖励条件</label><p class="meta">'+esc(r.extraRule)+'</p>':'')+(t.status==='received'?'<label>实际到账积分（可修改）<input name="receivedPoints" type="number" min="0" max="1000000" step="1" value="'+(t.receivedPoints??n)+'"></label>':''):'')+'<div class="task-deadline"><b>预计最晚发放：'+esc(p.label)+'</b><small>从活动结束日计算，审核期与发放期累计；工作日含法定调休。</small>'+(p.rule?'<details><summary>查看计算依据</summary><p>'+esc(p.rule)+'</p><p>本站日期为统一口径估算，实际到账以活动审核和发放为准。</p></details>':'')+'</div><button type="submit">保存进度</button></form>';
}
function backupUI(){return '<details class="text-backup"><summary>文本备份 / 恢复（适合微信）</summary><p class="meta">文本包含个人识别码，请私下保存。恢复会替换本机进度，请先备份。</p><textarea id="personal-backup-text" aria-label="备份文本" maxlength="100000" placeholder="在这里粘贴之前保存的备份文本"></textarea><div class="personal-actions">'+(store.profile?'<button type="button" data-personal="copy-backup">复制备份文本</button>':'')+'<button type="button" data-personal="restore-text">从文本恢复</button></div></details>';}
function render(){
 const mine=location.hash==='#/my';panel.hidden=!mine;
 for(const old of root.querySelectorAll('.personal-inline'))old.remove();
 if(!store.profile){panel.innerHTML='<div class="personal-head"><button data-personal="back">‹ 返回活动</button><h2>我的任务</h2><p>记录自己的完成进度、预计积分与发放日期。</p></div><div class="account-card"><h3>开通个人进度</h3><p>'+(store.config?'免费生成专属数字识别码，不需要填写姓名或手机号。在其他设备输入识别码，即可读取自己的进度。':'目前为免费本机版，进度保存在当前浏览器。换设备可导出、导入备份；云同步尚未开通，识别码暂不能直接跨设备找回记录。')+'</p><button class="primary" data-personal="create">生成我的识别码</button><details><summary>已有识别码？登录</summary><form id="personal-login"><label>40位数字识别码<input name="code" inputmode="numeric" autocomplete="off" type="password" required maxlength="60" placeholder="粘贴完整识别码"></label><button>登录</button></form></details><button data-personal="import">导入备份</button>'+backupUI()+'<p class="personal-notice" role="status">'+esc(notice||store.message)+'</p></div>';return;}
 const p=store.profile,s=totals(rows,p.tasks,rules,calendar),visible=rows.filter(r=>filter==='all'||(filter==='done'?['done','received'].includes(p.tasks[r.id]?.status):filter===(p.tasks[r.id]?.status??'todo'))).sort((a,b)=>a.end.localeCompare(b.end));
 panel.innerHTML='<div class="personal-head"><button data-personal="back">‹ 返回活动</button><span class="account-id">个人编号 LI-'+p.code.slice(-10)+'</span><h2>我的任务</h2><p>自己的进度，自己掌握。</p></div><div class="personal-stats">'+[['已完成活动',s.completed,'项'],['待到账积分',s.pending,'积分'],['已到账积分',s.received,'积分'],['下一笔预计最晚发放',s.next??'暂无日期','']].map(([label,n,unit])=>'<div><span>'+label+'</span><strong>'+n+'</strong><small>'+unit+'</small></div>').join('')+'</div><div class="account-card"><div class="personal-actions"><button data-personal="code">查看 / 复制识别码</button><button data-personal="export">导出备份</button><button data-personal="import">导入备份</button>'+(store.config?'<button data-personal="sync">同步进度</button>':'')+'<button data-personal="logout">退出此浏览器</button></div><p class="meta">'+(store.config?'识别码相当于登录密码，请自己保管。云端只保存匿名任务进度，访客之间不能查看对方记录。':'本机版 · 仅保存在当前浏览器，清理浏览器数据会丢失记录。请导出备份；识别码暂不能跨设备找回。')+'</p><p class="personal-notice" role="status">'+esc(notice||store.message)+'</p>'+(store.conflict?'<button data-personal="reload">备份后读取云端版本</button>':'')+'<div id="personal-code" hidden><p>个人识别码（请私下保存）</p><code>'+formatCode(p.code)+'</code><button data-personal="copy">复制识别码</button><button data-personal="hide-code">隐藏</button></div>'+backupUI()+'</div><p class="meta personal-explain">积分按所选档位估算，需满足活动资格、发帖与登记要求。单平台和四平台不相加；可叠加赛道分别选择，万阅奖励需自行确认。所有日期统一从活动结束日起累计工作日。</p><div class="personal-filters">'+[['all','全部'],['todo','未完成'],['done','已完成'],['skip','不参加']].map(([k,v])=>'<button data-filter="'+k+'" aria-pressed="'+(k===filter)+'">'+v+'</button>').join('')+'</div><div class="personal-task-list">'+visible.map(r=>'<section class="personal-task"><h3><a href="#/activity/'+esc(r.id)+'">'+esc(r.name)+'</a></h3><p class="meta">活动截止 '+esc(r.end)+'</p>'+taskForm(r)+'</section>').join('')+(visible.length?'':'<p>这里还没有活动。</p>')+'</div>';
 if(reveal)panel.querySelector('#personal-code').hidden=false;
 if(!mine){const id=location.hash.match(/^#\/activity\/([\w-]+)$/)?.[1]??root.querySelector('button.activity[aria-pressed="true"]')?.dataset.id,r=rows.find(x=>x.id===id);if(r)root.querySelector('#lx-article .summary')?.insertAdjacentHTML('afterend','<section class="personal-inline"><h3>我的完成进度</h3>'+taskForm(r)+'</section>');}
 for(const b of panel.querySelectorAll('button'))if(acting&&b.dataset.personal)b.disabled=true;
}
async function run(fn){if(acting)return;acting=true;notice='';render();try{await fn();}catch(e){notice=e.name==='AbortError'?'连接超时，请稍后重试':e.message;}finally{acting=false;render();}}
store.change=render;
root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.id==='lx-my-btn'){location.hash='/my';return;}
 if(b.dataset.filter){filter=b.dataset.filter;render();return;}
 const action=b.dataset.personal;if(!action)return;
 if(action==='back'){location.hash='/';return;}
 if(action==='code'||action==='hide-code'){reveal=action==='code';panel.querySelector('#personal-code').hidden=!reveal;return;}
 if(action==='copy'){void navigator.clipboard.writeText(formatCode(store.profile.code)).then(()=>{notice='识别码已复制，请私下保存';render();}).catch(()=>{const n=panel.querySelector('#personal-code code');const range=document.createRange();range.selectNodeContents(n);getSelection().removeAllRanges();getSelection().addRange(range);});return;}
 if(action==='copy-backup'){const p=store.snapshot(),field=panel.querySelector('#personal-backup-text');field.value=JSON.stringify({version:1,code:p.code,tasks:p.tasks});field.select();void navigator.clipboard.writeText(field.value).then(()=>{panel.querySelector('.personal-notice').textContent='备份文本已复制，请私下保存';}).catch(()=>{panel.querySelector('.personal-notice').textContent='请长按文本框，选择全部并复制';});return;}
 if(action==='restore-text'){const raw=panel.querySelector('#personal-backup-text').value;void run(()=>{if(store.profile&&!confirm('恢复会替换当前进度，请确认已备份。继续？'))return;store.importBackup(raw);notice='已从文本恢复';});return;}
 if(action==='export'){const p=store.snapshot();if(!p)return;const blob=new Blob([JSON.stringify({version:1,code:p.code,tasks:p.tasks},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='理想活动-个人备份.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notice='备份包含登录识别码，请自己保存';render();return;}
 if(action==='import'){const f=document.createElement('input');f.type='file';f.accept='.json,application/json';f.onchange=()=>void run(async()=>{if(f.files[0]?.size>100000)throw Error('备份文件过大');if(store.profile&&!confirm('导入会替换当前进度，请先导出备份。继续？'))return;store.importBackup(await f.files[0].text());notice='已导入备份';});f.click();return;}
 void run(async()=>{
  if(action==='create'){await store.create();reveal=true;}
  if(action==='sync')await store.sync();
  if(action==='reload'){if(confirm('请确认已导出本机备份。读取云端将替换本机尚未同步的修改，继续？'))await store.reload();}
  if(action==='logout'){if(confirm('退出将清除此浏览器的个人记录。本机版请先导出备份，继续？'))store.logout();}
 });
});
function saveForm(f){
 if(!store.profile||!f.checkValidity())return;
 const r=rows.find(x=>x.id===f.dataset.task),old=cleanTask(store.profile.tasks[r.id],r),form=new FormData(f),n=form.get('receivedPoints');
 const task=cleanTask({status:form.get('status'),tiers:old.tiers.map((v,i)=>form.has('tier'+i)?form.get('tier'+i):v),bonus:f.elements.namedItem('bonus')?form.get('bonus')==='on':old.bonus,receivedPoints:n==null?old.receivedPoints:n===''?null:Number(n)},r);
 try{notice='';store.update(r.id,task);}catch(err){notice=err.message;render();}
}
root.addEventListener('submit',e=>{
 if(e.target.matches('form[data-task]')){e.preventDefault();saveForm(e.target);return;}
 if(e.target.id!=='personal-login')return;e.preventDefault();const code=new FormData(e.target).get('code');void run(()=>store.login(code));
});
root.addEventListener('change',e=>{const f=e.target.closest('form[data-task]');if(f)saveForm(f);});
addEventListener('lx:render',render);addEventListener('online',()=>void store.sync());
render();if(store.config&&store.profile)void store.sync();
