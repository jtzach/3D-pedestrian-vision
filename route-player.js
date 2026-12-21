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
    intro:['Spatial4D-Bench','A published failure motivates our test of doorway geometry on VSI-Bench.'],
    scope:['What makes it 4D?', 'A model must connect clues across time to understand a three-dimensional space.'],
    score:['Every turn counts.', 'Spatial4D-Bench · Route Plan. Wang et al., Table 2. Best human score on a sample.'],
    footage:['The home in Figure 9.', 'Wang et al. · Spatial4D-Bench via RoomTour3D. Excerpt and annotations under CC BY-SA 4.0.'],
    glass:['Which way at step 7?', 'Your destination is the bedroom, then the bathroom. GPT-5 chose right at both turns.'],
    edges:['Step 6 already turns right.', 'The bedroom is on the right of the image. Which direction takes you through its door?'],
    solve:['Nearly parallel.', 'The doorway headings differ by about 1°. The traveller needs to face the original direction again.'],
    passage:['Follow the lamp.', 'At the bed, step 9 tells us to turn right. The next clue is the bedside lamp.'],
    bath:['Step 11 turns right.', 'The top of the picture and the bathroom doorway give an estimated angle of 96°.'],
    solved:['Both turns match.', 'One worked example from the paper. We used two views from the full walkthrough.'],
    limits:['What did we supply?', 'I chose the landmarks. An answer-blind Astra session selected the frames and marked four edges.'],
    clock:['Which way at the clock?', 'Station simulation · Two benches fit the same instruction.'],
    greedy:['The closest match fails.', 'Right → left. The gate is closed.'],
    whole:['Check the whole route.', 'Left → right. The platform is reachable on this synthetic map.'],
    graph:['Which rooms connect?', 'Build on 3D Scene Graph by Armeni et al. Link each passage to the frames that support it.'],
    steiner:['Is it the same door?', 'Possible collaboration with Emily Steiner, inspired by ReScene4D.'],
    pool:['194 indoor routes.', 'VSI-Bench is the main test. Each question asks for the whole turn sequence.'],
    methods:['GPT-6.3 Astra', 'Proposed comparison. All three conditions use the same 32 frames, including for reconstruction.'],
    ablate:['Did the model use the video?', 'Proposed diagnostic on a separate sample. Hold the instructions fixed.'],
    errors:['Map or planning error?', 'Keep the search fixed. Change just the map.'],
    weeks:['A four-week study.', 'I aim to arrive with a working draft and 20 development routes.'],
    close:['Did more routes become correct?', 'Compare the doorway method with the object list on the same routes.']
  };
  function roomMap(){
    let a=panel(8,10,704,380)+word(360,64,'One room links both views',29,ink,650)
      +path('M130 206 H590',blue,6)
      +word(247,141,'0:34.42',24,sub)+word(474,141,'0:39.08',24,sub);
    for(const [x,name] of [[130,'Kitchen'],[360,'Bedroom'],[590,'Bath']]){
      const mid=x===360;
      a+=panel(x-94,165,188,82,mid?blue:'#e5edf7',17)+word(x,216,name,28,mid?white:ink,650);
    }
    a+=word(360,309,'Each link records a doorway',24,ink)
      +word(360,343,'and the frame where it was seen.',24,sub,500);
    return svg(a,'Kitchen to bedroom at 34.42 seconds. Bedroom to bathroom at 39.08 seconds.');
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
    return svg(panel(7,10,706,380)+word(360,70,'VSI-Bench  /  Route Planning',29,ink)+
      panel(37,103,283,137,'#dff4ef')+word(180,159,'Wrong → right',28,green)+word(180,203,'Corrections',24,green,500)+
      word(360,183,'−',48,ink,500)+panel(400,103,283,137,'#fce9e3')+word(540,159,'Right → wrong',28,rust)+word(540,203,'New errors',24,rust,500)+
      word(360,302,'Net change in correct answers',27,ink)+word(360,348,'Full sequences  ·  174 comparison routes',22,sub,500),
      'Count corrected sequences and subtract new errors on the same held-out homes.');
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
      layers+=panel(x-77,y-26,154,38,'#102038e8',8)+word(x,y,label,22,white,600);
    }
    layers+=panel(14,302,126,42,'#102038e8',9)+word(77,331,'0:'+(n/12).toFixed(2),23,white);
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
    $('turnChart').innerHTML=evidenceFrame(number)+'<div class="pairLine"><span>GPT-5 <b class="'+(i?'correct':'wrong')+'">Right</b></span><span>Guided solver <b class="correct">'+action[observed.answer[i]]+'</b></span></div>';
    for(const button of caseButtons)button.setAttribute('aria-pressed',String(+button.dataset.stepCase===number));
    $('caseNote').textContent=number===7?'Step 6 already turns right. Facing the bedroom requires a left at step 7.':'GPT-5 gets the last turn right. The earlier mistake still costs the whole route.';
  }
  for(const button of caseButtons)button.onclick=()=>caseStudy(+button.dataset.stepCase);
  caseStudy(7);
  let last=-1, scene='', start=0, ctx, clip, raf=0, clipEnd=0, stopAt=length;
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
    const s=c.scene, next=cues[index-1]?.scene===s;
    const ch=chapters.findLastIndex(d=>d.at<=c.at);
    picker.selectedIndex=ch;
    $('sceneTag').textContent=String(ch+1).padStart(2,'0')+'  /  '+(s==='intro'?'Route Plan':chapters[ch].chapter);
    $('sceneTitle').textContent=s==='close'&&next?'When should we change a turn?':labels[s][0];
    $('sceneNote').textContent=s==='close'&&next?'Doorway geometry for indoor routes. Ioannis Tzachristas, Technical University of Munich.':labels[s][1];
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
    else if(s==='footage'||s==='passage')showExcerpt(index);
    else if(s==='glass')screen.innerHTML=stagePhoto(7,false);
    else if(s==='edges'){
      screen.innerHTML=stagePhoto(7,next);
      if(next){$('sceneTitle').textContent='Compare the top edges.';$('sceneNote').textContent='Measure their slopes and heights in one frame to estimate each wall’s orientation.';}
    }
    else if(s==='solve'){
      const mode=index-cues.findIndex(x=>x.scene==='solve');
      screen.innerHTML=compareDirections(mode);
      if(mode===1){$('sceneTitle').textContent='Two rights turn you around.';$('sceneNote').textContent='A second right makes a half turn in total. The bedroom lies in the opposite direction.';}
      if(mode===2){$('sceneTitle').textContent='A left restores the heading.';$('sceneNote').textContent='Right 90° at step 6, then left 90° at step 7. The diagram shows the turns schematically.';}
    }
    else if(s==='bath')screen.innerHTML=stagePhoto(11,true);
    else if(s==='solved')screen.innerHTML=finalAnswer();
    else if(s==='limits'){
      screen.innerHTML=next?rows([['Left, then right','Fits the bathroom view.'],['Right, then right','Fits the bathroom view.'],['Around, then right','Fits the bathroom view.']]):rows([['Landmarks','Selected with the published case in view.'],['Image measurements','Four edges marked by a separate model.'],['Geometry','Estimated on a level floor and camera.']],2);
      if(next){$('sceneTitle').textContent='Three pairs survive.';$('sceneNote').textContent='Without the kitchen measurement, step 11 is clear. Step 7 remains open.';}
    }
    else if(s==='ablate')screen.innerHTML=sequence(true);
    else if(s==='close')screen.innerHTML=next?rows([['One supported turn sequence','Use the geometry to revise the answer.'],['Several sequences remain','Keep the object-list answer.'],['Check every revision','Which video frames justified the change?']],3):outcome();
    else if(s==='graph')screen.innerHTML=roomMap(s);
    else if(s==='score')screen.innerHTML=chart(next);
    else if(s==='pool'){
      screen.innerHTML=svg(panel(10,12,700,376)+word(48,68,'VSI-Bench  /  Route Planning',30,ink,650,'start')+
        [[194,'All route questions'],[97,'Mention a door'],[58,'Also need two or more turns']].map(([n,label],i)=>{
          const y=122+i*85,col=i===0?ink:next?blue:sub;
          return word(48,y,label,23,col,600,'start')+word(663,y,String(n),29,col,700,'end')+panel(48,y+13,617,16,'#e1e9f4',8)+panel(48,y+13,617*n/194,16,col,8);
        }).join('')+word(360,363,'Question wording only  ·  visual relevance to test',21,sub,500),'Counts of VSI-Bench questions and nested door mentions.');
      if(next){$('sceneTitle').textContent='Does the door matter?';$('sceneNote').textContent='97 questions name a door. We still need to check which answers depend on seeing it.';}
    }
    else if(s==='methods')screen.innerHTML=rows([['Video only','Select one complete route.'],['Add object positions','Use a reconstructed list of landmarks.'],['Add doorway evidence','Test room links, orientation and time.']],1+index-cues.findIndex(x=>x.scene==='methods'));
    else if(s==='errors')screen.innerHTML=rows([['Geometric planner','Compare with a GeoLift-style grid search.'],['Independently checked map','Replace the estimated room connections.'],['Follow the error','Does the first wrong turn change?']],2);
    else if(s==='steiner')screen.innerHTML=rows([['ReScene4D','Match objects across 3D scans.'],['Proposed transfer','Match a doorway across observations.'],['Routing question','Which rooms does it connect?']],2);
    else if(s==='weeks')screen.innerHTML=rows([['Check maps','Verify doorways independently.'],['Compare three methods','Keep the same 32 video frames.'],['Trace errors','Change only the map or the heading.'],['Evaluate','Score the other 174 routes separately.']],next?4:1);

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
  function begin(silent,offset=0){
    document.querySelector('#task video').pause();
    last=-1;scene='';ctx=null;
    box.showModal();
    setMute(silent);setCC(true);
    stopAt=offset?cues.find(c=>c.scene==='graph').at:length;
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
