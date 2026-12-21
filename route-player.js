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
  const {photos,options}=window.VSI;
  const room={
    reconstruction:'Overhead projection of points reconstructed from the video.',
    plan:'Estimated room layout with the stool, plant, speakers, rug, wicker chair and dining table.',
    solution:'Estimated route from stool to table. Turn left at the plant, right at the rug edge and left at the chair.',
    centre:'When the walker goes to the rug centre, both later turns become reversals.'
  };
  // The focus rings use the shared room diagrams’ 1000 by 650 coordinate system.
  function map(name,focus=[]){
    const rings=focus.map(([x,y,r=34])=>
      '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="none" stroke="white" stroke-width="10"/>'+
      '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="none" stroke="#ab401d" stroke-width="6"/>').join('');
    return '<svg viewBox="0 0 1000 650" role="img" aria-label="'+room[name]+'">'+
      '<image href="vsi/'+name+'.svg?v=room2" width="1000" height="650"/>'+rings+'</svg>';
  }
  function pair(){
    return svg('<image href="vsi/chair.jpg" x="48" width="296" height="395"/>'+
      '<image href="vsi/table.jpg" x="376" width="296" height="395"/>',
      'Black speakers are visible both behind the chair and near the table.');
  }
  function turns(first=false){
    let a='';
    const rows=[['First run','Back','Right','Left'],['Reference','Left','Right','Left']];
    if(!first)rows.unshift(['Later run','Left','Right','Left']);
    const labels=['Plant','Rug','Chair'];
    labels.forEach((s,i)=>a+=word(290+157*i,56,s,27,sub));
    rows.forEach(([label,...cells],i)=>{
      const y=114+(first?140:106)*i;
      const incorrect=label==='First run';
      a+=panel(0,y-38,710,79,incorrect?'#fae9e1':'#dcefe9',6);
      a+=word(22,y+10,label,28,ink,640,'start');
      cells.forEach((t,j)=>a+=word(290+157*j,y+11,t,34,incorrect&&!j?rust:green,700));
    });
    return svg(a,rows.map(r=>r.join(', ')).join('. '));
  }
  function omissions(){
    let a=word(17,44,'Run',27,ink,620,'start')+word(139,44,'First ten detection frames',27,ink,620,'start');
    for(let i=0;i<5;i++){
      const y=89+55*i;
      a+=word(39,y+8,i+1,26,ink);
      for(let j=0;j<10;j++){
        const x=136+56*j,skip=i===j%5;
        a+=panel(x,y-20,44,40,skip?'#fae5d9':green,4);
        if(skip)a+=path('M'+(x+13)+' '+(y-9)+'l18 18m0-18l-18 18',rust,4);
      }
    }
    return svg(a+word(139,384,'×  Omitted',26,rust,650,'start')+word(684,384,'53 or 54 of 67 kept',26,sub,520,'end'),
      'Each row drops every fifth detection frame, starting at a different position.');
  }
  function sensitivity(control){
    let a=word(17,47,'Run',26,sub,620,'start')+word(269,47,'Rematch objects',28,ink);
    if(control)a+=word(568,47,'Keep matches',28,ink);
    ['Already on rug','No table','Already on rug','Already on rug','No radiator'].forEach((issue,i)=>{
      const y=102+i*64;
      a+=word(42,y+9,i+1,27)+panel(110,y-26,310,52,'#fae9e1',4)+word(265,y+9,issue,26,rust);
      if(control)a+=panel(433,y-26,277,52,'#dcefe9',4)+word(571,y+9,'Left, right, left',26,green);
    });
    return svg(a,'With one fifth of detection frames omitted, three runs started on the rug and two lost landmarks.'+
      (control?' Keeping object matches from the full sample preserved all three turns five times.':''));
  }
  function nextTest(score){
    const steps=score?
      [['Complete route','Score all missing turns together.'],['Changed answers','Count fixes and new errors separately.'],['No answer','Count as a failure and report coverage.']]:
      [['Freeze the rules','Fix object matching and stopping rules.'],['Use unseen rooms','Keep the same frames in both tests.'],['Compare answers','Video alone or video with a map.']];
    return svg(steps.map(([h,d],i)=>{
      const y=62+131*i;
      return (i?path('M16 '+(y-66)+'H698','#cdcdc7',2):'')+
        word(16,y,'0'+(i+1),26,green,690,'start')+word(81,y,h,34,ink,670,'start')+word(81,y+43,d,28,sub,500,'start');
    }).join(''),steps.flat().join(' '));
  }
  function returnVisit(){
    const chair=(x,y)=>
      panel(x-28,y-29,56,58,'#b67c40',14)+panel(x-20,y-25,40,43,'#f3d9b1',8)+
      path('M'+(x-18)+' '+(y+17)+'h36','#704827',4);
    const camera=(x,y,angle)=>'<g transform="translate('+x+' '+y+') rotate('+angle+')">'+
      '<path d="M0 0L-56 -101H56Z" fill="#d8eae8"/>'+panel(-20,-8,40,26,blue,4)+panel(-12,-16,24,8,blue,1)+'</g>';
    let a='';
    for(const x of [180,540]){
      a+=word(x,48,x===180?'New viewpoint?':'Chair moved?',30)+panel(x-163,78,326,301,white,3);
      a+=panel(x-134,95,170,57,'#e7d3b3',6)+word(x-49,132,'Table',27);
      a+=camera(x-74,336,0)+chair(x-74,209);
      if(x===180)a+=camera(x+65,280,-62);
      else a+=path('M'+(x-28)+' 210h72m-15-13l15 13-15 13',rust,5,'6 7')+chair(x+94,209);
    }
    return svg(a,'Hypothetical return visit. A new camera angle and a moved chair can both change the image.');
  }
  const slides={
    intro:k=>['From video to floor plan to route','Ioannis Tzachristas · Technical University of Munich',photos(undefined,k?2:0)],
    task:()=>['One room, two paths','VSI-Bench · Question 5128. The camera tour and the proposed walk follow different paths.',photos(['plant','chair','table'])],
    walk:k=>['From stool to table','Face the speakers. Walk past the landmarks in the order given in the question.',photos(k?['plant','chair','table']:['start','plant','chair'],1)],
    choices:k=>['Which three turns?','One choice fills all three gaps. “Back” means turn around.',options(k?'compare':'')],
    failed:()=>['A wrong turn','The first automatic prediction was back, right, left. The first turn should have been left.',turns(true)],
    points:k=>['A view from above',k<2?'The reconstruction used video frames alone, without the question or answer.':'482 of 531 views aligned. The dashed outline is an estimate of the room’s extent.',map('reconstruction')],
    pair:()=>['Which speakers?','The detector produced 11 possible speaker locations. The starting direction depends on the pair.',pair()],
    plan:k=>['Matching landmarks',k?'Look for the stool near the radiator.':'Face the speaker pair with the plant ahead. The task names helped identify these objects.',map('plan',k?[[274,162,28],[302,88,28]]:[[309,428,23],[333,355,23]])],
    rug:k=>['Where does the rug begin?','The method combines floor points from different views to estimate one rug boundary.',k?map('plan',[[393,306,30]]):pair()],
    first:()=>['1. Turn left','Walk towards the rug from beside the plant. The estimated turn is 74°.',map('solution',[[302,299]])],
    second:()=>['2. Turn right','Stop at the rug’s edge. Turn 106° towards the wicker chair.',map('solution',[[393,306]])],
    third:()=>['3. Turn left','From the chair, turn 121° towards the dining table.',map('solution',[[340,446]])],
    answer:k=>['D · Left, right, left','A later run matched the answer using automatically placed landmarks.',k?turns():options('solution')],
    known:()=>['One known example','The answer was known during development. This result cannot estimate accuracy on unseen rooms.',map('solution')],
    stop:()=>['What if we walk further?','Stopping at the rug’s centre gives left, back, back. The layout stays the same.',map('centre')],
    omit:()=>['Remove one in five','Each run omits a different set of detection frames. Camera positions stay fixed.',omissions()],
    loss:()=>['0 of 5 valid routes','Recomputing the object matches failed in all five runs on this one room.',sensitivity(false)],
    fixed:k=>[k<2?'Keep the matches':'5 of 5 unchanged','This check reuses the full set of furniture matches. Only the table and rug are fitted again.',sensitivity(true)],
    diagnosis:()=>['Where to look next','The contrast points to fragile object matching. All five tests reuse the same room.',sensitivity(true)],
    test:()=>['Would a map help?','Proposed comparison on new videos. Give both methods the same question.',nextTest(false)],
    score:()=>['Which answers change?','Compare the two answers for every question, including cases with no valid route.',nextTest(true)],
    identity:()=>['4D with Gradient Spaces','The next question is how to recognise the same landmarks across visits.',photos(undefined,1)],
    move:()=>['What changed?','Imagine a second visit. The chair may have moved, or we may be looking from a different angle.',returnVisit()],
    close:()=>['Which turns change?','A proposed study of the same room over time.',map('solution',[[340,446]])]
  };
  let last=-1, raf=0;
  function show(c,index){
    const k=index-cues.findIndex(x=>x.scene===c.scene);
    const ch=chapters.findLastIndex(d=>d.at<=c.at);
    picker.selectedIndex=ch;
    $('sceneTag').textContent=String(ch+1).padStart(2,'0')+'  /  '+chapters[ch].chapter;
    const [title,note,art]=slides[c.scene](k);
    $('sceneTitle').textContent=title;
    $('sceneNote').textContent=note;
    stage.dataset.scene=c.scene;
    captions.textContent=c.text;
    screen.innerHTML=art;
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
