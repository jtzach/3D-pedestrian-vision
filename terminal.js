(() => {
  'use strict';
  const {box, line, dot, label, poly, at, tag} = window.pen;
  const ink='#142e35', grey='#4a6368', sea='#007d68', blue='#346bd4', amber='#e8a12c', red='#da5033', white='#ffffff';
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const clamp=x=>Math.max(0,Math.min(x,1));
  const metre=n=>n.toFixed(1)+' m';
  const pct=n=>Math.round(n*100)+'%';
  // Open rectangles allow the centre of a footprint to travel exactly on a clearance boundary.
  function crosses(a,b,r){
    let lo=0, hi=1;
    for(let i=0;i<2;i++){
      const u=r[i]+1e-6-a[i],v=u+r[i+2]-2e-6,d=b[i]-a[i];
      if(Math.abs(d)<1e-9){
        if(u>=0 || v<=0) return false;
      }else{
        lo=Math.max(lo,Math.min(u/d,v/d));
        hi=Math.min(hi,Math.max(u/d,v/d));
      }
    }
    return lo<hi;
  }
  function paths(shell,blocks,w,starts,end) {
    const h=w/2, clear=blocks.map(([x,y,a,b])=>[x-h,y-h,a+w,b+w]);
    const [x,y,a,b]=shell;
    const pts=[end,...starts,...clear.flatMap(([l,u,r,d])=>[[l,u],[l+r,u],[l,u+d],[l+r,u+d]])
      .filter(([i,j])=>i>=x+h&&j>=y+h&&i<=x+a-h&&j<=y+b-h)];
    const len=pts.map(()=>Infinity), used=[], prev=[];
    len[0]=0;
    for(let k=0;k<pts.length;k++){
      let n=-1;
      for(let j=0;j<pts.length;j++) if(!used[j]&&(n===-1||len[j]<len[n]))n=j;
      if(n===-1||!Number.isFinite(len[n]))break;
      used[n]=true;
      pts.forEach((v,j)=>{
        const next=len[n]+dist(pts[n],v);
        if(!used[j]&&next<len[j]-1e-7&&!clear.some(r=>crosses(pts[n],v,r))){
          len[j]=next; prev[j]=n;
        }
      });
    }
    return starts.map((s,i)=>{
      const route=[s];
      for(let j=prev[i+1];j!==undefined;j=prev[j])route.push(pts[j]);
      return {route,d:len[i+1]};
    });
  }
  function floor(c,[x,y,w,h],grid){
    box(c,x+3,y+7,w,h,'#142e351c',6);
    box(c,x,y,w,h,'#fffefa',5,grey,3);
    for(let i=x+grid;i<x+w;i+=grid)line(c,[[i,y+2],[i,y+h-2]],'#dfe6e2',1);
    for(let j=y+grid;j<y+h;j+=grid)line(c,[[x+2,j],[x+w-2,j]],'#dfe6e2',1);
  }
  function raised(c,[x,y,w,h],color,top){
    box(c,x+4,y+4,w,h,'#162f3920',5);
    box(c,x,y,w,h,color,4);
    box(c,x+1,y+1,w-2,h-7,top,4);
  }
  function track(c,route,color,w=6){
    line(c,route,white,w+5);line(c,route,color,w);
    for(let j=1;j<route.length-1;j++)dot(c,...route[j],w*.86,white,color,3);
  }
  function endpoint(c,p,txt,color=ink){
    dot(c,...p,18,color,white,3);
    label(c,txt,...p,19,white,700);
  }
  function seats(c,x,y,n){
    line(c,[[x,y],[x+n*29,y]],grey,4);
    for(let j=0;j<n;j++){
      box(c,x+3+29*j,y-13,23,26,'#87aeb5',4,grey);
      box(c,x+3+29*j,y-13,23,6,grey,3);
    }
  }
  // Orthogonal visibility grid. Each layer adds a whole straight segment, hence
  // exactly one more turn after the first. Keep distance labels by arrival axis.
  function aisleRoute(room,blocks,width,start,end,mode){
    if(!mode)return paths(room,blocks,width,[start],end)[0];
    const r=width/2, walls=blocks.map(([x,y,w,h])=>[x-r,y-r,w+width,h+width]);
    const axes=[0,1].map(a=>[...new Set([start[a],end[a],room[a]+r,room[a]+room[a+2]-r,
      ...walls.flatMap(b=>[b[a],b[a]+b[a+2]])])].sort((a,b)=>a-b));
    const cap=[0,Infinity,0,2,4][mode], east=mode>=3;
    let best=null, layer=[{pos:start,axis:-1,d:0,route:[start]}];
    const seen=new Map();
    for(let turns=0;turns<=cap&&layer.length;turns++){
      const next=new Map();
      for(const {pos,axis,d,route} of layer)for(const a of [0,1]){
        if(a===axis || (east&&!turns&&a!==0))continue;
        for(const v of axes[a]){
          if(v===pos[a] || (east&&!turns&&v<pos[a]))continue;
          const pt=pos.slice();pt[a]=v;
          const len=d+Math.abs(v-pos[a]),key=a+':'+pt;
          if(len>=(best?.d??Infinity)||len>=(seen.get(key)??Infinity))continue;
          if(walls.some(b=>crosses(pos,pt,b)))continue;
          const state={pos:pt,axis:a,d:len,route:[...route,pt]};
          if(pt[0]===end[0]&&pt[1]===end[1]){
            if(!east||(a===0&&v>pos[0]))best=state;
          }else{
            seen.set(key,len);
            next.set(key,state);
          }
        }
      }
      layer=[...next.values()];
    }
    return best;
  }
  window.lab(2,{
    title:'Yesterday’s shortcut',category:'Spatial memory',
    question:'When does a row of luggage carts turn a familiar shortcut into a detour?',
    intro:'Change the gap and the traveller’s width, then switch from free movement to right angles. Try the same detour with a limit on turns.',
    method:'Two scans show a departure hall before and after luggage carts arrive. Obstacles expand by half the traveller’s width, assuming a square footprint and allowing exact contact. Free movement uses a shortest path around visible corners, while right-angle movement searches a grid of obstacle edges by heading and turn count. Both turn caps require starting and finishing eastbound. A real study could test these predictions on repeated scans with measured turning radii.',
    controls:[['gap','Gap below carts',20,230,10,80,' cm'],['width','Travel width',60,160,10,100,' cm'],['lane','Cart position',['Left aisle','Centre','Right aisle'],1],['movement','Movement',['Free direction','Right angles','Straight only','East · 2 turns max','East · 4 turns max'],0]],
    legend:[[sea,'Current path'],[blue,'Previous path'],[red,'New carts'],['#aac2c3','Fixed fixtures']],
    duration:15,
    build(p){
      const room=[40,80,920,420], start=[99,280],end=[901,280], px=40;
      const blocks=[[224,160,127,60],[224,340,127,80],[428,160,144,60],[428,340,144,80],[649,160,127,60],[649,340,127,80]];
      const x=[246,458,670][p.lane], cart=[x,220,84,120-p.gap*.4];
      const solve=obs=>aisleRoute(room,obs,p.width*.4,start,end,p.movement);
      const old=solve(blocks),next=solve([...blocks,cart]);
      const detour=p.width>p.gap;
      return (c,t)=>{
        const updated=t>=.23, plan=updated?next:old;
        label(c,'DEPARTURES',42,40,21,ink,700,'left');
        tag(c,updated?'09:10   /   Carts parked':'08:55   /   Before arrival',497,40,updated?'#fae2d9':'#e0e9fa',updated?'#973724':blue,20);
        label(c,'Gate  B14',956,40,22,ink,700,'right');
        floor(c,room,40);
        for(let i=0;i<14;i++){
          const a=63+i*65;
          line(c,[[a,83],[a+44,83]],'#70b1c8',6);
          line(c,[[a,497],[a+44,497]],'#70b1c8',6);
        }
        blocks.forEach((b,j)=>{
          const [i,k,w,h]=b;
          raised(c,b,grey,'#cee0df');
          if(j===2||j===3){
            line(c,[[i+14,k+16],[i+w-14,k+16]],'#88acab',5);
            label(c,j===2?'Info':'Shop',i+w/2,k+h/2+3,19,ink);
          }else{
            if(h===60)seats(c,i+6,k+27,4);
            else for(let s=0;s<2;s++)seats(c,i+6,k+20+s*31,4);
          }
        });
        if(updated){
          raised(c,cart,'#9b321f','#f59672');
          for(let i=x+8;i<x+79;i+=25){
            for(let k=229;k<cart[1]+cart[3]-17;k+=25){
              box(c,i,k,18,18,red,4,'#9b321f',1.5);
              line(c,[[i+4,k+4],[i+14,k+4]],'#fccba5',3);
            }
          }
          line(c,old.route,blue,4,[10,10]);
        }
        const pos=plan?at(plan.route,updated?clamp((t-.24)/.7):clamp(t/.25)):
          at([start,[x-p.width*.2,start[1]]],clamp((t-.24)/.42));
        if(plan){
          line(c,plan.route,'#007d681f',p.width*.4);
          track(c,plan.route,sea);
        }else{
          line(c,[start,pos],red,5);
          tag(c,'No route under this rule',500,455,'#fae2d9','#973724',20);
        }
        if(p.movement>=3)for(const i of [141,859])poly(c,[[i-8,269],[i+8,280],[i-8,291]],ink);
        box(c,pos[0]-p.width*.2,pos[1]-p.width*.2,p.width*.4,p.width*.4,plan?'#42d9b885':'#fae2d9',3,plan?sea:red,2);
        dot(c,...pos,10,ink,white,3);
        endpoint(c,start,'A');endpoint(c,end,'B');
        if(updated && detour){
          line(c,[[x+91,340],[x+91,340-p.gap*.4]],red,3);
          for(let j of [340,340-p.gap*.4])line(c,[[x+86,j],[x+96,j]],red,3);
        }
        label(c,'A   Security',44,547,21,grey,600,'left');
        label(c,'B   Boarding',956,547,21,grey,600,'right');
        tag(c,updated?p.gap+' cm gap   /   '+p.width+' cm needed':'Clear aisle   /   300 cm',500,547,updated&&detour?'#f9ded6':'#c8eee2',ink,20);
        if(!plan)return {time:'09:10',metrics:[['Path length','No route'],['Extra distance','—'],['Turns','—']],
          note:p.movement===2?'The carts block the straight line to boarding. Permit turns or increase the gap to at least '+(150+p.width/2)+' cm.':
            'Starting and finishing eastbound needs four right-angle turns to bypass the carts. Two turns cannot bring the traveller back to the original line.'};
        const {route,d}=plan;
        const explanation=!updated?'The initial scan shows a direct route.':detour?'The gap is '+(p.width-p.gap)+' cm too narrow, forcing an outer detour.':
          next.d>old.d?'The traveller can use the gap after shifting sideways.':'The original straight path still works.';
        return {time:updated?'09:10':'08:55',metrics:[['Path length',metre(d/px)],['Extra distance',metre((d-old.d)/px)],['Turns',String(route.length-2)]],
          note:explanation+' The trip is about '+Math.round(d/px/.7)+' steps at 0.7 m per step.'};
      };
    }
  });

  window.lab(5,{
    title:'One more photograph',category:'Active vision',
    question:'Which camera can settle whether the path to the platform is step-free?',
    intro:'Three floor joints are hidden in a station scan. Pick one camera or let the model choose, then compare the evidence with a random choice.',
    method:'Rays from each camera to three uncertain floor joints stop at opaque screens or a fixed range. The policy maximises the probability of a decisive answer assuming an independent 50% step probability at each joint. A single observed step rules out this particular path, while a positive verdict requires all three joints to be clear. Random odds average all four cameras under the same prior. This is a geometric proxy for visibility, with perfect recognition of visible joints.',
    controls:[['view','Camera',['Best coverage','Camera A','Camera B','Camera C','Camera D'],0],['step','Hidden step',['None','Joint 1','Joint 2','Joint 3'],1],['wall','Screen position',['West','Centre','East','Removed'],1]],
    legend:[[blue,'Camera rays'],[amber,'Unseen'],[sea,'Level'],[red,'Step']],
    duration:12,
    build(p){
      const sites=[[170,293],[350,293],[530,293]],cams=[[350,118],[170,467],[350,467],[530,467]];
      const walls=[[248,351,26,143],[426,351,26,143]];
      if(p.wall!==3)walls.push([[212,199,71,29],[314,199,72,29],[418,199,71,29]][p.wall]);
      const sees=(a,b)=>dist(a,b)<=260&&!walls.some(r=>crosses(a,b,r));
      const masks=cams.map(a=>sites.map(b=>sees(a,b)));
      const scores=masks.map(m=>m.every(Boolean)?1:1-.5**m.filter(Boolean).length);
      const selected=p.view?p.view-1:scores.indexOf(Math.max(...scores));
      const origin=cams[selected], mask=masks[selected], chance=scores[selected], mean=scores.reduce((a,b)=>a+b)/cams.length;
      const decisive=mask.every(Boolean)||mask[p.step-1];
      // Sensor fan, clipped against the same screens as the three test rays.
      const fan=[origin];
      for(let i=-75;i<=75;i++){
        const a=i*Math.PI/180,pt=r=>[origin[0]+Math.sin(a)*r,origin[1]+(selected?-1:1)*Math.cos(a)*r];
        let lo=0,hi=260;
        for(let j=0;j<10;j++){let v=(lo+hi)/2;if(sees(origin,pt(v)))lo=v;else hi=v;}
        fan.push(pt(lo));
      }
      return (c,t)=>{
        const shown=t>.48, stage=t<.18?'Choosing':shown?'Evidence':'Inspecting';
        const verdict=!shown?'Scanning':!decisive?'Unknown':p.step?'Blocked':'Step-free';
        label(c,'STATION   /   Platform link',38,41,23,ink,700,'left');
        label(c,'Plan view',665,41,19,grey,500,'right');
        const room=[36,80,628,435];
        floor(c,room,36);
        for(let a=49;a<=649;a+=38)line(c,[[a,84],[a+18,84]],'#8ebbc5',6);
        box(c,36,242,628,102,'#e0ece9');
        for(let y of [250,336])line(c,[[36,y],[664,y]],grey,2,[6,6]);
        line(c,[[46,293],[650,293]],grey,4,[12,10]);
        for(let x=65;x<650;x+=180)poly(c,[[x,285],[x+13,293],[x,301]],grey);
        walls.forEach(b=>raised(c,b,ink,'#718b90'));
        if(t>.18){
          c.save();c.beginPath();c.rect(...room);c.clip();poly(c,fan,'#346bd422');
          sites.forEach((site,i)=>{if(mask[i])line(c,[origin,at([origin,site],clamp((t-.18)/.27))],blue,3.5);});
          c.restore();
        }
        sites.forEach(([x,y],j)=>{
          const seen=shown&&mask[j], bad=seen&&p.step===j+1, color=!seen?amber:bad?red:sea;
          box(c,x-18,251,36,84,color+'30',2);
          for(let k=0;k<7;k++)line(c,[[x-15,263+11*k],[x+15,254+11*k]],color,2);
          endpoint(c,[x,y],String(j+1),seen?color:'#966000');
        });
        cams.forEach(([x,y],i)=>{
          const v=i?-1:1,col=i===selected?blue:grey;
          poly(c,[[x,y],[x-11,y+26*v],[x+11,y+26*v]],col);
          if(i===selected)dot(c,x,y,27,'#346bd41f',blue,2);
          endpoint(c,[x,y],'ABCD'[i],col);
        });
        label(c,'Entry',40,551,21,ink,600,'left');
        label(c,'Platform',658,551,21,ink,600,'right');
        tag(c,'Camera '+ 'ABCD'[selected]+'   /   '+stage,345,551,'#e1e9fa',blue,19);
        box(c,692,80,276,435,white,15);
        label(c,'Floor profile',718,113,22,ink,700,'left');
        sites.forEach((s,j)=>{
          const y=167+75*j,seen=shown&&mask[j],bad=seen&&p.step===j+1;
          label(c,String(j+1),723,y,21,ink,700);
          if(seen){
            const path=bad?[[752,y+10],[788,y+10],[788,y-10],[822,y-10]]:[[752,y],[822,y]];
            line(c,path,bad?red:sea,5);
          }else line(c,[[752,y],[822,y]],amber,4,[6,6]);
          label(c,!seen?'Unseen':bad?'Step':'Level',846,y,21,!seen?'#8a5a07':bad?red:sea,600,'left');
          line(c,[[714,y+36],[945,y+36]],'#dae4e2');
        });
        label(c,'This path',830,395,19,grey);
        label(c,verdict,830,439,30,verdict==='Step-free'?sea:verdict==='Blocked'?red:ink,700);
        const seenCount=mask.filter(Boolean).length;
        return {time:stage,metrics:[['Joints in view',seenCount+' / 3'],['Decision odds',pct(chance)],['Random odds',pct(mean)]],
          note:!shown?'The percentages estimate the chance of settling the question before seeing the photo. The screen and the camera angle determine which joints are visible.':
            !decisive?'No visible step, but a hidden joint could still block this path. One photograph was insufficient.':
            p.step?'Joint '+p.step+' contains a step. This single observation rules out the path, even if other joints are hidden.':
            'All three joints are visible and level. Under the assumed conditions this path is step-free.'};
      };
    }
  });

  window.lab(8,{
    title:'Move one fixture',category:'Design reasoning',
    question:'Which single change in a station lobby would save passengers the most walking?',
    intro:'Move a fixture into storage and trace the new paths from three entrances. Change the arrival mix to see who benefits most from the redesign.',
    method:'The lobby has three entrances and a shared platform exit. For each removable fixture a visibility graph recomputes shortest paths around the remaining obstacles with square clearance. The recommendation minimises total walking distance per 100 arrivals, weighted by entrance demand. A visual system could extract fixture bounds from a scan. Distances omit queues, conflicts and the cost of lost amenities.',
    controls:[['mix','Arrivals',['Even mix','Mainly north','Mainly west','Mainly south'],1],['remove','Move to storage',['Optimal choice','A · Kiosk','B · Benches','C · Planter'],0],['space','Travel width',60,160,10,90,' cm']],
    legend:[[sea,'New paths'],[grey,'Old paths'],[blue,'Moved fixture'],[amber,'Arrivals']],
    duration:16,
    build(p){
      const room=[53,81,631,432], start=[[103,144],[103,297],[103,450]],end=[634,297];
      const free=[[213,81,74,163],[393,212,69,170],[213,350,74,163]];
      const weights=[[33,34,33],[80,10,10],[10,80,10],[10,10,80]][p.mix],names=['Kiosk','Benches','Planter'];
      const plans=[-1,0,1,2].map(n=>{
        const routes=paths(room,free.filter((b,i)=>i!==n),p.space*.26,start,end);
        const legs=routes.map(({d})=>d/26);
        return {routes,legs,total:legs.reduce((s,d,i)=>s+d*weights[i],0)};
      });
      const base=plans.shift(),gain=plans.map(s=>base.total-s.total),best=gain.indexOf(Math.max(...gain)),choice=p.remove?p.remove-1:best;
      const plan=plans[choice], amount=Math.round(gain[choice]);
      return (c,t)=>{
        const moved=t>=.22;
        label(c,'ARRIVALS',54,41,21,ink,700,'left');
        tag(c,moved?names[choice]+' in storage':'Original lobby',372,41,moved?'#dce7fe':'#dbe5e4',moved?blue:ink,20);
        label(c,'Platform',685,41,21,ink,700,'right');
        floor(c,room,26);
        for(let i=0;i<3;i++){
          const [x,y,w,h]=free[i];
          if(moved&&i===choice){
            box(c,x,y,w,h,'#346bd413',3);
            line(c,[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]],blue,2,[7,6]);
            continue;
          }
          raised(c,free[i],grey,i===2?'#aac8a6':'#bed2d3');
          if(!i){
            box(c,x+10,y+13,54,132,'#f4faf3',3);
            for(let k=0;k<6;k++)line(c,[[x+19,y+26+k*21],[x+54,y+26+k*21]],'#b2c7ca',7);
          }else if(i===1){
            for(let k=0;k<5;k++)seats(c,x+5,y+20+k*31,2);
          }else{
            for(let k=0;k<8;k++){
              const a=x+28+18*(k%2),b=y+21+17*k;
              dot(c,a,b,17,k%2?'#5c9679':'#347465');
              line(c,[[a-7,b-4],[a+8,b+5]],'#a9d8a1',3);
            }
          }
          endpoint(c,[x+w/2,y+h/2],'ABC'[i]);
        }
        base.routes.forEach(({route})=>line(c,route,grey,3,[7,8]));
        if(moved)plan.routes.forEach(({route})=>line(c,route,sea,5));
        const travel=moved?plan:base;
        start.forEach(([x,y],j)=>{
          box(c,x-71,y-21,102,42,'#fae4b7',7);
          label(c,'NWS'[j]+'  '+weights[j]+'%',x-20,y,19,ink,700);
          for(let k=0;k<Math.round(weights[j]/10);k++){
            const pos=at(travel.routes[j].route,((t*1.35+k*.128+j*.043)%1));
            dot(c,...pos,7,amber,ink,2);
          }
        });
        endpoint(c,end,'P');
        label(c,'Walking distance per 100 arrivals',368,554,20,grey);
        box(c,712,81,261,432,white,12);
        label(c,'Distance saved',735,118,22,ink,700,'left');
        gain.forEach((value,i)=>{
          const y=178+i*93;
          label(c,'ABC'[i]+'   '+names[i],735,y,19,ink,600,'left');
          label(c,Math.round(value)+' m',951,y,19,choice===i?blue:grey,700,'right');
          box(c,735,y+23,216,12,'#e3eceb',5);
          box(c,735,y+23,216*value/gain[best],12,i===choice?blue:'#7daaad',5);
        });
        line(c,[[731,426],[952,426]],'#dde4de');
        label(c,'Best move   '+ 'ABC'[best],842,466,22,sea,700);
        return {time:moved?'Proposed':'Original',metrics:[['Original',Math.round(base.total)+' m'],['Proposed',Math.round(plan.total)+' m'],['Reduction',pct(amount/base.total)]],
          note:'Moving the '+names[choice].toLowerCase()+' saves '+amount+' m per 100 arrivals. '+(choice===best?'This is the best of the three changes for the selected mix.':'Moving the '+names[best].toLowerCase()+' instead saves '+Math.round(gain[best]-gain[choice])+' m more.')};
      };
    }
  });
})();
