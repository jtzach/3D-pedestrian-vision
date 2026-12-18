/* Reproducible, dependency-free development test. Run node experiment.cjs. */
const m=require('./measure'),D=require('./depth'),s=require('./reading'),assert=require('node:assert/strict');
const ids=[0,1,2,3,4,5,6,7];
function images(cam){
  const frames=ids.map(i=>D.render(s,i,cam));
  const keys=frames.map((x,i)=>frames.findIndex(y=>y.every((v,p)=>v===x[p])));
  return {keys,pixels:frames[0].filter((v,i)=>frames.some(f=>f[i]!==v)).length};
}
const views=D.cameras.map(images);
const pairChange=(pose,table)=>{
  const im=b=>D.render(s,b,pose,96,64,{...D.heights,table}),a=im(0);
  return im(1).filter((v,i)=>v!==a[i]).length;
};
const pair={west:pairChange(D.west,160),lowered:pairChange(D.west,78),shelf:pairChange(D.cameras[1],160)};
assert.deepEqual(pair,{west:0,lowered:49,shelf:5130});
const wide=images([D.cameras[0][0],D.cameras[0][1],90]);
assert.deepEqual(wide.keys,ids);
for(const [i,v] of views.entries())assert.deepEqual(v.keys,ids.map(j=>i===0?0:j&(1<<(i-1))));
function partition(ws,c){
  const children={};
  for(const w of ws)(children[views[c].keys[w.bits]]??=[]).push(w);
  return Object.values(children);
}
function coverage(children){return children.reduce((n,a)=>n+(m.shared(a).resolved?a.length:0),0)}
const key=w=>w.optimal.length?w.optimal.map(a=>a.id):['none'];
function classify(ws){
  // Correct even with tied optima. Every possible returned edit receives one vote per compatible world.
  const votes={};
  for(const w of ws)for(const id of key(w))votes[id]=(votes[id]||0)+1;
  return Math.max(...Object.values(votes));
}
function optimalCost(ws){
  if(m.shared(ws).resolved)return 0;
  let best=Infinity;
  for(const c of [1,2,3]){
    const groups=partition(ws,c);
    if(groups.length>1)best=Math.min(best,1+groups.reduce((n,g)=>n+g.length*optimalCost(g)/ws.length,0));
  }
  return best;
}
function audit(spec){
  const {worlds:w,common,fallback}=m.solve(spec);
  // All guard baselines attain the Manhattan lower bound. Thus testing
  // turns on a shortest path equals testing existence subject to both caps.
  for(const v of w){
    const [a,b]=spec.guard;
    assert.equal(v.initial.guard.length,Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]));
  }
  const scores=views.map((v,i)=>coverage(partition(w,i)));
  const ends=m.shared([w[0],w[7]]);
  const bad=ends.moves.some(a=>!common.moves.some(b=>a.id===b.id))||(ends.impossible&&!common.impossible);
  const blindWrong=w.filter(v=>!v.one?.ok).length;
  const exact=views.map((v,i)=>partition(w,i).reduce((n,g)=>n+classify(g),0));
  const hardest=w.filter(v=>!m.shared(w).resolved&&![1,2,3].some(c=>m.shared(w.filter(x=>views[c].keys[v.bits]===views[c].keys[x.bits])).resolved)).length;
  return {scores,exact,hardest,blindWrong,unsafeShortcut:bad,common:common.resolved,ends:ends.resolved,
    robust:!!fallback,cost:optimalCost(w),optima:w.map(key),guard:w.map(x=>x.initial.guard.turns)};
}
const base=audit(s),cases=[];
assert.deepEqual(base.scores,[0,4,4,0]);assert.equal(base.cost,1.5);
assert.deepEqual(base.optima,ids.map(i=>[(i&3)===1?'0,-75':'0,45']));
for(const tw of [60,70,80])for(const gw of [50,60,70])
for(const x of [470,490,510])for(const y of [225,230,245,275])for(const dest of [630,640])for(const slack of [0,1]){
  const spec={...s,target:[s.target[0],s.target[1],tw],guard:[[x,y],[dest,435],gw],slack};
  cases.push({tw,gw,x,y,dest,slack,...audit(spec)});
}
function summary(rows){
  const sum=f=>rows.reduce((n,c)=>n+(+f(c)),0);
  return {configs:rows.length,worlds:8*rows.length,common:sum(c=>c.common),robust:sum(c=>c.robust),
    endpointClaims:sum(c=>c.ends),incorrectEndpointClaims:sum(c=>c.unsafeShortcut),targetViolations:sum(c=>c.blindWrong),
    certifiedByView:views.map((_,i)=>sum(c=>c.scores[i])),bestOne:sum(c=>Math.max(...c.scores)),
    blindMAP:sum(c=>c.exact[0]),bestOneMAP:sum(c=>Math.max(...c.exact)),twoRequired:sum(c=>c.hardest),
    meanQueries:sum(c=>c.cost)/rows.length};
}
console.log(JSON.stringify({pair,wide,views,base,all:summary(cases),strict:summary(cases.filter(c=>!c.slack)),plusOne:summary(cases.filter(c=>c.slack)),ambiguous:summary(cases.filter(c=>!c.common))},null,2));
if(process.argv.includes('--details'))require('node:fs').writeFileSync('profiles.json',JSON.stringify(cases,null,2));
