/* MoveLess. World units are centimetres. Search is exhaustive for the
   declared discrete edit set and axis-aligned square footprint model. */
(function(host){
'use strict';
const add=(a,b)=>a.map((v,i)=>v+b[i]),shift=(a,d)=>add(a,d.concat(d));
const overlap=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
function slide(rect,d,room,fixed){
  const r=shift(rect,d),b=[Math.min(r[0],rect[0]),Math.min(r[1],rect[1]),
    Math.max(r[2],rect[2]),Math.max(r[3],rect[3])];
  return b[0]>=room[0]&&b[1]>=room[1]&&b[2]<=room[2]&&b[3]<=room[3]&&!fixed.some(f=>overlap(f,b));
}
function path(room,rects,trip,h=5){
  const [a,b,w]=trip, r=w/2,[x,y,X,Y]=room, nx=Math.floor((X-x)/h)+1,ny=Math.floor((Y-y)/h)+1,n=nx*ny;
  if(w<h||a.concat(b).some((v,i)=>(v-room[i%2])%h!==0||v<room[i%2]||v>room[i%2+2]))throw Error('Off-grid query');
  const dist=new Int32Array(n).fill(-1),q=new Int32Array(n),turn=new Int32Array(n*2).fill(10000000),parent=new Int32Array(n*2);
  const cell=p=>(p[0]-x)/h+(p[1]-y)/h*nx, s=cell(a),t=cell(b);
  function block(x0,y0,x1,y1){
    const l=Math.max(0,Math.floor((x0-x)/h)+1),u=Math.min(nx,Math.ceil((x1-x)/h));
    const j0=Math.max(0,Math.floor((y0-y)/h)+1),j1=Math.min(ny,Math.ceil((y1-y)/h));
    if(u>l)for(let j=j0;j<j1;j++)dist.fill(-2,j*nx+l,j*nx+u);
  }
  block(-Infinity,-Infinity,x+r,Infinity);block(X-r,-Infinity,Infinity,Infinity);
  block(-Infinity,-Infinity,Infinity,y+r);block(-Infinity,Y-r,Infinity,Infinity);
  for(const [x0,y0,x1,y1] of rects)block(x0-r,y0-r,x1+r,y1+r);
  if(dist[s]===-2||dist[t]===-2)return null;
  let front=0,back=1;dist[s]=0;q[0]=s;turn[2*s]=turn[2*s+1]=0;
  const delta=[1,-1,nx,-nx];
  while(front<back){
    const c=q[front++];if(c===t)break;
    for(let i=0;i<4;i++){
      const v=c+delta[i],axis=i>>1;
      if(dist[v]===-1){dist[v]=dist[c]+1;q[back++]=v}
      if(dist[v]!==dist[c]+1)continue;
      const p=2*c+axis,k=2*v+axis,other=p^1;
      const from=turn[p]<=turn[other]+1?p:other, cost=turn[from]+(from!==p);
      if(turn[k]>cost){turn[k]=cost;parent[k]=from}
    }
  }
  if(dist[t]<0)return null;
  let last=2*t+(turn[2*t+1]<turn[2*t]),turns=turn[last],points=[b];
  while((last>>1)!==s){
    const prev=parent[last],u=prev>>1;
    if((prev&1)!==(last&1)&&u!==s)points.push([x+(u%nx)*h,y+Math.floor(u/nx)*h]);
    last=prev;
  }
  if(s!==t)points.push(a);
  return {length:dist[t]*h,turns,points:points.reverse()};
}
function unpack(spec,bits,staged=true){
  const boxes=Object.fromEntries(Object.entries(spec.boxes).map(([k,b])=>[k,b.slice()]));
  spec.patches.forEach(({name,index,cut},i)=>{if(!(bits&(1<<i)))boxes[name][index]=cut;});
  const base=boxes[spec.item],rect=staged?shift(base,spec.offset):base;
  delete boxes[spec.item];
  return {fixed:Object.values(boxes),rect,boxes};
}
function options(spec,bits,staged=true){
  const {fixed,rect}=unpack(spec,bits,staged),h=spec.grid||5,step=spec.step||5;
  const actions=[[0,0]];
  for(let d=step;d<=(spec.limit||80);d+=step)actions.push([d,0],[-d,0],[0,d],[0,-d]);
  const all=[];let before=null;
  for(const d of actions){
    if(!slide(rect,d,spec.bounds,fixed))continue;
    const obs=fixed.concat([shift(rect,d)]),cost=Math.abs(d[0])+Math.abs(d[1]);
    let target=null,guard=null;
    // A straight trip with aligned endpoints is feasible iff its inflated segment clears every box.
    const [s,t,w]=spec.target, r=w/2;
    const tube=[Math.min(s[0],t[0])-r,Math.min(s[1],t[1])-r,Math.max(s[0],t[0])+r,Math.max(s[1],t[1])+r];
    if(s[0]!==t[0]&&s[1]!==t[1])throw Error('Aligned demand required');
    if(!cost||!obs.some(b=>overlap(b,tube)))target=path(spec.bounds,obs,spec.target,h);
    const direct=!!target&&target.turns===0;
    if(!direct&&cost)continue;
    guard=path(spec.bounds,obs,spec.guard,h);
    if(!cost)before=guard;
    const ok=direct&&!!guard&&!!before&&guard.length<=before.length&&guard.turns<=before.turns+(spec.slack||0);
    all.push({d,id:d.join(','),cost,target,guard,direct,ok});
  }
  if(!all.length||all[0].cost!==0||!before)throw Error('Invalid baseline');
  const min=all.find(a=>a.ok)?.cost??null;
  return {bits,initial:all[0],one:all.find(a=>a.direct)||null,min,optimal:all.filter(a=>a.ok&&a.cost===min),valid:all.filter(a=>a.ok)};
}
function shared(worlds,field='optimal'){
  if(!worlds.length)throw Error('Empty belief');
  const feasible=worlds[0][field].filter(a=>worlds.every(w=>w[field].some(b=>a.id===b.id)));
  return {moves:feasible,impossible:worlds.every(w=>w.min===null),resolved:!!feasible.length||worlds.every(w=>w.min===null)};
}
function inspect(worlds,i){
  return [0,1].map(bit=>worlds.filter(w=>((w.bits>>i)&1)===bit)).filter(w=>w.length).map(w=>shared(w));
}
function solve(spec,staged=true){
  const worlds=Array.from({length:1<<spec.patches.length},(_,b)=>options(spec,b,staged));
  return {worlds,full:worlds.at(-1),common:shared(worlds),fallback:shared(worlds,'valid').moves[0]||null,
    resolves:spec.patches.map((p,i)=>inspect(worlds,i).every(a=>a.resolved))};
}
const api={path,unpack,options,solve,inspect,shared,shift,slide,overlap};
if(typeof module!=='undefined')module.exports=api;else host.MoveLess=api;
})(globalThis);
