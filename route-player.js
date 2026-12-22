// The audio clock drives the screen, route animation and optional captions.
(() => {
  'use strict';
  const cues=window.routeCues, $=id=>document.getElementById(id);
  const box=$('guide'), track=$('voiceTrack'), screen=$('screen'), stage=$('stage');
  const seek=$('seekTour'), play=$('playTour'), picker=$('chapters'), captions=$('spoken');
  const exporting=location.protocol==='file:' && new URLSearchParams(location.search).get('preview')==='1';
  const chapters=cues.filter(c=>c.chapter), length=90;
  const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  const blue='#375b6c', ink='#2e2d29', sub='#53565a', green='#006855', rust='#ad411d', white='#ffffff';
  const panel=(x,y,w,h,fill=white,r=16)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'"/>';
  const word=(x,y,str,size=24,color=ink,weight=600,anchor='middle')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+str+'</text>';
  const path=(d,c=blue,w=6,dash='')=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
  const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
  const svg=(content,alt)=>'<svg viewBox="0 0 720 400" xmlns="http://www.w3.org/2000/svg" font-family="Source Sans 3, Segoe UI, sans-serif" role="img" aria-label="'+alt+'">'+content+'</svg>';
  const {photos}=window.VSI;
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
      '<image href="vsi/'+name+'.svg?v=research2" width="1000" height="650"/>'+rings+'</svg>';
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
  // Research context. The first two rows are the tasks discussed in the narration.
  function benchmarks(focus){
    const labels=[
      ['VSI-Bench','Missing turns at landmarks'],
      ['Spatial4D-Bench','Routes across rooms'],
      ['VideoVera-Bench','Intermediate route steps'],
      ['Clinical3D-Bench','Shortest walkable routes'],
      ['LongSpace-Bench','Paths through linked areas'],
      ['VAEX-Bench','Local turn sequences']
    ];
    let a=word(19,31,'Benchmark',25,sub,600,'start')+word(316,31,'What the task tests',25,sub,600,'start')+
      path('M7 47H712',ink,2);
    labels.forEach(([name,task],i)=>{
      const y=49+i*57, active=focus===i;
      if(active)a+=panel(7,y,705,56,'#deeee9',1)+panel(7,y,5,56,green,0);
      a+=word(20,y+37,name,27,active?green:ink,active?740:630,'start')+
         word(316,y+37,task,26,active?green:ink,active?660:440,'start')+
         path('M8 '+(y+56)+'H712','#cecfca',1);
    });
    return svg(a,labels.map(x=>x.join(', ')).join('. '));
  }
  function accuracy(){
    let a=word(22,52,'Spatial4D-Bench  ·  Route Plan',34,ink,710,'start')+
      word(22,91,'Accuracy on complete routes',26,sub,480,'start');
    [['GPT-5',32.83,blue],['Human',91.67,green]].forEach(([name,p,c],i)=>{
      const y=161+i*109;
      a+=word(22,y,name,29,ink,640,'start')+word(696,y,p.toFixed(2)+'%',31,c,700,'end')+
         panel(22,y+17,674,32,'#e1e2de',2)+panel(22,y+17,6.74*p,32,c,2);
    });
    a+=word(22,380,'Wang et al.  ·  Spatial4D-Bench, 2026',23,sub,500,'start');
    return svg(a,'Published Spatial4D-Bench Route Plan accuracy. GPT-5, 32.83 percent. Humans, 91.67 percent.');
  }
  function labResearch(selected){
    const col='#b1040e', inactive='#66747a';
    const rows=[
      ['3D Scene Graph','Connect rooms, objects and views.'],
      ['ReScene4D','Match the same object across visits.'],
      ['Nothing Stands Still','Align scans as a building changes.']
    ];
    let a='';
    for(let i=0;i<rows.length;i++){
      const y=7+i*131,active=selected===i,c=active?green:inactive;
      const chair=(x,y)=>path('M'+x+' '+y+'v32h29v-7h-29m3 7v15m23-15v15',c,4);
      if(active)a+=panel(4,y,710,118,'#e2efe9',6);
      if(!i){
        a+=path('M95 35V60M43 83V60H146V83M95 60V83',inactive,3);
        for(const x of [43,95,146])a+=dot(x,86,10,inactive);
        a+=panel(69,23,52,22,inactive,3);
      }else if(i===1){
        a+=chair(30,y+26)+chair(128,y+45)+path('M70 '+(y+54)+'l46 14m-8-12l8 12-13 5',c,3);
      }else{
        a+=path('M24 '+(y+93)+'v-64h126v64z',c,4);
        a+=path('M87 '+(y+30)+'v63M49 '+(y+30)+'v63',c,3,'4 7')+
          path('M87 '+(y+60)+'h63',col,6);
      }
      a+=word(193,y+48,rows[i][0],33,active?green:ink,710,'start')+
         word(193,y+87,rows[i][1],27,ink,470,'start');
    }
    return svg(a,rows.map(r=>r.join('. ')).join(' '));
  }
  function cifeProject(){
    let a=path('M15 20h682','#b1040e',3);
    const lines=['Queryable Spatio-Temporal 4D','Representation for Construction','Progress Monitoring'];
    lines.forEach((s,i)=>a+=word(15,86+51*i,s,41,ink,680,'start'));
    a+=word(15,252,'Emily Steiner  ·  Iro Armeni',32,blue,580,'start')+path('M15 285H697','#b7bcb8',1.6);
    a+=word(15,337,'Which building elements have been installed',29,ink,490,'start')+
       word(15,375,'since the previous scan?',29,ink,490,'start');
    return svg(a,lines.join(' ')+'. A Stanford CIFE project by Emily Steiner and Iro Armeni.');
  }
  function access(redirect){
    let a='';
    for(let i=0;i<2;i++){
      const x=180+i*360,blocked=redirect&&i;
      a+=word(x,32,i?'Visit 2':'Visit 1',28,ink,680)+panel(x-165,51,330,279,white,6);
      a+=path('M'+(x-138)+' 76h276v229h-276z',ink,5);
      const wall=(dx,w)=>path('M'+(x+dx)+' 186h'+w,ink,7);
      a+=wall(-137,103)+wall(34,22)+wall(116,22);
      if(!redirect){
        const cx=x+(i?96:-96);
        a+='<path d="M'+cx+' 268 L'+(x-65)+' 126 H'+(x+65)+'Z" fill="#d4e5ed" opacity=".8"/>';
        a+='<g transform="translate('+cx+' 262) rotate('+(i?-42:42)+')">'+
           panel(-18,-10,36,23,blue,4)+panel(-8,-16,16,8,blue,1)+dot(0,1,6,white)+'</g>';
      }
      if(blocked){
        a+=path('M'+(x-34)+' 186h68','#b1040e',9)+
           path('M'+x+' 260V224H'+(x+87)+'V144H'+x+'V119',green,6)+
           path('M'+(x+79)+' 172l8-10 8 10',green,5);
      }else a+=path('M'+x+' 260V119',green,6)+path('M'+(x-9)+' 190l9-10 9 10',green,5);
      for(const [letter,cy] of [['A',266],['B',115]]){
        a+=dot(x,cy,20,green)+word(x,cy+8,letter,23,white,720);
      }
      a+=word(x,376,!i?'Original path':blocked?'Detour required':'Same path',28,i?green:ink,660);
    }
    return svg(a,redirect?'A partition blocks the original path. Turn right through the other opening to reach B.':'A camera change leaves the two openings and the walking route unchanged.');
  }
  const slides={
    intro:()=>['Which way to the table?','Ioannis Tzachristas · Technical University of Munich',photos()],
    bench:()=>['Route planning benchmarks','VSI-Bench asks for every missing turn along a specified route.',benchmarks(0)],
    compare:()=>['Across rooms','Spatial4D-Bench tests whether a model can keep its bearings on longer walks.',benchmarks(1)],
    long:()=>['One wrong turn','The full sequence must match. One missed turn costs the entire route.',accuracy()],
    points:()=>['Video to floor plan','VSI-Bench · Question 5128. SIFT and COLMAP aligned 482 views from one walkthrough.',map('reconstruction')],
    pair:()=>['Which speakers?','Two views of the same room provide clues to the starting direction.',pair()],
    plan:()=>['Starting direction','Averaging 11 possible speaker positions led to the wrong heading. The circles mark the revised pair.',map('plan',[[309,428,23],[333,355,23]])],
    answer:()=>['Left, right, left','One development example. The reference answer was known while refining the method.',map('solution')],
    loss:()=>['Five failed routes','Each trial omitted a different fifth of the detection frames from the same video.',sensitivity(false)],
    fixed:()=>['Five correct routes','With the original object matches fixed, the method refitted the rug and table.',sensitivity(true)],
    test:()=>['A proposed blind test','Both methods would receive identical frames. A missing answer would count as an error.',testPlan()],
    lab:()=>['Gradient Spaces','Stanford research on recognising the same object across visits, even after it moves.',labResearch(1)],
    sites:()=>['A changing building','Aligning scans from different dates makes it possible to measure how a site has changed.',labResearch(2)],
    cife:()=>['Stanford CIFE','Center for Integrated Facility Engineering',cifeProject()],
    view:()=>['A new viewpoint','In this example, the camera moves. The direct path from A to B stays open.',access(false)],
    close:()=>['A new partition','The direct path closes. The route now turns right through the second opening.',access(true)]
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
    seek.setAttribute('aria-valuetext',time(t)+' of 1:30');
    $('tourTime').textContent=time(t)+' / 1:30';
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
