(() => {
  'use strict';
  const {line, poly, box, dot, label, tag, at} = window.pen;
  const ink='#142e35', green='#007d68', mint='#50dbba', red='#da5033', blue='#346bd4',
    amber='#e8a12c', paper='#f3f5ef', white='#ffffff', steel='#80999c', muted='#526b70';
  const unit=x=>Math.min(1,Math.max(0,x));
  const clock=m=>m>=60?'09:00':'08:'+String(Math.floor(m)).padStart(2,'0');
  const lerp=(a,b,t)=>a+(b-a)*unit(t);
  function train(c,x,y,color){
    c.save(); c.translate(x,y);
    for(let i=-1;i<=1;i++){
      const a=i*212-102;
      box(c,a-5,27,15,28,ink);
      for(const d of [23,37,171,185]) dot(c,a+d,64,8,ink);
      box(c,a,0,205,63,white,10,ink,2);
      box(c,a,10,205,40,color,4);
      for(let j=0;j<6;j++){
        const k=a+7+32*j;
        if(j===3) box(c,k-2,5,30,57,'#ffcb56',2,ink);
        box(c,k,15,26,24,ink,4);
        line(c,[[k+4,30],[k+14,19]],'#446975',3);
      }
    }
    c.restore();
  }
  function traveler(c,x,y,color){
    dot(c,x,y-18,23,white+'dc');
    dot(c,x,y-32,7,color);
    line(c,[[x-9,y],[x,y-12],[x+8,y]],color,5);
    line(c,[[x,y-10],[x,y-22],[x+9,y-14]],color,6);
  }

  window.lab(3,{
    title:'Tight connection', category:'Transfer reliability',
    question:'Can a passenger still catch the 08:10 train if the lift takes its longest expected time?',
    intro:'Delay the inbound train or extend the lift queue. Compare the tightest step-free transfer with a trip that allows stairs.',
    method:'The train arrives at 08:02 plus a delay. A timetable search adds four minutes for the lift route plus its maximum wait, or three minutes by stairs if permitted. The animation shows that upper bound and treats arrival at departure time as a successful connection. A camera could estimate the queue, but the guarantee depends on the assumed wait bound and fixed walking times.',
    controls:[['delay','Inbound delay',0,7,1,2,' min'],['wait','Maximum lift wait',0,6,1,3,' min'],['access','Passenger',['Step-free only','Stairs allowed'],0]],
    legend:[[blue,'Arriving train'],[green,'Connecting train'],[ink,'Chosen route'],[red,'Missed train']],
    duration:25,
    build(p){
      const start=2+p.delay, transfer=p.access?3:4+p.wait, ready=start+transfer;
      const slack=10-ready, missed=slack<0, dep=missed?20:10;
      const stairs=[[178,421],[250,421],[460,174],[826,174]];
      const lift=[[178,421],[550,421],[550,174],[826,174]];
      return (c,t)=>{
        const m=t*22, elapsed=m-start, liftUp=unit(elapsed-1.5-p.wait);
        const outbound=(m<=14?10:20);
        const leave=unit((m-outbound)/1.8);
        const inboundX=178-610*Math.pow(1-unit((elapsed+2)/2),2)+1200*Math.pow(unit((elapsed-1)/2.5),2);
        const boarding=elapsed>=0 && m<=dep;
        box(c,0,0,1000,600,'#e6f0ee');
        for(let x=0;x<1000;x+=64){
          const h=65+Math.cos(x)*37;
          box(c,x,401-h,62,h,'#cee0dc');
          for(let j=0;j<3;j++) box(c,x+10+15*j,415-h,9,13,'#b4ceca');
        }
        for(let x=10;x<1000;x+=140){
          line(c,[[x,144],[x+70,432],[x+140,144]],'#d2e2de',6);
          line(c,[[x,144],[x,433]],'#fbffff',9);
        }
        for(const y of [125,435]){
          box(c,0,y,1000,13,ink);
          for(let x=0;x<1000;x+=28) box(c,x,y+4,19,5,steel);
        }
        box(c,0,137,1000,44,'#edf3ea');
        box(c,0,181,1000,13,muted);
        box(c,0,399,1000,36,'#edf3ea');
        for(let x=0;x<1000;x+=15)for(const y of [141,426])box(c,x,y,10,5,'#eec04e');
        box(c,0,451,1000,149,'#e3eae5');
        box(c,0,536,1000,64,ink);
        for(let i=0;i<18;i++){
          const x=249+i*12,y=421-i*13.7;
          box(c,x,y,12,426-y,'#c2d3d1');
          line(c,[[x,y],[x+12,y],[x+12,y-13.7]],steel,3);
        }
        line(c,[[243,383],[418,182]],muted,6);
        box(c,501,113,98,321,'#c5dcdb',3,muted,4);
        for(let i=0;i<2;i++)line(c,[[527+46*i,116],[527+46*i,378]],steel,4);
        const cab=421-247*liftUp;
        box(c,512,cab-53,76,58,white,4,ink,3);
        box(c,518,cab-47,64,43,'#a4e5cf',2);
        line(c,[[550,cab-44],[550,cab-4]],steel,2);
        line(c,p.access?lift:stairs,'#96acac',4,[6,9]);
        line(c,p.access?stairs:lift,white,10);
        line(c,p.access?stairs:lift,ink,5,[9,8]);
        for(const [x,y] of [lift[0],lift[3]]) dot(c,x,y,9,white,ink,5);
        train(c,826+550*leave*leave+550*Math.pow(1-unit((m-14)/3),2)*(m>14?1:0),55,missed&&outbound===10?red:green);
        train(c,inboundX,455,blue);
        tag(c,'Track 2   /   '+clock(outbound)+' departure',205,82,missed&&outbound===10?red:green,white,21);
        tag(c,'Track 1   /   '+clock(start)+' arrival',804,485,blue,white,21);
        tag(c,'Stairs',199,302,p.access?ink:white,p.access?white:muted);
        tag(c,'Lift',550,88,white,ink);
        box(c,643,219,314,161,white,13);
        label(c,'08:10 CONNECTION',668,248,18,muted,700,'left');
        label(c,missed?'At risk':slack===0?'Just in time':'Guaranteed',668,288,32,missed?red:green,700,'left');
        label(c,'At track 2 by '+clock(ready),668,330,21,ink,600,'left');
        label(c,p.access?'Via stairs':'Lift wait up to '+p.wait+' min',668,356,18,muted,500,'left');
        let pos;
        if(p.access) pos=at(stairs,unit(elapsed/3));
        else if(elapsed<1.5) pos=[lerp(178,550,elapsed/1.5),421];
        else if(elapsed<2.5+p.wait) pos=[550,cab];
        else pos=[lerp(550,826,(elapsed-2.5-p.wait)/1.5),174];
        if(boarding)traveler(c,...pos,blue);
        const phase=elapsed<0?'Approaching track 1':m>dep?'On board':m>=ready?'Waiting at track 2':p.access?'Taking the stairs':elapsed<1.5?'Walking to lift':elapsed<1.5+p.wait?'Waiting for lift':liftUp<1?'Riding lift':'Walking to track 2';
        label(c,phase,34,567,22,white,600,'left');
        line(c,[[345,556],[936,556]],steel,5);
        const x=v=>345+591*v/22;
        line(c,[[x(start),556],[x(ready),556]],missed?'#ff8b67':mint,8);
        for(const d of [10,20]){
          line(c,[[x(d),546],[x(d),566]],white,3);
          label(c,clock(d),x(d),581,18,white);
        }
        dot(c,x(m),556,10,amber,ink,3);
        return {time:clock(m),metrics:[['Transfer bound',transfer+' min'],['Time to spare',(slack>0?'+':'')+slack+' min'],['Worst departure',clock(dep)]],
          note:missed?'The longest allowed transfer misses the 08:10 by '+(-slack)+' min. The next train is ten minutes later.':'Even at the transfer limit, the passenger reaches the 08:10 with '+slack+' min to spare.'};
      };
    }
  });

  const rail=[[831,158],[771,219],[675,267],[579,299],[386,307],[303,340],[158,355]];
  const road=[[831,158],[773,248],[748,359],[749,469],[697,517],[411,526],[329,482],[267,401],[158,355]];
  const west=[[0,0],[205,0],[277,72],[246,142],[147,174],[114,221],[226,239],[313,292],[331,360],[379,408],[375,501],[463,562],[465,600],[0,600]];
  const east=[[1000,0],[747,0],[732,83],[683,153],[703,192],[640,201],[632,225],[712,220],[726,280],[703,338],[663,312],[650,347],[703,373],[699,493],[628,600],[1000,600]];
  function bayMap(c){
    box(c,0,0,1000,600,'#c7e4ea');
    for(let i=0;i<130;i++){
      const x=(i*313)%990,y=(i*247)%600;
      line(c,[[x,y],[x+10,y-2]],'#e4f4f4',2);
    }
    for(const shape of [west,east]){
      poly(c,shape,'#edeadd','#a8cdd0',6);
      c.save(); c.beginPath(); shape.forEach(([x,y])=>c.lineTo(x,y)); c.clip();
      c.rotate(shape===west?-.16:.25);
      for(let i=-8;i<55;i++){
        const k=i*24;
        line(c,[[k,-300],[k,800]],white,3);
        line(c,[[-400,k],[1400,k]],white,4);
      }
      for(let i=0;i<55;i++)box(c,i*189%1070,i*343%650-150,42,18,'#c4ddba',4);
      c.restore();
    }
    poly(c,[[434,182],[472,179],[477,217],[465,240],[442,234],[424,199]],'#c4ddba',white,3);
    line(c,[[277,315],[462,222],[654,205],[825,166]],white,14);
    line(c,[[277,315],[462,222],[654,205],[825,166]],red,7,[10,7]);
    tag(c,'Bay Bridge closed',489,209,red,white,18);
    label(c,'SAN FRANCISCO',148,292,21,ink,700);
    label(c,'OAKLAND',830,112,22,ink,700);
    label(c,'SAN FRANCISCO BAY',526,436,19,'#54879a',500);
    label(c,'South crossing',541,564,19,muted,700);
  }
  function flow(p,even){
    let b=0,r=0,peak=0,total=0;
    const ticks=[];
    for(let i=0;i<12;i++){
      const n=i<6?100:0;
      const alert=even?n*p.share/100:Math.max(0,Math.min(n,p.share*6-100*i));
      const offRail=Math.min(p.cap,b+alert),offRoad=Math.min(75,r+n-alert);
      b+=alert-offRail; r+=n-alert-offRoad;
      peak=Math.max(peak,b+r);
      total+=b+r;
      ticks.push({alert,b,r,offRail,offRoad,n});
    }
    return {ticks,peak,total};
  }
  window.lab(6,{
    title:'Bay Bridge alerts', category:'Information cascades',
    question:'Can spreading the same number of rail alerts over time keep queues from moving to another crossing?',
    intro:'A bridge closure displaces 600 commuters in six waves. Change who gets an alert first and see whether the rail line absorbs the surge.',
    method:'Every five minutes 100 travelers arrive and those alerted all switch to rail. The front-loaded policy notifies the earliest arrivals until its quota runs out, while the staggered policy reaches the same share in each wave. A discrete queue serves up to 75 people by road and the selected rail capacity each round. The map is schematic and the fixed demand, compliance and service rates illustrate the mechanism rather than a historical forecast.',
    controls:[['policy','Alert delivery',['Front-loaded','Staggered'],0],['share','Commuters alerted',20,60,10,50,'%'],['cap','Rail seats per wave',35,100,5,55,'']],
    duration:28,
    legend:[[blue,'Transbay rail'],[green,'Road detour'],[red,'Closed bridge'],[amber,'Waiting']],
    build(p){
      const both=[flow(p,0),flow(p,1)], sim=both[p.policy], alt=both[1-p.policy];
      return (c,t)=>{
        const k=Math.min(11.9999,t*12), i=Math.floor(k), f=k-i;
        const {b,r,offRail,offRoad,n,alert}=sim.ticks[i];
        bayMap(c);
        for(const [path,col,count] of [[road,green,offRoad],[rail,blue,offRail]]){
          line(c,path,white,17);
          line(c,path,col,11);
          const markers=Math.ceil(count/5);
          for(let j=0;j<markers;j++){
            const [x,y]=at(path,(j+f)/markers);
            dot(c,x,y,5,white,col,1);
          }
        }
        for(const [x,y] of [rail[0],rail[6]])dot(c,x,y,12,ink,white,4);
        box(c,32,28,323,152,white,14);
        label(c,'DISPLACED TRAVELERS',53,55,18,muted,700,'left');
        label(c,n?alert+' of 100 alerted':'All waves released',53,92,25,ink,700,'left');
        for(let j=0;j<6;j++){
          const a=sim.ticks[j].alert;
          box(c,54+j*47,119,38,38,green,4);
          if(a)box(c,54+j*47,119,38,.38*a,blue,3);
          if(j===i)box(c,51+j*47,116,44,44,'transparent',5,ink,3);
        }
        for(const [x,y,name,color,q,max] of [[386,338,'Rail',blue,b,p.cap],[776,298,'Road',green,r,75]]){
          box(c,x,y,201,87,white,11);
          label(c,name+'  /  '+max+' seats',x+14,y+20,18,color,700,'left');
          label(c,q+' waiting',x+14,y+47,22,ink,700,'left');
          box(c,x+14,y+65,172,8,'#e3eaeb',4);
          if(q)box(c,x+14,y+65,172*q/240,8,amber,4);
        }
        box(c,389,28,304,129,ink,14);
        label(c,'PEAK TOTAL QUEUE',411,53,18,'#bad1d5',600,'left');
        ['Early','Spread'].forEach((name,j)=>{
          const y=86+35*j;
          label(c,name,411,y,19,white,600,'left');
          box(c,486,y-7,124,14,'#496066',6);
          const q=both[j].peak;
          if(q)box(c,486,y-7,124*q/240,14,j===p.policy?mint:steel,6);
          label(c,String(q),670,y,22,j===p.policy?mint:white,700,'right');
        });
        const diff=sim.peak-alt.peak;
        return {time:clock(t*60),metrics:[['Rail queue',String(b)],['Road queue',String(r)],['Peak waiting',String(sim.peak)]],
          note:(n?'Wave '+(i+1)+' sends '+alert+' riders to rail and '+(n-alert)+' to the road. ':'No new arrivals. ')+(diff?'Peak waiting is '+Math.abs(diff)+(diff>0?' higher':' lower')+' than with '+(p.policy?'early':'staggered')+' alerts.':'Both alert schedules produce the same peak queue.')};
      };
    }
  });

  const bays=[180,500,820];
  const doors=[1,0,2,2,1,1,0,2];
  function schedule(p,opt){
    let best=Infinity, plan;
    function assign(i,free,cost,jobs){
      if(cost>=best)return;
      if(i===p.n){best=cost;plan=jobs;return;}
      const next=free.indexOf(Math.min(...free));
      for(let j=0;j<3;j++){
        if(!opt&&j!==next)continue;
        const walk=5+Math.abs(doors[i]-j)*18;
        const start=Math.max(free[j],walk),end=start+p.dwell;
        const f=free.slice(); f[j]=end;
        assign(i+1,f,cost+end,[...jobs,{i,j,walk,start,end}]);
      }
    }
    assign(0,[p.hold,0,15],0,[]);
    return {jobs:plan,avg:best/p.n,last:Math.max(...plan.map(a=>a.end))};
  }
  function car(c,x,y,color,id){
    box(c,x-71,y-25,142,60,'#142e3533',20);
    box(c,x-72,y-31,144,61,color,17,ink,2);
    box(c,x-44,y-26,83,51,ink,9);
    poly(c,[[x+22,y-20],[x+38,y-17],[x+38,y+17],[x+22,y+20]],'#79969d');
    box(c,x-30,y-22,50,44,white,6);
    label(c,id,x-5,y,21,ink,700);
    for(let d of [-19,11]){
      box(c,x+63,y+d,7,10,'#fff0a4',3);
      box(c,x-71,y+d,5,10,red,2);
    }
  }
  window.lab(9,{
    title:'Curbside choreography',category:'Pickup scheduling',
    question:'Which bay should each driver use when passengers arrive together and some bays are still occupied?',
    intro:'Match travelers leaving three terminal doors with waiting cars. Compare the first available bay with an assignment that accounts for walking and future queues.',
    method:'All pickup requests arrive together and each passenger starts walking immediately. Within each bay, cars serve requests in order and wait offsite until both the bay and traveler are ready. A branch-and-bound search over all assignments minimizes the sum of pickup completion times, with five seconds of walking plus 18 per bay crossed. Service includes maneuvering, and a camera could replace the assumed initial release times with live observations.',
    controls:[['policy','Bay assignment',['First available','Minimize mean'],1],['dwell','Boarding time',12,40,2,26,' s'],['hold','Bay A occupied',0,70,5,45,' s']],
    legend:[[steel,'Previous car'],[blue,'Walking'],[amber,'Waiting'],[green,'Boarding']],
    duration:26,
    build(p){
      p={...p,n:7};
      const plans=[schedule(p,0),schedule(p,1)], sim=plans[p.policy], release=[p.hold,0,15];
      const finish=Math.max(...plans.map(k=>k.last),p.hold)+5;
      return (c,t)=>{
        const s=t*finish, done=sim.jobs.filter(a=>a.end<=s).length;
        box(c,0,0,1000,600,'#dfe5df');
        for(let x=0;x<1000;x+=40)line(c,[[x,0],[x,270]],'#cbd5d0',1);
        for(let y=0;y<270;y+=40)line(c,[[0,y],[1000,y]],'#cbd5d0',1);
        box(c,0,0,1000,74,ink);
        for(let x=0;x<1000;x+=48)box(c,x+3,7,42,58,'#50717b',2);
        box(c,0,260,1000,340,'#41535c');
        line(c,[[0,256],[1000,256]],'#fbe06a',7);
        line(c,[[0,382],[1000,382]],'#9baeb1',4,[32,28]);
        for(let x=10;x<1000;x+=130)poly(c,[[x,429],[x+33,429],[x+33,421],[x+52,435],[x+33,449],[x+33,441],[x,441]],'#84989f');
        bays.forEach((x,j)=>{
          tag(c,'Exit '+(j+1),x,35,white,ink,21);
          box(c,x-49,65,98,11,paper,3);
          box(c,x-132,273,264,94,'#50656f',11,'#ccdad7',2);
          label(c,'ABC'[j],x-104,318,28,white,700);
          const task=sim.jobs.find(a=>a.j===j&&a.start<=s&&s<a.end);
          const old=s<release[j], end=old?release[j]:task&&task.end;
          if(end){
            const progress=old?s/release[j]:(s-task.start)/p.dwell;
            const parking=old?1:unit(progress*6);
            const departing=unit(progress*6-5);
            car(c,x+8-72*(1-parking)+72*departing,320+115*(1-parking+departing),old?steel:green,old?'–':String(task.i+1));
            tag(c,(old?'Busy':'Loading')+'   '+Math.ceil(end-s)+' s',x,222,old?muted:green,white,18);
          }else tag(c,'Open',x,222,white,green,18);
          const list=sim.jobs.filter(a=>a.j===j);
          list.forEach((job,k)=>{
            if(job.start<=s)return;
            const mid=x+35*(k-(list.length-1)/2);
            const u=unit(s/job.walk), door=bays[doors[job.i]];
            const a=lerp(door+35*[-1,-1,-1,1,0,1,1][job.i],mid,u), b=lerp(104,175,u);
            line(c,[[a,b],[mid,175]],'#81a7b5',2,[5,6]);
            dot(c,a,b,15,u<1?blue:amber,white,2);
            label(c,String(job.i+1),a,b,18,u<1?white:ink,700);
          });
        });
        box(c,0,476,1000,124,paper);
        label(c,'Mean time to finish',32,515,23,ink,700,'left');
        label(c,'Across all pickups',32,550,19,muted,500,'left');
        plans.forEach((plan,i)=>{
          const y=514+43*i;
          label(c,i?'Optimized':'First available',316,y,20,ink,600,'left');
          box(c,486,y-9,370,18,'#d9e3df',7);
          box(c,486,y-9,370*plan.avg/plans[0].avg,18,p.policy===i?green:steel,7);
          label(c,plan.avg.toFixed(1)+' s',966,y,22,ink,700,'right');
        });
        const wait=sim.jobs.filter(a=>a.walk<=s&&s<a.start).length;
        const gain=plans[0].avg-plans[1].avg;
        return {time:Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'),metrics:[['Picked up',done+' / '+p.n],['At curb',String(wait)],['Last pickup',sim.last+' s']],
          note:'Numbered travelers walk to their assigned bays. '+(gain>0?'Scheduling the entire group saves '+gain.toFixed(1)+' seconds on average per pickup.':'Both strategies give the same average completion time.')};
      };
    }
  });
})();
