(function(){
  "use strict";
  const {line,dot,poly,label,box,tag}=window.pen;
  const ink="#142e35",green="#007d68",red="#d54629",mint="#53e7bc",blue="#346bd4",gold="#ffbb3c";
  // A station grid in 3 m units. Gate constraints apply to complete edges.
  const nodes=[[2,7],[5,7],[7,7],[9,7],[15,7],[17,7],[20,7],[20,4],[5,12],[20,12]];
  const edges=[[0,1],[1,2],[2,3,0],[3,4],[4,5,1],[5,6],[6,7],[1,8],[8,9],[9,6]];
  const distance=(i,j)=>3*Math.hypot(nodes[i][0]-nodes[j][0],nodes[i][1]-nodes[j][1]);
  function solve(p,windows){
    // Earliest arrival dominates at a node because remaining there is allowed.
    const arrival=nodes.map(()=>Infinity),back=[],closed=new Set();
    arrival[0]=p.start;
    while(true){
      let i=-1;
      for(let j=0;j<nodes.length;j++)
        if(!closed.has(j)&&arrival[j]<(i<0?Infinity:arrival[i]))i=j;
      if(i<0||i===7)break;
      closed.add(i);
      for(const [a,b,g] of edges){
        if(i!==a&&i!==b)continue;
        const j=i===a?b:a;
        const [from,to]=windows[g]||[0,Infinity];
        const leave=Math.max(arrival[i],from), end=leave+distance(i,j)/p.speed;
        if(end<=to+1e-8 && end<arrival[j]){
          arrival[j]=end; back[j]={i,j,leave,end,wait:leave-arrival[i]};
        }
      }
    }
    const route=[];
    for(let i=7;i!==0;i=back[i].i)route.unshift(back[i]);
    return {route,end:arrival[7],bypass:route.some(e=>e.i===8),wait:route.reduce((a,e)=>a+e.wait,0)};
  }
  const pos=(u,v,h=0)=>[48+30.5*u+15.2*v,305-9.4*u+15*v-h];
  const project=i=>pos(...nodes[i]);
  function paintStation(c,time,windows,plan,baseline,p){
    const pt=(a,b,h=0)=>pos(a,b,h);
    const stroke=(a,b,color,width,dash)=>line(c,[pt(...a),pt(...b)],color,width,dash);
    function surface(x,y,w,d,h,fill,edge=null,lw=1){
      poly(c,[pt(x,y,h),pt(x+w,y,h),pt(x+w,y+d,h),pt(x,y+d,h)],fill,edge,lw);
    }
    function solid(x,y,w,d,z,h,top,face,side){
      const a=pt(x,y+d,z),b=pt(x+w,y+d,z),k=pt(x+w,y,z);
      const A=pt(x,y+d,z+h),B=pt(x+w,y+d,z+h),K=pt(x+w,y,z+h);
      poly(c,[a,b,B,A],face,face,.6);poly(c,[b,k,K,B],side,side,.6);
      surface(x,y,w,d,z+h,top,top,.5);
    }
    function shadow(x,y,w,d,s=1){
      poly(c,[pt(x,y+d),pt(x+w,y),pt(x+w+s,y+.4*s),pt(x+w+s,y+d+.4*s),pt(x+s,y+d+.4*s)],"#20394820");
    }
    function sapling(x,y){
      shadow(x-.5,y-.5,1,1,1.3);
      solid(x-.5,y-.5,1,1,0,13,"#fbfffc","#b1c6c0","#849c99");
      surface(x-.39,y-.39,.78,.78,13.4,"#607763");
      const [a,b]=pt(x,y,15);
      line(c,[[a,b],[a,b-19]],"#725444",4);
      dot(c,a+4,b-25,14,"#306f5b");dot(c,a-6,b-27,12,"#4c9672");
      dot(c,a,b-36,11,"#74b687");dot(c,a-4,b-38,6,"#91cc97");
    }
    function bench(x,y){
      shadow(x,y,2.2,.65,.6);
      for(const u of [x+.2,x+1.8])solid(u,y,.17,.6,0,8,"#626967","#516061",ink);
      for(let k=0;k<3;k++)solid(x,y+.22*k,2.2,.17,8,2,"#dc9c55","#b46934","#8d572e");
      solid(x,y,2.2,.1,10,9,"#f7bc7b","#c27b3e","#8d572e");
    }
    function person(u,v,color,main=false){
      const [x,y]=pt(u,v);
      c.save();c.translate(x,y);c.scale(main?1.32:.78,main?1.32:.78);
      c.beginPath();c.ellipse(4,0,12,4,0,0,Math.PI*2);c.fillStyle="#142e3533";c.fill();
      if(main)dot(c,0,0,10,green,"white",3);
      const s=main?Math.sin(time*5)*3:1;
      line(c,[[-2-s,0],[-2,-13],[2,-13],[2+s,0]],ink,3.8);
      line(c,[[0,-12],[0,-21]],color,10);
      line(c,[[-5,-20],[-7,-12]],color,3.3);line(c,[[5,-20],[7,-13]],color,3.3);
      dot(c,0,-28,5,"#ac714c");dot(c,-1,-30,4.8,ink);c.restore();
    }
    // Raised slab, tracks, ballast and platform markings.
    for(let n=4;n>0;n--)surface(.13*n,.12*n,23,14,-14,"#14313c06");
    solid(0,0,23,14,-17,17,"#e0e7e2","#afc3c0","#90a7a5");
    surface(0,0,23,3,0,"#8ba2a3");
    for(let u=.1;u<23;u+=.6)surface(u,.18,.18,2.64,.1,"#526b6e");
    for(const v of [.75,2.25])solid(0,v,23,.16,0,3,"#d4dfdc","#425e62","#4c6364");
    surface(0,3,23,11,0,"#e8eae4");
    for(let x=0;x<24;x++)stroke([x,3],[x,14],"#ccd5d0",1);
    for(let y=3;y<=14;y++)stroke([0,y],[23,y],"#cad4ce",1);
    surface(0,3,23,.17,0,"#fefefa");
    surface(0,3.3,23,.22,0,"#f2b443");
    for(let x=.1;x<23;x+=.32)stroke([x,3.34],[x,3.47],"#ffe1a3",2);
    // Two articulated carriages move off at the 70 s departure.
    const shift=Math.pow(Math.max(time-70,0),1.45)*.34;
    c.save(); c.beginPath();c.rect(0,0,1000,600);c.clip();
    for(let car=0;car<2;car++){
      const u=.4+car*11.15+shift;
      if(u>31)continue;
      if(!car)solid(u+10.7,.58,.64,1.8,9,38,"#587174","#394f55",ink);
      solid(u,.35,10.85,2.27,5,51,"#fbfdfa","#e6efed","#679591");
      solid(u,.35,10.85,2.27,6,9,mint,"#009e87",green);
      solid(u,.39,10.85,2.23,26,22,"#436973","#173e48","#24535b");
      solid(u+.18,.53,10.49,1.9,56,4,"#d2dfde","#b5cccf","#8da6aa");
      for(let j=0;j<3;j++){
        solid(u+1.1+j*3.35,.95,1.5,1,60,4,"#f7fbfa","#95adb0","#78969c");
        for(let l=0;l<5;l++)stroke([u+1.28+j*3.35+l*.28,1.12,64.5],[u+1.28+j*3.35+l*.28,1.76,64.5],"#bed2d3",2);
      }
      for(let i=0;i<10;i++){
        const a=u+.23+i*1.05;
        if(i===1||i===8){
          solid(a,2.62,1,.04,6,43,"#53777f","#008a77",green);
          for(let k=0;k<2;k++)solid(a+.095+k*.45,2.665,.34,.02,25,17,ink,ink,ink);
          stroke([a+.5,2.7,7],[a+.5,2.7,48],ink,1);
        }else{
          solid(a,2.63,.88,.015,29,15,"#45626d","#48737e","#486c70");
          stroke([a+.15,2.65,29],[a+.45,2.65,44],"#679098",2.5);
        }
      }
      for(let k=0;k<2;k++)dot(c,...pt(u+10.86,.75+k*1.5,20),3,"#fff8c7");
    }
    c.restore();
    for(const [x,y] of [[1,4.6],[10,4.4],[18.2,4.5],[21.9,5.1]])person(x,y,["#dd7842","#4971b7","#607572","#dd9048"][Math.floor(x)%4]);
    bench(4,4.8);bench(11.1,4.8);sapling(3.2,4.8);sapling(14.1,4.8);
    const path=r=>[project(0),...r.route.map(e=>project(e.j))];
    const direct=path(baseline),bypass=[0,1,8,9,6,7].map(project);
    line(c,plan.bypass?direct:bypass,"#fff",7);
    line(c,plan.bypass?direct:bypass,plan.bypass?red:"#869c9b",3,[7,9]);
    line(c,path(plan),"#fff",13);line(c,path(plan),green,8);
    c.save();c.lineDashOffset=-time*2;line(c,path(plan),mint,3,[4,17]);c.restore();
    for(const [x,idx] of [[8,0],[16,1]]){
      const [lo,hi]=windows[idx],open=lo<=time&&time<hi;
      const e=p.verify===idx+1?0:p.error;
      const uncertain=!open && lo-2*e<=time && time<hi+2*e;
      const color=open?green:uncertain?"#975400":red;
      for(const [y,d] of [[3.65,2.4],[8,2.55]]){
        shadow(x-.23,y,.46,d,.66);
        solid(x-.23,y,.46,d,0,5,"#d0dcd7","#789598","#648084");
        solid(x-.15,y,.3,d,5,21,"#f9ffff","#86a9ae","#abcdd2");
        for(let k=0;k<=3;k++)solid(x-.2,y+k*d/3,.4,.06,0,27,"#eef1ed","#728f97","#79979c");
        solid(x-.22,y,.44,d,26,3,"#f7fcfc","#466974","#577780");
      }
      for(const v of [6,8])solid(x-.25,v-.14,.5,.28,0,20,color,"#203f49","#607b81");
      if(uncertain){
        stroke([x,6.1,17],[x,7.9,17],gold,7,[3,6]);
      }else if(!open){
        stroke([x,6.1,17],[x,7.9,17],"white",10);stroke([x,6.1,17],[x,7.9,17],red,8,[5,6]);
        stroke([x,6.1,7],[x,7.9,7],red,3);
      }
      const [a,b]=pt(x,7,0);
      line(c,[[a,b-31],[a,b-74]],ink,1.6);dot(c,a,b-31,4,color,"white",2);
      tag(c,(idx?"G2":"G1")+(open?"  Open":uncertain?"  Unsure":"  Closed"),a,b-88,color,"white",18);
    }
    for(const [x,y] of [[1.45,10.7],[10,9.95],[18,10.4],[22,9.5]])sapling(x,y);
    bench(2.2,10.7);bench(11.3,10.1);
    person(7,10.5,blue);person(14.4,10.1,"#d96f35");person(20.8,10.7,"#93709c");
    for(const [idx,name] of [[0,"A"],[7,"B"]]){
      const [x,y]=project(idx);dot(c,x,y,15,ink,"white",3);label(c,name,x,y,18,"white",700);
    }
    for(const e of plan.route){
      if(time>e.end)continue;
      const a=nodes[e.i],b=nodes[e.j],t=Math.max(0,(time-e.leave)/(e.end-e.leave));
      person(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),"#fbb62d",true);
      break;
    }
    // Time chart shows both crossing windows and the boarding cutoff.
    box(c,24,20,259,76,"#ffffffed",12,"#d2ddd7");
    label(c,"PLATFORM  4",43,43,17,"#587370",700,"left");
    label(c,time<70?"Departs in "+Math.ceil(70-time)+" s":"Train departed",43,72,24,ink,700,"left");
    const scale=s=>400+s*5.45;
    for(let i=0;i<2;i++){
      const y=520+i*33;
      label(c,"G"+(i+1),371,y,18,ink,700);
      box(c,400,y-8,545,16,"#edc3b9",5);
      const [l,h]=windows[i];
      if(p.error && p.verify!==i+1){
        const from=Math.max(0,l-2*p.error),to=Math.min(100,h+2*p.error);
        box(c,scale(from),y-8,scale(to)-scale(from),16,gold,5);
      }
      box(c,scale(l),y-8,scale(Math.min(100,h))-scale(l),16,green,5);
    }
    const bar=(s,color,width)=>line(c,[[scale(s),505],[scale(s),566]],color,width);
    bar(70,"#9f3c26",2);bar(Math.min(time,100),"#fff",6);bar(Math.min(time,100),ink,3);
    for(const n of [0,20,40,70,100])label(c,n===70?"Train · 70 s":n+" s",scale(n),581,17,n===70?"#a73b23":"#566c6b",600);
  }
  window.lab(1,{
    title:"The phantom route", category:"Temporal routing",
    question:"Can you catch a train through two gates that are never open at the same time?",
    intro:"Try ±5 seconds at the default speed. Review G2, then G1. Only one recording can confirm that you will board. Now reverse the gates and compare the merged map with the actual journey.",
    method:"Merging scans keeps every gate seen open at least once. The green path uses earliest-arrival search with waiting. Each crossing must finish by the earliest possible closure. Amber bands mark when a gate might switch. Each gate changes once. Reviewing a simulated recording reveals one exact switch time at the centre of its band. A second search tests the most optimistic timing. Boarding closes at 70 seconds.",
    controls:[["order","Gate schedule",["G1 first","G2 first","Overlapping"],0],["speed","Travel speed",.6,1.6,.1,1.2," m/s"],["error","Timing uncertainty",0,12,1,0," s","±"],["verify","Review one recording",["Scans only","G1 · verify timing","G2 · verify timing"],0]],
    legend:[[green,"Feasible path"],["#849a98","Alternative"],[red,"Closed"],[gold,"Uncertain interval"]],
    duration:26,
    build(p){
      const early=[0,22],late=[43,Infinity];
      const observed=[[early,late],[late,early],[[0,48],[20,Infinity]]][p.order];
      const bounds=delta=>observed.map(([l,h],i)=>p.verify===i+1?[l,h]:[l?l+delta:0,h-delta]);
      const windows=bounds(p.error);
      const start={start:0,speed:p.speed};
      const plan=solve(start,windows),base=solve(start,[]),best=solve(start,bounds(-p.error));
      const show=v=>Number(v.toFixed(1))+" s";
      const wait=plan.wait>.01?"Wait "+show(plan.wait)+" at G2. ":"";
      const margin=70-plan.end;
      const uncertain=margin<=1e-8 && best.end<70-1e-8;
      const verified=p.verify?observed[p.verify-1]:null;
      const proof=verified?"G"+p.verify+(verified[0]?" opens at "+show(verified[0]):" closes at "+show(verified[1]))+". ":"";
      const explanation=plan.bypass?"Take the bypass. ":wait;
      const outcome=margin>1e-8?"Catch the train with "+show(margin)+" to spare.":Math.abs(margin)<1e-8?"The doors close on arrival.":"Miss the train by "+show(-margin)+".";
      const note=uncertain?proof+"Best case "+show(best.end)+". "+(verified?"The other gate still makes the connection uncertain.":"Which recording would tell you whether the shortcut works?"):proof+explanation+outcome;
      return (c,t)=>{
        const time=t*100;paintStation(c,time,windows,plan,base,p);
        return {time:"+"+Math.floor(time)+" s",metrics:[["Merged map",show(base.end)],["Feasible arrival",show(plan.end)],["Boarding",margin>1e-8?"On time":uncertain?"At risk":"Missed"]],note};
      };
    }
  });
})();
