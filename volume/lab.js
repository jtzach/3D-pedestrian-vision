(() => {
  'use strict';
  const {cases,models,scores}=window.moveLessVolume;
  const $=name=>document.getElementById('v'+name);
  const names={'gpt-6.3-astra':'GPT-6.3 Astra','gpt-6.2-astra':'GPT-6.2 Astra','qwen3.5:2b':'Qwen3.5 2B'};
  const titles={
    A:'Under the first light',B:'Edge contact',C:'A narrow margin',D:'The second light',
    E:'Wide of the light',F:'Reverse the slide',G:'Two centimetres short',H:'A clear return',
    I:'The last centimetre',J:'A little spare room',K:'Beside the light',L:'The lost lane',
    M:'Half a centimetre over',N:'Past the light',O:'The lane reopens',P:'Under the light'
  };
  const twins={A:'E',B:'G',C:'F',D:'H',E:'A',F:'C',G:'B',H:'D',I:'N',J:'M',K:'P',L:'O',M:'J',N:'I',O:'L',P:'K'};
  const params=new URLSearchParams(location.search);
  let panel=Object.hasOwn(cases,params.get('scene'))?params.get('scene'):'L';
  const modes=['view','side','measured'];
  let test=params.get('test')==='2'?1:0, condition=params.get('evidence')==='cm'?'measured':params.get('evidence')==='side'?'side':'view';
  let model=Object.keys(models).find(id=>id.startsWith(params.get('model')||'')&&models[id][condition]?.[panel])||Object.keys(models)[0];
  const buttons=id=>[...$(id).querySelectorAll('button')];
  const toggle=(b,active)=>b.setAttribute('aria-pressed',String(active));
  const command=n=>n==='X'?'No solution':n+' cm';
  function loadPanel(c){
    panel=c;
    if(!models[model].view[c])model=Object.keys(models)[0];
    render();
  }
  for(const [code,label] of Object.entries(titles))$('Choice').add(new Option(code+'  ·  '+label,code));
  for (const [id,runs] of Object.entries(scores)){
    $('Model').add(new Option(names[id],id));
    const r=document.createElement('tr');
    const th=document.createElement('th');th.scope='row';th.textContent=names[id];r.append(th);
    for(const i of [0,1])for(const mode of modes){
      const cell=r.insertCell();cell.textContent=runs[mode]?.[i]?.correct??'—';
    }
    $('Tbody').append(r);
  }
  $('Choice').onchange=e=>{test=0;loadPanel(e.target.value)};
  $('Model').onchange=e=>{model=e.target.value;if(!models[model][condition])condition='view';render()};
  buttons('Examples').forEach(b=>b.onclick=()=>{
    const c=b.dataset.panel;
    test='CD'.includes(c)?1:0;condition=c==='D'?'side':'view';
    model=c==='C'&&models['qwen3.5:2b']?'qwen3.5:2b':Object.keys(models)[0];
    loadPanel(c);
  });
  buttons('Evidence').forEach((b,i)=>b.onclick=()=>{condition=modes[i];render()});
  buttons('Questions').forEach((b,i)=>b.onclick=()=>{test=i;render()});
  $('Pair').onclick=()=>loadPanel(twins[panel]);
  $('Shift').oninput=check;

  function render(){
    const w=cases[panel],t=w.tests[test],ans=models[model][condition][panel];
    const raw=ans[test?'two':'one'],n=String(raw)==='X'?'X':Number(raw);
    const best=t.valid[0]??'X';
    const measured=condition==='measured';
    const src='volume/panels/'+panel+(condition==='view'?'':'-'+condition)+'.png';
    $('Scene').src=src;$('Original').href=src;$('Link').href=src;
    $('Scene').alt='Panel '+panel+' in ReSpace row '+w.row+'. The orange '+(w.top===49?'chair':'table')+' must clear a '+(w.target[1]-w.target[0])+' cm wide lane.'+(measured?' Includes a measured section.':'');
    $('Scene').height=condition==='view'?800:1130;
    $('Id').textContent='SSR · Row '+w.row+' / '+(panel<'I'?'First set':'Follow-up');
    $('Info').textContent='Move the orange '+(w.top===49?'chair':'coffee table')+' in 5 cm steps along the arrow. Clear green'+(w.guard?' without blocking blue':'')+'.'+(w.lights.length?' Check the pink lights for headroom.':'');
    $('Choice').value=panel;$('Model').value=model;
    for(const o of $('Model').options){
      o.disabled=!models[o.value].view[panel];
      o.textContent=names[o.value]+(o.disabled?' · first set only':'');
    }
    buttons('Examples').forEach(b=>toggle(b,b.dataset.panel===panel));
    buttons('Evidence').forEach((b,i)=>{b.disabled=!models[model][modes[i]];toggle(b,condition===modes[i])});
    buttons('Questions').forEach((b,i)=>{
      const q=w.tests[i];
      b.textContent=w.tests[1].error?(i?'±3 cm error':'Exact slide'):q.height+' cm high';
      toggle(b,i===test);
    });
    $('Answer').textContent=command(n);$('Answer').className=n===best?'':'vWrong';
    $('Truth').textContent=command(best);
    $('Quote').textContent='“'+ans.note+'”';
    const lo=w.low+t.error,hi=w.high===null?45:w.high-t.error;
    const constraint=w.high===null?'It takes at least '+w.low+' cm to clear the green lane.':'Green needs at least '+w.low+' cm of movement. Blue allows at most '+w.high+' cm.';
    let why=constraint;
    if(t.blockers.length){
      const lamp=w.lights.find(([a,b,y])=>y<t.height&&b>w.target[0]&&a<w.target[1]);
      const depth=Math.min(lamp[1],w.target[1])-Math.max(lamp[0],w.target[0]);
      why='A light starts '+lamp[2]+' cm above the floor and overlaps the lane by '+depth+' cm. No furniture slide can give the required '+t.height+' cm of headroom.';
    }else if(t.error){
      why+=' With ±3 cm error, '+(best==='X'?'no permitted command keeps its full range inside those limits.':'the '+best+' cm command spans '+(best-3)+'–'+(best+3)+' cm and fits.');
    }else if(best==='X'){
      why+=' A 10 cm slide leaves 1 cm in green. At 15 cm, the table enters blue by 1 cm.';
    }else if(n!==best&&n!=='X'){
      why+=' The proposed move '+(n<lo?'leaves '+(lo-n)+' cm in green.':n>hi?'extends '+(n-hi)+' cm into blue.':'is longer than necessary.');
    }else{
      why+=' The smallest allowed slide is '+best+' cm.';
    }
    $('Reason').textContent=n===best?(best==='X'?'Correct rejection':'Correct minimum'):t.blockers.length?'The light still blocks the route':best==='X'?'No allowed slide works':n==='X'?'A slide is possible':n<lo?'The target stays blocked':n>hi?'The other lane is blocked':'A shorter slide works';
    if(panel==='D'&&model==='gpt-6.3-astra'&&condition==='side'){
      $('Reason').textContent='The two answers are reversed';
      why='The note gets the geometry right. The model submitted “no solution” for 120 cm and “25 cm” for 175 cm. A light hangs at 151 cm, so only the shorter profile can pass after the slide.';
    }
    $('Explanation').textContent=why;
    const delta=panel<'I'?'Same room, different route':('JMLO'.includes(panel)?'Shift one lane by 1 cm':'Shift one lane by 3 cm');
    $('Pair').textContent=delta+' · '+twins[panel]+' →';
    $('Shift').value=n==='X'?(best==='X'?(Math.ceil(lo/5)*5):best):n;
    check();
  }

  function check(){
    const w=cases[panel],t=w.tests[test],n=Number($('Shift').value),err=n?t.error:0;
    $('Distance').textContent=n+' cm'+(err?' ±'+err:'');
    const issues=[];
    if(t.blockers.length)issues.push('A fixed light blocks the target at this height.');
    if(n-err<w.low)issues.push('Green needs '+(w.low-n+err)+' cm more movement'+(err?' at the shortest slide':'')+'.');
    if(w.high!==null&&n+err>w.high)issues.push('Blue loses '+(n+err-w.high)+' cm'+(err?' at the longest slide':'')+'.');
    const ok=t.valid.includes(n);
    $('Result').textContent=ok?(n===t.valid[0]?'Minimum. All required lanes stay clear.':'Feasible. A '+t.valid[0]+' cm slide also works.'):issues.join(' ');
    $('Result').className=ok?'pass':'fail';
    section(w,t,n,err);
  }

  function section(w,t,n,err){
    const shift=w.sign*n,a=w.span[0]+shift,b=w.span[1]+shift;
    const lo=Math.min(w.target[0],w.guard?.[0]??Infinity,w.span[0]-48)-7;
    const hi=Math.max(w.target[1],w.guard?.[1]??-Infinity,w.span[1]+48)+7;
    const X=x=>20+(x-lo)*550/(hi-lo),Y=y=>184-y*.59;
    let s='<defs><clipPath id="vCut"><rect x="17" y="12" width="556" height="174"/></clipPath></defs>';
    function box(l,r,y,h,fill,stroke='none',dashes=''){
      s+='<rect x="'+X(l)+'" y="'+Y(h)+'" width="'+(X(r)-X(l))+'" height="'+((h-y)*.59)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.7" stroke-dasharray="'+dashes+'"/>';
    }
    function label(x,y,t,col){
      s+='<text x="'+X(x)+'" y="'+y+'" font-size="15" font-weight="600" text-anchor="middle" fill="'+col+'">'+t+'</text>';
    }
    function overlap(l,r,y,h,band,top){
      const m=Math.max(l,band[0]),p=Math.min(r,band[1]);
      if(p>m&&top>y)box(m,p,y,Math.min(top,h),'#ff4e46','#ff4e46');
    }
    s+='<g clip-path="url(#vCut)">';
    for(let i=Math.ceil(lo/25)*25;i<hi;i+=25)s+='<path stroke="#ffffff16" d="M'+X(i)+' 12V184"/>';
    const lanes=[[w.target,t.height,'#65e5b9','Target']];
    if(w.guard)lanes.push([w.guard,120,'#91bdff','Protect']);
    for(const [band,h,col,name] of lanes){
      box(...band,0,h,col+'29',col);
      label((band[0]+band[1])/2,Y(h)-8,name,col);
    }
    for(const [l,r,y,h] of w.lights){
      box(l,r,y,h,'#e79cb0');
      overlap(l,r,y,h,w.target,t.height);
    }
    box(...w.span,0,w.top,'none','#ffffff80','4 4');
    if(err)box(a-err,b+err,0,w.top,'#f3a76180','#ffd49c','3 3');
    box(a,b,0,w.top,'#fe9859');
    for(const [band,h] of lanes)overlap(a-err,b+err,0,w.top,band,h);
    s+='</g><path stroke="#ffffffaa" d="M16 185H574"/>';
    label((a+b)/2,205,n+' cm','#ffd6ab');
    $('Section').innerHTML=s;
  }
  render();
})();
