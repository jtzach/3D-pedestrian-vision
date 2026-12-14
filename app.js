(function(){
  "use strict";
  const $=id=>document.getElementById(id);
  const el=(name,s,cls)=>{
    const node=document.createElement(name);
    if(s!==undefined)node.textContent=s;
    if(cls)node.className=cls;
    return node;
  };
  const nstr=n=>String(n).padStart(2,"0");
  const text=(node,value)=>{if(node.textContent!==String(value))node.textContent=value;};
  const items=window.demos, size=items.size;
  const research=[
    "Given two 3D scans that disagree about a gate, can a planner identify exactly when another observation could prevent a missed train?",
    "Can a change detector flag a moved object only when its new position changes the route for someone with a particular footprint or turn limit?",
    "Can estimates of the queue from successive images predict missed connections better than the average lift wait, especially for passengers who need a step-free transfer?",
    "Which reservations need to change when a fresh scan reveals a blocked tile? Can the planner avoid delays for robots whose paths remain clear?",
    "Can we select the next view by the number of journeys it would settle? Compare that policy with photographing the largest unseen area.",
    "When video reveals that one queue is growing faster than expected, who should receive the next alert? Measure both peak waiting and the distribution of delays.",
    "How much does a street reconstruction need to capture to choose the right walk? Test whether omitted balconies, trees and awnings reverse the ranking.",
    "If removing a bench shortens the average journey but eliminates a rest stop, whose access gets worse? Measure the longest walk between usable seats as well as total distance.",
    "How early should a controller reassign a pickup when the observed clearing time of a bay changes? Account for the cost of asking a passenger to turn back.",
    "Can photographs of construction progress trigger a better repair sequence when work runs late? Compare total walking with the worst detour faced by any one neighbourhood."
  ];
  const defaults=spec=>Object.fromEntries(spec.controls.map(([k,,,index,,v])=>[k,v??index]));
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  const canvas=$("scene"),ctx=canvas.getContext("2d",{alpha:false});
  let id,spec,params,render,t=0,last=0,playing=!reduced.matches,visible=true;
  const metrics=[];
  for(let i=0;i<3;i++){
    const a=el("dt"),b=el("dd"),holder=el("div");
    holder.append(a,b);$("metrics").append(holder);metrics.push([a,b]);
  }
  function draw(c,fn,f){
    c.save();c.fillStyle="#f3f5ef";c.fillRect(0,0,c.canvas.width,c.canvas.height);
    c.scale(c.canvas.width/1000,c.canvas.height/600);
    const result=fn(c,f);
    c.restore();return result;
  }
  function progress(input){
    input.style.setProperty("--val",100*(input.value-input.min)/(input.max-input.min)+"%");
  }
  function paint(){
    if(!render)return;
    const r=draw(ctx,render,t);
    for(let i=0;i<3;i++)r.metrics[i].forEach((value,k)=>text(metrics[i][k],value));
    text($("note"),r.note);text($("time"),r.time);
    $("seek").value=Math.round(t*1000);$("seek").setAttribute("aria-valuetext",r.time);
    progress($("seek"));
  }
  function resize(){
    const w=canvas.getBoundingClientRect().width;
    const pixels=Math.ceil(Math.min(2400,Math.max(1000,w*(window.devicePixelRatio||1)))/5)*5;
    if(canvas.width!==pixels){canvas.width=pixels;canvas.height=pixels*.6;}
    paint();
  }
  function tick(now){
    if(playing&&visible&&!document.hidden){
      if(!last)last=now;
      if(now-last>1000/25){
        t=(t+Math.min(now-last,175)/(spec.duration*1000))%1;
        last=now;paint();
      }
    }else last=0;
    requestAnimationFrame(tick);
  }
  function icon(id,key,tooltip){
    const button=$(id);
    button.querySelector("use").setAttribute("href","#"+key);
    button.setAttribute("aria-label",tooltip);button.title=tooltip;
  }
  function playback(run){
    playing=run;last=0;
    if(run&&t>=1)t=0;
    icon("toggle",run?"pause":"play",run?"Pause animation":"Play animation");
  }
  function recording(){
    const field=$("setting-verify");
    if(!field)return;
    field.disabled=params.error===0;
    if(field.disabled){field.value="0";params.verify=0;}
    field.options[0].text=field.disabled?"Try ±5 s to compare gates":"Scans only";
  }
  function addControl([key,name,lo,hi,step,,unit,prefix=""]){
    const block=el("div",undefined,"control"),label=el("label",name);
    const options=Array.isArray(lo),field=el(options?"select":"input");
    field.id="setting-"+key;label.htmlFor=field.id;
    const badge=el("output");
    if(options)lo.forEach((s,i)=>field.add(new Option(s,String(i))));
    else{
      Object.assign(field,{type:"range",min:lo,max:hi,step});
      badge.htmlFor=field.id;label.append(badge);
    }
    function sync(){
      params[key]=+field.value;
      if(!options){
        const display=prefix+field.value+unit;
        text(badge,display);field.setAttribute("aria-valuetext",display);
        progress(field);
      }
    }
    field.value=String(params[key]);sync();
    field.addEventListener("input",()=>{
      sync();recording();render=spec.build({...params});paint();
    });
    block.append(label,field);$("inputs").append(block);
  }
  function reset(){
    params=defaults(spec);$("inputs").replaceChildren();
    spec.controls.forEach(addControl);recording();
    render=spec.build({...params});t=id===5 ? .63 : id===1 ? .1 : .33;
    last=0;resize();
  }
  function load(n){
    spec=items.get(n);id=n;
    document.title=spec.title+" · Space in Motion";
    text($("number"),"Demo "+nstr(id));text($("count"),nstr(id)+" / "+size);
    for(const k of ["title","question","category","intro","method"])text($(k),spec[k]);
    text($("research"),research[id-1]);
    $("prev").title=items.get(id===1?size:id-1).title;
    $("next").title=items.get(id===size?1:id+1).title;
    canvas.setAttribute("aria-label",spec.question+" "+spec.intro);
    $("legend").replaceChildren();
    for(const [color,desc] of spec.legend){
      const dot=el("i");dot.style.background=color;
      const item=el("span");item.append(dot,desc);$("legend").append(item);
    }
    for(const a of $("cards").children){
      if(a.hash==="#"+nstr(id))a.setAttribute("aria-current","true");else a.removeAttribute("aria-current");
    }
    reset();
  }
  function gallery(){
    for(let i=1;i<=size;i++){
      const item=items.get(i),link=el("a",undefined,"tile"),thumb=el("canvas"),box=el("div");
      link.href="#"+nstr(i);thumb.width=600;thumb.height=360;
      thumb.setAttribute("aria-hidden","true");
      draw(thumb.getContext("2d"),item.build(defaults(item)),[0,.34,.55,.42,.31,.7,.25,.5,.5,.37,.45][i]);
      box.append(el("small",nstr(i)+"  /  "+item.category),el("h3",item.title));
      link.title=item.question;link.append(thumb,box);$("cards").append(link);
      link.addEventListener("click",()=>{if(location.hash===link.hash)go();});
    }
  }
  function go(){
    const hash=location.hash.slice(1);
    const gallery=hash==="gallery";
    const n=items.has(+hash)?+hash:gallery&&id?id:1;
    if(id!==n)load(n);
    if(gallery)$("gallery").scrollIntoView();else window.scrollTo(0,0);
  }
  $("prev").onclick=()=>location.hash=nstr(id===1?size:id-1);
  $("next").onclick=()=>location.hash=nstr(id===size?1:id+1);
  $("toggle").onclick=()=>playback(!playing);
  $("rewind").onclick=()=>{t=0;paint();playback(true);};
  $("reset").onclick=reset;
  $("seek").oninput=e=>{playback(false);t=+e.target.value/1000;paint();};
  function zoom(expand){
    $("viewer").classList.toggle("big",expand);
    icon("zoom",expand?"close":"expand",expand?"Exit expanded view":"Expand scene");
    for(const sel of ["header",".heading","#panel","#how","#gallery","footer"])document.querySelector(sel).inert=expand;
    resize();
  }
  $("zoom").onclick=()=>zoom(!$("viewer").classList.contains("big"));
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"&&$("viewer").classList.contains("big"))zoom(false);
    if(e.target!==document.body||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==="ArrowLeft")$("prev").click();
    if(e.key==="ArrowRight")$("next").click();
    if(e.code==="Space"){e.preventDefault();playback(!playing);}
  });
  document.querySelector(".brand").addEventListener("click",()=>{if(location.hash==="#01")go();});
  window.addEventListener("hashchange",go);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;}).observe(canvas);
  gallery();go();playback(playing);requestAnimationFrame(tick);
})();
