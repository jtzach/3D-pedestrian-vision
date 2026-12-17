/* Live examples. All routes, turn counts, optima and inspection costs are
   recomputed from the scene. The preset buttons change only occupancy bits. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const M=MoveLess,ids=['A','B','C','D'],ink=['#007361','#4055aa'];
const info=[
 {tag:'Scheduling',name:'One bay, two trains',
  goal:'Two passengers swap platforms. They can wait, but a head-on swap is forbidden. Does opening a passing bay save a furniture move?',
  choices:[['Bay blocked',1],['Bay open',0],['Exit blocked',2]],method:0,
  idea:'Even rescheduling cannot rescue the two-object plan when the bay is blocked. Try opening the bay.'},
 {tag:'Choosing a view',name:'Which gap matters first?',
  goal:'A porter and a visitor cross the ward. Can you identify the minimum edit by checking just two of the four hidden sites?',
  choices:[['Rounds',12],['Night',2],['Morning',0]],method:2,
  idea:'Start with C. If C is clear, B decides the answer. If C is blocked, D decides it. A never matters.'},
 {tag:'Tied solutions',name:'Three answers can be right',
  goal:'Two visitors cross between opposite galleries. A single obstruction can rule out two equally good edits. Which ones remain?',
  choices:[['Open',0],['One closure',2],['Two closures',12],['Four',15]],method:1,
  idea:'The scorer accepts every minimum. Choose “One closure” to see which of the three plans survives.'},
 {tag:'Relocation',name:'The misleading extremes',
  goal:'Four carts can each occupy one of two bays. Both end layouts allow the same edit. Does it also work when just one cart changes sides?',
  choices:[['Layout 1',0],['Layout 2',15],['Mixed',2]],method:1,
  idea:'Compare both end layouts with Mixed. The positions can trade places, so one end is not a worst case.'}
];
const tabs=[...$('worldTabs').children],modes=[...$('methods').children];
let scene,chapter,example,world,selection,method,mask,known,oracle,sets,revealed,hint;
let paths,hit,frame=0,last=0,raf=0,t0=0,moving=false,manual=false,choice=0;
const memo={};
const pressed=(button,on)=>button.setAttribute('aria-pressed',String(on));
const bit=(n,i)=>!!(n&(1<<i));
const indices=n=>scene.objects.map((_,j)=>j).filter(j=>bit(n,j));
const list=n=>n===-1?'no feasible edit':n===0?'leave everything in place':'move '+indices(n).map(j=>'#'+(j+1)).join(' + ');
const letter=i=>ids[i];
const arrow=([x,y,dx,dy])=>dx>0?'→':dx<0?'←':dy>0?'↓':'↑';
const fixed=n=>Number(n.toFixed(2)).toString();
function pause(){
  cancelAnimationFrame(raf);moving=false;
  $('run').textContent='▶';$('run').setAttribute('aria-label','Play simulation');
}
function chartTime(v){
  if(!paths)return;
  frame=Math.max(0,Math.min(last,v));
  $('moment').value=Math.floor(frame);
  $('clock').textContent='Tick '+Math.floor(frame)+' / '+last;
  for(let i=0;i<2;i++){
    const p=paths[i],j=Math.floor(frame),a=p[j],b=p[j+1]??a,f=frame-j;
    const pos=u=>[(u%17)*40+20,Math.floor(u/17)*40+20];
    const [x,y]=pos(a),[xx,yy]=pos(b);
    $('traveller'+i).setAttribute('transform','translate('+(x+f*(xx-x))+' '+(y+f*(yy-y))+')');
  }
  if(hit)$('impact').style.opacity=Math.abs(hit.t-frame)<.4?'1':'.22';
}
function play(){
  if(!paths)return;
  if(moving){pause();return}
  if(frame>=last||hit&&frame===hit.t)chartTime(0);
  moving=true;$('run').textContent='Ⅱ';$('run').setAttribute('aria-label','Pause simulation');
  t0=performance.now()-frame*350;
  function step(now){
    const t=(now-t0)/350;
    if(hit&&frame<hit.t&&t>=hit.t){chartTime(hit.t);pause();return}
    chartTime(t);
    if(frame>=last){pause();return}
    raf=requestAnimationFrame(step);
  }
  raf=requestAnimationFrame(step);
}
const box=(x,y,w,h,fill,r=0,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const dot=(x,y,r,fill,extra='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const label=(x,y,v,color='#fff',sz=18)=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${color}" font-size="${sz}" font-weight="720">${v}</text>`;
const line=(d,c,w,extra='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
function draw(m,inspect=false){
  const grid=scene.grid;
  let html=`<defs><pattern id="tiling" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#fffcf2"/><path d="M0 40V0H40" fill="none" stroke="#e0e5da" stroke-width="1.8"/></pattern><pattern id="occ" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#726185"/><path d="M0 0V8" stroke="#ab97b7" stroke-width="5"/></pattern></defs>`+box(0,0,680,440,'url(#tiling)',5);
  grid.forEach((row,y)=>[...row].forEach((v,x)=>{
    if(v!=='#')return;
    const l=row[x-1]==='#'?0:2,r=row[x+1]==='#'?0:2,u=grid[y-1]?.[x]==='#'?0:2,b=grid[y+1]?.[x]==='#'?0:2;
    html+=box(40*x+l,40*y+u,40-l-r,40-u-b,'#5b746d',1);
    html+=box(40*x+l,40*y+u,40-l-r,40-u-b-(b?4:0),'#829891',1);
    if(l&&b)html+=line(`M${40*x+9} ${40*y+9}h15`,'#aab8ad',2);
  }));
  function site([x,y],j,alt=false){
    const a=40*x,b=40*y;
    if(inspect&&!bit(known,j)) {
      html+=box(a+2,b+2,36,36,'#654985',6)+label(a+20,b+27,letter(j),'white',20);
    }else if(bit(world,j)!==alt){
      html+=box(a+2,b+2,36,36,'url(#occ)',5,'stroke="#58456f" stroke-width="2"');
      html+=label(a+20,b+26,letter(j),'white',17);
    }else html+=box(a+3,b+3,34,34,'#eee7f5',5,'stroke="#927aae" stroke-dasharray="4 4" stroke-width="1.7"')+label(a+20,b+26,letter(j),'#685582',15);
  }
  scene.hidden.forEach((p,j)=>site(p,j));scene.alternates?.forEach((p,j)=>site(p,j,true));
  scene.objects.forEach(([x,y,dx,dy],j)=>{
    if(!bit(m,j))return;
    html+=box(40*x+3,40*y+3,34,34,'#fff1db',6,'stroke="#ae4d19" stroke-width="2" stroke-dasharray="5 4"');
    html+=line(`M${40*x+20} ${40*y+20}l${40*dx} ${40*dy}`,'#bf510d',3,'stroke-dasharray="4 6"');
  });
  scene.objects.forEach(([x,y,dx,dy],j)=>{
    const active=bit(m,j);
    const a=40*(x+(active?dx:0)),b=40*(y+(active?dy:0));
    const ang=dx>0?0:dy>0?90:dx<0?180:270;
    html+=box(a+2,b+3,36,36,'#a35020',6)+box(a+2,b+1,36,34,active?'#ba4212':'#ffa55d',6);
    html+=label(a+20,b+25,j+1,active?'white':'#5f2d10',18);
    if(!active)html+=`<path d="M${a+32} ${b+13}l5 6-5 6z" fill="#733411" transform="rotate(${ang} ${a+20} ${b+19})"/>`;
    else html+=dot(a+31,b+8,3,'#fff6bd');
  });
  if(paths)paths.forEach((p,i)=>{
    const d=p.map((v,j)=>(j?'L':'M')+((v%17)*40+20)+' '+(Math.floor(v/17)*40+20)).join('');
    html+=line(d,'#fff',i?7:13,i?'stroke-dasharray="9 10"':'')+line(d,ink[i],i?4.6:8,i?'stroke-dasharray="9 10"':'');
  });
  scene.agents.forEach(([x,y,gx,gy],i)=>{
    const a=x*40+20,b=y*40+20;
    html+=dot(a,b,13,'#fff',`stroke="${ink[i]}" stroke-width="3"`)+label(a,b+6,i+1,ink[i],17);
    if(example!==0)html+=box(gx*40+6,gy*40+6,28,28,ink[i],4,'stroke="#fff" stroke-width="2"')+label(gx*40+20,gy*40+26,'⚑','white',17);
  });
  if(paths)paths.forEach((_,i)=>{
    html+=`<g id="traveller${i}">${dot(0,2,17,'#162a2550')}${dot(0,0,16,ink[i],'stroke="white" stroke-width="3"')}${label(0,6,i+1,'#fff',18)}</g>`;
  });
  if(hit){
    const x=(hit.cell%17)*40+20,y=Math.floor(hit.cell/17)*40+20;
    html+=`<g id="impact">${dot(x,y,24,'#c73c2960','stroke="#aa2916" stroke-width="3"')}${dot(x,y,16,'#a62b17')}${label(x,y+7,'×','white',24)}</g>`;
  }
  $('layout').innerHTML=html;
  $('layout').setAttribute('aria-label',chapter.name+'. '+(inspect?'Hidden sites labelled A to D.':m?list(m)+'.':'Original object locations.')+' '+$('statusBox').innerText);
  $('transport').hidden=!paths;
  $('opaque').textContent=inspect?'Check site':'Obstacle';
  if(paths){last=paths[0].length-1;$('moment').max=last;chartTime(hit?hit.t:0)}
}
function describe(p,i) {
  const a=scene.agents[i];let d=0,r=0;
  for(let j=1;j<p.length;j++){
    const n=p[j]-p[j-1];if(!n)continue;
    if(d&&d!==n)r+=n===-d?2:1;
    d=n;
  }
  return `<span class="person">${i+1}</span>${p.indexOf(p.at(-1))}/${a[4]} ticks · ${r}/${a[5]} turns`;
}
function status(title,message,warning=false){
  $('statusBox').classList.toggle('alert',warning);
  $('statusBox').innerHTML='<b>'+title+'</b><p>'+message+'</p>'+(paths?'<div class="travel">'+paths.map((p,i)=>'<div>'+describe(p,i)+'</div>').join('')+'</div>':'');
}
function inspect(){
  paths=hit=null;
  const node=oracle(known,known&world);
  revealed=node.shared.length>0;
  $('checks').innerHTML=ids.map((k,j)=>{
    const seen=bit(known,j),val=bit(world,j);
    return `<button ${seen||revealed?'disabled':''} data-site="${j}" class="${hint&&node.best.includes(j)?'hint':''}">${k}${seen?' · '+(scene.alternates?(val?'2':'1'):(val?'full':'free')):''}</button>`;
  }).join('');
  [...$('checks').children].forEach((b,j)=>b.onclick=()=>{known|=1<<j;hint=false;refresh()});
  $('hint').hidden=revealed;
  $('hint').textContent=hint?'Hide suggestion':'Suggest the next inspection';
  $('worldChoices').hidden=true;
  const n=M.size(known);
  if(revealed){
    status('Decision certain after '+n+' check'+(n===1?'':'s'),`For every remaining layout (${node.worlds.length}), the answer is the same. ${node.shared[0]===-1?'No edit within budget works.':('You can '+list(node.shared[0])+'.')} ${example===1?chapter.idea:''}`);
    $('planAction').textContent='Show actual layout →';
  }else{
    status(node.worlds.length+' layouts still possible',hint?
      'Inspect '+node.best.map(letter).join(' or ')+'. An optimal policy needs '+fixed(node.expected)+' more checks on average, including this one.':
      'Choose a purple site. The best single answer now covers only '+node.correct+' of '+node.worlds.length+' layouts. A guess could be wrong.');
    $('planAction').textContent='Reveal full layout →';
  }
  draw(0,true);
}
function refresh(){
  pause();const isInspect=method===2;
  modes.forEach((b,j)=>pressed(b,j===method&&!manual));
  $('choose').hidden=isInspect;$('probeTools').hidden=!isInspect;
  $('worldChoices').hidden=isInspect;
  $('kind').textContent=isInspect?'Limited evidence  /  '+chapter.tag:chapter.tag+'  /  Synthetic';
  $('focusTitle').textContent=chapter.name;
  $('brief').textContent=isInspect?(example===1?chapter.goal:scene.alternates?'Each letter marks a pair of bays. Exactly one is occupied. Inspect a pair to learn which one.':'Inspect hidden sites until a minimum edit is certain across all remaining layouts.'):chapter.goal;
  if(isInspect){inspect();return}
  [...$('worldChoices').children].forEach((b,j)=>pressed(b,j===selection));
  const opt=sets[world],best=opt[0];
  const independent=method===0&&!manual;
  if(!manual)mask=independent?M.solve(scene,world,{independent:true}).opt[0]:opt[choice%opt.length];
  const g=mask<0?null:M.geometry(scene,world,mask);
  paths=g?M.routes(scene,g,independent):null;
  hit=M.conflict(paths);
  const jointOK=paths&&(!hit||M.routes(scene,g));
  const order=g&&g.order.map(j=>'#'+(j+1)+arrow(scene.objects[j])).join('  ');
  const plan=mask>0&&g?order+' · '+M.cost(scene,mask)+' cells':mask===0?'No furniture moved':'';
  if(mask<0){
    status('No plan within three moves',example===3?'One cart changed bays. Neither end layout predicted this failure. All 64 subsets have been checked.':'No allowed subset lets both travellers arrive within their time and turn limits. Try a different layout.',true);
  }else if(!g){
    status('That slide is blocked','No move order clears every slide. The map shows the original positions. Pick a different subset.',true);
  }else if(!paths){
    status('No joint schedule',plan+'. At least one journey misses its limits or collides under every schedule.',true);
  }else if(hit){
    status('Conflict at tick '+hit.t,plan+'. '+(jointOK?'A different schedule can save these moves. Try joint planning.':'Both trips work alone. No timing change can make this layout work for both.'),true);
  }else if(manual&&!opt.includes(mask)){
    status('Works, with excess movement',plan+'. A cheaper solution exists. Try fewer objects or less displacement.');
  }else{
    const title=(mask===0?'No move required':(opt.length>1?'Minimum '+(opt.indexOf(mask)+1)+' of '+opt.length:'Minimum verified'));
    const why=manual?'Both travellers meet all limits.':(example===0?(world===0?'The open bay saves one move.':'The third move makes space for the two passengers to pass.'):example===3?'Now try the mixed arrangement.':example===2&&opt.length===1?'Only one minimum survives.':chapter.idea);
    status(title,plan+'. '+why);
  }
  $('edits').innerHTML=scene.objects.map(([x,y,dx,dy],j)=>`<button aria-label="Toggle object ${j+1}, shift ${Math.abs(dx)+Math.abs(dy)} cells ${dx>0?'right':dx<0?'left':dy>0?'down':'up'}" aria-pressed="${mask>0&&bit(mask,j)}" ${mask>0&&M.size(mask)>=3&&!bit(mask,j)?'disabled':''}>${j+1}${arrow(scene.objects[j])}</button>`).join('');
  [...$('edits').children].forEach((b,j)=>b.onclick=()=>{method=1;manual=true;mask=Math.max(0,mask)^(1<<j);refresh()});
  $('planAction').textContent=manual||independent?'Find the joint minimum →':opt.length>1?'See next tied minimum →':'Hide four sites & inspect →';
  draw(g?mask:0);
}
function enter(m){method=m;manual=false;choice=0;known=0;hint=false;refresh()}
function start(i){
  pause();example=i;chapter=info[i];scene=moveLessScenes[i];selection=0;
  tabs.forEach((b,j)=>pressed(b,i===j));
  if(!memo[i])memo[i]=Array.from({length:16},(_,w)=>M.solve(scene,w).opt);
  sets=memo[i];oracle=M.policy(sets,4);
  $('worldChoices').innerHTML=chapter.choices.map(([name])=>'<button>'+name+'</button>').join('');
  [...$('worldChoices').children].forEach((btn,j)=>btn.onclick=()=>{selection=j;world=chapter.choices[j][1];enter(manual?1:method)});
  world=chapter.choices[0][1];enter(chapter.method);
}
tabs.forEach((b,i)=>b.onclick=()=>start(i));modes.forEach((b,j)=>b.onclick=()=>enter(j));
$('run').onclick=play;$('moment').oninput=e=>{pause();chartTime(+e.target.value)};
$('restart').onclick=()=>start(example);
$('hint').onclick=()=>{hint=!hint;refresh()};
$('planAction').onclick=()=>{
  if(method===2||method===0||manual)enter(1);
  else if(sets[world].length>1){choice++;refresh()}
  else enter(2);
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function sensorDemo(){
  const s=moveLessScenes[2], S=MoveLessSensor;
  if(!memo[2])memo[2]=Array.from({length:16},(_,i)=>M.solve(s,i).opt);
  const opt=memo[2], worldMap=opt.map((_,j)=>M.geometry(s,j,0).occ);
  const {entropy,decision}=S.experiment(s,opt);
  const buttons=[...$('sensorMode').children],sel=$('sensorPos');
  const positions=Array.from(worldMap[0].keys()).filter(v=>worldMap.every(g=>!g[v]));
  sel.innerHTML=positions.map(v=>'<option value="'+v+'">Column '+(v%17+1)+' · Row '+(Math.floor(v/17)+1)+'</option>').join('');
  function show(x,y){
    sel.value=x+17*y;
    const beams=S.rays(17,11,x,y),groups=S.partition(beams,worldMap);
    const score=S.score(groups,opt),group=groups.find(g=>g.includes(0));
    const shared=opt[0].filter(m=>group.every(w=>opt[w].includes(m)));
    let svg=box(0,0,680,440,'#1b4c42');
    s.grid.forEach((row,j)=>[...row].forEach((v,i)=>{
      svg+=box(i*40+1,j*40+1,38,38,v==='#'?'#67867b':'#23574c',3);
    }));
    s.objects.forEach(([i,j],k)=>svg+=box(i*40+3,j*40+3,34,34,'#ee9053',5)+label(i*40+20,j*40+26,k+1,'#482711'));
    for(const beam of beams){
      const hitIndex=beam.findIndex(tile=>worldMap[0][tile]);
      const [a,b]=hitIndex<0?beam.end:beam.stops[hitIndex];
      svg+=line('M'+(x*40+20)+' '+(y*40+20)+' L'+a*40+' '+b*40,'#8fe6c8',1.8,'opacity=".68"');
      if(hitIndex>=0)svg+=dot(a*40,b*40,2.4,'#e1fff2');
    }
    s.hidden.forEach(([i,j],k)=>{
      const seen=group.every(w=>!bit(w,k));
      svg+=dot(i*40+20,j*40+20,15,seen?'#ccff92':'#5a4785','stroke="#fff" stroke-width="1"')+label(i*40+20,j*40+26,ids[k],seen?'#0c382f':'white');
    });
    svg+=dot(x*40+20,y*40+20,12,'white')+dot(x*40+20,y*40+20,7,'#07a27d');
    $('depth').innerHTML=svg;
    const fact=shared.length?'One minimum works for all '+group.length+' layouts matching this reading. You can '+list(shared[0])+'.':'This reading leaves '+group.length+' layouts with no common minimum. Another view is needed.';
    $('sensorStats').innerHTML='<b>'+fixed(score.bits)+' '+(score.bits===1?'bit':'bits')+' &nbsp; · &nbsp; '+score.certified+'/16 certified</b><p>'+fact+'</p>';
    [entropy,decision].forEach((p,k)=>pressed(buttons[k],p.x===x&&p.y===y));
  }
  $('depth').onclick=e=>{
    const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform($('depth').getScreenCTM().inverse());
    const x=Math.floor(pt.x/40),y=Math.floor(pt.y/40);
    if(x>=0&&x<17&&positions.includes(x+17*y))show(x,y);
  };
  [entropy,decision].forEach((p,k)=>buttons[k].onclick=()=>show(p.x,p.y));
  sel.onchange=()=>show(+sel.value%17,Math.floor(+sel.value/17));
  show(entropy.x,entropy.y);
}
start(0);
sensorDemo();
})();
