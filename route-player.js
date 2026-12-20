// The audio clock drives the screen, route animation and optional captions.
(() => {
  'use strict';
  const cues=window.routeCues, $=id=>document.getElementById(id);
  const box=$('guide'), track=$('voiceTrack'), screen=$('screen'), stage=$('stage');
  const seek=$('seekTour'), play=$('playTour'), picker=$('chapters'), captions=$('spoken');
  const exporting=location.protocol==='file:' && new URLSearchParams(location.search).get('preview')==='1';
  const chapters=cues.filter(c=>c.chapter), length=180;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  const blue='#1c4fd5', ink='#13243b', sub='#465f77', green='#006855', rust='#ad411d', white='#ffffff';
  const panel=(x,y,w,h,fill=white,r=16)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'"/>';
  const word=(x,y,str,size=24,color=ink,weight=600,anchor='middle')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+str+'</text>';
  const path=(d,c=blue,w=6,dash='')=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
  const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
  const svg=(content,alt)=>'<svg viewBox="0 0 720 400" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI, Arial, sans-serif" role="img" aria-label="'+alt+'">'+content+'</svg>';
  const pin=(x,y,label,c=blue)=>dot(x,y,24,c)+word(x,y+9,label,25,white);
  const station={
    clock:[1,-1,false],greedy:[1,-1,false],whole:[1,1,true],swap:[-1,-1,true],close:[1,1,true]
  };
  const labels={
    clock:['Which way at the clock?', 'Two benches match the same instruction.'],
    greedy:['The closest match fails.', 'Right → left. The gate is closed.'],
    whole:['Check the whole route.', 'Left → right. The platform is reachable.'],
    swap:['Switch the gates.', 'Right → left now works. Only the gates changed.'],
    walk:['Follow the camera?', 'The camera takes a detour onto the terrace.'],
    inside:['Follow the traveller.', 'The directions stay indoors. Find both missing turns.'],
    answer:['Left, then right.', 'The doorway leads to the blue sofa in living room 3.'],
    score:['Every turn counts.', 'Spatial4D-Bench · Route Plan. Published results from Wang et al., Table 2.'],
    geometry:['Same image points.', 'Two camera paths. Two different open gates.'],
    rays:['Trace the lines.', 'Where the views meet tells us which gate we saw.'],
    graph:['What does this door connect?', 'Build on 3D Scene Graph by Armeni et al. Keep the visual evidence for each passage.'],
    methods:['One fair comparison.', 'Same model. Same 64 frames. Score the entire sequence.'],
    errors:['Where did it go wrong?', 'Keep the search fixed. Change just the map.'],
    twotime:['Two doors in a row.', 'Both must be open during the same visit.'],
    merged:['An impossible route.', 'Merging the two visits hides when each door was open.'],
    bothopen:['A real route.', 'Both doors are now open on the first visit.'],
    steiner:['Same door, different state.', 'A possible collaboration with Emily Steiner, inspired by ReScene4D.'],
    weeks:['Four weeks together.', 'Before arrival, a working draft and a 20-route pilot if data permit.'],
    close:['Can the last door fix the first turn?', 'Ioannis Tzachristas · Technical University of Munich']
  };
  function roomMap(s){
    const show=s==='answer'||s==='graph', terrace=s==='walk', graph=s==='graph';
    let a=panel(10,10,700,380)+panel(40,215,340,125,'#eaf1f7')+panel(200,40,180,160,'#eaf1f7')+panel(398,40,280,160,'#eaf1f7')+panel(398,215,280,125,'#e1f4ec');
    a+=word(138,256,'Kitchen',24)+word(526,254,'Terrace',24,green)+word(285,73,'Couch',24)+word(538,73,'Blue sofa',24);
    for(const [x,c] of [[230,'#a27957'],[480,blue]]){
      a+=panel(x,86,99,36,c,9)+panel(x-4,96,107,30,c,10)+panel(x+8,97,83,19,'#ffffff60',5);
    }
    a+=path('M290 294 H599',terrace?green:'#99b9ac',5,'10 11')+dot(599,294,10,green);
    a+=path('M95 294 H290 V160 H582',terrace?'#91a7cd':blue,7)+pin(95,294,'1',ink)+dot(582,160,11,blue);
    a+=path('M177 282 L190 294 L177 306 M278 228 L290 216 L302 228 M455 148 L467 160 L455 172',terrace?'#91a7cd':blue,6);
    a+=pin(290,294,show?'L':'?',show?green:blue)+pin(290,160,show?'R':'?',show?green:blue);
    a+=path('M389 126 V137 M389 181 V194',ink,7)+path('M389 137 L412 116',ink,4);
    a+=word(360,375,graph?'Rooms → passages → supporting frames':'Landmark sequence · schematic',21,sub,500);
    return svg(a,'The terrace detour and the instructed indoor route through the kitchen, couch and blue sofa.');
  }
  function chart(second){
    const bar=(y,label,value,c)=>word(52,y,label,27,ink,600,'start')+word(662,y,value+'%', 30,c,700,'end')+panel(52,y+19,610,19,'#e3eaf1',10)+panel(52,y+19,6.1*value,19,c,10);
    return svg(panel(10,15,700,370)+word(52,69,'Exact turn sequences',29,ink,700,'start')+
      bar(133,'GPT-5',32.83,blue)+bar(242,'Best human on sample',91.67,sub)+
      word(52,343,second?'Our prototype still awaits full evaluation.':'One incorrect turn scores zero.',24,sub,500,'start'),'GPT-5 32.83%. Best human on a sample 91.67%. Published reference results.');
  }
  function rows(lines,highlight=0){
    const size=lines.length===4?91:118;
    return svg(lines.map(([a,b],i)=>{
      const y=24+i*size, h=size-13, hot=i+1===highlight;
      return panel(12,y,696,h,hot?'#deebff':white)+pin(61,y+h/2,String(i+1),hot?blue:ink)+word(108,y+h/2-3,a,27,hot?blue:ink,650,'start')+word(108,y+h/2+26,b,22,sub,450,'start');
    }).join(''),lines.flat().join('. '));
  }
  function doors(s){
    const open=s==='bothopen';
    function state(x,y,v){
      return panel(x,y,159,68,v?'#d9f3eb':'#ffe6dd',10)+word(x+80,y+44,v?'Open':'Closed',27,v?green:rust,650);
    }
    function row(y,name,a,b){
      return word(45,y+45,name,26,ink,600,'start')+state(206,y,a)+state(384,y,b)+word(614,y+44,a&&b?'Pass':'Stop',26,a&&b?green:rust);
    }
    let g=panel(5,4,710,392)+word(286,62,'Door A',26)+word(462,62,'Door B',26)+word(615,62,'Route',26);
    g+=row(90,'Visit 1',true,open)+row(174,'Visit 2',false,true);
    g+=path('M45 265 H675','#c7d4e4',2);
    if(s==='merged')g+=row(285,'Merged',true,true)+path('M557 341 L671 300',rust,6);
    else g+=word(360,326,open?'Passage confirmed on visit 1':'No visit has both doors open.',28,open?green:rust);
    return svg(g,labels[s][1]);
  }
  let last=-1, scene='', start=0, ctx, clip, raf=0;
  function show(c,index){
    const s=c.scene, next=cues[index-1]?.scene===s;
    const ch=chapters.findLastIndex(d=>d.at<=c.at);
    picker.selectedIndex=ch;
    $('sceneTag').textContent=String(ch+1).padStart(2,'0')+'  /  '+chapters[ch].chapter;
    $('sceneTitle').textContent=labels[s][0];
    $('sceneNote').textContent=labels[s][1];
    stage.dataset.scene=s;
    captions.textContent=c.text;
    if(scene!==s){
      scene=s;
      start=cues.find(d=>d.scene===s).at;
      ctx=null;
    }
    if(station[s]){
      if(!ctx){
        screen.innerHTML='<canvas aria-label="Simulated station" role="img" width="1600" height="928"></canvas>';
        ctx=screen.firstElementChild.getContext('2d');
      }
    }else if(['walk','inside','answer','graph'].includes(s)){
      screen.innerHTML=roomMap(s);
      // The public walkthrough stays on the authors' host. The movie uses the local schematic.
      if(!exporting && (s==='walk'||s==='inside')){
        if(!clip){
          clip=document.createElement('video');
          clip.muted=true;clip.playsInline=true;clip.preload='metadata';
          clip.setAttribute('aria-label','RoomTour3D walkthrough from Spatial4D-Bench');
          clip.addEventListener('seeked',()=>{if(clip.isConnected&&clip.readyState>=2&&!clip.seeking)clip.style.opacity=1;});
          clip.src=document.querySelector('#task video source').src.split('#')[0];
        }
        clip.style.opacity=0;clip.style.background="#f1f6fb";
        const t=s==='inside'?49.5:next?26.2:34.4;
        if(Math.abs(clip.currentTime-t)<.1&&clip.readyState>=2)clip.style.opacity=1;
        else clip.currentTime=t;
        screen.append(clip);
      }
    }else if(s==='score')screen.innerHTML=chart(next);
    else if(s==='geometry'||s==='rays'){
      screen.innerHTML='<img src="gate-poses.svg?v=en2" alt="The same image observations correspond to opposite gates in tours A and B.">';
    }else if(s==='methods')screen.innerHTML=rows([['Direct answer','Read the video and fill in the turns.'],['One match','Choose a single doorway at each step.'],['Multiple matches','Check alternatives against the final clue.']],next?3:0);
    else if(s==='errors')screen.innerHTML=rows([['Find the first wrong turn','Record the model’s original answer.'],['Replace the estimated map','Use independently checked doorways.'],['Retry the same route','Did the first wrong turn change?']],next?3:2);
    else if(s==='steiner')screen.innerHTML=rows([['Match the doorway','Two visits to the same space.'],['Verify the state','Could a pedestrian pass on each visit?'],['Compare the maps','Proposed check on 10 pairs of visits.']],1);
    else if(s==='weeks')screen.innerHTML=rows([['Check maps','Verify doorways independently.'],['Compare three methods','Keep the same 64 video frames.'],['Trace errors','Change only the map or the heading.'],['Evaluate','Test on previously unseen homes.']],next?4:1);
    else screen.innerHTML=doors(s);
  }
  function display(seconds){
    const t=Math.max(0,Math.min(length,seconds||0));
    const i=Math.max(0,cues.findLastIndex(c=>c.at<=t+.001));
    if(i!==last){show(cues[i],i);last=i;}
    if(ctx){
      const fraction=scene==='clock'?0.20:reduced.matches&&!exporting?1:Math.min(1,Math.max(0,(t-start)/4.5));
      if(ctx.frame!==fraction){
        window.drawStation(ctx,...station[scene],fraction,scene==='clock');
        ctx.frame=fraction;
      }
    }
    seek.value=t;
    seek.setAttribute('aria-valuetext',time(t)+' of 3:00');
    $('tourTime').textContent=time(t)+' / 3:00';
  }
  chapters.forEach((c,i)=>picker.add(new Option((i+1)+' · '+c.chapter,c.at)));
  if(exporting){
    document.documentElement.classList.add('export');
    box.showModal();
    window.routePreview=display;
    display(0);
    return;
  }
  const go=t=>{track.currentTime=Math.max(0,Math.min(length,t));display(t);};
  function playing(){
    play.textContent=track.ended?'Replay':track.paused?'Play':'Pause';
    play.setAttribute('aria-label',play.textContent+' demo');
  }
  function update(){
    if(!box.open)return;
    display(track.currentTime);
    if(!track.paused&&!track.ended)raf=requestAnimationFrame(update);
  }
  function setMute(mute){
    track.muted=mute;
    $('muteTour').setAttribute('aria-pressed',String(mute));
    $('muteTour').textContent=mute?'Voice off':'AI voice';
    $('muteTour').title=mute?'Turn AI narration on':'Mute AI narration and read along';
  }
  function setCC(value){
    captions.hidden=!value;
    $('ccTour').setAttribute('aria-pressed',String(value));
  }
  function run(){
    $('tourMessage').textContent='';
    if(track.ended||track.currentTime>=length-.015)go(0);
    track.play().catch(err=>{
      if(err.name!=='AbortError'&&box.open)$('tourMessage').textContent='Audio did not start. Press Play to retry or download the script.';
      playing();
    });
  }
  function begin(silent){
    document.querySelector('#task video').pause();
    last=-1;scene='';ctx=null;
    box.showModal();
    setMute(silent);setCC(true);
    go(0);run();play.focus({preventScroll:true});
  }
  $('tour').onclick=()=>begin(false);
  $('narrate').onclick=()=>begin(true);
  play.onclick=()=>track.paused?run():track.pause();
  $('muteTour').onclick=()=>setMute(!track.muted);
  $('ccTour').onclick=()=>setCC(captions.hidden);
  seek.oninput=()=>go(+seek.value);
  picker.onchange=()=>go(+picker.value);
  function stop(){
    track.pause();
    cancelAnimationFrame(raf);
  }
  function exitDemo(){
    stop();
    box.close();
  }
  $('closeTour').onclick=exitDemo;
  box.addEventListener('click',e=>{if(e.target===box)exitDemo();});
  box.addEventListener('cancel',stop);
  box.addEventListener('close',()=>{if(!box.open)stop();});
  box.addEventListener('keydown',e=>{
    if(e.target===picker||e.target===seek)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(track.currentTime+(e.key==='ArrowLeft'?-5:5));}
    if(e.code==='Space'&&!e.target.closest('button,a')){e.preventDefault();play.click();}
  });
  track.onplay=()=>{playing();cancelAnimationFrame(raf);update();};
  track.onpause=()=>{cancelAnimationFrame(raf);playing();};
  track.onended=()=>{display(length);playing();};
  track.onseeked=()=>{if(box.open)display(track.currentTime);};
})();
