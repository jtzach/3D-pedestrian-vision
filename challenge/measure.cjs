'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const M=require('./planner'),scenes=require('./scenes.json');
function orders(left){
  if(!left.length)return [[]];
  return left.flatMap(k=>orders(left.filter(x=>x!==k)).map(t=>[k,...t]));
}
const schedules=orders([0,1,2,3]);
function coverage(node,b,guess){
  if(node.shared.length)return node.worlds.length;
  if(!b)return guess?node.correct:0;
  return Math.max(...node.tests.map(t=>coverage(t.empty,b-1,guess)+coverage(t.occupied,b-1,guess)));
}
function policyStats(sets){
  const tree=M.policy(sets,4),root=tree(),fixed=schedules.map(order=>M.policy(sets,4,order)().expected);
  const correct=[0,1,2,3,4].map(b=>coverage(root,b,true));
  const certified=[0,1,2,3,4].map(b=>coverage(root,b,false));
  return {sets,expected:root.expected,best:root.best,zero:correct[0],one:correct[1],correct,certified,
          fixed:Math.min(...fixed),random:fixed.reduce((a,b)=>a+b)/fixed.length};
}
function common(sets) {
  return sets[0].filter(m=>sets.every(x=>x.includes(m)));
}
function witness(s,world,m){
  const g=M.geometry(s,world,m),paths=M.routes(s,g);
  assert(paths);assert(!M.conflict(paths));
  for(let i=0;i<2;i++){
    const [x,y,a,b,d,r]=s.agents[i],v=paths[i],goal=a+g.w*b;
    assert.equal(v[0],y*g.w+x);assert.equal(v.at(-1),goal);
    assert(v.indexOf(goal)<=d);
    let last=0,turns=0;
    for(let j=1;j<v.length;j++){
      assert(!g.occ[v[j]]);
      const step=v[j]-v[j-1];
      if(!step)continue;
      assert(v[j-1]!==goal);
      assert(Math.abs(v[j]%g.w-v[j-1]%g.w)+Math.abs(Math.floor(v[j]/g.w)-Math.floor(v[j-1]/g.w))===1);
      if(last&&step!==last)turns+=step===-last?2:1;
      last=step;
    }
    assert(turns<=r);
  }
  return g.order;
}
function evaluate(s){
  const worlds=Array.from({length:16},(_,i)=>M.solve(s,i,{all:true}));
  const sets=worlds.map(w=>w.opt),valid=worlds.map(w=>w.valid.length?w.valid:[-1]);
  const travel=worlds.map((w,i)=>M.solve(s,i,{independent:true}).opt);
  const stats=policyStats(sets),permitted=policyStats(valid);
  assert(stats.expected>=permitted.expected);
  const totals={worlds:16,impossible:0,noEdit:0,oneEdit:0,multiple:0,threeEdits:0,ties:0,independentMiss:0,independentFails:0,orderSensitive:0,changed:0,stable:0,possibleButDisjoint:0,allPairs:0,corners:0,falseCertificates:0,unsafeCorners:0};
  const examples=[];
  for(let i=0;i<16;i++){
    const m=sets[i][0],solo=travel[i][0],edits=m<0?-1:M.size(m);
    totals.impossible+=+(m<0);totals.noEdit+=+(m===0);totals.oneEdit+=+(edits===1);totals.multiple+=+(edits>1);
    totals.threeEdits+=+(edits===3);totals.ties+=+(sets[i].length>1);
    totals.independentMiss+=+(!sets[i].includes(solo));
    totals.independentFails+=+(solo>=0&&!valid[i].includes(solo));
    const orders=m<0?[]:sets[i].map(mask=>witness(s,i,mask));
    const requiresOrder=orders.some(o=>o.some((a,j)=>o.slice(j+1).some(b=>b<a)));
    if(requiresOrder)totals.orderSensitive++;
    for(let j=0;j<4;j++)if(!(i&(1<<j))){
      const n=i|(1<<j);totals.allPairs++;
      if(!common([sets[i],sets[n]]).length){
        totals.changed++;
        if(sets[i][0]>=0&&sets[n][0]>=0)totals.possibleButDisjoint++;
      }else totals.stable++;
    }
    examples.push({m,solo,requiresOrder});
  }
  // 3^4 partial observations. Test a shortcut on all of them, including
  // the fully observed leaves. Any answer certified at both corners must
  // be optimal throughout in the add-only condition.
  for(let known=0;known<16;known++)for(let value=0;value<16;value++){
    if(value&~known)continue;
    const ids=sets.map((_,i)=>i).filter(w=>(w&known)===value);
    const all=common(ids.map(w=>sets[w]));
    const corners=common([sets[ids[0]],sets[ids.at(-1)]]);
    if(!s.alternates)assert.deepEqual(corners,all);
    if(ids.length<4||!corners.length)continue;
    totals.corners++;
    if(!all.length)totals.falseCertificates++;
    if(corners.some(m=>!all.includes(m)))totals.unsafeCorners++;
  }
  return {...stats,valid,feasibleExpected:permitted.expected,travel,totals,examples};
}
function summarize(results) {
  const sums={};
  for(const key of Object.keys(results[0].totals))sums[key]=results.reduce((a,r)=>a+r.totals[key],0);
  for(const key of ['expected','feasibleExpected','random','fixed'])
    sums[key]=results.reduce((a,r)=>a+r[key],0)/results.length;
  for(const key of ['correct','certified'])sums[key]=[0,1,2,3,4].map(b=>results.reduce((a,r)=>a+r[key][b],0));
  sums.needInfo=results.filter(r=>r.expected>0).length;
  sums.adaptiveAdvantage=results.filter(r=>r.expected<r.fixed).length;
  return sums;
}
if(require.main===module){
  assert.deepEqual(require('./generate.cjs').suite(),scenes);
  const all=Object.fromEntries(scenes.map(s=>[s.id,evaluate(s)]));
  const rows=Object.values(all);
  const report={all:summarize(rows),added:summarize(rows.filter((_,i)=>!scenes[i].alternates)),
    relocated:summarize(rows.filter((_,i)=>scenes[i].alternates))};
  console.log(JSON.stringify(report,null,2));
  fs.writeFileSync(path.join(__dirname,'results.json'),JSON.stringify(report,null,2)+'\n');
  if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(all));
}
module.exports={evaluate,policyStats,common,summarize};
