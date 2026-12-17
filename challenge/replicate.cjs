/* A follow-up check. Keep all eight seeds on each of four new topologies.
   No selection for solvability, ambiguity or sensor performance. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {make,layouts}=require('./generate.cjs');
const M=require('./planner'),S=require('./sensor');
const designs=[
  ['concourse', (x,y)=> (y===0||y===10)?(x%4!==2):
     (y===5?false:((x===4||x===12)&&y>=2&&y<=8)||(x>=7&&x<=9&&(y===3||y===7))||((y===4||y===6)&&x%4===2))],
  ['ward',(x,y)=>x!==8&&y!==5&&((y%4===1&&x%4!==2)||(x%5===3&&y%3!==0))],
  ['library',(x,y)=>x%4===2&&y!==2&&y!==8&&y!==5 || ((y===3||y===7)&&[4,5,8,11,12].includes(x))],
  ['foyer',(x,y)=>x>0&&x<16&&y!==2&&y!==8&&
     ((x>=6&&x<=10&&y>=4&&y<=6)||(x%4===3&&(y%3!==2))||((y===0||y===10)&&x%3!==2))]
];
const rows=[],held=[];
for(const [i,[name,wall]] of designs.entries()){
  const original=layouts[i];
  const walls=Array.from({length:11},(_,y)=>Array.from({length:17},(_,x)=>wall(x,y)?'#':'.').join(''));
  layouts[i]={...original,id:name,walls};
  for(let seed=1001;seed<=1008;seed++)for(const alternate of [false,true]){
    const s=make(i,seed,alternate);
    held.push(s);
    const sets=[],travel=[];
    for(let w=0;w<16;w++){
      sets.push(M.solve(s,w).opt);
      travel.push(M.solve(s,w,{independent:true}).opt);
    }
    const exact=S.experiment(s,sets),c=S.experiment(s,travel).decision;
    rows.push({id:s.id,entropy:exact.entropy.certified,entropyRandomTie:exact.entropyMean,proxy:S.score(c.groups,sets).certified,
      decision:exact.decision.certified,infeasible:sets.filter(q=>q[0]<0).length,
      alreadyCertain:M.policy(sets,4)().shared.length>0,sets,travel});
  }
  layouts[i]=original;
}
const stats=rows=>{
  const sum=f=>rows.reduce((t,v)=>t+f(v),0);
  return {worlds:rows.length*16,entropy:sum(r=>r.entropy),entropyRandomTie:sum(r=>r.entropyRandomTie),proxy:sum(r=>r.proxy),decision:sum(r=>r.decision),
          gains:sum(r=>+(r.proxy>r.entropy)),losses:sum(r=>+(r.proxy<r.entropy)),
          infeasible:sum(r=>r.infeasible),alreadyCertain:sum(r=>+r.alreadyCertain)};
};
const summary={all:stats(rows),byPlan:Object.fromEntries(designs.map(([key])=>[key,stats(rows.filter(r=>r.id.startsWith(key+'-')))]))};
console.log(JSON.stringify(summary,null,2));
fs.writeFileSync(path.join(__dirname,'replication.json'),JSON.stringify(summary,null,2)+'\n');
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(held));
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(Object.fromEntries(rows.map(r=>[r.id,r]))));
