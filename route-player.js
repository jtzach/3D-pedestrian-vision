// The audio clock drives the screen, route animation and optional captions.
(() => {
  'use strict';
  const cues=window.routeCues, $=id=>document.getElementById(id);
  const box=$('guide'), track=$('voiceTrack'), screen=$('screen'), stage=$('stage');
  const seek=$('seekTour'), play=$('playTour'), picker=$('chapters'), captions=$('spoken');
  const exporting=location.protocol==='file:' && new URLSearchParams(location.search).get('preview')==='1';
  const chapters=cues.filter(c=>c.chapter), length=180;
  const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  const blue='#375b6c', ink='#2e2d29', sub='#53565a', green='#006855', rust='#ad411d', white='#ffffff';
  const panel=(x,y,w,h,fill=white,r=16)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'"/>';
  const word=(x,y,str,size=24,color=ink,weight=600,anchor='middle')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+str+'</text>';
  const path=(d,c=blue,w=6,dash='')=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
  const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
  const svg=(content,alt)=>'<svg viewBox="0 0 720 400" xmlns="http://www.w3.org/2000/svg" font-family="Source Sans 3, Segoe UI, sans-serif" role="img" aria-label="'+alt+'">'+content+'</svg>';
  const pin=(x,y,label,c=blue)=>dot(x,y,24,c)+word(x,y+9,label,25,white);
  const {plan,drawViews}=window.SceneViews;
  const labels={
    intro:['4D scene understanding for pedestrian routing','Ioannis Tzachristas · Technical University of Munich'],
    network:['Two paths','This simulated station has a supplied floor plan. The shortcut crosses both gates.'],
    question:['From video to a floor plan','Can we tell which passages were open at the same time?'],
    visitA:['Visit A','Simulated views of two passages on the same day. The second gate blocks the shortcut.'],
    visitB:['Visit B','The same passages on another day. The first gate now blocks the shortcut.'],
    pool:['A false shortcut','The 24 m route combines gate 1 from A with gate 2 from B.'],
    route:['40 m on both visits','Each visit rules out the shortcut for a different reason.'],
    flip:['A controlled test','Keep the observations. Change which ones occurred together.'],
    hidden:['Incomplete footage','Visit B · Hide the view of gate 1. Its status is now unknown.'],
    bounds:['What can we verify?','The bypass is open. The shortest distance could be 24 m or 40 m.'],
    graph:['3D Scene Graph','Iro Armeni et al. · ICCV 2019. Link each passage on the plan to the frames that show it.'],
    identity:['ReScene4D','Emily Steiner et al. · CVPR 2026. Associate objects across repeated 3D scans.'],
    project:['Changing buildings','Iro Armeni and Emily Steiner · Stanford CIFE project on construction progress.'],
    footage:['Spatial4D-Bench · Route Plan','Watch one walkthrough. Fill in the missing moves on a route through several rooms.'],
    edges:['Measuring a turn','I selected the landmarks after seeing the solution. A separate model marked their edges.'],
    solve:['Facing the bedroom','The two estimated headings differ by about 1.4 degrees.'],
    pilot:['Four weeks','A pilot study on repeated videos of pedestrian paths.'],
    field:['Ten paths, two visits','Proposed collection at sites with permission. Record each layout while it is stable.'],
    methods:['Does a floor plan help?','Use the same video and route question. Change which plan the model can use.'],
    metrics:['What to measure','Score each visit separately and report results by location.'],
    close:['From vision to transport','How does a mistake about the scene affect a passenger’s walk?']
  };
  function outline(items){
    let a='';
    items.forEach(([h,d],i)=>{
      const y=65+123*i;
      if(i)a+=path('M26 '+(y-64)+'H689','#cdcdc7',1.5);
      a+=word(30,y,'0'+(i+1),22,rust,650,'start')+word(88,y,h,29,ink,680,'start')+word(88,y+38,d,23,sub,450,'start');
    });
    return svg(a,items.flat().join('. '));
  }
  function matrix(flip=false,frames=false){
    let a=word(298,53,'Visit A',29)+word(567,53,'Visit B',29);
    for(let i=0;i<2;i++){
      const y=131+i*113;
      a+=word(19,y+8,'Gate '+(i+1),27,ink,650,'start');
      for(const j of [0,1]){
        const x=298+269*j, open=flip?j===0:j===i;
        a+=panel(x-118,y-44,236,88,open?'#dceae8':'#f6e2d9',5)
          +word(x,y+(frames?-3:10),open?'Open':'Blocked',29,open?green:rust,680);
        if(frames)a+=word(x,y+27,'View '+(j?'B':'A')+'0'+(i+1),22,sub,490);
      }
    }
    a+=word(298,351,flip?'24 m':'40 m',30,green,690)+word(567,351,'40 m',30,green,690)+word(19,351,'Shortest',25,ink,650,'start');
    return svg(a,flip?'Both gates are open on visit A only.':'The closed gate changes. Only the bypass is open on both visits.');
  }
  const evidence=window.doorProof, marks=evidence.measurements;
  const action={A:'Left',B:'Right',C:'Around'};
  const observed=evidence.cases.observed;
  function evidenceFrame(step,measured=true){
    const first=step===7, n=first?marks.frame1:marks.frame2;
    const items=first?[[marks.glass,'Glass door',210,71],[marks.bedroom,'Bedroom',482,99]]:
      [[marks.picture,'Headboard',227,132],[marks.adjacent,'Bathroom',534,154]];
    let layers='';
    for(const [[a,b,c,d],label,x,y] of items){
      if(measured)layers+=path('M'+a+' '+b+' L'+c+' '+d,ink,10)+path('M'+a+' '+b+' L'+c+' '+d,'#ffde70',5)+dot(a,b,5,'#ffde70')+dot(c,d,5,'#ffde70');
      layers+=panel(x-73,y-26,146,38,'#201e1ace',4)+word(x,y,label,22,white,600);
    }
    layers+=panel(14,302,126,42,'#201e1ace',4)+word(77,331,'0:'+(n/12).toFixed(2),23,white);
    return '<div class="proofFrame"><img width="640" height="360" src="figure9/'+n+'.png" alt="'+
      (first?'Glass door and bedroom entrance viewed from the kitchen':'Picture above the bed, lamp and bathroom doorway')+
      '"><svg viewBox="0 0 640 360" aria-hidden="true">'+layers+'</svg></div>';
  }
  function stagePhoto(step,lines){
    return '<div class="still">'+evidenceFrame(step,lines)+'</div>';
  }
  function compareDirections(mode){
    // Both openings are seen from the kitchen. Their near-parallel faces
    // define the original forward axis. Locations are schematic.
    const color=mode===2?green:mode===1?rust:blue;
    let a=panel(8,10,704,380)+panel(25,27,670,111,'#e6effc',12)
      +word(190,71,'Glass door',25,ink,650)+word(517,71,'Bedroom',25,ink,650)
      +path('M26 139 H128 M250 139 H454 M579 139 H694',ink,9)
      +path('M130 139 H248','#7898b5',4,'9 8')+path('M455 138 L471 97','#7898b5',5)
      +path('M190 292 V206 H516',blue,10)
      +dot(190,293,11,ink)+path('M174 253 L190 236 L206 253 M361 190 L378 206 L361 222',blue,7)
      +word(342,177,'6  ·  Right',22,blue,700)+dot(516,206,11,color)
      +word(189,336,'5  ·  Approach',22,sub,600);
    if(mode===0){
      a+=path('M516 108 V303',blue,5,'9 11')+pin(516,206,'?',blue)+word(516,343,'7  ·  Which turn?',24,blue,650);
    }else{
      const wrong=mode===1;
      a+=path(wrong?'M516 206 V293 M498 275 L516 293 L534 275':'M516 206 V98 M498 116 L516 98 L534 116',color,10)
        +word(513,340,wrong?'7  ·  Right → kitchen':'7  ·  Left → bedroom',24,color,700);
    }
    return svg(a,'Heading diagram. Step six turns right. A second right points back. A left restores the original heading.');
  }
  function finalAnswer(){
    const pair=observed.answer;
    const row=(y,title,chars)=>word(33,y+10,title,26,ink,650,'start')+
      [...chars].map((c,i)=>panel(243+i*229,y-42,208,85,c===pair[i]?'#ddf5ec':'#ffebe5',12)+
        word(347+i*229,y+11,action[c],32,c===pair[i]?green:rust,700)).join('');
    return svg(panel(7,11,706,380)+word(347,66,'Step 7',25,sub)+word(576,66,'Step 11',25,sub)+
      row(134,'GPT-5','BB')+row(237,'Solver',pair)+word(360,349,'Figure 9 reference   ·   Left, then right',24,ink,600),
      'GPT-5 chose right twice. The solver gets both turns correct using the supplied landmarks.');
  }
  function table(){
    const hide7=!$('use7').checked,hide11=!$('use11').checked,reverse=$('reverse6').checked;
    // The pair of wall observations constrain different steps independently.
    const source=reverse?evidence.cases.reverseSix:observed;
    const codes=Object.keys(action), fits=p=>(hide7||source.pairs.some(q=>q[0]===p[0]))&&(hide11||source.pairs.some(q=>q[1]===p[1]));
    const cells=codes.flatMap(a=>codes.map(b=>a+b)).filter(fits);
    const label=cells.length===1?[...cells[0]].map(a=>action[a]).join(' → '):cells.length+' possible pairs';
    $('remaining').innerHTML='<strong>'+label+'</strong><table aria-label="Possible turn pairs"><thead><tr><th>7 ↓  / 11 →</th>'+
      codes.map(c=>'<th scope="col">'+action[c]+'</th>').join('')+'</tr></thead><tbody>'+
      codes.map(a=>'<tr><th scope="row">'+action[a]+'</th>'+codes.map(b=>cells.includes(a+b)?'<td class="fits" aria-label="Possible">✓</td>':'<td aria-label="Excluded">–</td>').join('')+'</tr>').join('')+
      '</tbody></table><small>'+(reverse?'Modified instruction. The paper specifies right at step 6.':cells.length>1?'The remaining clues leave more than one answer.':'Only one of nine level turn pairs fits both views.')+'</small>';
  }
  for(const id of ['use7','use11','reverse6'])$(id).onchange=table;
  table();
  const caseButtons=[...document.querySelectorAll('[data-step-case]')];
  function caseStudy(number){
    const i=number===7?0:1;
    $('turnChart').innerHTML=evidenceFrame(number);
    for(const button of caseButtons)button.setAttribute('aria-pressed',String(+button.dataset.stepCase===number));
    $('caseNote').innerHTML=i===0
      ? 'GPT-5 chose <strong>right</strong>. The two openings face nearly the same way. After the right turn at step 6, the guided solver turns <strong>left</strong> to enter the bedroom.'
      : 'From the lamp, the bathroom is about 96° to the <strong>right</strong>. GPT-5 and the guided solver agree on this turn.';
  }
  for(const button of caseButtons)button.onclick=()=>caseStudy(+button.dataset.stepCase);
  caseStudy(7);
  let last=-1, scene='', start=0, clip, raf=0, clipEnd=0, stopAt=length;
  function showExcerpt(index){
    clipEnd=cues[index+1].at;
    if(!clip){
      clip=document.createElement('video');
      clip.muted=true;clip.playsInline=true;clip.preload='auto';
      clip.dataset.proof='local';
      clip.setAttribute('aria-label','Spatial4D-Bench Figure 9 home. Kitchen to bedroom and bath.');
      clip.src='figure9/walk.mp4';
    }
    clip.poster='figure9/'+(scene==='footage'?marks.frame1:marks.frame2)+'.png';
    screen.replaceChildren(clip);
  }
  function show(c,index){
    const s=c.scene, k=index-cues.findIndex(x=>x.scene===s);
    const ch=chapters.findLastIndex(d=>d.at<=c.at);
    picker.selectedIndex=ch;
    $('sceneTag').textContent=String(ch+1).padStart(2,'0')+'  /  '+chapters[ch].chapter;
    const label=(title,body)=>{$('sceneTitle').textContent=title;$('sceneNote').textContent=body;};
    label(...labels[s]);
    stage.dataset.scene=s;
    captions.textContent=c.text;
    if(scene!==s){
      scene=s;
      start=cues[index-k].at;
    }
    if(s==='footage'){showExcerpt(index);return;}
    let content;
    switch(s){
      case 'intro':case 'network':content=plan();break;
      case 'question':
        if(k)label('Was the shortcut ever open?','A route can look possible if we combine different visits.');
        content=k?plan('pooled'):plan();break;
      case 'visitA':case 'visitB':
        content='<canvas width="1440" height="800" aria-label="Two simulated camera views of the station gates."></canvas>';break;
      case 'pool':content=plan('pooled');break;
      case 'route':
        if(k)label('16 m farther','The 40 m bypass adds two 8 m sections to the walk. Visit B is shown here.');
        content=k?plan('B'):matrix();break;
      case 'flip':
        if(k)label('Swap gate 2','In this control, both gates are open during visit A. Both are blocked during visit B.');
        content=k===2?plan('swap'):matrix(k===1);break;
      case 'hidden':case 'bounds':content=plan('masked');break;
      case 'graph':content=k?matrix(false,true):plan('A');break;
      case 'identity':
        if(k)label('From scans to video','Replace the model’s object matches with verified identities. Which route errors disappear?');
        content=matrix(false,true);break;
      case 'project':
        content=outline([['Construction progress','Which parts of a site changed between visits?'],['Video evidence','Which frames show the change?'],['Pedestrian access','Could someone still take the same path?']]);break;
      case 'edges':content=stagePhoto(7,true);break;
      case 'solve':
        if(k===1)label('Right, then left','The left turn at step 7 restores the heading before step 6.');
        if(k===2)label('One wrong turn','Every missing action must match. Wang et al. report 32.83% for GPT-5 on Route Plan. This is one guided example.');
        content=k===2?finalAnswer():compareDirections(k===1?2:0);break;
      case 'pilot':content=outline([['Before arrival','Working draft, prototype and protocol'],['Weeks 1–2','Record paired walks and check the labels'],['Weeks 3–4','Compare methods and analyse errors']]);break;
      case 'field':content=outline([['20 short videos','Two visits per origin and destination pair'],['Reference network','Measure the length of each link separately'],['Passage status','Check each link against a site record']]);break;
      case 'methods':content=outline([['Video alone','Answer the route question directly'],['Video + inferred plan','Sketch the layout before choosing a route'],['Video + verified plan','Check which route errors remain']]);break;
      case 'metrics':content=outline([['Route accuracy','Is the selected path feasible and shortest?'],['False openings','How often does it use a blocked passage?'],['Detour error and coverage','Report metres and the share answered']]);break;
      case 'close':
        if(k)label('A 16 m detour','In this station, a passenger must walk 40 m on either visit. The pooled map predicts 24 m.');
        content=k?plan('A'):matrix();break;
    }
    screen.innerHTML=content;
  }
  function display(seconds){
    const t=Math.max(0,Math.min(length,seconds||0));
    const i=Math.max(0,cues.findLastIndex(c=>c.at<=t+.001));
    if(i!==last){show(cues[i],i);last=i;}
    if(scene==='visitA'||scene==='visitB'){
      const end=cues.find(c=>c.at>start && c.scene!==scene).at;
      drawViews(screen.firstElementChild,scene.slice(-1),(t-start)/(end-start));
    }
    if(clip?.isConnected){
      const fraction=Math.min(1,Math.max(0,(t-start)/(clipEnd-start)));
      const from=scene==='footage'?31:marks.frame1/12;
      const to=(scene==='footage'?marks.frame1:marks.frame2)/12;
      const position=Math.round((from-31+fraction*(to-from))*12)/12;
      if(Math.abs(clip.currentTime-position)>.025 && (exporting||!clip.seeking||track.paused))clip.currentTime=position;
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
    if(stopAt<length && track.currentTime>=stopAt-.075){
      stopAt=length;
      track.pause();
    }
    display(track.currentTime);
    if(!track.paused&&!track.ended)raf=requestAnimationFrame(update);
  }
  function setMute(mute){
    track.muted=mute;
    $('muteTour').setAttribute('aria-pressed',String(mute));
    $('muteTour').textContent=mute?'Unmute':'Mute';
    $('muteTour').title=mute?'Turn narration on':'Mute narration';
    $('muteTour').setAttribute('aria-label',mute?'Unmute narration':'Mute narration');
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
  function begin(silent,offset=0){
    last=-1;scene='';
    box.showModal();
    setMute(silent);setCC(true);
    stopAt=offset?cues.find(c=>c.scene==='pilot').at:length;
    go(offset);run();play.focus({preventScroll:true});
  }
  $('tour').onclick=()=>begin(false);
  $('watchProof').onclick=()=>begin(false,cues.find(c=>c.scene==='footage').at);
  $('narrate').onclick=()=>begin(true);
  play.onclick=()=>track.paused?run():track.pause();
  $('muteTour').onclick=()=>setMute(!track.muted);
  $('ccTour').onclick=()=>setCC(captions.hidden);
  seek.oninput=()=>{stopAt=length;go(+seek.value);};
  picker.onchange=()=>{stopAt=length;go(+picker.value);};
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
