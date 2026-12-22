// The audio clock drives the screen, route animation and optional captions.
(() => {
  'use strict';
  const cues=window.routeCues, $=id=>document.getElementById(id);
  const box=$('guide'), track=$('voiceTrack'), screen=$('screen'), stage=$('stage');
  const seek=$('seekTour'), play=$('playTour'), picker=$('chapters'), captions=$('spoken');
  const exporting=location.protocol==='file:' && new URLSearchParams(location.search).get('preview')==='1';
  const chapters=cues.filter(c=>c.chapter), length=60;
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
      '<image href="vsi/'+name+'.svg?v=minute1" width="1000" height="650"/>'+rings+'</svg>';
  }
  function pair(){
    return svg('<image href="vsi/chair.jpg" x="48" width="296" height="395"/>'+
      '<image href="vsi/table.jpg" x="376" width="296" height="395"/>',
      'Black speakers are visible both behind the chair and near the table.');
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
  function challenge(){
    let a=word(360,42,'The requested walk',28,sub);
    const stops=['Stool','Plant','Rug','Chair','Table'];
    stops.forEach((s,i)=>{
      const x=66+147*i;
      if(i) a+=path('M'+(x-125)+' 132h101m-11-9l11 9-11 9',blue,4);
      a+=dot(x,132,21,i===0||i===4?blue:green)+word(x,141,i>0&&i<4?'?':i===0?'A':'B',27,white,700)+word(x,207,s,29,ink,660);
    });
    a+=panel(12,265,695,108,'#e1eeea',8)+word(360,313,'Predict all three missing turns',32,green,690)
      +word(360,351,'One wrong turn changes the entire answer.',25,ink,490);
    return svg(a,'Walk from stool to plant to rug to wicker chair to dining table. All three turns must be correct.');
  }
  function testPlan(){
    const node=(x,y,w,label,c)=>panel(x,y,w,62,c,6)+word(x+w/2,y+41,label,28,white,650);
    return svg(node(127,10,466,'10 unseen videos',blue)+
      path('M360 72V108H179V142M360 108H541V142',blue,4)+
      node(12,142,334,'Video alone',blue)+node(374,142,334,'Video + floor plan',green)+
      path('M179 204V242H541V204M360 242V277',blue,4)+
      panel(38,277,644,108,'#e4ecea',7)+
      word(360,320,'Compare complete routes',31,green,680)+word(360,360,'Reveal the answers after both predictions.',25,sub,520),
      'Proposed blind comparison of direct video and map-based answers on ten new clips.');
  }
  function construction(second){
    const camera=(x,y,angle)=>'<g transform="translate('+x+' '+y+') rotate('+angle+')">'+
      '<path d="M0 -3L-58 -147H58Z" fill="#c6dee9" opacity=".72"/>'+panel(-20,-10,40,28,blue,4)+panel(-12,-16,24,8,blue,1)+dot(0,4,8,white)+'</g>';
    let a='';
    for(let i=0;i<2;i++){
      const x=180+i*360;
      a+=word(x,33,i?'Visit 2':'Visit 1',29,ink,680)+panel(x-167,54,334,284,white,5);
      a+=path('M'+(x-133)+' 306V84H'+(x+133)+'V306H'+(x+46)+'M'+(x-44)+' 306H'+(x-133),ink,6);
      a+=i?camera(x+86,256,-40):camera(x-82,257,40);
      for(const dx of [-92,92]) a+=panel(x+dx-12,112,24,24,ink,1);
      if(i&&second)a+=path('M'+(x-75)+' 124h150',green,11);
      a+=word(x,382,i?(second?'Partition installed':'New viewpoint'):'Two columns',26,i?green:ink,650);
    }
    return svg(a,second?'A hypothetical partition appears between two existing columns after a construction visit.':'The same two columns photographed from two camera positions.');
  }
  const slides={
    intro:()=>['Which way to the table?','Ioannis Tzachristas · Technical University of Munich',photos()],
    goal:()=>['VSI-Bench Route Plan','Can a floor plan help a model recover every missing turn?',challenge()],
    choices:()=>['Which sequence?','The tour shows the room. The question asks for a different walk.',options('compare')],
    points:()=>['Map the room','SIFT and COLMAP aligned 482 views from one video.',map('reconstruction')],
    pair:()=>['Which speakers?','The starting direction depends on identifying the correct pair.',pair()],
    plan:()=>['Match the landmarks','The plant is ahead when the walker faces the right speaker pair.',map('plan',[[309,428,23],[333,355,23]])],
    answer:()=>['Left, right, left','VSI-Bench 5128 · I knew the answer while developing this prototype.',map('solution')],
    loss:()=>['No valid route','I omitted a different fifth of detection frames in each run on this one video.',sensitivity(false)],
    fixed:()=>['Five matching routes','I kept the object matches from the full sample and refitted the rug and table.',sensitivity(true)],
    test:()=>['Will it generalise?','I would compare exact route accuracy on the same frames. Missing answers count as failures.',testPlan()],
    cife:()=>['Stanford CIFE','Queryable Spatio-Temporal 4D Representation for Construction Progress Monitoring',construction(false)],
    close:()=>['What changed?','I’d like to help distinguish new construction from a change of viewpoint.',construction(true)]
  };
  let last=-1, raf=0;
  function show(c){
    const ch=chapters.findLastIndex(d=>d.at<=c.at);
    picker.selectedIndex=ch;
    $('sceneTag').textContent=String(ch+1).padStart(2,'0')+'  /  '+chapters[ch].chapter;
    const [title,note,art]=slides[c.scene]();
    $('sceneTitle').textContent=title;
    $('sceneNote').textContent=note;
    stage.dataset.scene=c.scene;
    captions.textContent=c.text;
    screen.innerHTML=art;
  }

  function display(seconds){
    const t=Math.max(0,Math.min(length,seconds||0));
    const i=Math.max(0,cues.findLastIndex(c=>c.at<=t+.001));
    if(i!==last){show(cues[i]);last=i;}
    seek.value=t;
    seek.setAttribute('aria-valuetext',time(t)+' of 1:00');
    $('tourTime').textContent=time(t)+' / 1:00';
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
