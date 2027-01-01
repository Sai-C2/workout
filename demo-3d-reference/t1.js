const fs=require('fs');eval(fs.readFileSync('rig.js','utf8').replace(/^const /gm,'var ')+fs.readFileSync('moves.js','utf8').replace(/^const /gm,'var '));
const r=v=>v.map(x=>Math.round(x)).join(',');
for(const id in MV){const c=MV[id],out=[];let m={};for(let f=0;f<c.n;f++){const J=joints(id,f);for(const k in J.miss)if(J.miss[k]>(m[k]||.3))m[k]=+J.miss[k].toFixed(1);
 const chk=(n,p,lo)=>{if(p[1]<lo-.6){const k='low '+n;if(!(m[k]<p[1]))m[k]=+p[1].toFixed(1)}};
 for(const s of'RL'){const a=J.arm[s],l=J.leg[s];chk('el'+s,a.el,4.3);chk('wr'+s,a.wr,3);chk('kn'+s,l.kn,6);chk('an'+s,l.an,5)}for(const d of J.db){const h=8.6*Math.hypot(d.x[0],d.x[2])+13*Math.abs(d.x[1]);chk('db',d.c,h)}chk('hip',J.hip,10);chk('head',J.head,9.5)
 for(const s of'RL')if([J.arm[s].el,J.arm[s].wr,J.leg[s].kn,J.leg[s].an].flat().some(x=>!isFinite(x)))m.nan=1}
 console.log(id,JSON.stringify(m))}
