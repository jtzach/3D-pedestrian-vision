(function(){
"use strict";
const navy="#142e4b",muted="#567598",white="#fff",blue="#184ce0",red="#c64b24",green="#087760";
const pt=(x,y,h=0)=>[196+53*x+23*y,227+13*x-35*y-h];
function paint(c,side,chosen,valid,t,undecided=false){
  const r=c.canvas.width/1000;
  c.setTransform(r,0,0,r,0,0);c.clearRect(0,0,1000,580);
  c.lineCap=c.lineJoin="round";
  function path(a){c.beginPath();a.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));}
  function poly(a,f){
    path(a);c.closePath();c.fillStyle=f;c.fill();
  }
  function line(a,f,w=2,dash=[],phase=0){
    path(a);c.strokeStyle=f;c.lineWidth=w;c.setLineDash(dash);c.lineDashOffset=phase;c.stroke();c.setLineDash([]);
  }
  function dot(x,y,r,f,s,d=1){
    c.fillStyle=f;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
    if(s){c.strokeStyle=s;c.lineWidth=d;c.stroke();}
  }
  function tag(label,x,y,bg=navy,fg=white,size=21){
    c.font="bold "+size+"px Arial";const w=c.measureText(label).width+26;
    c.beginPath();c.roundRect(x-w/2,y-size/2-8,w,size+16,8);
    c.fillStyle=bg;c.fill();c.fillStyle=fg;c.textAlign="center";c.textBaseline="middle";
    c.fillText(label,x,y+1);
  }
  function tile(x,y,w,d,h,f){
    poly([pt(x,y,h),pt(x+w,y,h),pt(x+w,y+d,h),pt(x,y+d,h)],f);
  }
  function cuboid(x,y,w,d,z,h,top,front,end){
    const H=z+h;
    poly([pt(x,y,z),pt(x+w,y,z),pt(x+w,y,H),pt(x,y,H)],front);
    poly([pt(x+w,y,z),pt(x+w,y+d,z),pt(x+w,y+d,H),pt(x+w,y,H)],end);
    tile(x,y,w,d,H,top);
  }
  function pole(x,y,z,h,w,color){line([pt(x,y,z),pt(x,y,z+h)],color,w);}
  function tree(x,y){
    tile(x-.33,y-.66,1,.95,0,"#15314418");
    cuboid(x-.34,y-.34,.68,.68,0,17,"#d1ddd7","#83999d","#aabfc0");
    tile(x-.26,y-.26,.52,.52,17.1,"#546e56");
    pole(x,y,15,28,5,"#655343");
    const [u,v]=pt(x,y,48);
    dot(u+4,v+3,17,"#2f6959");dot(u-6,v+2,15,"#46876a");dot(u+5,v-8,13,"#50a17e");
    dot(u-5,v-10,13,"#7ab893");dot(u-8,v-15,7,"#a4cf9e");
  }
  function bench(x,y){
    tile(x+.1,y-.22,1.66,.66,0,"#18345923");
    for(const a of [x+.13,x+1.22])cuboid(a,y,.11,.44,0,11,navy,navy,"#41617c");
    for(let i=0;i<4;i++)cuboid(x,y+.135*i,1.54,.12,10,3,"#f2b34e","#a75827","#b87432");
    for(let i=0;i<2;i++)cuboid(x,y+.5,1.54,.07,13+i*7,6,"#ffc971","#d28236","#af5f2d");
  }
  function person(x,y,colour,focus=false,walking=0){
    const [a,b]=pt(x,y);c.save();c.translate(a,b);
    if(!focus)c.scale(.8,.8);
    c.fillStyle="#182c4729";c.beginPath();c.ellipse(6,0,14,5,0,0,2*Math.PI);c.fill();
    if(focus)dot(0,0,11,colour,white,3);
    const dx=Math.sin(walking)*3;
    line([[-3+dx,0],[-2,-16],[2,-16],[4-dx,0]],"#20334e",4.6);
    line([[0,-15],[0,-25]],colour,13);
    line([[-6,-24],[-8-dx,-14]],colour,4);line([[6,-24],[8+dx,-14]],colour,4);
    dot(0,-35,6.6,"#bf7951");dot(-1,-38,5.9,"#182e49");c.restore();
  }
  // Sunken rails, raised concourse and blue station tiles.
  for(let i=6;i>0;i--)tile(-1.35+.029*i,-4.7-.035*i,13.8,9.4,-13-i*.9,"#15355306");
  cuboid(-1.35,-4.7,13.8,9.4,-16,16,"#e4ebee","#a1b6c4","#7b95aa");
  for(let x=-1.25;x<=10.5;x+=.5)line([pt(x,-4.7),pt(x,4.7)],"#c8d6df",.8);
  for(let y=-4.5;y<=4.6;y+=.5)line([pt(-1.35,y),pt(10.5,y)],"#c8d6df",.8);
  tile(10.48,-4.7,1.97,9.4,0,"#8ea5b7");
  for(let y=-4.65;y<4.6;y+=.36)tile(10.49,y,1.94,.17,1,"#395268");
  for(const x of [10.82,12.09])cuboid(x,-4.7,.1,9.4,1,2,"#e2e8ec","#647887","#667c91");
  tile(10.25,-4.7,.12,9.4,0,"#efab33");
  for(let y=-4.7;y<4.69;y+=.22)tile(10.28,y,.08,.08,1,"#ffdf83");
  // Platform train viewed obliquely from the front.
  for(const sy of [.2,-4.15]){
    cuboid(10.73,sy,1.46,4.18,7,67,"#e6edf2","#153d76","#12488d");
    cuboid(10.73,sy,1.46,4.18,12,6,"#80bff1","#35ccbc","#35ccbc");
    for(let i=0;i<6;i++)cuboid(12.2,sy+.1+i*.677,.017,.57,33,30,"#5b839c","#233e5d","#96b5d3");
    cuboid(10.75,sy+.06,1.42,4.06,73,4,white,"#d7e4f3","#b2c8e5");
    for(let i=0;i<2;i++){
      cuboid(11,sy+.47+2.02*i,.87,1.1,77,5,"#e2eaf3","#859fba","#a9bace");
      for(let j=0;j<4;j++)line([pt(11.13,sy+.66+i*2.02+j*.2,82.1),pt(11.75,sy+.66+i*2.02+j*.2,82.1)],"#a0b6cc",1.3);
    }
    cuboid(10.81,sy-.02,1.3,.04,32,28,navy,navy,navy);
    line([pt(10.9,sy-.08,54),pt(11.99,sy-.08,54)],"#4e6d91",3);
    for(const x of [10.93,11.98])dot(...pt(x,sy-.07,24),4,"#fff8bc");
  }
  // Glazed facade and a central island separating the two passages.
  for(let i=0;i<9;i++){
    const x=-1.31+i;
    cuboid(x,4.48,.99,.1,0,33,"#ecfbff","#bdd9e498","#a1bdc8");
    pole(x,4.56,0,35,3.8,"#8da6b6");
  }
  line([pt(-1.31,4.52,34),pt(7.7,4.52,34)],white,5);
  tile(4.26,-1.85,2.77,3.3,1,"#2742631c");
  cuboid(4.05,-1.58,2.8,3.16,0,39,"#fff","#9eb5c0","#6d889e");
  cuboid(4.1,-1.54,2.7,3.08,39,4,"#f8fafc","#547ea4","#3c648a");
  for(let j=0;j<5;j++)cuboid(4.22+j*.51,-1.59,.41,.035,7,25,"#b8d5dd","#46718a","#39617d");
  tile(4.36,-1.25,2.16,2.5,43.2,"#c0d0cc");
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    const [a,b]=pt(4.68+.54*i,-.78+.78*j,48);
    dot(a,b,13,(i+j)%3?"#6ca584":"#3f7b69");dot(a-3,b-4,9,"#8dbe92");
  }
  for(const [x,y] of [[-.6,2.9],[1.35,2.9],[6.68,4.01]])tree(x,y);
  person(1.6,1.29,"#357880");person(6.7,1.94,"#d28a3a");person(9.52,-.72,"#3065bd");
  function branch(sign){
    return [[0,0],[3,0],[3,sign*3],[7,sign*3],[(side===sign?9.8:7.85),sign*3]];
  }
  const route=branch(chosen),old=branch(-chosen).slice(1);
  const pts=a=>a.map(v=>pt(...v));
  line(pts(old),white,10);line(pts(old),"#7791a6",5,[8,10]);
  if(undecided){
    line(pts(route.slice(1)),white,10);line(pts(route.slice(1)),"#7791a6",5,[8,10]);
    line(pts(route.slice(0,2)),white,17);line(pts(route.slice(0,2)),blue,9);
  }else{
    line(pts(route),white,17);line(pts(route),valid?blue:red,10);
    line(pts(route),valid?"#a1c8ff":"#ffbd91",3,[3,21],-t*135);
    for(let i=0;i<4;i++)dot(...pt(...route[i]),7,white,valid?blue:red,4);
  }
  // Two copies of the same visible landmark.
  bench(3.43,3.7);bench(3.43,-4.14);
  for(const [y,d] of [[-4.67,.88],[-2.15,4.3],[3.79,.88]]){
    cuboid(7.9,y,.23,d,0,41,"#f5fcff","#5a748f","#91b7cc");
    for(let j=0;j<d;j+=.55)pole(8.13,y+j,0,43,3,"#608297");
    cuboid(7.86,y,.31,d,41,4,white,"#455f79","#628198");
  }
  for(const sign of [-1,1]){
    const center=sign*3,open=sign===side,color=open?green:red;
    for(const yy of [center-.87,center+.7]){
      cuboid(7.72,yy,.6,.21,0,23,"#f3f8fd","#355877","#7794b0");
      cuboid(7.76,yy+.03,.52,.15,23,3,color,color,color);
    }
    if(!open){
      const cross=[pt(8,center-.76,20),pt(8,center+.76,20)];
      line(cross,white,12);line(cross,red,9,[7,7]);
    }
    const [x,y]=pt(8,center,0);
    const labelY=sign===1?y-76:y+61;
    line([[x,y+(sign===1?-32:14)],[x,labelY]],color,2);
    tag(open?"Open":"Closed",x,labelY,color);
    if(open)dot(...pt(9.8,center),11,blue,white,4);
  }
  // Station clock marks the first ambiguous turn.
  const [cx,cy]=pt(2.15,.42,65);
  pole(2.15,.42,0,65,6,navy);dot(cx,cy,20,white,navy,5);
  line([[cx,cy-13],[cx,cy],[cx+9,cy+3]],navy,3);
  const [a,b]=pt(0,0);dot(a,b,10,navy,white,3);
  tag("Start",a-67,b-6,navy);
  tag("Clock",cx-76,cy,navy);
  tag("Bench  0.65",489,47,chosen===1?blue:navy);
  tag("Bench  0.95",292,474,!undecided&&chosen===-1?(valid?blue:red):navy);
  for(const [x,y] of [[.25,-2.14],[1.46,-3.18]])tree(x,y);
  // The travelling figure follows the selected route. Time uses scene distances.
  const lengths=route.slice(1).map(([x,y],i)=>Math.hypot(x-route[i][0],y-route[i][1]));
  let offset=undecided?lengths[0]:t*lengths.reduce((x,y)=>x+y);
  for(let i=0;i<lengths.length;i++){
    const k=lengths[i];
    if(offset<=k||i===lengths.length-1){
      const [x,y]=route[i],[u,v]=route[i+1];
      person(x+(u-x)*offset/k,y+(v-y)*offset/k,valid||undecided?"#ef941a":red,true,t*72);break;
    }
    offset-=k;
  }
}
window.drawStation=paint;
})();
