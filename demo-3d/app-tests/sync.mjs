const port=8124+Number(process.env.SHIFT||0);
import {requireLaunch,root,fixture,vpDefault} from './local.cjs';
import {createRequire} from 'module';import fs from 'fs';import http from 'http';import srv,{nextFire} from '../../server/src/index.js';import * as M from '../../server/src/index.js';
const {chromium}=createRequire(import.meta.url)('../../../workout-3d-tools/node_modules/playwright-core');
const boxes={};const mk=n=>{if(!boxes[n]){const m=new Map();const st={get:async k=>structuredClone(m.get(k)),put:async(k,v)=>{typeof k==='string'?m.set(k,structuredClone(v)):Object.entries(k).forEach(([a,b])=>m.set(a,structuredClone(b)))},deleteAll:async()=>m.clear(),setAlarm:async t=>{st.al=t},deleteAlarm:async()=>{st.al=null}};const b=new M.Box({storage:st},env);b.st=st;let q=Promise.resolve();boxes[n]={b,fetch:(u,o)=>q=q.catch(()=>{}).then(()=>b.fetch(new Request(u,o)))}}return boxes[n]};
const env={SITE:'http://127.0.0.1:' + port + '/',BOX:{idFromName:n=>n,get:mk}};
// vapid is called from inside another box, give it its own queue: fine, different name
const web=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(fs.readFileSync(root+'/index.html'))}).listen(port,'127.0.0.1');
let ok=0,bad=0;const T=(n,c,x='')=>{c?ok++:bad++;console.log(c?'ok  ':'FAIL',n,c?'':JSON.stringify(x))};
const b=await chromium.launch(requireLaunch());const net={a:1,b:1};
async function dev(id){const c=await b.newContext({viewport:vpDefault,timezoneId:'Asia/Hong_Kong',serviceWorkers:'block'});await c.route('**/workout-sync.*/**',async rt=>{if(!net[id])return rt.abort();const q=rt.request();const r=await srv.fetch(new Request(q.url(),{method:q.method(),headers:{...q.headers(),origin:'http://127.0.0.1:' + port + ''},body:q.postData()||undefined}),env);await rt.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:await r.text()})});const p=await c.newPage();p.on('pageerror',e=>T('page error',0,e.message));await p.clock.install({time:new Date('2027-01-06T18:00:00+08:00')});await p.goto('http://127.0.0.1:' + port + '/');await p.waitForFunction(()=>document.documentElement.dataset.ready);return p}
const a=await dev('a'),c=await dev('b');
await a.evaluate(async()=>{join();await sync()});const code=await a.evaluate(async()=>(await api('pair',{})).code);
await c.evaluate(async code=>{const r=await api('join',{code},null);SY.key=r.key;SY.rev=0;SY.dirty=1;await sync()},code);
const doSet=(p)=>p.evaluate(()=>{while(P.st[P.i].k!=='set'||P.mode!=='do')A.next();done()});
await a.evaluate(()=>{start('q1d1',1)});await doSet(a);await doSet(a);await a.evaluate(()=>flush());await a.evaluate(()=>sync());
await c.evaluate(()=>sync());T('iPhone sees the iPad’s sets',await c.evaluate(()=>S.logs['2027-01-06']?.ex.rdl.s.filter(x=>x.d).length===2));
// b adds a walk and body weight while a is still training offline
net.a=0;await doSet(a);await a.clock.fastForward(1000);await c.clock.fastForward(5000);await c.evaluate(async()=>{A.min({dataset:{n:'30'}});S.body.push({d:today(),w:70,waist:null});save();await flush();await sync()});
net.a=1;await a.evaluate(async()=>{await flush();await sync();await sync()});await c.evaluate(()=>sync());
const st=p=>p.evaluate(()=>{const L=S.logs['2027-01-06'];return{rdl:L.ex.rdl.s.filter(x=>x.d).length,ohp:L.ex.ohp?.s.filter(x=>x.d).length||0,min:L.min,body:S.body.length,key:L.key}});
const A1=await st(a),B1=await st(c);T('both sides agree after offline edits',JSON.stringify(A1)===JSON.stringify(B1)&&A1.rdl===2&&A1.ohp===1&&A1.min===30&&A1.body===1,[A1,B1]);
T('workout in progress survived the merge',await a.evaluate(()=>!!P));
await a.evaluate(()=>finish(1));await a.evaluate(async()=>{await flush();await sync()});await c.evaluate(()=>sync());T('done travels',await c.evaluate(()=>S.logs['2027-01-06'].done));
// restore an old backup on a linked pair
const n0=await a.evaluate(()=>Object.keys(S.logs).length);
for(const [t,tz,at,want] of [['07:00','Asia/Hong_Kong','2027-01-05T22:59:00Z','2027-01-05T23:00:00.000Z'],['07:00','Asia/Hong_Kong','2027-01-05T23:00:00Z','2027-01-06T23:00:00.000Z'],['02:30','Europe/London','2027-03-28T00:00:00Z',null],['01:30','Europe/London','2027-03-28T00:00:00Z',null]]){const g=new Date(nextFire(t,tz,+new Date(at))).toISOString();want?T('alarm '+t+' '+tz,g===want,g):console.log('    clock-change',t,g)}

