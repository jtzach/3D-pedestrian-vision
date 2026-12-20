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
  const station={clock:[1,-1,false],greedy:[1,-1,false],whole:[1,1,true]};
  const labels={
    intro:['Spatial4D-Bench','My goal is to improve Route Plan accuracy from walkthrough videos.'],
    scope:['What makes it 4D?', 'A model must connect clues across time to understand a three-dimensional space.'],
    score:['Every turn counts.', 'Spatial4D-Bench · Route Plan. Wang et al., Table 2. Best human score on a sample.'],
    mistake:['The mistake at step 7.', 'The bedroom entrance is to the left. GPT-5 chose right. Wang et al., Figure 9.'],
    last:['One wrong turn. Zero credit.', 'The final turn is correct. The full route is still wrong.'],
    walk:['Now try a real question.', 'Spatial4D-Bench · RoomTour3D. Start in living room 1 facing the kitchen.'],
    inside:['Stay indoors.', 'Kitchen → ? → couch → ? → blue sofa. The camera takes a detour.'],
    answer:['Left, then right.', 'The doorway leads to the blue sofa in living room 3. Both turns must match.'],
    clock:['Which way at the clock?', 'Station simulation · Two benches fit the same instruction.'],
    greedy:['The closest match fails.', 'Right → left. The gate is closed.'],
    whole:['Check the whole route.', 'Left → right. The platform is reachable on this synthetic map.'],
    graph:['Which rooms connect?', 'Build on 3D Scene Graph by Armeni et al. Link each passage to the frames that support it.'],
    steiner:['Is it the same door?', 'Possible collaboration with Emily Steiner, inspired by ReScene4D.'],
    methods:['Test on Route Plan.', 'Same model. Same 64 frames. Score the entire sequence.'],
    ablate:['Did the model use the video?', 'Proposed diagnostic on a separate sample. Hold the instructions fixed.'],
    errors:['Map or planning error?', 'Keep the search fixed. Change just the map.'],
    weeks:['A four-week study.', 'Before arrival, a working draft and a 20-route pilot if data permit.'],
    close:['Did more routes become correct?', 'Compare full answers on the same homes. Partial data would yield pilot results only.']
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
  // Two reported turns, redrawn as directions rather than a reconstruction of the home.
  function turnPair(step){
    const wrong=step===7;
    const turn=(x,left,c,who)=>{
      const sign=left?-1:1, head=x+100*sign, elbow=x+34*sign;
      const arrow='M'+x+' 235 V175 Q'+x+' 141 '+elbow+' 141 H'+head;
      return panel(x-168,8,336,318,white,22)+word(x,58,who,27,ink,650)
       +path('M'+(x-118)+' 141 H'+(x+118)+' M'+x+' 140 V245','#eaf0f6',39)
       +path(arrow,c,13)+path('M'+(head-28*sign)+' 115 L'+head+' 141 L'+(head-28*sign)+' 167',c,13)
       +dot(x,237,13,c)+dot(x,237,6,white)+word(x,301,left?'Left':'Right',32,c,700);
    };
    return svg(turn(180,false,wrong?rust:green,'GPT-5')+turn(540,wrong,green,'Required')+
      word(360,376,wrong?'Step 7  ·  The wrong turn':'Step 11  ·  Correct, but too late',27,ink,650),
      wrong?'At step seven, GPT-5 turned right. The required turn was left.':'At step eleven, both GPT-5 and the reference turn right.');
  }
  function opening(next){
    const ring='<circle cx="205" cy="199" r="127" fill="none" stroke="#e1e9f4" stroke-width="26"/>'+
      '<circle cx="205" cy="199" r="127" fill="none" stroke="'+blue+'" stroke-width="26" pathLength="100" stroke-dasharray="32.83 67.17" transform="rotate(-90 205 199)"/>';
    return svg(panel(7,14,706,372)+ring+word(205,211,'32.83%',51,blue,700)+word(205,247,'GPT-5',24,sub,600)+
      word(395,132,'Route Plan',39,ink,650,'start')+
      word(395,185,'Every turn correct,',25,sub,500,'start')+
      word(395,221,'in the right order.',25,sub,500,'start')+
      word(395,285,next?'Can we improve it?':'Wang et al. · Table 2',24,next?blue:sub,650,'start'),
      'Spatial4D-Bench Route Plan. GPT-5 achieved 32.83 percent fully correct answers.');
  }
  function sequence(hide){
    // Illustrative frame indices for the diagnostic, not benchmark annotations.
    let g=panel(8,10,704,380)+word(42,65,hide?'Mask the same number of frames':'A room appears across several views',29,ink,650,'start');
    function frame(x,y,d,off){
      const shape=d===1?panel(x+30,y+14,60,55,sub,4)+panel(x+39,y+23,42,46,white,1)+path('M'+(x+38)+' '+(y+24)+' l24 8 v43 l-24 -6Z',blue,4):
        d===2?panel(x+18,y+20,84,38,blue,9)+panel(x+10,y+39,100,24,'#6589d8',7)+panel(x+24,y+31,72,17,'#bcd3ff',5):
        d===0?panel(x+16,y+32,89,33,'#87a3b6',4)+panel(x+11,y+27,98,8,ink,2)+dot(x+37,y+22,5,blue)+dot(x+53,y+22,5,blue):
        path('M'+(x+15)+' '+(y+62)+' l25 -27 20 20 20 -15 20 22',sub,5)+dot(x+84,y+19,7,sub);
      return panel(x,y,120,83,off?'#dce2eb':'#edf3fc',9)+(off?word(x+60,y+57,'×',46,sub,500):shape);
    }
    if(!hide){
      for(const [i,name] of ['Kitchen','Doorway','Sofa'].entries()){
        const x=88+i*210;
        g+=frame(x,130,i,false)+word(x+60,250,name,23,ink);
        if(i<2)g+=word(x+165,183,'→',36,blue);
      }
      g+=path('M80 308 H632 L615 295 M632 308 L615 321',blue,4)+word(360,356,'Time →',23,sub);
    }else{
      for(let i=0;i<2;i++){
        const y=96+i*115;
        g+=word(38,y+36,i?'Hide other':'Hide door',22,i?sub:blue,650,'start')+word(38,y+63,'views',22,i?sub:blue,650,'start');
        for(let j=0;j<4;j++)g+=frame(172+j*133,y,j,j===(i?3:1));
      }
      g+=word(360,354,'Compare the loss in exact answers.',23,ink);
    }
    return svg(g,hide?'Proposed controlled comparison. Mask doorway views or unrelated views.':'Schematic sequence of a kitchen, doorway and sofa seen at different times.');
  }
  function outcome(){
    return svg(panel(7,10,706,380)+word(360,70,'Spatial4D-Bench  /  Route Plan',29,ink)+
      panel(37,103,283,137,'#dff4ef')+word(180,159,'Wrong → right',28,green)+word(180,203,'Corrections',24,green,500)+
      word(360,183,'−',48,ink,500)+panel(400,103,283,137,'#fce9e3')+word(540,159,'Right → wrong',28,rust)+word(540,203,'New errors',24,rust,500)+
      word(360,302,'Net gain across the same questions',27,ink)+word(360,348,'Full sequences only  ·  Unseen homes',22,sub,500),
      'Count corrected sequences and subtract new errors on the same held-out homes.');
  }
  const caseButtons=[...document.querySelectorAll('[data-step-case]')];
  function caseStudy(number){
    $('turnChart').innerHTML=turnPair(number);
    for(const button of caseButtons)button.setAttribute('aria-pressed',String(+button.dataset.stepCase===number));
    $('caseNote').textContent=number===7?'Facing the bedroom entrance requires a left turn. GPT-5 chose right.':'GPT-5 gets the last turn right. The wrong turn at step 7 still costs the entire answer.';
  }
  for(const button of caseButtons)button.onclick=()=>caseStudy(+button.dataset.stepCase);
  caseStudy(7);
  let last=-1, scene='', start=0, ctx, clip, raf=0;
  function show(c,index){
    const s=c.scene, next=cues[index-1]?.scene===s;
    const ch=chapters.findLastIndex(d=>d.at<=c.at);
    picker.selectedIndex=ch;
    $('sceneTag').textContent=String(ch+1).padStart(2,'0')+'  /  '+(s==='intro'?'Route Plan':chapters[ch].chapter);
    $('sceneTitle').textContent=s==='close'&&next?'Can we fix step seven?':labels[s][0];
    $('sceneNote').textContent=s==='close'&&next?'Spatial4D-Bench · Route Plan. Ioannis Tzachristas, Technical University of Munich.':labels[s][1];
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
    }else if(s==='intro')screen.innerHTML=opening(next);
    else if(s==='scope')screen.innerHTML=next?sequence(false):rows([['Spatial4D-Bench','18 tasks across six categories.'],['Spatial reasoning','Connect observations across rooms.'],['Route Plan','Recover every missing action in order.']],3);
    else if(s==='mistake')screen.innerHTML=turnPair(7);
    else if(s==='last')screen.innerHTML=turnPair(11);
    else if(s==='ablate')screen.innerHTML=sequence(true);
    else if(s==='close')screen.innerHTML=next?turnPair(7):outcome();
    else if(['walk','inside','answer','graph'].includes(s)){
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
        const t=s==='inside'?(next?49.5:41.3):next?26.2:34.4;
        if(Math.abs(clip.currentTime-t)<.1&&clip.readyState>=2)clip.style.opacity=1;
        else clip.currentTime=t;
        screen.append(clip);
      }
    }else if(s==='score')screen.innerHTML=chart(next);
    else if(s==='methods')screen.innerHTML=rows([['Direct answer','Read the video and fill in the turns.'],['One match','Choose a single doorway at each step.'],['Multiple matches','Check alternatives against the final clue.']],next?3:0);
    else if(s==='errors')screen.innerHTML=rows([['Find the first wrong turn','Record the model’s original answer.'],['Replace the estimated map','Use independently checked doorways.'],['Retry the same route','Did the first wrong turn change?']],next?3:2);
    else if(s==='steiner')screen.innerHTML=rows([['ReScene4D','Match objects across 3D scans.'],['Proposed transfer','Match a doorway across observations.'],['Routing question','Which rooms does it connect?']],2);
    else if(s==='weeks')screen.innerHTML=rows([['Check maps','Verify doorways independently.'],['Compare three methods','Keep the same 64 video frames.'],['Trace errors','Change only the map or the heading.'],['Evaluate','Test on previously unseen homes.']],next?4:1);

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
