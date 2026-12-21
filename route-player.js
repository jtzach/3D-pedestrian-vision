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
  const {twin,ledger,site}=window.SceneViews;
  const labels={
    intro:['4D scene understanding','Ioannis Tzachristas · Technical University of Munich'],
    first:['Visit A','Both cushions lie on the floor.'],
    second:['Visit B','Both cushions now rest on the chair.'],
    merge:['A misleading answer','A floor observation from A and a chair observation from B can be combined by mistake.'],
    data:['Two scans of one room','3RScan training data · bcb0fe17 and bcb0fe19. The support labels come from 3DSSG.'],
    hide:['Partial observation','A controlled test hides one support relation in visit B.'],
    uncertain:['What can we infer?','An unobserved relation leaves a gap in the evidence.'],
    construction:['Construction progress','Which conditions were recorded during the same site inspection?'],
    cife:['A question for the lab','Iro Armeni and Emily Steiner · Stanford Center for Integrated Facility Engineering'],
    graph:['Spatial relations','Armeni et al. · 3D Scene Graph · ICCV 2019'],
    track:['Object identity','Steiner et al. · ReScene4D · CVPR 2026'],
    question:['Proposed study','Do models combine facts that belong to different visits?'],
    index:['Evidence by visit','Each relation retains its source scan and the identities of the objects involved.'],
    yes:['Yes','Both cushions are on the chair in visit B. Cite the scan.'],
    no:['No','Each recorded visit contradicts the mixed arrangement.'],
    unknown:['Unknown','One support relation is hidden. Another observation could settle the question.'],
    issues:['Where did it fail?','Replace one estimated input at a time with the reviewed annotation.'],
    footage:['One walkthrough','Spatial4D-Bench · Wang et al., Fig. 9 · Video from RoomTour3D'],
    edges:['Measuring a turn','The marked edges show the relative orientation of two openings.'],
    solve:['Facing the bedroom','The two estimated headings differ by about 1.4 degrees.'],
    pilot:['Four weeks','Target ten reviewed rooms, subject to eligibility. Start with the released annotations.'],
    comparisons:['Three comparisons','Proposed model · GPT-6.3 Astra. Use the same questions and observations.'],
    scores:['What to measure','Count false claims while checking recall and performance on incomplete observations.'],
    close:['4D scene understanding','Ioannis Tzachristas · Technical University of Munich']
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
  function relations(link,lab=false){
    const u=lab?'Shelving':'Cushion 7',v=lab?'Cart':'Cushion 8';
    let a=word(248,47,'Visit A',27,ink)+word(557,47,'Visit B',27,ink);
    for(const [i,name] of [u,v].entries()){
      const y=124+i*133;
      a+=word(19,y+6,name,22,ink,650,'start');
      if(link)a+=path('M248 '+y+'H557','#757c78',3,'7 7');
      for(const j of [0,1]){
        const x=j?557:248;
        const t=lab?(i===0?['Incomplete','Complete']:['In bay','Outside bay'])[j]:['Floor','Chair'][j];
        a+=panel(x-102,y-38,204,76,j?'#dceae8':'#f1e4d2',6)+word(x,y+9,t,27,ink,600);
      }
    }
    a+=word(360,366,lab?'Example question for a construction site':link?'Same object IDs, different supports':'Each edge describes a support relation.',22,sub);
    return svg(a,lab?'The cart is present in the first visit and shelving complete in the second.':'Track two objects across two visits.');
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
      start=cues[index].at;
    }
    if(s==='footage'){showExcerpt(index);return;}
    let content;
    switch(s){
      case 'intro':
        if(k)label('One on each surface?','Did either visit show one cushion on the floor and the other on the chair?');
        content=twin();break;
      case 'first':case 'second':content=twin(s);break;
      case 'merge':
        if(k)label('Neither visit','Both relations appear in the records, but they come from different scans.');
        content=k?ledger('no'):twin('pooled');break;
      case 'data':content=k?twin():relations(true);break;
      case 'hide':
        if(k===1)label('Visit A rules it out','We can still see that both cushions are on the floor.');
        if(k===2)label('Visit B is unresolved','We cannot rule out a cushion on the floor.');
        content=k===2?ledger('unknown'):twin('masked');break;
      case 'uncertain':content=ledger('unknown');break;
      case 'construction':
        if(k)label('A single inspection?','The shelving and the cart must be visible in the required states during one visit.');
        content=site();break;
      case 'cife':content=relations(true,true);break;
      case 'graph':content=relations(false);break;
      case 'track':content=relations(true);break;
      case 'question':content=twin('pooled');break;
      case 'index':content=relations(true);break;
      case 'yes':case 'no':case 'unknown':content=ledger(s);break;
      case 'issues':content=outline([['Object matching','Was this the same object on both visits?'],['Spatial relation','Was the support correctly identified?'],['Reasoning','Did the evidence come from one visit?']]);break;
      case 'edges':content=stagePhoto(7,true);break;
      case 'solve':
        if(k===1)label('Right, then left','The left turn at step 7 restores the heading before step 6.');
        if(k===2)label('A spatial control','The guided solver matches the reference. Both views come from one visit.');
        content=k===2?finalAnswer():compareDirections(k===1?2:0);break;
      case 'pilot':content=outline([['Before arrival','Working draft and reproducible cases'],['Weeks 1–2','Check identities and annotate relations'],['Weeks 3–4','Freeze the protocol and compare errors']]);break;
      case 'comparisons':content=outline([['Pooled facts','Remove the visit labels.'],['Separate visits','Keep the source of every relation.'],['Graph check','Verify the answer against each visit.']]);break;
      case 'scores':content=outline([['False positive rate','Do mixed observations lead to a yes?'],['Recall','Do we still find genuine matches?'],['Unknown accuracy','Do we know when evidence is missing?']]);break;
      case 'close':content=twin();break;
    }
    screen.innerHTML=content;
  }
  function display(seconds){
    const t=Math.max(0,Math.min(length,seconds||0));
    const i=Math.max(0,cues.findLastIndex(c=>c.at<=t+.001));
    if(i!==last){show(cues[i],i);last=i;}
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
