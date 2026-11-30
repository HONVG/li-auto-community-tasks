import {normalizeCode,validCode,cleanTasks,newCode} from './progress-core.mjs';
const KEY='li-tasks-private-v1';
export function cloudConfig(v){
 if(!v?.url&&!v?.publicKey)return null;
 const u=new URL(v.url);if(u.protocol!=='https:'||!/^[-a-z0-9]+\.supabase\.co$/.test(u.hostname)||u.username||u.password||u.port||u.pathname!=='/'||u.search||u.hash)throw Error('云端地址配置不正确');
 const k=String(v.publicKey);let role='';if(k.split('.').length===3){try{role=JSON.parse(atob(k.split('.')[1].replaceAll('-','+').replaceAll('_','/'))).role}catch{}}
 if(!(k.startsWith('sb_publishable_')||role==='anon')||k.startsWith('sb_secret_'))throw Error('云端只能使用公开访问密钥');
 return {url:u.origin,publicKey:k};
}
export class ProgressStore{
 constructor(rows,config,storage=localStorage){this.rows=rows;this.config=cloudConfig(config);this.storage=storage;this.profile=null;this.busy=false;this.conflict=false;this.message='';this.change=()=>{};try{const v=JSON.parse(storage.getItem(KEY));if(v&&validCode(v.code))this.profile={code:normalizeCode(v.code),tasks:cleanTasks(v.tasks,rows),revision:Number.isSafeInteger(v.revision)?v.revision:0,cloud:v.cloud===true,dirty:v.dirty===true};}catch{this.message='无法读取浏览器记录。请检查是否允许本地存储，或导入备份。';}}
 snapshot(){return this.profile?JSON.parse(JSON.stringify(this.profile)):null;}
 persist(){try{this.storage.setItem(KEY,JSON.stringify(this.profile));return true;}catch{this.message='保存到浏览器失败，请立即导出备份；关闭页面可能丢失进度。';return false;}}
 async rpc(name,args){
  if(!this.config)throw Error('云同步尚未开通，当前只保存在本浏览器');
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
  try{const res=await fetch(this.config.url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:this.config.publicKey,'Content-Type':'application/json'},body:JSON.stringify(args),signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer'});const v=await res.json();if(!res.ok){if(v.code==='40001'){this.conflict=true;throw Error('其他设备已更新，请先读取云端版本，或备份本机记录后再处理。');}if(v.code==='P0002')throw Error('未找到此识别码，请检查数字是否完整');throw Error('云端暂时无法保存，请稍后重试');}return v;}finally{clearTimeout(timer);}
 }
 async create(){if(this.busy)throw Error('正在保存，请稍后');const p={code:newCode(),tasks:{},revision:0,cloud:false,dirty:false};if(this.config){await this.rpc('li_progress_create',{p_code:p.code});p.cloud=true;}this.profile=p;this.conflict=false;this.persist();this.change();}
 async login(value){
  if(this.busy)throw Error('正在保存，请稍后');const code=normalizeCode(value);if(!validCode(code))throw Error('请输入完整的40位个人识别码');
  if(!this.config){if(this.profile?.code===code)return;throw Error('当前为本机版。其他设备的记录请用“导入备份”迁移，云同步开通后才能凭识别码跨设备登录。');}
  if(this.profile?.dirty)throw Error('本机有尚未同步的修改，请先导出备份或完成同步，再切换识别码');
  const v=await this.rpc('li_progress_load',{p_code:code});this.profile={code,tasks:cleanTasks(v.tasks,this.rows),revision:v.revision,cloud:true,dirty:false};this.conflict=false;this.persist();this.change();
 }
 update(id,task){if(!this.profile)throw Error('请先开通我的任务');this.profile.tasks[id]=task;this.profile.dirty=true;const saved=this.persist();this.message=saved?(this.config?'已保存在本机，正在同步…':'已保存在本浏览器'):this.message;this.change();if(this.config&&!this.conflict)void this.sync();}
 async sync(){
  if(this.busy||!this.profile||!this.config||this.conflict)return;
  const p=this.profile;this.busy=true;
  try{
   if(!p.cloud){await this.rpc('li_progress_create',{p_code:p.code});p.cloud=true;p.revision=0;p.dirty=true;this.persist();}
   if(!p.dirty){const remote=await this.rpc('li_progress_load',{p_code:p.code});if(p===this.profile&&!p.dirty){p.tasks=cleanTasks(remote.tasks,this.rows);p.revision=remote.revision;}}
   while(p===this.profile&&p.dirty&&!this.conflict){const payload=JSON.stringify(p.tasks);const v=await this.rpc('li_progress_save',{p_code:p.code,p_revision:p.revision,p_tasks:JSON.parse(payload)});p.revision=v.revision;p.dirty=JSON.stringify(p.tasks)!==payload;this.persist();}
   this.message='已同步至云端';this.persist();
  }catch(e){this.message=e.name==='AbortError'?'云同步超时，本机记录已保留，请稍后重试':e.message;}
  finally{this.busy=false;this.change();}
 }
 async reload(){if(this.busy)throw Error('正在保存，请稍后');if(!this.profile)return;const v=await this.rpc('li_progress_load',{p_code:this.profile.code});this.profile.tasks=cleanTasks(v.tasks,this.rows);this.profile.revision=v.revision;this.profile.dirty=false;this.conflict=false;this.persist();this.message='已读取云端版本';this.change();}
 importBackup(raw){if(this.busy)throw Error('正在保存，请稍后');if(raw.length>100000)throw Error('备份文件过大');const v=JSON.parse(raw);if(v.version!==1||!validCode(v.code)||!v.tasks||typeof v.tasks!=='object'||Array.isArray(v.tasks))throw Error('备份格式不正确');if(this.config&&this.profile?.code!==normalizeCode(v.code))throw Error('请先用备份中的识别码登录，再导入记录');this.profile={code:normalizeCode(v.code),tasks:cleanTasks(v.tasks,this.rows),revision:this.profile?.code===normalizeCode(v.code)?this.profile.revision:0,cloud:this.config?Boolean(this.profile?.cloud):false,dirty:true};this.persist();this.change();if(this.config)void this.sync();}
 logout(){if(this.busy)throw Error('正在保存，请稍后');if(this.profile?.dirty&&this.config)throw Error('有尚未同步的修改，请先同步或导出备份');this.profile=null;this.storage.removeItem(KEY);this.message='';this.change();}
}
