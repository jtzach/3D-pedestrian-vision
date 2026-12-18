'use strict';
const byId=id=>document.getElementById(id);
const state={move:1,shelf:1,wing:0,slack:0,view:0,profile:50};
const teal='#00806a',blue='#485bc9',ink='#143a35';
function rect(a,fill,stroke,rx=4,more=''){
 return '<rect x="'+a[0]+'" y="'+a[1]+'" width="'+(a[2]-a[0])+'" height="'+(a[3]-a[1])+'" rx="'+rx+'" fill="'+fill+'" stroke="'+stroke+'" '+more+'/>';
}
const label=(x,y,t,c=ink,extra='')=>'<text x="'+x+'" y="'+y+'" fill="'+c+'" '+extra+'>'+t+'</text>';
const line=(pts,c,w,attrs='')=>'<polyline points="'+pts.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" '+attrs+'/>';
function routes(p,c,w){
 const last=p.points.at(-1),start=p.points[0];
 const band=byId('widths').checked
  ?line(p.points,c,w,'opacity=".16" style="stroke-linecap:square;stroke-linejoin:miter"')
  :line(p.points,c,32,'opacity=".075"');
 return band+line(p.points,'#fffefa',14)+line(p.points,c,8)+
 p.points.slice(1,-1).map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="7" stroke="'+c+'" stroke-width="4" fill="white"/>').join('')+
 '<circle cx="'+start[0]+'" cy="'+start[1]+'" r="10" stroke="white" stroke-width="3" fill="'+c+'"/>'+
 rect([last[0]-10,last[1]-10,last[0]+10,last[1]+10],c,'white',4,'stroke-width="3"');
}
function draw(bits,actual,base){
 const {boxes,rect:seat}=MoveLess.unpack(reading,bits),dest=MoveLess.shift(seat,actual.d);
 let svg='<defs><pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke="#deded4" stroke-width="1"/></pattern><filter id="shadow" x="-30%" y="-30%" width="160%" height="180%"><feDropShadow dx="0" dy="4" stdDeviation="3" flood-opacity=".09" flood-color="#213731"/></filter></defs>';
 svg+=rect(reading.bounds,'#fffdf7','#486058',7,'stroke-width="6"')+rect(reading.bounds,'url(#grid)','none',8);
 for(const x of [0,800])svg+=line([[x,106],[x,194]],'#eff3ea',8);
 for(const [name,b] of Object.entries(boxes)){
   const [x,y,X,Y]=b;
   svg+=rect(b,name==='shelf'||name==='wing'?'#ddd8c2':'#dfE4da','#a7b3a5',4,'data-item="'+name+'" stroke-width="2" filter="url(#shadow)"');
   if(['panel','console','shelf'].includes(name)){
     for(let k=x+35;k<X-8;k+=35)svg+=line([[k,y+4],[k,Y-4]],'#b8c2b3',1.8);
   }
   if(name==='table')svg+=rect([x+12,y+12,X-12,Y-12],'none','#b9c3b6',4,'stroke-width="2"')+line([[x+25,Y-25],[X-25,Y-25]],'#adbda9',5);
   if(name==='desk'){
     svg+=rect([702,338,757,413],'#f4f4eb','#bac2b9',3)+line([[713,393],[744,393]],'#b7c5b7',2)+line([[713,385],[739,385]],'#b7c5b7',2);
   }
 }
 const caption=(x,y,t)=>label(x,y,t,'#395348','paint-order="stroke" stroke="#e1e6dd" stroke-width="7" stroke-linejoin="round"');
 svg+=caption(195,309,'Booth')+caption(369,399,'Shelf')+caption(730,290,'Desk');
 svg+=caption(state.wing?669:700,218,'Wing');
 svg+=line([[445,344],[445,461]],'#996537',2.5,'stroke-dasharray="6 6"')+
     line([[680,193],[680,242]],'#996537',2.5,'stroke-dasharray="6 6"');
 if(state.move){
   svg+=rect(seat,'#ffe9d5','#c46b39',9,'stroke-dasharray="5 6" stroke-width="2.5"');
   if(actual.guard.turns>base.guard.turns)svg+=line(base.guard.points,blue,4,'stroke-dasharray="7 9" opacity=".55"');
 }
 svg+=rect(dest,'#e76930','#a83d13',8,'stroke-width="2.7" filter="url(#shadow)"')+
  rect([dest[0]+6,dest[1]+5,dest[2]-6,dest[3]-11],'#ff9b5b','#cc5a21',5,'stroke-width="2"')+
  rect([dest[0]+2,dest[3]-10,dest[2]-2,dest[3]-1],'#be4d22','none',4);
 svg+=routes(actual.target,teal,70)+routes(actual.guard,blue,60);
 if(state.move){
  const u=dest[1]+26;
  svg+=label(478,u,'Chair','#ae421a')+line([[514,u],[530,u]],'#ae421a',2);
 } else svg+=label(478,166,'Chair','#ae421a')+line([[514,166],[530,166]],'#ae421a',2);
 svg+=line([[36,447],[136,447]],'#637970',2.5)+line([[36,440],[36,454]],'#637970',2.5)+line([[136,440],[136,454]],'#637970',2.5)+label(86,424,'1 m','#5e726c');
 byId('map').innerHTML=svg;
 byId('map').setAttribute('aria-label',(state.shelf?'Long':'Short')+' shelf and '+(state.wing?'long':'short')+' wing. '+byId('verdict').textContent+' '+byId('reason').textContent);
}
function displayTrip(t){return (t.length/100).toFixed(2)+' m · '+t.turns+' turn'+(t.turns===1?'':'s')}
function sync(){
 for(const k of Object.keys(state))for(const b of document.querySelectorAll('[data-'+k+']'))b.setAttribute('aria-pressed',String(+b.dataset[k]===state[k]));
}
function plan(){
 const bits=state.shelf+2*state.wing;
 const spec={...reading,slack:state.slack},r=MoveLess.options(spec,bits);
 const a=[r.initial,r.one,r.valid.find(v=>v.id==='0,-75')][state.move];
 const init=r.initial,delta=a.guard.turns-init.guard.turns;
 const minimum=r.min+' cm '+(r.min===45?'↓':'↑');
 const status=byId('state');
 status.className='kicker'+(state.move&&!a.ok?' warn':'');
 let title,note;
 if(!state.move){
   title='A 90 cm detour';
   note='The chair forces three turns on green. Blue starts with '+(init.guard.turns===1?'one turn.':'two turns.')+' Try sliding the chair down first.';
 }else if(!a.ok){
   title='One turn too many';
   note='Green saves 90 cm. Blue stays at 3.45 m, but the chair blocks one corner and the shelf blocks the other. Blue now needs two turns.';
 }else if(a.cost>r.min){
   title='30 cm more than needed';
   note='Both trips meet their limits. A 45 cm slide down would also work here. Try it to see why.';
 }else if(a.cost===75){
   title='Both routes protected';
   note='Sliding up clears the aisle and leaves the blue corner open. Any smaller slide either misses the target or adds a turn for blue.';
 }else if(delta>0){
   title='The extra turn is allowed';
   note='Blue now takes two turns instead of one. With this allowance, 45 cm is enough. Tighten the limit to see the choice reverse.';
 }else if(!state.shelf){
   title='The short shelf helps';
   note='Blue can go down first and turn once beyond the shelf. Green saves 90 cm, and 45 cm is the smallest slide that works.';
 }else{
   title='Two turns already';
   note='The extended desk wing blocks the old corner even before the slide. Blue needs two turns either way, so 45 cm works.';
 }
 status.textContent='Minimum slide · '+minimum;
 byId('verdict').textContent=title;byId('reason').textContent=note;
 byId('a').textContent=displayTrip(a.target);byId('b').textContent=displayTrip(a.guard);
 draw(bits,a,init);sync();
}
function photo(id,depth,other){
 const ctx=byId(id).getContext('2d'),im=ctx.createImageData(96,64);
 const colors=[[255,231,167],[98,217,183],[40,89,119],[20,36,62]];
 depth.forEach((v,i)=>{
   const f=Math.max(0,Math.min(2.9999,(v-750)/2200)),k=Math.floor(f),d=f-k;
   const edge=v!==other[i]&&[-96,96,-1,1].some(n=>depth[i+n]!==undefined&&depth[i+n]===other[i+n]&&Math.abs((i+n)%96-i%96)<2);
   const rgb=edge?[255,111,42]:colors[k].map((c,j)=>c*(1-d)+colors[k+1][j]*d);
   im.data.set([...rgb,255],4*i);
 });
 ctx.putImageData(im,0,0);
}
function comparison(){
 const cam=state.view===1?Range.cameras[1]:Range.west;
 const heights={...Range.heights,table:state.view===2?78:160};
 const [u,v]=[0,1].map(b=>Range.render(reading,b,cam,96,64,heights));
 photo('short',u,v);photo('long',v,u);
 byId('pixels').textContent=u.filter((d,i)=>d!==v[i]).length.toLocaleString('en-US');
 document.querySelector('.key').hidden=!state.view;
 byId('cameraNote').textContent=['The camera sees the chair. It cannot see which route remains open behind the booth. No method can always pick the minimum from this image alone.','The second position reveals the end of the shelf. One view here distinguishes the two rooms and settles the choice.','Lowering the booth from 1.60 m to 78 cm exposes the shelf from the original position. The floor plan is identical. The visual evidence changes.'][state.view];
 sync();
}
// The second experiment has two footprints and four fixed camera settings.
// Changing the footprint changes the planner's answer, not the depth images.
const profileScores=new Map();
let imageGroups;
function scoresFor(width){
 if(profileScores.has(width))return profileScores.get(width);
 const result=MoveLess.solve({...reading,guard:[[475,230],[585,435],width]});
 if(!imageGroups){
   const desk=Range.cameras[2];
   imageGroups=[...Range.cameras.slice(1),[desk[0],desk[1],50]].map(cam=>{
    const groups=new Map();
    result.worlds.forEach((w,i)=>{
      const key=Range.render(reading,w.bits,cam).join(',');
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(i);
    });
    return [...groups.values()];
   });
 }
 const counts=imageGroups.map(groups=>groups.reduce((sum,g)=>
    sum+(MoveLess.shared(g.map(i=>result.worlds[i])).resolved?g.length:0),0));
 profileScores.set(width,counts);
 return counts;
}
function persona(){
 const wide=byId('wider').checked;
 const [shelf,desk,cabinet,widerDesk]=scoresFor(state.profile);
 const scores=[shelf,wide?widerDesk:desk,cabinet];
 byId('ranking').innerHTML=['Shelf','Desk wing','Cabinet'].map((name,i)=>'<div><span>'+name+'</span><i><u style="width:'+scores[i]*12.5+'%"></u></i><b>'+scores[i]+' / 8</b></div>').join('')+'<p>'+(state.profile===50?'The desk wing always leaves enough space. The shelf decides whether blue can turn just once.':'Even the short shelf blocks one turn option. The desk wing decides whether the other option exists before the slide.')+'</p>';
 if(wide)byId('ranking').querySelector('p').textContent='The wider desk view now sees both edges. One fixed camera works for either width. This is why the benchmark must control the field of view.';
 sync();
}
for(const k of Object.keys(state))for(const b of document.querySelectorAll('[data-'+k+']'))b.addEventListener('click',()=>{state[k]=+b.dataset[k]; k==='view'?comparison():k==='profile'?persona():plan()});
byId('widths').addEventListener('change',plan);
byId('wider').addEventListener('change',persona);
byId('reset').addEventListener('click',()=>{Object.assign(state,{move:1,shelf:1,wing:0,slack:0});byId('widths').checked=false;plan()});
plan();comparison();persona();
// Prepare the other footprint while the first part of the narration plays.
byId('voiceTrack')?.addEventListener('playing',()=>{
 setTimeout(()=>scoresFor(70),750);
},{once:true});
// Aggregate count per view from phone/edge.json. Compute the separating pixels in this page.
const maskLoss=[[26,19,13,11,7,7,4,4],[97,32,22,17,14,10,10,6]];
function renderMasks(){
 const a=+byId('fieldAngle').value,loss=maskLoss[+byId('strictConfidence').checked];
 const cam=[...Range.cameras[2].slice(0,2),a];
 const images=Array.from({length:8},(_,b)=>Range.render(reading,b,cam,96,64,Range.heights));
 // Each even/odd pair has incompatible optima for the narrow profile. Show the closest pair.
 let best=Infinity,depth,pixels;
 for(let i=0;i<8;i+=2) for(let j=1;j<8;j+=2){
    const hits=[];
    images[i].forEach((z,k)=>{if(Math.abs(z-images[j][k])>40) hits.push(k)});
    if(hits.length<best){best=hits.length;pixels=hits;depth=images[i]}
 }
 photo('edgeImage',depth,depth);
 const ctx=byId('edgeImage').getContext('2d');
 ctx.fillStyle='#ff752a';
 for(const i of pixels)ctx.fillRect(i%96,Math.floor(i/96),1,1);
 document.querySelector('.depthInset i').hidden=a>43;
 byId('lens').textContent=a+'°';
 byId('maskCount').textContent=loss[a-43];
 byId('edgeText').textContent=(a===43?'Only the upper-right pixel separates the hardest pair. The depth gap is 48 mm.':'At '+a+'°, '+best+' orange pixels separate the hardest pair.')+' Losses fall from '+loss[0]+' at 43° to '+loss[7]+' at 50°.';
 for(const [k,b] of document.querySelectorAll('.angleBars button').entries()){
   b.setAttribute('aria-pressed',String(k+43===a));
   b.setAttribute('aria-label',(k+43)+' degrees, '+loss[k]+' masks break the guarantee');
   b.querySelector('b').textContent=loss[k];
   b.querySelector('i').style.height=(loss[k]/loss[0]*50)+'px';
 }
}
for(let a=43;a<=50;a++){
 const b=document.createElement('button');
 b.innerHTML='<b></b><i></i>'+a+'°';
 b.onclick=()=>{byId('fieldAngle').value=a;renderMasks()};
 document.querySelector('.angleBars').append(b);
}
byId('fieldAngle').oninput=byId('strictConfidence').onchange=renderMasks;
renderMasks();
