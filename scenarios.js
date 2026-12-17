/* All plan coordinates are centimetres. The orange edges define the tested
   clearances. Background features are schematic and outside both corridors. */
'use strict';
const cases = [
  {
    name:'Pilot  /  Living room', title:'A gap of three centimetres',
    prompt:'Shift the table right to remove two turns from a 70 cm passage. How accurately must it be placed?',
    items:[['Coffee table',227.5,354.5,162,69]],
    label:'Placement error', choices:['Exact','±1 cm','±2 cm'], initial:1,
    width:70, protected:70, limit:20,
    detail:'The table’s left edge must clear the requested route. Its right edge must stay out of the protected one. Those bounds allow a displacement from 7.5 to 10.5 cm. The orange outline includes the chosen error in either direction.',
    reason:'The 3 cm window cannot contain 4 cm of possible placements. Try ±1 cm.'
  },
  {
    name:'Illustration  /  Gallery', title:'One room, three visitors',
    prompt:'Clear the way to the exhibition without blocking the 80 cm service aisle. Change the visitor’s required width.',
    items:[['Display plinth',227.5,345,135,126]],
    label:'Passage width', choices:['55 cm','75 cm','95 cm'], initial:1,
    width:75, protected:80, limit:25,
    detail:'The passage and service aisle have fixed centrelines. The plinth can move 15 cm right before it enters the service aisle. A narrow profile may already fit, so leaving the room unchanged is a valid answer.',
    reason:'The visitor needs 20 cm of movement. The service aisle allows only 15 cm. Try a narrower profile.'
  },
  {
    name:'Illustration  /  Clinic', title:'Will the route stay open?',
    prompt:'A supply cart rolls 6 cm left after rounds. Place it once to keep a 90 cm passage and an 80 cm staff route open.',
    items:[['Supply cart',238,349,151,94]],
    label:'Check when', choices:['Now','Later','Both'], initial:0,
    width:90, protected:80, limit:25,
    detail:'This hypothetical second observation is fixed in advance. Now, the permitted shift is 7–11 cm. Later, the same cart sits 6 cm farther left and needs an initial command of 13–17 cm. The dashed cart shows the second position when checking both.',
    reason:'The cart needs 7–11 cm now and 13–17 cm for later. No single command works at both times.'
  },
  {
    name:'Illustration  /  Station', title:'A transfer to the lift',
    prompt:'Open a 90 cm route from the platform to the lift. The two queue barriers must also leave an 80 cm return lane clear.',
    items:[['Barrier 1',237,345,118,37],['Barrier 2',233,342,251,37]],
    label:'Move budget', choices:['1 object','2 objects'], initial:1,
    width:90, protected:80, limit:20,
    detail:'Both barriers overlap the same direct route at different points. The first must move 8–15 cm and the second 12–18 cm. Only the two-object budget can open it. This example tests geometry. Queues and travel times would need a separate simulation.',
    reason:'Each barrier obstructs a different section. One move leaves the other obstruction in place.'
  }
];
function state(i,option,moves) {
  const sc=cases[i], width=i===1?[55,75,95][option]:sc.width;
  const edge=200+width/2, other=400-sc.protected/2;
  const objects=sc.items.map((row,j)=>{
    const [label,x,right,y,height]=row, d=moves[j];
    const error=i===0 && d>0 ? option : 0;
    const offsets=i===2?[[0,0],[-6,-6],[-6,0]][option]:[-error,error];
    const lo=x+d+offsets[0],hi=right+d+offsets[1];
    return {label,x,right,y,height,d,lo,hi,need:Math.max(0,edge-lo),loss:Math.max(0,hi-other)};
  });
  const need=Math.max(...objects.map(o=>o.need)),loss=Math.max(...objects.map(o=>o.loss));
  const count=moves.filter(Boolean).length, cost=moves.reduce((a,b)=>a+b,0);
  const over=i===3 && count>option+1;
  return {i,width,edge,other,objects,need,loss,over,count,cost,valid:!over&&!need&&!loss};
}
function search(i,option) {
  const sc=cases[i],valid=[];
  for(let a=0;a<=sc.limit;a++) for(let b=0;b<=(sc.items.length===2?sc.limit:0);b++){
    const moves=sc.items.length===2?[a,b]:[a], check=state(i,option,moves);
    if(check.valid)valid.push({moves,count:check.count,cost:check.cost});
  }
  return valid.sort((a,b)=>a.count-b.count||a.cost-b.cost);
}
if(typeof module!=='undefined')module.exports={state,search,cases};
if(typeof document!=='undefined') {
  const $=id=>document.getElementById(id);
  const press=(button,active)=>button.setAttribute('aria-pressed',String(active));
  const menuOpen=open=>{ $('navlinks').classList.toggle('open',open);$('menu').setAttribute('aria-expanded',String(open)); };
  $('menu').onclick=()=>menuOpen(!$('navlinks').classList.contains('open'));
  document.addEventListener('click',e=>{if(!e.target.closest('#menu'))menuOpen(false)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){menuOpen(false);$('menu').focus()}});
  const links=[...$('navlinks').children];
  const scrollNav=()=>{
    const active=links.filter(link=>document.querySelector(link.hash).getBoundingClientRect().top<=135).pop();
    links.forEach(l=>l.classList.toggle('on',l===active));
  };
  window.addEventListener('scroll',scrollNav,{passive:true});scrollNav();
  function compare(after) {
    $('heroScene').classList.toggle('old',!after);
    press($('before'),!after);press($('after'),after);
    $('shift').textContent=after?'+9 cm':'0 cm';
    $('walk').innerHTML=after?'2.0 m <span>·</span> 0 turns':'2.2 m <span>·</span> 2 turns';
    document.querySelectorAll('.route,.route-under,.walker').forEach(p=>p.setAttribute('d',after?'M398 489 L287 376':'M398 489 l-8.32 3.77 L278.68 379.77 L287 376'));
  }
  $('before').onclick=()=>compare(false);$('after').onclick=()=>compare(true);
  const views=[
    ['main','Camera 1  /  Near side','The tabletop hides the base on the far side.',$('cameraAnswer').textContent],
    ['plain','Camera 2  /  Base A','The table legs are inset from the edge of the tabletop.',
      'Move 9 cm. The base fits under the tabletop, so the 7.5–10.5 cm window holds. With ±1 cm placement error, only 9 cm works.'],
    ['foot','Camera 2  /  Base B','A dark stabilizer extends 4 cm beyond the tabletop.',
      'No valid shift. A 4 cm stabilizer reduces the maximum shift to 6.5 cm. The shortcut still needs 7.5 cm, even with exact placement.']
  ];
  const switches=[...$('views').children];
  switches.forEach((b,k)=>b.onclick=()=>{
    const [image,caption,alt,answer]=views[k];
    switches.forEach((item,j)=>press(item,k===j));
    $('viewPhoto').src='view-'+image+'.webp';$('viewPhoto').alt=alt;
    $('cameraNote').textContent=caption;$('cameraAnswer').textContent=answer;
  });
  const group=(x,y,items,angle=0)=>`<g transform="translate(${x} ${y}) rotate(${angle})">${items}</g>`;
  const rect=(x,y,w,h,fill,r=0,more='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${more}/>`;
  const circle=(x,y,r,fill,more='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
  const line=(d,stroke,w=2,more='')=>`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" ${more}/>`;
  const txt=(x,y,s,color='#172f29',size=17)=>`<text text-anchor="middle" x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="680">${s}</text>`;
  const series=(n,fn)=>Array.from({length:n},(_,k)=>fn(k)).join('');
  const shadow='filter="url(#shadow)"';
  function plant(x,y,r=1) {
    return group(x,y,circle(0,3,22*r,'#ded1ba',shadow)+circle(0,0,17*r,'#634934')+
      series(16,k=>group(0,0,`<ellipse cx="0" cy="${(k<8?15:9)*r}" rx="${(k<8?8:6)*r}" ry="${(k<8?17:13)*r}" fill="${['#376646','#65955d','#377966','#81a360'][k%4]}"/>`,k*137)));
  }
  function bench(x,y) {
    return group(x,y,rect(-27,-72,54,144,'#214c48',8,shadow)+series(3,k=>rect(-24,-69+46*k,47,44,'#678d83',7)+rect(-26,-69+46*k,8,44,'#8ba69a',5)));
  }
  function bed(x,y) {
    return group(x,y,rect(-48,-69,96,138,'#bac9cc',9,shadow)+rect(-43,-65,86,128,'#f9fcff',7)+rect(-32,-58,64,28,'#edf5f3',8,'stroke="#c0d0ce"')+
      rect(-42,-20,84,80,'#8db7bd',5)+rect(-42,-21,84,14,'#badad9',4));
  }
  const decor=[
    ()=>rect(126,91,348,215,'#ddd1b9',4)+rect(131,96,338,205,'#f6eddc',3)+
      series(3,j=>rect(139,100+j*4,322,1,'#c9bba2')+rect(139,288+j*4,322,1,'#c9bba2'))+
      plant(70,71)+plant(525,71,1.15)+plant(65,336,.96)+rect(473,294,78,59,'#226659',12,shadow)+
      rect(480,298,64,49,'#397e70',11)+rect(221,23,158,29,'#ae8055',3,shadow)+series(4,j=>rect(222+39*j,24,37,25,'#d7aa79',2)),
    ()=>bench(85,199)+bench(515,199)+series(3,j=>rect(28,66+j*124,10,35,'#c88f5c',2)+rect(562,66+j*124,10,35,'#a46b43',2))+
      series(2,j=>circle(88+j*424,66,23,'#faf0d7',shadow)+circle(88+j*424,66,15,'#51766e')+plant(88+j*424,339,.78)),
    ()=>bed(88,109)+bed(88,296)+bed(512,109)+bed(512,296)+series(2,j=>rect(51+j*426,187,72,30,'#618883',4,shadow)+rect(77+j*426,198,20,7,'#fff')+rect(84+j*426,192,6,19,'#fff')),
    ()=>bench(77,211)+bench(523,211)+
      series(2,j=>rect(45+j*442,45,68,39,'#244942',5)+txt(79+j*442,71,j?'P2':'P1','white'))+
      series(24,j=>rect(34+22*j,342,16,6,'#e1a03a',2))+
      rect(146,25,108,31,'#345752',4)+txt(200,46,'Lift ↑','white')+rect(146,350,108,31,'#345752',4)+txt(200,371,'Platform','white',16)
  ];
  function furniture(o,i,j) {
    const w=o.right-o.x,h=o.height,x=o.x+o.d+(i===2 && option===1?-6:0);
    let extra='';
    if(!i)extra=rect(w/2-1,0,2,h,'#b34b16')+circle(30,40,11,'#cc581b')+circle(30,38,9,'#fff5df')+circle(30,38,6,'#593f31')+
       group(94,32,rect(-15,-17,30,34,'#1f584d',2)+rect(-12,-19,25,31,'#fffae9',2)+rect(-10,-16,21,17,'#508675'),-12);
    if(i===1)extra=rect(9,9,w-18,h-18,'#ffb076',4)+group(w/2,h/2,rect(-27,-27,54,54,'#cf6727',5,shadow)+circle(0,0,23,'#f8eadd')+circle(0,0,16,'#c1946d'),24);
    if(i===2)extra=rect(7,7,w-14,h-14,'#f2a76b',4)+rect(29,15,w-58,h-30,'#fbedd5',5)+rect(38,42,35,10,'#b84c19')+rect(51,29,10,35,'#b84c19');
    if(i===3)extra=series(4,k=>rect(11+k*25,10,9,17,'#fff4cf',1))+circle(w/2,h/2,14,'#853512')+txt(w/2,h/2+6,j+1,'white');
    let body=rect(0,0,w,h,'#fb8338',6,'stroke="#b94714" stroke-width="2" '+shadow)+extra;
    let ghost=rect(o.x,o.y,w,h,'none',5,'stroke="#945634" stroke-dasharray="4 4" stroke-width="2"');
    if(i===2 && option===2)body+=rect(-6,0,w,h,'none',5,'stroke="#512d12" stroke-dasharray="6 4" stroke-width="2.5"');
    if(i===0 && o.d && option)body+=rect(-option,-3,w+2*option,h+6,'none',6,'stroke="#b84c19" stroke-dasharray="2 4" stroke-width="2"');
    const bad=(x0,width)=>rect(x0,o.y,width,h,'#d03528')+circle(x0+width/2,o.y+h/2,11,'#a3291d','stroke="#fff" stroke-width="2"')+txt(x0+width/2,o.y+h/2+6,'×','white',19);
    return (o.d?ghost:'')+group(x,o.y,body)+(o.need?bad(o.lo,o.need):'')+(o.loss?bad(o.hi-o.loss,o.loss):'');
  }
  function draw(s) {
    const {i,width,edge,other,objects}=s;
    const ft=i===0?'#ead4b5':i===1?'#e7e2d4':i===2?'#e2eeee':'#e0e5e3';
    const grid=i===0?36:40;
    const defs=`<defs><filter id="shadow" x="-35%" y="-35%" width="180%" height="200%"><feDropShadow dx="3" dy="6" stdDeviation="4" flood-opacity=".17"/></filter>
    <pattern id="panel" width="${i===0?110:grid}" height="${grid}" patternUnits="userSpaceOnUse"><rect width="100%" height="100%" fill="${ft}"/><path d="M0 ${grid}V0H120" stroke="#1c2921" opacity=".12" fill="none"/></pattern></defs>`;
    const room=rect(20,19,560,368,'url(#panel)',3,'stroke="#4e655d" stroke-width="7" '+shadow)+decor[i]();
    const target='#00725b',protect='#385e9a',y0=i===3?322:320,y1=i===3?80:89;
    function lane(x,w,color,protectedLane) {
      return rect(x-w/2,y1-14,w,y0-y1+28,color,0,'opacity=".16"')+
        line(`M${x-w/2} ${y0+14}V${y1-14}M${x+w/2} ${y0+14}V${y1-14}`,color,1.5,'opacity=".8"')+
        line(`M${x} ${y0}V${y1}`,color,4,protectedLane?'stroke-dasharray="8 10"':'')+
        (protectedLane?circle(x,y0,7,'white',`stroke="${color}" stroke-width="3"`)+circle(x,y1,7,'white',`stroke="${color}" stroke-width="3"`):
        [y0,y1].map((y,k)=>circle(x,y,16,color,'stroke="#fff" stroke-width="2"')+txt(x,y+6,k?'B':'A','white',18)).join(''))+
        line(`M${x-7} 210l7 -8 7 8`,color,4);
    }
    $('map').innerHTML=defs+room+lane(200,width,target,false)+lane(400,2*(400-other),protect,true)+objects.map((o,j)=>furniture(o,i,j)).join('');
    $('map').setAttribute('aria-label',`${cases[i].title}. Requested route ${width} cm. Protected route ${2*(400-other)} cm. ${s.need?'Requested route obstructed.':'Requested route clear.'} ${s.loss?'Protected route obstructed.':'Protected route clear.'}`);
  }
  let index=0,option=1,moves=[0],reveal=false;
  const tabs=[...$('examples').children];
  function start(i) {
    index=i;const sc=cases[i];option=sc.initial;moves=sc.items.map(()=>0);reveal=false;
    tabs.forEach((b,j)=>press(b,j===i));
    $('caseName').textContent=sc.name;$('task').textContent=sc.title;$('question').textContent=sc.prompt;
    $('rules').textContent=sc.detail;
    $('sliders').innerHTML=sc.items.map(([label],j)=>`<label for="d${j}">${label} → <output id="out${j}" for="d${j}">0 cm</output></label><input id="d${j}" type="range" min="0" max="${sc.limit}" value="0" step="1">`).join('');
    sc.items.forEach((_,j)=>{$('d'+j).oninput=e=>{moves[j]=Number(e.target.value);reveal=false;update()}});
    $('settings').innerHTML=`<div class="setting">${sc.label}<div class="seg" role="group" aria-label="${sc.label}">${sc.choices.map(t=>`<button>${t}</button>`).join('')}</div></div>`;
    document.querySelectorAll('#settings button').forEach((btn,j)=>{btn.onclick=()=>{option=j;reveal=false;update()}});
    update();
  }
  function update() {
    const sc=cases[index],all=search(index,option),best=all[0];
    if(reveal&&best)moves=best.moves.slice();
    const s=state(index,option,moves);
    moves.forEach((n,j)=>{$('d'+j).value=n;$('out'+j).textContent=n+' cm';$('d'+j).setAttribute('aria-valuetext',n+' centimetres right')});
    document.querySelectorAll('#settings button').forEach((b,j)=>press(b,j===option));
    let title='',note='';
    if(reveal&&!best){title='No permitted move works';note=sc.reason}
    else if(s.over){title='Over budget';note='Both barriers have moved. Increase the budget or return one barrier to its starting point.'}
    else if(s.need||s.loss){
      title=s.need&&s.loss?'Both routes at risk':s.need?'Shortcut obstructed':'Protected route at risk';
      note=(s.need?`The requested passage is up to ${s.need} cm short. `:'')+(s.loss?`The protected passage is up to ${s.loss} cm short.`:'');
      if(s.need&&!s.loss&&best)note+='Try shifting farther right.';
      if(!s.need&&s.loss&&best)note+=' Move less to the right.';
    }else{
      const optimal=best.cost===s.cost&&best.count===s.count;
      title=optimal?(s.count?'Minimum found':'No move needed'):'Both routes clear';
      note=s.count?(index===3?`${moves[0]} cm and ${moves[1]} cm open both lanes.${optimal?' Total movement is '+s.cost+' cm.':' Try less movement.'}`:
        `${moves[0]} cm works. ${all.length===1?'It is the only valid setting.':('Valid shifts range from '+all[0].cost+' to '+all[all.length-1].cost+' cm.')}`):'The original layout already meets both requirements.';
    }
    $('result').classList.toggle('warn',!s.valid);
    $('result').innerHTML=`<strong>${title}</strong><p>${note}</p>`;
    $('solve').innerHTML=(reveal?'Try again':'Find minimum')+' <svg class="icon"><use href="#arrow"/></svg>';
    draw(s);
  }
  $('solve').onclick=()=>{reveal=!reveal;if(!reveal)moves=moves.map(()=>0);update()};
  $('reset').onclick=()=>start(index);
  tabs.forEach((b,i)=>b.onclick=()=>start(i));start(0);
  // Three views of the same schematic: observed points, boxes and permitted corridors.
  const iso=(x,y,h=0)=>[140+(x-y)*.92,76+(x+y)*.43-h];
  const polygon=(points,fill,more='')=>`<polygon points="${points.map(p=>p.join(',')).join(' ')}" fill="${fill}" ${more}/>`;
  function block(x,y,w,d,h) {
    const p=(a,b,z=0)=>iso(x+a,y+b,z);
    return polygon([p(0,d),p(w,d),p(w,d,h),p(0,d,h)],'#d36a32')+polygon([p(w,d),p(w,0),p(w,0,h),p(w,d,h)],'#aa4d25')+polygon([p(0,0,h),p(w,0,h),p(w,d,h),p(0,d,h)],'#ffb784');
  }
  const plate=polygon([iso(-57,-57),iso(57,-57),iso(57,57),iso(-57,57)],'#285a50','stroke="#8aa59a" stroke-width=".8"');
  const route=(x,c,d='')=>line('M'+iso(x,-50)+'L'+iso(x,50),c,3,d)+circle(...iso(x,50),4,c)+circle(...iso(x,-50),4,c);
  let points='';
  for(let a=-56;a<=56;a+=5)for(let b=-56;b<=56;b+=5){
    const t=Math.abs(a+8)<22&&Math.abs(b)<17;
    if(Math.sin(a*4+b*52)>.87)continue;
    const xy=iso(a,b,t?20:0);points+=circle(xy[0]+Math.cos(b),xy[1]+Math.sin(a),t?1.6:1.04,t?'#ffab69':'#b0dacc');
  }
  $('scan').innerHTML=points;
  $('boxes').innerHTML=plate+block(-30,-17,44,34,20)+line('M145 42l40 19m-4 -12 4 12 -13 3','#c2f6d4',3);
  $('verified').innerHTML=plate+route(-39,'#6be1a5')+route(39,'#cae0ff','stroke-dasharray="6 5"')+block(-22,-17,44,34,20);
}
