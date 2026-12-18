/* Synthetic finite-world camera control. Run with Node.js 24.
   No files are read except the three named source modules; JSON goes to stdout. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const root = process.argv[2] ? path.resolve(process.argv[2]) : __dirname;
const M = require(path.join(root, 'measure.js'));
const D = require(path.join(root, 'depth.js'));
const S = require(path.join(root, 'reading.js'));
const widths = [50,70];
const actions = widths.map(gw => M.solve({...S,guard:[[475,230],[585,435],gw]}).worlds.map(w=>{
  assert.equal(w.optimal.length,1); return w.optimal[0].id;
}));
const worlds = Array.from({length:8},(_,i)=>i);
assert.deepEqual(actions[0],worlds.map(w=>w&1?'0,-75':'0,45'));
assert.deepEqual(actions[1],worlds.map(w=>w&2?'0,45':'0,-75'));
const pairs=[];
for(let i=0;i<8;i++)for(let j=i+1;j<8;j++)pairs.push([i,j]);
const scenarios=[
  {epsilon:0,missing:0},
  {epsilon:20,missing:0},
  {epsilon:20,missing:64},
  {epsilon:20,missing:512}
];
const shifts=[-20,-10,0,10,20];
const poses=shifts.flatMap(x=>shifts.map(y=>[x,y]));
const origin=poses.findIndex(([x,y])=>!x&&!y);
const fovs=[null,50,60,75,90,105,120];
const cache=new Map();
function camera(index, fov, [dx,dy]){
  const [p,t,f]=D.cameras[index],move=([x,y,z])=>[x+dx,y+dy,z];
  return [move(p),move(t),fov??f];
}
function stacks(cam){
  const key=JSON.stringify(cam);
  if(cache.has(key))return cache.get(key);
  const p=cam[0];
  assert.ok(p[0]>0 && p[0]<800 && p[1]>0 && p[1]<480);
  const imgs=worlds.map(w=>{
    const {rect,boxes}=M.unpack(S,w);
    for (const [k,[x,y,X,Y]] of Object.entries({...boxes,chair:rect})){
      assert.ok(p[0]<x||p[0]>X||p[1]<y||p[1]>Y||p[2]>D.heights[k]);
    }
    return D.render(S,w,cam);
  });
  const separations=pairs.map(([i,j])=>{
    let c=0,r=0;
    for(let k=0;k<imgs[i].length;k++){
      const gap=Math.abs(imgs[i][k]-imgs[j][k]);
      if(gap)c++;
      if(gap>40)r++;
    }
    return [c,r];
  });
  const score=scenarios.map(({epsilon,missing})=>actions.map(a=>{
    const bad=new Set();
    pairs.forEach(([i,j],k)=>{
      if(a[i]!==a[j] && separations[k][epsilon===0?0:1]<=missing){bad.add(i);bad.add(j)}
    });
    return 8-bad.size;
  }));
  const minima=actions.map(a=>[0,1].map(t=>Math.min(...pairs.flatMap(([i,j],k)=>
    a[i]===a[j]?[]:[separations[k][t]]))));
  const out={score,minima,allSame:separations.every(v=>v[0]===0)};
  cache.set(key,out);return out;
}
const nominal=stacks(D.cameras[0]);
assert.ok(nominal.allSame,'initial image conveys information');
// Evaluate the best informed selection before seeing any true-world reading.
// The selector can use calibrated poses and the possible-world decision sets.
function values(scores) {
  const [a,b,c]=scores;
  const perWidth=Math.max(a[0],b[0],c[0])+Math.max(a[1],b[1],c[1]);
  const shared=Math.max(a[0]+a[1],b[0]+b[1],c[0]+c[1]);
  const selected=a[0]+b[1];
  const unique=a[0]>Math.max(b[0],c[0])&&b[1]>Math.max(a[1],c[1]);
  return {perWidth,shared,selected,unique,gain:perWidth>shared,
    perfect:perWidth===16,sharedPerfect:shared===16};
}
const summary=(candidates,index)=>{
  const totals={N:0,perWidth:0,shared:0,selected:0,unique:0,gain:0,perfect:0,sharedPerfect:0};
  for(const a of candidates[0])for(const b of candidates[1])for(const c of candidates[2]){
    totals.N++;
    const v=values([a,b,c].map(x=>x.score[index]));
    for(const k of Object.keys(v))totals[k]+=Number(v[k]);
  }
  return {...totals,denominator:totals.N*16};
};
const experiments=fovs.map(fov=>{
  const all=[1,2,3].map(i=>poses.map(p=>stacks(camera(i,fov,p))));
  return {fov:fov??'native',center:all.map(list=>list[origin]),
    centerScores:scenarios.map((_,j)=>values(all.map(list=>list[origin].score[j]))),
    translated:scenarios.map((_,j)=>summary(all,j))};
});
function poseStudy(index,fov) {
  const all=poses.map(p=>stacks(camera(index,fov,p)));
  return {fov,center:all[origin],translated:scenarios.map((_,j)=>({
    coverage:all.reduce((total,x)=>total+x.score[j][0]+x.score[j][1],0),
    denominator:all.length*16,perfect:all.filter(x=>x.score[j][0]+x.score[j][1]===16).length,
    noDecision:all.filter(x=>x.score[j][0]+x.score[j][1]===0).length,
    allSame:all.filter(x=>x.allSame).length}))};
}
const firstView=[27,35,45,50,60,75,90,105,120].map(fov=>poseStudy(0,fov));
const deskSweep=Array.from({length:9},(_,i)=>poseStudy(2,42+i));
const west=[60,90,120].map(fov=>{
  const variations=poses.map(([x,y])=>{
    const [p,t]=D.west.map(a=>typeof a==='number'?a:[a[0]+x,a[1]+y,a[2]]);
    const [a,b]=[0,1].map(w=>D.render(S,w,[p,t,fov]));
    return [a.filter((v,k)=>v!==b[k]).length,a.filter((v,k)=>Math.abs(v-b[k])>40).length];
  });
  return {fov,center:variations[origin],identical:variations.filter(v=>!v[0]).length,
    maxExact:Math.max(...variations.map(v=>v[0])),maxOver40:Math.max(...variations.map(v=>v[1]))};
});
assert.equal(experiments[0].centerScores[0].perWidth,16);
assert.equal(experiments[0].centerScores[0].shared,8);
assert.equal(firstView.find(x=>x.fov===90).center.score[0].reduce((a,b)=>a+b),16);
assert.equal(deskSweep[0].translated[0].perfect,10);
assert.equal(deskSweep[1].center.minima[0][0],2);
assert.equal(deskSweep[8].translated[1].perfect,25);
assert.equal(firstView.find(x=>x.fov===75).translated[1].perfect,25);
assert.equal(west[1].identical,22);
console.log(JSON.stringify({widths,actions,scenarios,shifts,uniqueCameras:cache.size+poses.length*west.length,
  renderedImages:cache.size*8+2*poses.length*west.length,experiments,firstView,deskSweep,west},null,2));
