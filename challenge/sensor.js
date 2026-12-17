'use strict';
const MoveLessSensor = ((M)=>{
function common(sets){return sets[0].filter(m=>sets.every(s=>s.includes(m)))}
function rays(w,h,x,y,n=72,horizon=8) {
  // Amanatides-Woo grid traversal. A 3/8 step angular offset avoids corner rays
  // on these boards. A measurement is the stopping index in a fixed cell list.
  const beams=[];
  for(let i=0;i<n;i++){
    const a=2*Math.PI*(i+0.375)/n,u=Math.cos(a),v=Math.sin(a);
    const dx=Math.abs(1/u),dy=Math.abs(1/v),line=[];
    line.stops=[];let xx=x,yy=y,sx=dx/2,sy=dy/2;
    while(Math.min(sx,sy)<=horizon){
      if(Math.abs(sx-sy)<1e-10)throw Error('Ray on corner');
      const r=Math.min(sx,sy);line.stops.push([x+.5+u*r,y+.5+v*r]);
      if(sx<sy){xx+=Math.sign(u);sx+=dx}else{yy+=Math.sign(v);sy+=dy}
      if(xx<0||xx>=w||yy<0||yy>=h){line.boundary=line.stops.pop();break;}
      line.push(xx+yy*w);
    }
    line.end=line.boundary||[x+.5+u*Math.min(sx,sy,horizon),y+.5+v*Math.min(sx,sy,horizon)]; beams.push(line);
  }
  return beams;
}
function partition(beams,occ){
  const obs=new Map();
  occ.forEach((g,i)=>{
    const signature=String.fromCharCode(...beams.map(line=>line.findIndex(cell=>g[cell])));
    if(!obs.has(signature))obs.set(signature,[]);
    obs.get(signature).push(i);
  });
  return [...obs.values()];
}
function score(groups,sets) {
  let bits=0,certified=0;
  for(const ids of groups){
    const p=ids.length/sets.length;
    bits-=p*Math.log2(p);
    if(common(ids.map(w=>sets[w])).length)certified+=ids.length;
  }
  return {bits:Math.round(bits*1e8)/1e8,certified};
}
function experiment(s,sets,n=72,range=8) {
  const layouts=sets.map((_,i)=>M.geometry(s,i,0).occ);
  const candidates=[],w=s.grid[0].length,h=s.grid.length;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if(layouts.some(g=>g[x+y*w]))continue;
    const groups=partition(rays(w,h,x,y,n,range),layouts);
    candidates.push({x,y,...score(groups,sets),groups});
  }
  const maxH=Math.max(...candidates.map(c=>c.bits)),maxC=Math.max(...candidates.map(c=>c.certified));
  const high=candidates.filter(c=>c.bits===maxH).sort((a,b)=>b.certified-a.certified);
  const best=candidates.filter(c=>c.certified===maxC).sort((a,b)=>b.bits-a.bits);
  const mean=v=>v.reduce((r,c)=>r+c.certified,0)/v.length;
  return {id:s.id,n:candidates.length,random:mean(candidates),entropyMean:mean(high),entropy:high[0],decision:best[0],
          strict:maxC>high[0].certified,ambiguous:maxC<16};
}
return {rays,partition,score,experiment};
})(typeof module!=='undefined'?require('./planner'):MoveLess);
if(typeof module!=='undefined')module.exports=MoveLessSensor;
