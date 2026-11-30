export const states={todo:'未完成',done:'已完成 · 待到账',received:'已到账',skip:'不参加'};
export const normalizeCode=s=>String(s??'').replace(/[\s-]/g,'');
export const validCode=s=>/^\d{40}$/.test(normalizeCode(s));
export const formatCode=s=>normalizeCode(s).match(/.{1,5}/g)?.join(' ')??'';
export function newCode(){
 let s='';while(s.length<40){for(const n of crypto.getRandomValues(new Uint8Array(64)))if(n<250&&s.length<40)s+=n%10;}return s;
}
export function validDate(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s;}
export function cleanTask(v,r){
 const x=v&&typeof v==='object'?v:{};
 const status=Object.hasOwn(states,x.status)?x.status:'todo';
 return {status,tiers:Array.from({length:r.tracks??r.stackableTracks??1},(_,i)=>['one','four'].includes(x.tiers?.[i])&&r[x.tiers[i]]!=null?x.tiers[i]:''),bonus:x.bonus===true&&Boolean(r.extra?.length),anchorDate:validDate(x.anchorDate)?x.anchorDate:'',receivedPoints:Number.isSafeInteger(x.receivedPoints)&&x.receivedPoints>=0&&x.receivedPoints<=1000000?x.receivedPoints:null};
}
export function cleanTasks(v,rows){const out={};if(!v||typeof v!=='object'||Array.isArray(v))return out;for(const r of rows)if(Object.hasOwn(v,r.id))out[r.id]=cleanTask(v[r.id],r);return out;}
export function points(r,t){
 if(!['done','received'].includes(t.status))return 0;
 const base=t.tiers.reduce((n,k)=>n+(k?r[k]??0:0),0),extra=t.bonus?Math.max(0,...(r.extra??[])):0;
 return r.extraStackable?base+extra:Math.max(base,extra);
}
export function addWorkdays(anchor,n,calendar){
 if(!validDate(anchor)||!Number.isInteger(n)||n<0||n>100)return null;
 const d=new Date(anchor+'T00:00:00Z');let left=n;
 while(left){d.setUTCDate(d.getUTCDate()+1);const c=calendar[String(d.getUTCFullYear())];if(!c)return null;const s=d.toISOString().slice(0,10);if(c.work.includes(s)||(!c.off.includes(s)&&![0,6].includes(d.getUTCDay())))left--;}
 return d.toISOString().slice(0,10);
}
export function payout(r,t,rules,calendar){
 const rule=rules[r.id];if(!rule)return {date:null,label:'原公告未明确发放时间',rule:''};
 if(rule.kind==='gift')return {date:null,label:'实物奖励，查看原公告',rule:rule.text};
 const result=addWorkdays(r.end,rule.days,calendar);
 return {date:result,label:result??'工作日日历待更新',rule:rule.text};
}
export function totals(rows,tasks,rules,calendar){
 const out={completed:0,pending:0,received:0,next:null,unknown:0};
 for(const r of rows){const t=cleanTask(tasks[r.id],r);if(!['done','received'].includes(t.status))continue;out.completed++;const n=points(r,t);if(t.status==='received')out.received+=t.receivedPoints??n;else{out.pending+=n;const p=payout(r,t,rules,calendar);if(p.date&&(!out.next||p.date<out.next))out.next=p.date;else if(!p.date&&n>0)out.unknown++;}}
 return out;
}
