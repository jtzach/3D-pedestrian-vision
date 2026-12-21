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
  const {plan}=window.SceneViews;
  const labels={
  "intro": [
    "From video to floor plan to route",
    "Ioannis Tzachristas · Technical University of Munich"
  ],
  "task": [
    "VSI-Bench",
    "Route Plan · Question 5128. All three views come from one ARKitScenes video."
  ],
  "landmarks": [
    "Follow the landmarks",
    "Start at the stool, facing the speakers. Turn at the plant, on the rug and at the chair."
  ],
  "choices": [
    "Which turns are missing?",
    "Choose one row for the entire walk. “Back” means turn around."
  ],
  "plan": [
    "A partial floor plan",
    "This hand-drawn example follows the answer key. Distances are schematic."
  ],
  "first": [
    "1. At the plant",
    "Face the speakers. The rug is to your left."
  ],
  "second": [
    "2. On the rug",
    "Your heading has changed. Turn right towards the wicker chair."
  ],
  "third": [
    "3. At the chair",
    "Turn left to reach the table."
  ],
  "answer": [
    "The complete route",
    "VSI-Bench scores the selected sequence as a single answer."
  ],
  "counts": [
    "194 routes",
    "Group questions by the number of turns the model must supply."
  ],
  "methods": [
    "Does a plan help?",
    "Keep the video frames and route question fixed. Compare three ways of answering."
  ],
  "errors": [
    "Where did it go wrong?",
    "An illustrative error. Option C agrees with D until the final turn."
  ],
  "filtered": [
    "VSI-Bench-Debiased",
    "A filtered subset of the same questions. Report its accuracy separately."
  ],
  "spatial": [
    "Spatial4D-Bench",
    "Route Plan · Fill in the missing actions through several rooms. Schematic example."
  ],
  "clinical": [
    "Clinical3D-Bench",
    "Route Plan · Find the turns on a shortest path around obstacles. Schematic example."
  ],
  "graph": [
    "3D Scene Graph",
    "Iro Armeni et al. · ICCV 2019. Link the objects on the plan to the frames where they appear."
  ],
  "identity": [
    "ReScene4D",
    "Emily Steiner et al. · CVPR 2026. Can we match the same landmarks in videos taken on different days?"
  ],
  "station": [
    "A route across visits",
    "The short path requires both gates to be open together. The station is simulated."
  ],
  "pilot": [
    "A four-week visit",
    "I would bring a working draft and a prototype to the group."
  ],
  "metrics": [
    "What to measure",
    "Score the complete answer and review the errors that change when we supply a plan."
  ],
  "close": [
    "What changed the answer?",
    "Could a more accurate floor plan prevent a wrong turn?"
  ]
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
  let last=-1, raf=0;
  function show(c,index){

    const V=window.VSI;
    const s=c.scene, k=index-cues.findIndex(x=>x.scene===s);
    const ch=chapters.findLastIndex(d=>d.at<=c.at);
    picker.selectedIndex=ch;
    $('sceneTag').textContent=String(ch+1).padStart(2,'0')+'  /  '+chapters[ch].chapter;
    const label=(title,body)=>{$('sceneTitle').textContent=title;$('sceneNote').textContent=body;};
    label(...labels[s]);
    stage.dataset.scene=s;
    captions.textContent=c.text;
    let content;
    switch(s){
      case 'intro':content=V.photos(undefined,k?2:0);break;
      case 'task':content=k?V.options():V.photos(['plant','chair','table']);break;
      case 'landmarks':content=k?V.photos(['plant','chair','table'],1):V.photos(['start','plant','chair'],1);break;
      case 'choices':content=V.options(k?'compare':'');break;
      case 'plan':content=V.sketch(0,'',!k);break;
      case 'first':case 'second':case 'third':content=V.sketch(['first','second','third'].indexOf(s)+1);break;
      case 'answer':label(k?'One answer per route':'D · Left, right, left',labels.answer[1]);content=k?V.options('solution'):V.sketch();break;
      case 'counts':content=V.counts();break;
      case 'methods':
        content=k===0?V.photos():k===1?V.sketch(0):V.sketch(0,'',true);
        label(['Video alone','Video + inferred plan','Video + verified plan'][k],['Answer directly from the walkthrough.','The model would place the landmarks before answering. The sketch here is illustrative.','Provide an independently checked layout with no route drawn.'][k]);break;
      case 'errors':content=V.sketch(3,'C');break;
      case 'filtered':content=V.counts(true);break;
      case 'spatial':content=V.spatial();break;
      case 'clinical':content=V.clinical();break;
      case 'graph':content=V.photos(undefined,1);break;
      case 'identity':content=k?plan('B'):plan('A');break;
      case 'station':
        if(k)label('A false shortcut','Mixing two visits invents a 24 m route. Both visits actually required 40 m.');
        content=k?plan('pooled'):matrix();break;
      case 'pilot':content=outline([['Pilot','Ten previously inspected questions'],['Before arrival','Prototype and reviewed floor plans'],['At Stanford','Study the turns that change across visits']]);break;
      case 'metrics':content=outline([['Complete sequence','One correct choice per question'],['Paired answers','Count both fixes and new errors'],['New recordings','Verify changing routes across visits']]);break;
      case 'close':content=V.sketch();break;
    }
    screen.innerHTML=content;
  }
  function display(seconds){
    const t=Math.max(0,Math.min(length,seconds||0));
    const i=Math.max(0,cues.findLastIndex(c=>c.at<=t+.001));
    if(i!==last){show(cues[i],i);last=i;}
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
  function begin(silent){
    last=-1;
    document.getElementById('roomVideo')?.pause();
    box.showModal();
    setMute(silent);setCC(true);
    go(0);run();play.focus({preventScroll:true});
  }
  $('tour').onclick=()=>begin(false);
  $('narrate').onclick=()=>begin(true);
  play.onclick=()=>track.paused?run():track.pause();
  $('muteTour').onclick=()=>setMute(!track.muted);
  $('ccTour').onclick=()=>setCC(captions.hidden);
  seek.oninput=()=>{go(+seek.value);};
  picker.onchange=()=>{go(+picker.value);};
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
