'use strict';
const $=id=>document.getElementById(id);
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const show=(el,yes=true)=>el.hidden=!yes;
const pad=n=>String(n).padStart(2,'0');
const time=t=>Math.floor(t/60)+':'+pad(Math.floor(t%60));
const pick=(label,key,value,on)=>'<button data-'+key+'="'+value+'" aria-pressed="'+on+'">'+esc(label)+'</button>';
const colors=['#00785b','#414bac','#a33862'];
const sign=n=>Math.abs(n)+' cm '+(n>0?'down':n<0?'up':'');
function on(parent,prop,fn){
 $(parent).addEventListener('click',e=>{const b=e.target.closest('[data-'+prop+']');if(b)fn(b.dataset[prop],b)});
}
function floor(r,o,focus=-1,widths=false,small=false){
 const coords=(x,y)=>x+','+y;
 const poly=(path,style)=>'<polyline points="'+path.points.map(p=>coords(...p)).join(' ')+'" fill="none" stroke-linecap="round" stroke-linejoin="round" '+style+'/>';
 const box=(x,y,w,h,style)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" '+style+'/>';
 let s=box(0,0,1000,720,'fill="#fffef8" stroke="#255249" stroke-width="5" rx="3"');
 for(let i=100;i<1000;i+=100)s+='<path d="M'+i+' 0v720" stroke="#e9eee6"/>';
 for(let i=100;i<720;i+=100)s+='<path d="M0 '+i+'h1000" stroke="#e9eee6"/>';
 const ids=[0,1,2].filter(i=>focus<0||focus===i);
 if(widths)for(const i of ids)if(o.paths[i])s+=poly(o.paths[i],'stroke="'+colors[i]+'" stroke-opacity=".14" stroke-width="'+r.trips[i].width+'" stroke-linejoin="miter"'.replace(' stroke-linejoin="miter"',''));
 const tags=[];
 for(const a of r.obstacles){
   const [x,y,x1,y1]=a.rect,w=x1-x,h=y1-y,m=o.moves.find(v=>v.id===a.id),dx=m?.dx||0,dy=m?.dy||0;
   if(m){
    s+=box(x+Math.min(dx,0),y+Math.min(dy,0),w+Math.abs(dx),h+Math.abs(dy),'fill="#e69c4925"');
    s+=box(x,y,w,h,'fill="none" stroke="#c36525" stroke-width="3" stroke-dasharray="7 6"');
   }
   const accent=a.id===r.focus;
   s+=box(x+dx,y+dy,w,h,'rx="4" fill="'+(a.movable?'#ffb170':accent?'#e1dd92':'#d8dfd3')+'" stroke="'+(a.movable?'#b74912':accent?'#907823':'#99aa99')+'" stroke-width="'+(a.movable||accent?3:2)+'"');
   if(a.movable)tags.push('<text x="'+(x+dx+w/2)+'" y="'+(y+dy+h/2+9)+'" font-size="28" font-weight="760" text-anchor="middle" fill="#75320b">'+a.id+'</text>');
 }
 for(const i of ids){
    const t=r.trips[i],p=o.paths[i];
    if(p){
      s+=poly(p,'stroke="white" stroke-width="12" opacity=".8"');
      s+=poly(p,'stroke="'+colors[i]+'" stroke-width="7" '+(i===1?'stroke-dasharray="16 6"':i===2?'stroke-dasharray="5 7"':''));
      for(const [x,y] of p.points.slice(1,-1))s+='<circle cx="'+x+'" cy="'+y+'" r="7" fill="#fffdf8" stroke="'+colors[i]+'" stroke-width="4"/>';
    }
    const [x,y]=t.start;
    s+='<circle cx="'+x+'" cy="'+y+'" r="12" fill="'+colors[i]+'" stroke="white" stroke-width="3"/>';
    s+=box(t.end[0]-11,t.end[1]-11,22,22,'fill="'+colors[i]+'" stroke="white" stroke-width="3"');
 }
 return '<svg viewBox="-8 -8 1016 736" role="img" aria-label="'+esc(r.title+' — '+o.label)+'">'+s+tags.join('')+'</svg>';
}
let idx=0,alt=false,option=0,trip=-1,answer=false;
const which=()=>alt?rooms[idx].variant:rooms[idx];
const rail=()=>which().id==='rail';
function held(r,dy){
 const i=r.critical.findIndex(n=>n>=dy),pos=2*i-(r.critical[i]===dy?0:1);
 const o=r.samples[pos];
 return {...o,moves:dy?[{id:'A',dx:0,dy}]:[],cost:Math.abs(dy),label:sign(dy)};
}
let bespoke=false;
const cache=new Map();
function commands(r){
 const a=+$('customA').value,b=+$('customB').value;
 const mx=r.obstacles.find(v=>v.id==='B')?.axis==='x';
 $('valA').textContent=a?sign(a):'Stay';
 $('valB').textContent=b?mx?Math.abs(b)+' cm '+(b>0?'right':'left'):sign(b):'Stay';
 let moves=[{id:'A',dx:0,dy:a},{id:'B',dx:mx?b:0,dy:mx?0:b}].filter(p=>p.dx||p.dy);
 if($('reverse').checked)moves.reverse();
 return moves;
}
function customSolution(r,moves){
 const v=planner.plan(r,moves,r.options[0].paths,true);
 if(!v){
    const reversed=planner.apply(r,[...moves].reverse());
    return {moves,label:'Blocked movement',paths:[null,null,null],ok:[false,false,false],cost:moves.reduce((s,m)=>s+Math.abs(m.dx)+Math.abs(m.dy),0),note:'This sweep collides. '+(reversed?'The reverse order clears the collision.':'The final positions shown are only a preview. Neither order works.')};
 }
 const win=r.options.find(f=>f.optimal);
 const optimal=v.ok.every(Boolean)&&win&&v.cost===win.cost&&moves.length===win.moves.length;
 v.label='Your command';v.note=optimal?'Minimum found. Both side trips stay within budget.':v.ok.every(Boolean)?'All three pass. A less costly arrangement exists.':!v.ok[0]?'The main journey still detours.':'At least one protected trip exceeds its original limits.';
 return v;
}
const pairkey=moves=>['A','B'].map(id=>{const m=moves.find(v=>v.id===id);return m?m.dx||m.dy:0}).join('/');
function landscape(r,o){
 show($('lattice'),answer&&!rail());
 if(!answer||rail())return;
 if(!cache.has(r.id)){
   const res=planner.search(r);
   const sets=[res.all,res.plans,res.opt].map(all=>new Set(all.map(v=>pairkey(v.moves))));
   if(sets[0].size!==r.clearing||sets[1].size!==r.feasible||sets[2].size!==r.optimalCount)throw Error('Certificate mismatch '+r.id);
   let markup='';
   for(let b=-90;b<=90;b+=10)for(let a=-90;a<=90;a+=10){
    const key=a+'/'+b,level=sets.filter(t=>t.has(key)).length;
    const caption='A '+a+' cm, B '+b+' cm. '+['Blocked or indirect','Aisle only','Passes','Minimum'][level];
    markup+='<button style="--c:'+['#dfe6dc','#a5b3e4','#0b8064','#e57232'][level]+'" aria-label="'+caption+'" title="'+caption+'" data-xy="'+key+'"></button>';
   }
   cache.set(r.id,{markup,all:res.all});
 }
 if($('matrix').dataset.room!==r.id){$('matrix').innerHTML=cache.get(r.id).markup;$('matrix').dataset.room=r.id}
 const key=pairkey(o.moves);
 for(const b of $('matrix').children)b.setAttribute('aria-pressed',String(b.dataset.xy===key));
 $('probe').textContent='Selected A / B in cm · '+key+'. '+o.note;
}
on('matrix','xy',key=>{
 const [a,b]=key.split('/');$('customA').value=a;$('customB').value=b;
 const valid=cache.get(which().id).all.find(o=>pairkey(o.moves)===key);
 $('reverse').checked=valid?.moves[0]?.id==='B';
 $('manual').open=true;bespoke=true;refresh()
});
$('manual').ontoggle=()=>{
 if(!$('manual').open||bespoke||rail())return;
 const o=which().options[option];
 const [a,b]=pairkey(o.moves).split('/');$('customA').value=a;$('customB').value=b;
 $('reverse').checked=o.moves[0]?.id==='B';commands(which());
};
$('customA').oninput=$('customB').oninput=$('reverse').onchange=()=>{bespoke=true;refresh()};
function roomSetup(){
 bespoke=false;$('manual').open=false;show($('manual'),!rail());
 const r=which(),base=rooms[idx];
 document.querySelector('.rooms').innerHTML=rooms.map((v,i)=>'<button data-room="'+i+'" aria-pressed="'+(i===idx)+'">'+pad(i+1)+' · '+esc(['Twin bottlenecks','Wider crossing','Hidden cabinet','Interlocking carts','Detour','Continuous slide'][i])+'</button>').join('');
 $('caseNo').textContent='Problem '+pad(idx+1)+' / 06';
 $('planTitle').textContent=r.title;
 $('question').textContent=r.question;$('brief').textContent=r.brief;
 $('variant').innerHTML=base.variant?[base,base.variant].map((v,i)=>pick(v.variantLabel,'variant',i,alt===!!i)).join(''):'';
 $('rule').textContent=r.rule;
 $('verify').textContent=rail()?'All 35 contact coordinates and 34 intervening regions were checked. A separate half-centimetre sweep verified 361 samples, including commands beyond the stopping point. This is continuous only in the object displacement.':'Each case has 361 signed command pairs. The solver checks the possible orders, then filters on the three journeys. An independent full-grid implementation verified all seven configurations. These are selected counterexamples from a synthetic search. The counts do not estimate how often they occur in buildings.';
 show($('railControls'),rail());
 $('railPos').value=0;$('err').value=0;
 show($('options'),!rail());
 refresh();
}
function resetAnswer(){answer=false;refresh()}
function refresh(){
 const r=which(),dy=+$('railPos').value,err=+$('err').value;
 const moves=rail()?[]:commands(r),o=rail()?held(r,dy):bespoke?customSolution(r,moves):r.options[option], start=r.options[0];
 landscape(r,o);
 $('plan').innerHTML=floor(r,o,trip,$('widths').checked);
 $('tripButtons').innerHTML=['All',...r.trips.map(t=>t.name)].map((t,i)=>pick(t,'trip',i-1,i-1===trip)).join('');
 $('options').innerHTML=r.options.map((v,i)=>pick(v.label,'option',i,!bespoke&&i===option)).join('');
 let note=o.note,sol=r.lesson;
 const directions=o.moves.map(m=>m.id+' '+Math.abs(m.dx||m.dy)+(m.dx?m.dx<0?' ←':' →':m.dy<0?' ↑':' ↓')).join(' then ');
 if(rail()){
    $('railVal').textContent=sign(dy);$('errVal').textContent='±'+err+' cm';
    const good=r.intervals.map(([a,b])=>[a+err,b-err]).filter(([a,b])=>a<=b);
    const best=good.flat().sort((a,b)=>Math.abs(a)-Math.abs(b))[0];
    const valid=good.some(([a,b])=>a<=dy&&dy<=b);
    $('bands').textContent=(valid?'Passes the full error range':o.ok.every(Boolean)?'Only the nominal position passes':'Nominal position fails')+' · '+(good.length||'No')+' robust interval'+(good.length===1?'':'s');
    note='The route table shows the commanded position. '+(valid?'Both budgets hold throughout the error range.':o.ok.every(Boolean)?'A placement error can break this solution.':o.note);
    const grid=r.discrete.filter(v=>good.some(([a,b])=>a<=v&&v<=b)).sort((a,b)=>Math.abs(a)-Math.abs(b))[0];
    sol=r.lesson+' At ±'+err+' cm, shrink each interval by the error on both ends. '+(good.length?'Surviving ranges in cm are '+good.map(pair=>'['+pair.join(', ')+']').join(' and ')+'. The smallest guaranteed slide is '+sign(best)+'.':'No robust slide remains.')+(grid===undefined?' No 10 cm command survives.':' The 10 cm controller selects '+sign(grid)+'.');
 }
 const format=p=>p?(p.length/100).toFixed(2)+' / '+p.turns:'Blocked';
 $('score').innerHTML='<div class="row"><b>'+esc(directions||'Starting positions')+'</b><span>'+o.cost+' cm total</span></div><div class="fare"><small>Trip · width</small><small>Before</small><small>Now</small><small>Test</small></div>'+
 r.trips.map((t,i)=>'<div class="fare"><b style="color:'+colors[i]+'">'+t.name+' '+t.width+'</b><span>'+format(start.paths[i])+'</span><span>'+format(o.paths[i])+'</span><i class="'+(o.ok[i]?'ok':'bad')+'">'+(o.ok[i]?'Pass':'Fail')+'</i></div>').join('')+'<p class="tiny" style="font-size:12px;margin:6px 0">Width in cm · distance in m / quarter turns</p><p class="note">'+esc(note)+'</p>';
 $('solution').setAttribute('aria-expanded',answer);$('solution').textContent=answer?'Hide the explanation':'Reveal the optimum';
 show($('verdict'),answer);
 const win=rail()?'Continuous slide':r.optimalCount?r.feasible+' of '+r.clearing+' aisle-clearing placements protect both trips':'No permitted placement protects both trips';
 $('verdict').innerHTML='<h3>'+esc(win)+'</h3><p>'+esc(sol)+'</p>'+(rail()?'<p><a href="#guides/rail">Watch the five-minute derivation ↗</a></p>':'');
}
document.querySelector('.rooms').onclick=e=>{const b=e.target.closest('[data-room]');if(b)location.hash='rooms/'+rooms[+b.dataset.room].id};
on('tripButtons','trip',k=>{trip=+k;refresh();$('tripButtons').querySelector('[aria-pressed=true]').focus({preventScroll:true})});
on('options','option',k=>{option=+k;bespoke=false;$('manual').open=false;refresh();$('options').querySelector('[aria-pressed=true]').focus({preventScroll:true})});
on('variant','variant',k=>{alt=!!+k;option=0;answer=false;roomSetup();$('variant').querySelector('[aria-pressed=true]').focus({preventScroll:true})});
$('railPos').oninput=$('err').oninput=$('widths').onchange=refresh;
$('solution').onclick=()=>{
 answer=!answer;
 if(answer){bespoke=false;$('manual').open=false;if(rail()){
    const n=+$('err').value;$('railPos').value=n<=1.5?75+n:n<=5?-80-n:$('railPos').value;
 }else {const i=which().options.findIndex(o=>o.optimal);if(i>=0)option=i}}
 refresh();if(answer)$('verdict').scrollIntoView({block:'nearest'});
};
$('proof').innerHTML='<p>Fix a walking graph. Let E be a convex region swept by a traveller on one edge and O a convex podium at its initial position. A translation t along unit direction u blocks the edge exactly when t u falls inside E ⊕ (−O), using the interior for collision when contact is legal.</p><p>A straight line cuts a convex set in an interval. Gather the endpoints for every edge and footprint, the direct strip, the first furniture collision and the rail limits. Between consecutive events every edge keeps its status. Check one representative per open interval plus every event point. With m distinct endpoints this takes at most 2m − 1 graph checks including the bounds.</p><p>In the <a href="#rooms/rail">rail experiment</a> there are 35 events. Feasible slides are [−90, −80] and [75, 78] cm. With ±δ cm placement error, each [a,b] becomes [a+δ,b−δ], or vanishes if its ends cross. If another piece moves, changing the order can change the events. This argument assumes a fixed route graph and one translating convex object.</p>';

