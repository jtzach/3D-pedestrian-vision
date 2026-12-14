(() => {
"use strict";
const {line,poly,box,dot,label,tag,at}=window.pen;
const ink="#142e35", green="#007d68", blue="#346bd4", red="#da5033", amber="#e8a12c", white="#ffffff";
const span=n=>Array.from({length:n},(_,i)=>i);
const pair=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
function tree(c,x,y,r){
  dot(c,x+3,y+5,r,"#16303222");
  dot(c,x,y,r,"#80ad8b");
  dot(c,x-r*.17,y-r*.2,r*.76,"#a4c69c");
  dot(c,x-r*.29,y-r*.4,r*.38,"#c6daab");
}
window.lab(4,{
  title:"Concourse crossing",category:"Multi-agent planning",
  question:"Can delivery robots share a concourse without meeting head-on or blocking one another?",
  intro:"Release four streams of robots from opposing doors. Switch to reserved routes to see when it pays to wait or take a longer path.",
  method:"Independent robots choose shortest grid paths without considering one another. The coordinated planner uses breadth-first search over position and time, reserving paths in release order and allowing waits outside. Conflicts count pairs occupying one tile or swapping tiles in a tick, with no emergency stops simulated. This tests scheduling on a fixed map with perfect timing. Overhead video could supply actual arrival times and obstacles.",
  controls:[["policy","Planning",["Independent","Reserved routes"],1],["gap","Wave interval",1,5,1,2," s"],["waves","Waves",2,9,1,6,""]],
  legend:[[green,"East / west"],[blue,"North / south"],[red,"Conflict"]],duration:22,
  build(p){
    const xs=13,N=117, xy=i=>[188+i%xs*52,92+Math.floor(i/xs)*52];
    const gates=[52,64,6,110], barriers=[14,15,16,27,28,29,22,23,24,35,36,37];
    const closed=new Set([...barriers,...barriers.map(i=>116-i)]);
    const adjacent=span(N).map(i=>[i+1,i-1,i+xs,i-xs,i].filter(j=>
      j>=0&&j<N&&Math.abs(i%xs-j%xs)<=1&&!closed.has(j)));
    const jobs=span(p.waves).flatMap(w=>gates.map((s,k)=>({s,k,start:w*p.gap+(k>=2?2:0)}))).sort((a,b)=>a.start-b.start);
    function plan(reserve){
      const spots=new Set(), swaps=new Set();
      const agents=jobs.map(({s,k,start})=>{
        const target=116-s;
        // The extra cell (N) is an unconstrained staging area outside each door.
        let level=new Map([[N,[]]]), time=start;
        while(!level.has(target)){
          const next=new Map();
          for(const [i,path] of level) for(const j of (i===N?[s,N]:adjacent[i])){
            if(next.has(j)||(j!==N&&spots.has(time*N+j))||(i!==N&&swaps.has((time*N+i)*N+j))) continue;
            next.set(j,path.concat(j));
          }
          level=next;
          time++;
        }
        const path=level.get(target);
        if(reserve) path.forEach((v,t)=>{
          if(v!==N) spots.add((t+start)*N+v);
          if(t&&path[t-1]!==N) swaps.add(((t+start)*N+v)*N+path[t-1]);
        });
        return {start,path,k,end:time-1};
      });
      const end=Math.max(...agents.map(a=>a.end)), contacts=[];
      for(let t=0;t<=end;t++) for(const [i,a] of agents.entries()){
        const j=t-a.start,v=a.path[j],w=a.path[j+1];
        if(!(v<N)) continue;
        for(const b of agents.slice(0,i)){
          const n=t-b.start;
          if(v===b.path[n]) contacts.push([t,xy(v)]);
          else if(w<N&&w===b.path[n]&&v===b.path[n+1]) contacts.push([t+.5,pair(xy(v),xy(w),.5)]);
        }
      }
      return {agents,end,contacts};
    }
    const ref=plan(false), run=p.policy?plan(true):ref;
    return (c,t)=>{
      const now=t*run.end;
      box(c,138,43,724,522,"#d1dcd7",22);
      box(c,144,37,712,518,"#fbfbf5",20,"#8ba69f",3);
      for(const i of span(N)){
        const [x,y]=xy(i);
        box(c,x-25,y-25,50,50,(i%xs===6||Math.floor(i/xs)===4)?"#e1ede8":"#eff2ec",3);
        if(!closed.has(i)) dot(c,x,y,1.7,"#a8bdb5");
      }
      for(const x of [214,630]) for(const y of [118,378]){
        box(c,x+3,y+4,156,104,"#183c3c24",12);
        box(c,x,y,156,104,"#dae3d3",12,"#9eb3a4",2);
        for(const j of span(3)) tree(c,x+32+45*j,y+43+(j%2)*14,24+j*2);
        for(const j of span(3)) line(c,[[x+22,y+83+4*j],[x+134,y+83+4*j]],"#b88d5a",3);
      }
      gates.forEach((s,k)=>{
        const [x,y]=xy(s),color=k<2?green:blue;
        box(c,x-25,y-25,50,50,color+"22",4,color,2);
        tag(c,["West","East","North","South"][k],[77,923,500,500][k],[300,300,30,570][k],color);
      });
      const active=[];
      for(const a of run.agents){
        const u=now-a.start, n=Math.floor(u);
        if(u<0||now>a.end||a.path[n]===N) continue;
        const route=a.path.slice(n,n+5).map(xy),pos=pair(route[0],route[1]||route[0],u-n);
        const color=a.k<2?green:blue;
        if(route.length>1)line(c,[pos,...route.slice(1)],color+"90",4,[6,6]);
        active.push([pos,color,route.find(([x,y])=>x!==route[0][0]||y!==route[0][1])]);
      }
      for(const [[x,y],color,next] of active){
        dot(c,x+2,y+4,18,"#1733332e");
        c.save(); c.translate(x,y);
        if(next)c.rotate(Math.atan2(next[1]-y,next[0]-x));
        box(c,-18,-17,36,34,color,10,white,2);
        box(c,-12,-11,15,22,"#ffffff40",4);
        line(c,[[6,-6],[11,0],[6,6]],white,3);
        c.restore();
      }
      for(const [time,[x,y]] of run.contacts) if(Math.abs(time-now)<.48){
        dot(c,x,y,24+Math.abs(time-now)*19,red+"32",red,3);
        dot(c,x,y,15,red);label(c,"!",x,y+1,22,white,700);
      }
      return {time:now.toFixed(1)+" s",metrics:[["Delivered",run.agents.filter(a=>now>=a.end).length+" / "+jobs.length],["Conflicts so far",String(run.contacts.filter(([u])=>u<=now).length)],["All clear",run.end+" s"]],
        note:p.policy?"Reserving tiles prevents all "+ref.contacts.length+" predicted conflicts. The final robot takes "+(run.end-ref.end)+" extra seconds to arrive compared with unchecked travel.":"Unchecked travel predicts "+ref.contacts.length+" conflicts over the full run. Robots pass through one another to expose the scheduling errors."};
    };
  }
});

// Each block is a rectangle. Its parallel shadow is the convex hull of its
// footprint and a translated copy. A reverse ray tests the same volume.
window.lab(7,{
  title:"Moving shade",category:"Pedestrian exposure",
  question:"When is a longer walk worth taking for shade as the sun moves across a city?",
  intro:"Compare a direct walk with a route chosen for the shadows expected at arrival on each street. Change the departure hour and skyline to watch the preferred path shift.",
  method:"A stylized sun projects rectangular buildings onto a street grid. Dynamic programming searches walks up to twice the direct duration at fixed speed, minimizing travel minutes plus a penalty per sunlit minute. Each link samples moving shadows at 12 instants. This estimates direct sunlight only. Photogrammetry could replace the schematic heights.",
  controls:[["hour","Departure hour",8,16,1,10,":00"],["weight","Sun penalty",0,6,.5,3,"×"],["scale","Building heights",50,200,10,110,"%"]],
  legend:[[green,"Chosen walk"],[red,"Direct walk"],["#8b9db2","Shade"],[amber,"Sunlight"]],duration:21,
  build(p){
    const buildings=span(15).map(i=>{
      const x=70+i%5*172+16,y=98+Math.floor(i/5)*142+16;
      const gap=(i*17)%47;
      return [x,y+(i>=5&&i<10?gap:0),x+140,y+110-(i>=5&&i<10?0:gap),
        [32,56,48,38,32,14,24,15,22,12,100,35,105,24,100][i]*p.scale/100];
    });
    const sun=m=>[(p.hour+m/60-12)*.36,-.65-Math.abs(p.hour+m/60-12)*.05];
    const pos=i=>[70+i%6*172,98+Math.floor(i/6)*142];
    function shaded([x,y],m){
      const [u,v]=sun(m);
      return buildings.some(([l,t,r,b,h])=>{
        const lo=Math.max(0,(y-t)/v),hi=Math.min(h,(y-b)/v);
        return hi>=lo&&Math.min(x-u*lo,x-u*hi)<=r&&Math.max(x-u*lo,x-u*hi)>=l;
      });
    }
    function extend(a,i,j){
      const duration=Math.abs(i-j)===1?6:5;
      let light=0;
      for(let k=0;k<12;k++){
        const f=(k+.5)/12;
        if(!shaded(pair(pos(i),pos(j),f),(a.ticks+f*duration)/2)) light+=duration/24;
      }
      return {ticks:a.ticks+duration,light:a.light+light,route:a.route.concat(j),times:a.times.concat((a.ticks+duration)/2)};
    }
    const start={ticks:0,light:0,route:[6],times:[0]},dp=span(61).map(()=>new Map());
    dp[0].set(6,start);
    let direct=start;
    for(let i=6;i<11;i++) direct=extend(direct,i,i+1);
    let best=direct;
    const cost=a=>a.ticks/2+p.weight*a.light;
    for(const level of dp) for(const [i,a] of level){
      if(i===11){if(cost(a)<cost(best)-1e-7)best=a;continue;}
      for(const j of [i+1,i-1,i+6,i-6]){
        if(j<0||j>=24||Math.abs(j%6-i%6)>1) continue;
        const b=extend(a,i,j),dest=dp[b.ticks];
        if(dest&&(!dest.has(j)||dest.get(j).light>b.light)) dest.set(j,b);
      }
    }
    const route=best.route.map(pos),total=best.ticks/2;
    return (c,t)=>{
      const now=t*total,[u,v]=sun(now);
      box(c,0,0,1000,600,"#fff1c8");
      for(const x of span(6)) line(c,[pos(x),pos(x+18)],"#fffbdf",22);
      for(const i of [0,6,12,18]) line(c,[pos(i),pos(i+5)],"#fffbdf",22);
      for(const [l,y,r,b,h] of buildings){
        const dx=u*h,dy=v*h;
        const [a,d]=dx<0?[r,l]:[l,r];
        poly(c,[[a,b],[d,b],[d+dx,b+dy],[d+dx,y+dy],[a+dx,y+dy],[a,y]],"#99adbc");
      }
      for(const [l,y,r,b,h] of buildings){
        const H=Math.min(13,h*.11);
        box(c,l,y,r-l,b-y,"#aa9f90",2);
        box(c,l,y-H,r-l,b-y,"#f6f1e7",2,"#bbae9d",1.5);
        box(c,l+6,y-H+6,r-l-12,b-y-12,"#e8dfd1",1,"#d1c7b9");
        for(let x=l+13;x<r-32;x+=35){
          box(c,x+3,y+15-H,26,17,"#b5aea2");
          box(c,x,y+12-H,26,17,"#fcf9ef",1);
          dot(c,x+13,y+20-H,6,"#c9c4b8");
        }
        for(let k=1;k<=5;k++) box(c,l+k*22,b-H+1,12,Math.max(1,H-2),"#77888a");
      }
      line(c,[pos(6),pos(11)],red,6,[10,7]);
      line(c,route,white,13);
      line(c,route,green,8);
      for(const i of [6,11])dot(c,...pos(i),12,white,green,6);
      tag(c,"Start",70,192); tag(c,"Finish",930,192);
      let index=1;
      while(index<route.length-1&&now>best.times[index])index++;
      const f=(now-best.times[index-1])/(best.times[index]-best.times[index-1]);
      const pt=pair(route[index-1],route[index],f),dark=shaded(pt,now);
      dot(c,...pt,20,white);dot(c,...pt,16,dark?blue:amber);dot(c,...pt,7,ink);
      box(c,0,0,1000,65,"#fcfcf6");
      label(c,"Sun position",38,33,20,ink,700,"left");
      label(c,"East",240,33);label(c,"West",754,33);
      line(c,[[285,33],[710,33]],"#e6dbc4",4);
      // East (morning) to west (evening).
      const sx=285+425*(p.hour-8+now/60)/8.5;
      dot(c,sx,33,22,"#f9d782");dot(c,sx,33,13,amber);
      tag(c,dark?"In shade":"In sun",901,33,dark?blue:"#905b10");
      box(c,0,553,1000,47,"#fcfcf6");
      label(c,"Direct",42,577,19,red,700,"left");label(c,"Chosen",528,577,19,green,700,"left");
      for(const [x,a] of [[128,direct],[624,best]]){
        box(c,x,568,a.ticks*5,17,"#8b9db2",4);
        box(c,x,568,a.light*10,17,amber,3);
      }
      const clock=p.hour*60+Math.round(now);
      return {time:String(Math.floor(clock/60)).padStart(2,"0")+":"+String(clock%60).padStart(2,"0"),
        metrics:[["Walk time",total+" min"],["Time in sun",best.light.toFixed(1)+" min"],["Time in shade",(total-best.light).toFixed(1)+" min"]],
        note:best===direct?"The direct path wins at this setting, with "+direct.light.toFixed(1)+" minutes of sun. Try increasing the sun penalty or changing the hour.":"An extra "+(total-15)+" minutes of walking saves "+(direct.light-best.light).toFixed(1)+" minutes in direct sun. The bars show the whole trip."};
    };
  }
});

window.lab(10,{
  title:"Bridge works",category:"Construction planning",
  question:"Which repair sequence keeps walking detours shortest while five bridges undergo the same amount of work?",
  intro:"One new repair starts every week and lasts two weeks. Watch where walkers divert when adjacent bridges close, then compare all 120 possible schedules.",
  method:"Five pedestrian bridges sit 180 metres apart on two parallel river walks. Each weekday, local walkers take the nearest open crossing at 75 metres per minute. We enumerate all repair orders and minimize total added walking time over six weeks with fixed daily demand and no crowding effects. Time-lapse images could update the closure dates as works progress.",
  controls:[["policy","Work order",["West to east","Skip neighbours","Least delay"],0],["volume","Busiest district",["Market","School","Offices"],1],["boost","Peak demand",1,5,.5,3,"×"]],
  legend:[[red,"Work zone"],[green,"Open crossing"],[blue,"Diverted walks"]],duration:30,
  build(p){
    const ids=span(5),name=["A","B","C","D","E"];
    const demand=[150,210,270,240,180].map((n,i)=>n*(i===p.volume+1?p.boost:1));
    const total=demand.reduce((a,b)=>a+b),x=i=>112+i*194;
    function evaluate(order){
      let hours=0;
      const weeks=span(6).map(w=>{
        const open=ids.filter(i=>i!==order[w]&&i!==order[w-1]),flow=ids.map(()=>0);
        let diverted=0,extra=0;
        const dest=ids.map(i=>{
          const j=open.reduce((u,v)=>Math.abs(i-v)<Math.abs(i-u)?v:u);
          if(j!==i)diverted+=demand[i];
          flow[j]+=demand[i]; extra+=demand[i]*Math.abs(j-i)*360;
          return j;
        });
        hours+=extra/75/60*5;
        return {open,dest,flow,diverted,extra};
      });
      return {hours,order,weeks};
    }
    const ref=evaluate(ids);
    let best=ref;
    function consider(order,remaining){
      if(!remaining.length){
        const a=evaluate(order);
        if(a.hours<best.hours)best=a;
      }else for(const i of remaining)consider(order.concat(i),remaining.filter(j=>j!==i));
    }
    consider([],ids);
    const plan=[ref,evaluate([0,2,4,1,3]),best][p.policy];
    return (c,t)=>{
      const week=Math.min(5,Math.floor(t*6)),f=t*6-week;
      const {open,dest,flow,diverted,extra}=plan.weeks[week];
      box(c,0,0,1000,600,"#e6ecdc");
      for(const row of [0,1]){
        for(const i of span(11)){
          const l=-28+96*i,y=row?390:0;
          const h=57+(i*19+row*7)%29;
          box(c,l+5,y+5,78,h,"#ccd2c4");
          box(c,l,y,78,h,"#fbf8ee",2,"#ccc6b6");
          box(c,l+10,y+10,58,h-20,"#ebe7da");
          box(c,l+17,y+14,21,18,"#f8f6f0");
          tree(c,l+85,y+39,12);
        }
        const y=row?340:124;
        line(c,[[0,y],[1000,y]],"#d5d4c6",50);
        line(c,[[0,y],[1000,y]],"#fffdf3",46);
        for(const i of span(27))tree(c,i*39+12,row?380:86,9+(i*7)%5);
      }
      box(c,0,161,1000,142,"#92c4cd");
      for(const i of span(74)){
        const xx=(i*167+f*72)%1070-70,yy=168+(i*33)%129;
        line(c,[[xx,yy],[xx+12+(i*5)%34,yy]],"#d8f4ec86",1.8);
      }
      for(const i of ids){
        const X=x(i),on=open.includes(i);
        box(c,X-26,158,68,158,"#1d5e6f38",7);
        box(c,X-36,146,72,172,on?"#478a7a":"#ba684e",6);
        box(c,X-31,149,62,166,on?"#dceae1":"#f5d6c6",4);
        for(const j of span(13))line(c,[[X-29,155+j*13],[X+29,155+j*13]],on?"#b1cebd":"#dbab92",2);
        if(!on){
          for(const y of [159,292]){
            box(c,X-36,y,72,13,white,2);
            for(let k=-34;k<29;k+=14)line(c,[[X+k,y+11],[X+k+7,y+2]],red,6);
          }
        }
      }
      for(const i of ids){
        const j=dest[i],X=x(i),Y=x(j),offset=i<j?-10:i>j?10:0;
        const path=[[X,88],[X,124+offset],[Y+offset,124+offset],[Y+offset,340-offset],[X,340-offset],[X,373]].filter((q,k,a)=>!k||q[0]!==a[k-1][0]||q[1]!==a[k-1][1]);
        const shade=i===j?green:blue;
        line(c,path,white,11);line(c,path,shade,7);
        const walkers=Math.round(demand[i]/40);
        for(const n of span(walkers))dot(c,...at(path,(f+n/walkers)%1),5,shade,white,1.5);
      }
      for(const i of ids){
        const X=x(i),on=open.includes(i);
        tag(c,name[i]+"  "+(on?flow[i]:"Closed"),X,232,on?green:red);
        tag(c,["Quay","Market","School","Offices","Park"][i],X,36,"#fcfcf6",ink,20);
        tag(c,String(demand[i]),X,77);
      }
      box(c,0,443,1000,157,"#fcfcf6");
      label(c,"Week",26,472,19,ink,600,"left");
      label(c,"Closed",26,519,19,ink,600,"left");
      for(const w of span(6)){
        const X=182+w*142;
        if(w===week)box(c,X-61,451,122,91,"#ffdfd3",11);
        label(c,String(w+1),X,472,21,ink);
        label(c,ids.filter(i=>!plan.weeks[w].open.includes(i)).map(i=>name[i]).join(" + "),X,517,22,red,700);
      }
      label(c,"Daily walkers by origin and crossing",500,573,19,"#587076",500);
      return {time:"Week "+(week+1),metrics:[["Diverted per day",String(diverted)],["Avg extra walk",Math.round(extra/total)+" m"],["Total delay",Math.round(plan.hours)+" h"]],
        note:"The six-week schedule adds "+Math.round(plan.hours)+" person-hours of walking. The best order ("+best.order.map(i=>name[i]).join(" → ")+") adds "+Math.round(best.hours)+" hours."};
    };
  }
});
})();