// Codex: same exercise, different sets on each device
for(const p of[a,c]){await p.clock.fastForward(86400000*2)}
net.a=0;await a.evaluate(async()=>{const e=exLog(today(),DAYS.q1d2.rows[0],true);S.logs[today()].key='q1d2';S.logs[today()].week=1;e.s[0]={w:7,r:10,d:1};save();await flush()});
await c.clock.fastForward(1000);await c.evaluate(async()=>{const e=exLog(today(),DAYS.q1d2.rows[0],true);S.logs[today()].key='q1d2';S.logs[today()].week=1;e.s[1]={w:7,r:11,d:1};save();await flush();await sync()});net.a=1;
for(let i=0;i<3;i++){await a.evaluate(()=>sync());await c.evaluate(()=>sync())}
const gs=p=>p.evaluate(()=>S.logs[today()].ex.lunge.s.map(x=>x.d?x.r:0).join());T('sets from both devices kept',(await gs(a)).startsWith('10,11')&&(await gs(a))===(await gs(c)),[await gs(a),await gs(c)]);
const rv=await a.evaluate(()=>SY.rev);for(let i=0;i<3;i++){await a.evaluate(()=>sync());await c.evaluate(()=>sync())}T('merge settles, no endless uploads',rv===await a.evaluate(()=>SY.rev));
// Codex: closed before the upload ran
net.a=0;await a.evaluate(async()=>{S.body.push({d:'2027-01-08',w:71,waist:null});save();await flush()});await a.reload();await a.waitForFunction(()=>document.documentElement.dataset.ready);net.a=1;await a.evaluate(()=>sync());await c.evaluate(()=>sync());T('unsent change uploads after reopening',await c.evaluate(()=>S.body.some(b=>b.w===71)));
// Codex: alarm handler run twice
{const bx=mk('g:t').b,due=Date.now()-1000;let rings=0;bx.ring=async()=>{rings++};await bx.s.put('alarm',{on:true,time:'07:00',repeat:true,tz:'UTC',next:due});await bx.alarm();const n1=(await bx.s.get('alarm')).next;await bx.alarm();T('second alarm run neither rings nor skips',rings===1&&(await bx.s.get('alarm')).next===n1&&bx.st.al===n1,[rings])}

