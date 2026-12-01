import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {cleanTask,cleanTasks,points,payout,totals,addWorkdays,compareCompleted} from './progress-core.mjs';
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
const progress=await read('owner-progress.json');
assert.equal(progress.version,1);assert.equal(Object.hasOwn(progress,'code'),false);
const ids=new Set(rows.map(r=>r.id));for(const [id,t] of Object.entries(progress.tasks)){assert.ok(ids.has(id));assert.ok(['todo','done','received','skip'].includes(t.status));}
assert.ok(Object.keys(progress.tasks).length>0);
const publicUI=await readFile(new URL('progress.js',import.meta.url),'utf8');assert.ok(!/localStorage|ProgressStore|personal-login|personal-code/.test(publicUI));
console.log('PASS: shared source progress, points, date rules and no browser-only persistence');

const completedRows=rows.filter(r=>['done','received'].includes(progress.tasks[r.id]?.status)).sort((a,b)=>compareCompleted(a,b,progress.tasks));
for(let i=1;i<completedRows.length;i++){const a=completedRows[i-1],b=completedRows[i];assert.ok(a.end<=b.end);if(a.end===b.end)assert.ok(compareCompleted(a,b,progress.tasks)<=0);}
const tieA={...row('2655839'),id:'tie-a',end:'2026-12-01'},tieB={...row('2657734'),id:'tie-b',end:'2026-12-01'};
assert.ok(compareCompleted(tieA,tieB,{'tie-a':{status:'done',tiers:['four']},'tie-b':{status:'done',tiers:['four']}})>0);
assert.ok(compareCompleted({...tieA,end:'2026-11-30'},tieB,{})<0);
console.log('PASS: completed tasks sort by deadline then selected-tier points');