let current=null,stage=-1,cue=-1,timer,token=0;
const voice=$('voice');
let flat=[];
function createLibrary(){
 $('guideChoice').innerHTML=guides.map((g,i)=>'<option value="'+g.id+'">'+pad(i+1)+' · '+esc(g.title)+'</option>').join('');
 $('library').innerHTML=[...new Set(guides.map(g=>g.section))].map(group=>'<h2>'+esc(group)+'</h2><div class="shelf">'+guides.filter(g=>g.section===group).map(g=>
 '<a href="#guides/'+g.id+'" class="tile"><div class="mini">'+diagram(g.art,2,g.id)+'</div><div class="face"><div class="eyebrow">'+esc(g.status)+'</div><h3>'+esc(g.title)+'</h3><p>'+esc(g.question)+'</p><div class="row"><span>▶ &nbsp; 5:00</span><span>'+g.year+' ↗</span></div></div></a>').join('')+'</div>').join('');
}
function openGuide(g){
 current=g;
 const next=guides[(guides.indexOf(g)+1)%guides.length];
 $('guideChoice').value=g.id;$('nextTour').href='#guides/'+next.id;$('nextTour').textContent='Next · '+next.title+' →';
 $('guideTag').textContent=g.status;
 $('guideName').textContent=g.title;
 $('evidence').innerHTML='<div><div class="eyebrow">What we tested</div><p>'+esc(g.ran)+'</p><p><a href="'+esc(g.link)+'">'+esc(g.by)+' · '+g.year+' ↗</a></p></div><div><div class="eyebrow">Connection to MoveLess</div><p>'+esc(g.lesson)+'</p><p>'+g.repos.map(r=>'<a href="'+esc(r.url)+'">'+esc(r.name)+' ↗</a>').join(' · ')+'</p></div>';
 flat=g.beats.flatMap((b,i)=>b.lines.map((l,n)=>({...l,i,n})));
 $('dots').innerHTML=g.beats.map((b,i)=>'<button data-cue="'+b.lines[0].at+'" title="'+esc(b.title)+'" aria-label="'+esc(b.title)+'"></button>').join('');
 $('transcript').innerHTML=g.beats.map(b=>'<button data-cue="'+b.lines[0].at+'">'+time(b.lines[0].at)+' &nbsp; '+esc(b.title)+'</button><p>'+esc(b.lines.map(l=>l.text).join(' '))+'</p>').join('');
 $('transcript').parentElement.open=false;
 $('errAudio').textContent='';
 voice.src='audio/'+g.id+'.mp3';
 $('download').href=voice.src;$('download').download=g.id+'.mp3';
 voice.playbackRate=+$('speed').value;
 stage=cue=-1;update(0);setButton();
}
function update(t=voice.currentTime){
 if(!current)return;
 const ix=Math.max(0,flat.findLastIndex(c=>c.at<=t+.001)),l=flat[ix],b=current.beats[l.i];
 if(stage!==l.i){
    stage=l.i;
    $('part').textContent='Scene '+(stage+1)+' / 8';
    $('sceneTitle').textContent=b.title;
    $('callout').innerHTML='<b>'+esc(b.metric)+'</b><span>'+esc(b.detail)+'</span>';
    Array.from($('dots').children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===stage)));
    $('prev').disabled=!stage;$('after').disabled=stage===7;
 }
 if(cue!==ix){
    cue=ix;
    $('drawing').innerHTML=diagram(b.art,l.n,current.id);
    $('cc').textContent=l.text;
 }
 $('time').textContent=time(Math.min(300,t));$('seek').value=t;
}
function tick(){if(!current||voice.paused)return;update();timer=requestAnimationFrame(tick)}
function setButton(){$('play').textContent=voice.ended||voice.currentTime>=299.99?'↻ Replay':voice.paused?'▶ Play':'Ⅱ Pause'}
function go(t){
 t=Math.max(0,Math.min(300,t));voice.currentTime=t;update(t);setButton();
}
async function toggle(){
 if(!voice.paused){voice.pause();return}
 if(voice.ended||voice.currentTime>299.95)go(0);
 try{await voice.play()}catch(e){if(e.name!=='AbortError')$('errAudio').textContent='Audio unavailable. The transcript and all scenes remain readable.'}
}
voice.onplaying=()=>{setButton();cancelAnimationFrame(timer);tick()};
voice.onpause=()=>{cancelAnimationFrame(timer);setButton()};
voice.onseeked=()=>{update();setButton()};
voice.onended=()=>{update(300);setButton()};
$('guideChoice').onchange=e=>location.hash='guides/'+e.target.value;
$('play').onclick=toggle;
$('seek').oninput=e=>go(+e.target.value);
$('rewind').onclick=()=>go(voice.currentTime-10);
$('forward').onclick=()=>go(voice.currentTime+10);
$('prev').onclick=()=>go(current.beats[Math.max(0,stage-1)].lines[0].at);
$('after').onclick=()=>go(current.beats[Math.min(7,stage+1)].lines[0].at);
$('speed').onchange=e=>voice.playbackRate=+e.target.value;
$('captions').onclick=()=>{$('cc').style.visibility=$('cc').style.visibility==='hidden'?'visible':'hidden';$('captions').setAttribute('aria-pressed',String($('cc').style.visibility!=='hidden'))};
$('mute').onclick=()=>{voice.muted=!voice.muted;$('mute').textContent=voice.muted?'Unmute':'Mute'};
on('transcript','cue',k=>{go(+k);$('player').scrollIntoView()});
on('dots','cue',k=>go(+k));
document.addEventListener('keydown',e=>{
 if(!current||e.target.closest('button,input,select,a,summary')||e.metaKey||e.altKey||e.ctrlKey)return;
 if(e.code==='Space'){e.preventDefault();toggle()}
 if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();go(voice.currentTime+(e.code==='ArrowLeft'?-10:10))}
});
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
$('group').innerHTML='<option value="">All areas</option>'+[...new Set(papers.map(p=>p.group))].map(g=>'<option>'+esc(g)+'</option>').join('');
function research(){
 const q=norm($('search').value.trim()).split(/\s+/),group=$('group').value;
 const found=papers.filter(p=>(!group||p.group===group)&&q.every(w=>norm(Object.values(p).join(' ')).includes(w)));
 $('count').textContent=found.length+' of '+papers.length+' works';
 $('results').innerHTML=found.map(p=>'<article class="paper"><div><div class="eyebrow">'+esc(p.group)+' · '+esc(p.year)+'</div><h3><a href="'+esc(p.url)+'">'+esc(p.title)+' ↗</a></h3><p>'+esc(p.authors)+(p.demo?' · <a href="#guides/'+p.demo+'">Play demo</a>':'')+'</p></div><div><p><b>'+esc(p.problem)+'</b> '+esc(p.result)+'</p><p><b>MoveLess</b> &nbsp;'+esc(p.link)+'</p></div></article>').join('')||'<p>No matching work. Try another term or choose all areas.</p>';
}
$('search').oninput=$('group').onchange=research;
function navigate(){
 const [tab,key]=location.hash.slice(1).split('/'),page=['guides','papers'].includes(tab)?tab:'rooms';
 const changed=!$(page).hidden;
 document.querySelectorAll('nav a').forEach(el=>{if(el.dataset.page===page)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')});
 for(const p of ['guides','papers','rooms'])show($(p),p===page);
 voice.pause();current=null;cancelAnimationFrame(timer);
 if(page==='rooms'){
    idx=Math.max(0,rooms.findIndex(r=>r.id===key));option=0;trip=-1;alt=answer=false;roomSetup();
 }else if(page==='guides'){
    const g=guides.find(v=>v.id===key);
    show($('guideIntro'),!g);show($('library'),!g);show($('player'),!!g);
    if(g)openGuide(g);else if(!$('library').childElementCount)createLibrary();
 }else research();
 if(page==='rooms'&&changed&&key&&innerWidth<780)document.querySelector('.rooms').scrollIntoView();else scrollTo(0,0);
}
window.addEventListener('hashchange',navigate);navigate();window.addEventListener('load',()=>scrollTo(0,0));