// --- round two
const both=async()=>{for(let i=0;i<3;i++){await a.evaluate(()=>sync());await c.evaluate(()=>sync())}},setS=(p,i,r)=>p.evaluate(async([i,r])=>{const e=S.logs[today()].ex.lunge;e.s[i]={w:7,r,d:1,t:Date.now()};save();await flush()},[i,r]);
await both();net.c=1;net.b=0;await setS(a,0,14);await c.clock.fastForward(4000);await a.clock.fastForward(4000);await setS(c,2,12);net.b=1;await both();T('correction and new set both survive',(await gs(a))==='14,11,12'&&(await gs(c))==='14,11,12',[await gs(a),await gs(c)]);
await a.evaluate(async()=>{S.tests[3]={pushup:9,goblet:9,rowL:9,rowR:9,splitL:9,splitR:9,plank:40};save();await flush()});await c.clock.fastForward(5000);await c.evaluate(async()=>{S.tests[3]={plank:10};save();await flush()});await both();T('partial test keeps the other six',await a.evaluate(()=>S.tests[3].pushup===9&&S.tests[3].plank===10));
for(const p of[a,c])await p.clock.fastForward(864e5*20);
const wk=(p,key)=>p.evaluate(async key=>{const L=logFor(today(),true);L.key=key;L.week=5;L.ex.calf={s:[{w:0,r:key==='q2d0'?15:18,d:1,t:Date.now()}],left:null,n:''};L.done=true;save();await flush()},key);
await wk(a,'q2d0');await a.clock.fastForward(1000);await c.clock.fastForward(3000);await wk(c,'q2d2');await both();const lg=p=>p.evaluate(()=>Object.entries(S.logs).filter(([d,L])=>L.week===5).map(([d,L])=>d+L.key+L.ex.calf.s[0].r).sort().join());T('two workouts on one date both kept',(await lg(a)).split(',').length===2&&/q2d015/.test(await lg(a))&&/q2d218/.test(await lg(a))&&(await lg(a))===(await lg(c)),[await lg(a),await lg(c)]);
const rv2=await a.evaluate(()=>SY.rev);await both();T('and it settles',rv2===await a.evaluate(()=>SY.rev));
for(const p of[a,c])await p.clock.fastForward(864e5*9);
const st0=(p,key,id)=>p.evaluate(async([key,id])=>{start(key,16);P.i=P.st.findIndex(x=>x.id===id);player();done();await flush()},[key,id]);net.a=net.b=0;await st0(a,'q2d0','calf');await a.clock.fastForward(1000);await c.clock.fastForward(5000);await st0(c,'q2d2','calf');net.a=net.b=1;await both();
const lz=p=>p.evaluate(()=>Object.entries(S.logs).filter(([d,L])=>L.week===16&&L.key).map(([d,L])=>d+L.key+doneSets(L.ex.calf).length).sort().join());const z1=await lz(a),z2=await lz(c);T('two open workouts on one date: both kept once, each player on its own',z1===z2&&z1.split(',').length===2&&await a.evaluate(()=>S.logs[P.d].key===P.key)&&await c.evaluate(()=>S.logs[P.d].key===P.key),[z1,z2]);const rv3=await a.evaluate(()=>SY.rev);await both();T('settles too',rv3===await a.evaluate(()=>SY.rev));for(const p of[a,c])await p.evaluate(()=>shut());
// second tab of device a
const a2=await a.context().newPage();await a2.clock.install({time:new Date(await a.evaluate(()=>Date.now()))});await a2.goto('http://127.0.0.1:' + port + '/');await a2.waitForFunction(()=>document.documentElement.dataset.ready);
net.a=0;await a.evaluate(async()=>{S.body.push({d:'2027-02-01',w:72,waist:null});save();await flush()});await a2.evaluate(()=>{adopt();keepSY()});T('stale tab keeps the pending upload',await a2.evaluate(()=>{const n=JSON.parse(localStorage.getItem('workout-sync'));return n.c>n.ok}));net.a=1;await a2.evaluate(()=>sync());await c.evaluate(()=>sync());T('and uploads it',await c.evaluate(()=>S.body.some(b=>b.w===72)));
await a.evaluate(async()=>{relink({key:null,n:1});keepSY()});await a2.evaluate(async()=>{S.body.push({d:'2027-02-02',w:73,waist:null});save();await flush();await sync()});await c.evaluate(()=>sync());T('unlinked stays unlinked in every tab',await a2.evaluate(()=>SY.key===null&&JSON.parse(localStorage.getItem('workout-sync')).key===null)&&!await c.evaluate(()=>S.body.some(b=>b.w===73)));
await c.evaluate(async()=>{await putAlarm({on:true,time:'08:00'})});net.b=0;await c.evaluate(async()=>{await Promise.all([putAlarm({time:'09:00'}),putAlarm({time:'10:00'})])});T('failed alarm edits roll back to the real time',await c.evaluate(()=>SY.alarm.time==='08:00'),await c.evaluate(()=>SY.alarm));

/* start-date migration is tested with the real old versions in start.mjs */
const e=await dev('a');net.a=1;await e.evaluate(async()=>{await putAlarm({on:true,time:'06:30'})});T('first alarm on a new device works',await e.evaluate(()=>SY.alarm?.time==='06:30'&&!!SY.alarm.next),await e.evaluate(()=>SY.alarm));
process.exitCode=bad?1:0;console.log(ok,'passed',bad,'failed');await b.close();web.close();
