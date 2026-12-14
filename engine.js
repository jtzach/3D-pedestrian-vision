(function(){
  "use strict";
  const demos = new Map();
  window.demos = demos;
  window.lab = (id,spec) => {
    if(demos.has(id)) throw new Error("Duplicate lab " + id);
    demos.set(id,spec);
  };
  function path(c,pts) {
    c.beginPath();
    for(let i=0;i<pts.length;i++) {
      if(i) c.lineTo(...pts[i]); else c.moveTo(...pts[i]);
    }
  }
  function finish(c,fill,stroke,width) {
    if(fill){c.fillStyle=fill;c.fill();}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
    c.restore();
  }
  function line(c,pts,color,width=2,dash=[]) {
    c.save();path(c,pts);
    c.lineJoin="round";c.lineCap="round";c.setLineDash(dash);finish(c,null,color,width);
  }
  function poly(c,pts,fill,stroke=null,width=1) {
    c.save();path(c,pts);c.closePath();c.lineJoin="round";finish(c,fill,stroke,width);
  }
  function box(c,x,y,w,h,fill,r=0,stroke=null,width=1) {
    c.save();c.beginPath();c.roundRect(x,y,w,h,r);finish(c,fill,stroke,width);
  }
  function dot(c,x,y,r,fill,stroke=null,width=1) {
    c.save();c.beginPath();c.arc(x,y,r,0,Math.PI*2);finish(c,fill,stroke,width);
  }
  function label(c,text,x,y,size=20,color="#142e35",weight=600,align="center") {
    c.save();c.fillStyle=color;c.font=weight+" "+size+"px Arial, sans-serif";
    c.textAlign=align;c.textBaseline="middle";c.fillText(text,x,y);c.restore();
  }
  function tag(c,text,x,y,bg="#142e35",fg="#ffffff",size=18) {
    c.save();c.font="600 "+size+"px Arial, sans-serif";
    const w=c.measureText(text).width+20;
    box(c,x-w/2,y-size/2-6,w,size+12,bg,7);
    label(c,text,x,y+1,size,fg,600);c.restore();
  }
  function at(pts,f) {
    const ds=pts.slice(1).map(([x,y],i)=>Math.hypot(x-pts[i][0],y-pts[i][1]));
    let t=Math.max(0,Math.min(f,1))*ds.reduce((a,b)=>a+b,0);
    for(let i=0;i<ds.length;i++){
      if(t<=ds[i] && ds[i]>0) return pts[i].map((x,j)=>x+(pts[i+1][j]-x)*t/ds[i]);
      t-=ds[i];
    }
    return pts[pts.length-1];
  }
  window.pen={line,poly,box,dot,label,tag,at};
})();
