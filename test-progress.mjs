import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {cleanTask,cleanTasks,points,payout,totals,addWorkdays,newCode,validCode} from './progress-core.mjs';
import {ProgressStore,cloudConfig} from './progress-store.mjs';
const read=async n=>JSON.parse((await readFile(new URL(n,import.meta.url),'utf8')).replace(/^\uFEFF/,''));
const rows=await read('activities.json'),rules=await read('payout-rules.json'),cal=await read('work-calendar.json');
const row=id=>rows.find(r=>r.id===id),task=(id,v)=>cleanTask(v,row(id));
assert.ok(rows.length>0);
for(const r of rows){assert.ok(payout(r,cleanTask({},r),rules,cal).label);}
assert.equal(addWorkdays('2026-12-31',1,cal),'2027-01-04');
assert.equal(addWorkdays('2027-01-29',1,cal),'2027-01-31'); // adjustment Sunday
assert.equal(addWorkdays('2027-02-04',1,cal),'2027-02-14');
assert.equal(addWorkdays('2028-01-01',5,cal),null);
assert.equal(addWorkdays('2026-02-30',1,cal),null);
assert.equal(payout(row('2655839'),{},rules,cal).date,'2027-01-19'); // 15 review + 20 payout
assert.equal(payout(row('2657734'),{},rules,cal).date,'2026-12-21'); // 5 review + 10 payout
assert.equal(payout(row('2578338'),{},rules,cal).date,'2027-02-04');
assert.equal(points(row('2655839'),task('2655839',{status:'done',tiers:['four']})),200);
assert.equal(points(row('2655839'),task('2655839',{status:'todo',tiers:['four']})),0);
assert.equal(points(row('2667010'),task('2667010',{status:'done',tiers:['four','one','four']})),450);
assert.equal(points(row('2578338'),task('2578338',{status:'done',tiers:['four'],bonus:true})),800);
assert.equal(points(row('2578338'),task('2578338',{status:'done',tiers:['four']})),300);
const tasks={'2655839':task('2655839',{status:'done',tiers:['four']}),'2578338':task('2578338',{status:'received',tiers:['four'],bonus:true,receivedPoints:500})};
assert.deepEqual(totals(rows,tasks,rules,cal),{completed:2,pending:200,received:500,next:'2027-01-19',unknown:0});
assert.deepEqual(Object.keys(cleanTasks(JSON.parse('{"__proto__":{"polluted":true}}'),rows)),[]);
const codes=new Set(Array.from({length:100},newCode));assert.equal(codes.size,100);assert.ok([...codes].every(validCode));
assert.throws(()=>cloudConfig({url:'https://example.com',publicKey:'sb_publishable_a'}));
assert.throws(()=>cloudConfig({url:'https://abc.supabase.co',publicKey:'sb_secret_abc'}));
const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
const local=new ProgressStore(rows,{},storage);await local.create();const code=local.profile.code;local.update('2655839',tasks['2655839']);
assert.equal(new ProgressStore(rows,{},storage).profile.tasks['2655839'].status,'done');
assert.ok(local.message.includes('本浏览器'));
const backup=JSON.stringify({version:1,code,tasks:local.profile.tasks});local.logout();local.importBackup(backup);assert.equal(local.profile.code,code);
await assert.rejects(()=>local.login('9'.repeat(40)),/本机版/);
const broken=new ProgressStore(rows,{}, {getItem:()=>null,setItem:()=>{throw Error('quota')},removeItem:()=>{}});await broken.create();broken.update('2655839',tasks['2655839']);assert.ok(broken.message.includes('失败'));
// Independent simulated clients sharing the real RPC protocol; stale writes must not win.
const remote=new Map();const savedFetch=globalThis.fetch;
globalThis.fetch=async(url,opts)=>{const a=JSON.parse(opts.body),p=remote.get(a.p_code),name=url.split('/').at(-1);let body,ok=true;
 if(name==='li_progress_create'){remote.set(a.p_code,{tasks:{},revision:0});body={revision:0};}
 else if(!p){ok=false;body={code:'P0002'};}
 else if(name==='li_progress_load')body=JSON.parse(JSON.stringify(p));
 else if(a.p_revision!==p.revision){ok=false;body={code:'40001'};}
 else{p.tasks=a.p_tasks;p.revision++;body={revision:p.revision};}
 return {ok,json:async()=>body};};
const config={url:'https://test.supabase.co',publicKey:'sb_publishable_test'};
const a=new ProgressStore(rows,config,storage),b=new ProgressStore(rows,config,storage);a.profile=null;b.profile=null;
await a.create();await b.login(a.profile.code);a.profile.tasks=tasks;a.profile.dirty=true;await a.sync();b.profile.tasks={'2655839':tasks['2655839']};b.profile.dirty=true;await b.sync();assert.equal(b.conflict,true);assert.equal(Object.keys(remote.get(a.profile.code).tasks).length,2);
await b.reload();assert.equal(Object.keys(b.profile.tasks).length,2);assert.equal(b.conflict,false);
globalThis.fetch=savedFetch;
console.log('PASS: points, deadlines, holiday adjustments, storage, backups, cross-device protocol and stale-write protection');
