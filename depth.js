/* Range images of a synthetic volume model. Pinhole, first surface, no noise. */
(function(host){
'use strict';
const M=typeof module==='undefined'?host.MoveLess:require('./measure');
const heights={chair:80,panel:110,console:145,table:160,shelf:95,desk:77,wing:77};
const cameras=[
  [[710,155,130],[550,160,50],27], // initial view
  [[455,235,150],[495,365,60],40],
  [[640,122,150],[643,215,65],42],
  [[660,158,160],[620,40,120],43]
];
const norm=v=>{const r=Math.hypot(...v);return v.map(x=>x/r)};
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
function render(spec,bits,cam,width=96,height=64,shape=heights){
 const [p,t,fov]=cam, z=norm(t.map((u,i)=>u-p[i])),right=norm(cross(z,[0,0,-1])),down=cross(right,z);
 const scale=2*Math.tan(fov*Math.PI/360)/width;
 const scene=M.unpack(spec,bits),boxes={...scene.boxes,[spec.item]:scene.rect};
 const solids=Object.entries(boxes).map(([k,b])=>[b[0],b[1],0,b[2],b[3],shape[k]]);
 const result=new Uint16Array(width*height);
 for(let i=0;i<result.length;i++){
   const u=(i%width+.5-width/2)*scale,v=(Math.floor(i/width)+.5-height/2)*scale;
   const d=z.map((a,j)=>a+u*right[j]+v*down[j]);
   let best=Infinity;
   // Room walls and floor bound the farthest visible depth.
   for(let j=0;j<3;j++){
     if(j===2&&d[j]>=0)continue;
     const wall=j===2?0:spec.bounds[j+(d[j]>0?2:0)];
     if(d[j])best=Math.min(best,(wall-p[j])/d[j]);
   }
   for(const box of solids){
     let lo=0,hi=best;
     for(let j=0;j<3;j++){
       if(!d[j]){if(p[j]<box[j]||p[j]>box[j+3])hi=-1;continue}
       let a=(box[j]-p[j])/d[j],b=(box[j+3]-p[j])/d[j];
       lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
     }
     if(hi>=lo)best=lo;
   }
   result[i]=Math.round(best*10);
 }
 return result;
}
const west=[[45,155,145],[560,165,65],90];
const api={cameras,render,heights,west};
if(typeof module!=='undefined')module.exports=api;else host.Range=api;
})(globalThis);
