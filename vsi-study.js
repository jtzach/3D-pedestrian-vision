(function(){
  'use strict';
  const V=window.VSI, $=id=>document.getElementById(id);
  const {w,rect,line,dot,pin,svg,ink,sub,green,blue,red}=V;
  const all=s=>[...document.querySelectorAll(s)];
  const video=$('roomVideo');
  let chosen='', mode='frames';
  const stepText={
    A:'Turning back at the plant leads towards the stool. The reference turns left onto the rug.',
    B:'At the plant, the rug is to the left. A right turn misses it.',
    C:'The first two turns match. At the chair, a right turn leads away from the table.',
    D:'Left at the plant, right on the rug, left at the wicker chair.'
  };
  function showQuiz(v){
    mode=v;
    if(v!=='movie')video.pause();
    $('movieView').hidden=v!=='movie';
    $('questionView').hidden=v==='movie';
    all('[data-quiz]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.quiz===v)));
    if(v==='movie'){
      if(video.ended)video.currentTime=0;
      video.play().catch(()=>{});
    }else{
      $('questionView').innerHTML=v==='frames'?V.photos():V.sketch(chosen?3:0,chosen);
    }
    const explanation=chosen?`<strong>${chosen==='D'?'Correct · 1/1':'Incorrect · 0/1'}</strong> ${stepText[chosen]} `:'';
    const note=v==='plan'?(chosen&&chosen!=='D'?'Green shows the reference. Red marks the first error. ':'')+'Sketch based on the answer key. ':'';
    $('quizResult').innerHTML=explanation+note+(!chosen&&v!=='plan'?'Choose one sequence for all three turns. ':'')+'<a href="https://github.com/jtzach/3D-pedestrian-vision/blob/main/vsi/README.md">Source</a>';
    $('resetQuiz').hidden=!chosen;
    all('[data-option]').forEach(b=>{
      b.setAttribute('aria-pressed',String(b.dataset.option===chosen));
      b.classList.toggle('key',!!chosen&&b.dataset.option==='D');
    });
  }
  $('quizChoices').innerHTML=V.opts.map((seq,i)=>`<button type="button" data-option="${V.letters[i]}" aria-pressed="false"><b>${V.letters[i]}</b> ${seq.join(' · ')}</button>`).join('');
  all('[data-option]').forEach(b=>b.onclick=()=>{chosen=b.dataset.option;showQuiz('plan');});
  all('[data-quiz]').forEach(b=>b.onclick=()=>showQuiz(b.dataset.quiz));
  $('resetQuiz').onclick=()=>{chosen='';video.currentTime=0;showQuiz('frames');$('quizChoices').firstChild.focus({preventScroll:true});};
  function caption(){
    const i=Math.min(2,Math.floor(video.currentTime/6));
    $('vLabel').textContent='View '+(i+1)+' of 3';
    $('vLandmark').textContent=['Stool and plant','Speakers, rug and chair','Dining table'][i];
    $('vTime').textContent=['1:28–1:34','1:49–1:55','3:12–3:18'][i]+' in the source';
  }
  video.ontimeupdate=caption;caption();
  video.onplay=()=>{if(mode!=='movie'||$('guide').open)video.pause();};
  showQuiz('frames');
  $('methodPhotos').innerHTML=V.photos();
  $('methodMap').innerHTML=V.sketch(0,'',true);
  $('methodTurns').innerHTML=V.sketch();
  function trace(){
    const rows=[['Plant','Left','Left'],['Rug','Right','Right'],['Chair','Right','Left']];
    let a=w(101,58,'Landmark',25,sub)+w(349,58,'Candidate C',25,sub)+w(592,58,'Reference',25,sub);
    rows.forEach(([n,b,c],i)=>{
      const y=114+84*i;
      a+=w(101,y+8,n,29)+rect(237,y-32,218,64,b===c?'#deece8':'#f6ded4')+w(346,y+9,b,29,b===c?green:red)+rect(483,y-32,218,64,'#deece8')+w(592,y+9,c,29,green);
    });
    return svg(a+w(358,372,'First mismatch at the chair',28,red),'Illustration of the first incorrect turn using the VSI example. The last turns differ.');
  }
  function longTour(){
    let a=rect(22,12,676,371,'#f3f2ee',1)+line('M23 13H697V381H23ZM228 14V54M228 132V379M25 175H227M384 14V235M384 320V380M384 192H550M674 192H697M550 192V224M550 314V380',ink,4)
      +line('M119 114H308V267H620V165H600M614 153l-14 12 14 12',green,7)+dot(119,114,10,green)
      +w(123,66,'Bedroom',28)+w(305,339,'Hall',28)+w(467,343,'Living room',25)+w(618,344,'Kitchen',25)
      +w(538,72,'Stairs',25)+line('M498 94h80m-80 14h80m-80 14h80m-80 14h80m-80 14h80',blue,5);
    return svg(a,'From the bedroom, go through the hall, living room and kitchen to reach the stairs.');
  }
  function layout(){
    let a=rect(16,8,684,378,'#f4f3ef',1)+rect(21,133,674,111,'#fff',1)+rect(233,11,245,118,'#e1ecea',1)
      +line('M19 11H697V385H19ZM228 11V129M482 11V129M18 130h75m66 0h162m70 0h151m72 0h81M19 247h74m66 0h162m70 0h151m72 0h81M228 247v137M482 247v137',ink,5)
      +w(120,76,'Office',27)+w(354,76,'Kitchen',28,green)+w(588,76,'Hall',27)
      +w(119,329,'A',34,sub)+w(354,329,'B',34,blue)+w(586,329,'C',34,sub)
      +line('M355 103V278M341 260l14 18 14-18',green,6,'8 7')+w(179,200,'Corridor',28);
    return svg(a,'Which room is across the corridor from the kitchen? Room B.');
  }
  function outdoor(){
    return svg(rect(9,12,700,372,'#f5f2ee')+rect(12,104,693,195,'#e2e5e5')+line('M24 201H699','white',7,'28 24')
      +w(357,64,'Robot facing the road',29)+w(109,166,'Left',30,sub)+w(607,166,'Right',30,green)
      +line('M328 263V131H561M543 115l18 16-18 16',green,8)+pin(328,263,'R',green,25)
      +line('M514 279L429 214M429 230V214H447',blue,7)+w(516,344,'Camera',26,blue)+w(328,344,'Robot',26),'Illustrative egocentric turn in an outdoor scene.');
  }
  function walking(language=false){
    let a=rect(15,9,690,375,'#f4f2ee')+line('M37 33H679V355H37ZM264 33V98M264 199V355M486 33V281M486 328V355',ink,5)
      +line('M116 293V150H379V305H612',green,8)+dot(116,293,12,blue)+pin(612,305,'G',green,22)
      +line('M116 235l-13 17m13-17 13 17M325 150l-16-13m16 13-16 13M379 258l-13-17m13 17 13-17',green,6)
      +w(116,340,'Start',24)+w(381,80,'Hall',26)+w(601,136,'Goal',26);
    if(language)a+=w(140,72,'EN · HI · TE',24,blue)+w(595,202,'Narration',22,blue)+line('M540 240h18l6-18 8 38 8-46 6 36 7-10h42',blue,4);
    else a+=rect(313,186,35,147,'#c8af97',6)+rect(407,185,69,55,'#c8af97',6)+w(133,72,'Instructions',24,blue);
    return svg(a,'Follow the instructions through the hall to the goal.');
  }


  function paired(fixed){
    function visit(second){
      const onLeft=fixed||!second,deskX=second?565:211;
      const x=fixed?93:deskX;
      let a=rect(9,8,701,378,'#f4f3ef',5)
        +rect(30,75,656,154,'#fff',1)+rect(288,196,144,184,'#fff',1)
        +line('M30 74V230H289V379M430 379V230H689V74H30',ink,5)
        +rect(45,34,101,64,'#dde9ec',4,blue)
        +line('M95 35V98',blue,2)+w(95,25,'Lift',21,blue)
        +rect(deskX-58,68,116,76,'#e1c59a',10,'#977c56',2)+w(deskX,115,'Desk',26,ink)
        +line(`M360 327V181H${x}`,green,9)
        +line(onLeft?`M${x+16} 166l-16 15 16 15`:`M${x-16} 166l16 15-16 15`,green,8)
        +dot(360,325,12,blue)+line('M346 277l14-17 14 17',blue,7)
        +pin(360,181,onLeft?'L':'R',green,23)+w(360,363,'Start',22)
        +w(139,309,second?'Visit B':'Visit A',32)+w(568,309,onLeft?'Left':'Right',33,green,690);
      return svg(a,`Visit ${second?'B':'A'}. Turn ${onLeft?'left':'right'} for the ${fixed?'lift':'temporary desk'}.`);
    }
    $('visitPlans').innerHTML=visit(false)+visit(true);
    $('pairedText').textContent=fixed?'Left on both visits. The lift stays in the same place even when the desk moves.':'Left on visit A, right on visit B. The desk moved to the opposite branch.';
    all('[data-goal]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.goal==='lift')===fixed)));
  }
  all('[data-goal]').forEach(b=>b.onclick=()=>paired(b.dataset.goal==='lift'));
  paired(false);

  const hf='https://huggingface.co/datasets/nyu-visionx/VSI-Bench';
  const atlas=[
    ['VSI-Bench','Route Plan','A tour, a starting heading and three gaps','Choose one sequence for the entire walk. Question 5128 turns left at the plant, right on the rug and left at the chair. There are 194 route questions.','https://arxiv.org/html/2412.14171v1',hf,()=>V.sketch()],
    ['VSI-Bench-Debiased','Filtered subset','Which questions survive filtering?','The authors reduced shortcuts from the wording. All 38 longer routes remain, but only 30 of 76 single-turn routes do. The 114 questions overlap the original set.','https://proceedings.colm.cc/paper_files/paper/2026/hash/d58e9f7de6fa20132692a15090f937aa-Abstract-Conference.html',hf+'#why-vsi-bench-debiased',()=>V.counts(true)],
    ['Spatial4D-Bench','Route Plan','Keep track of heading across rooms','Choose an action for each gap. All actions must match in order. The published GPT-5 result is 32.83%. The example below shows how one error invalidates a route.','https://arxiv.org/html/2601.00092v2#S4.T2','#step7',V.spatial,'Worked example'],
    ['Clinical3D-Bench','Route Plan','Find a shortest walkable route','Recover missing turns around hospital furniture. The 314 turn questions are distinct from the 66 nearest-goal questions in the published Route score.','https://arxiv.org/html/2611.32094v1','https://huggingface.co/datasets/clinicalspace/Clinical3D-Bench',V.clinical],
    ['VideoVera-Bench','Landmark Route Planning','Locate the first wrong turn','The 125 questions check intermediate steps alongside the final choice. Here the VSI example illustrates a mistake at the last landmark. The authors plan to release the data after review.','https://arxiv.org/html/2611.39100v1','https://yiling-ma.github.io/VideoVera-website/',trace,'Project'],
    ['LongSpace-Bench','Route Planning','Which rooms lead to the stairs?','Select the sequence of areas between two locations in a long home tour. The 293 planning questions are scored separately from recalling the camera’s actual path.','https://arxiv.org/pdf/2606.05677#page=17','https://aclanthology.org/2026.emnlp-main.227/',longTour,'Publication'],
    ['VAEX-Bench','Route Plan and Simulation','What lies opposite the kitchen?','One task asks for local turns. Another tests the layout across a tour. In this example, room B faces the kitchen across the corridor.','https://arxiv.org/html/2603.13091v1','https://arxiv.org/html/2603.13091v1#S3',layout,'Tasks'],
    ['SpatialBench','Route Plan','Whose right is it?','The robot and the camera may face different directions. Choose the turn from the robot’s perspective in a street scene.','https://arxiv.org/html/2511.21471v1','https://arxiv.org/pdf/2511.21471#page=26',outdoor,'Example'],
    ['R2R-CE','Continuous navigation','Can the agent reach the goal?','An agent follows language instructions through a simulated building, choosing its own movements and stopping near the destination.','https://arxiv.org/abs/2004.02857','https://jacobkrantz.github.io/vlnce/data',()=>walking(false)],
    ['RxR','Multilingual navigation','Follow a narrated walk','Directions in English, Hindi or Telugu guide an agent along a path. The path itself matters as well as reaching the goal.','https://aclanthology.org/2020.emnlp-main.356/','https://github.com/google-research-datasets/RxR',()=>walking(true)]
  ];
  const list=$('benchList');
  let active=0;
  function select(index){
    active=index;
    const [name,task,title,copy,ref,data,draw,link]=atlas[index];
    all('[data-bench]').forEach(b=>b.setAttribute('aria-pressed',String(index===+b.dataset.bench)));
    $('benchVisual').innerHTML=draw();
    $('benchTask').textContent=title;
    $('benchCopy').textContent=copy;
    $('benchPaper').href=ref;
    $('benchData').href=data;
    $('benchData').textContent=link||'Dataset';
    $('benchFigure').setAttribute('aria-label',name+' · '+task);
    $('benchSelect').value=String(index);
  }
  const menu=document.createElement('select');
  menu.id='benchSelect';menu.setAttribute('aria-label','Benchmark to illustrate');
  list.before(menu);
  atlas.forEach(([name,task],i)=>{
    menu.add(new Option(name+' · '+task,i));
    const b=document.createElement('button');b.type='button';b.dataset.bench=i;
    b.innerHTML=`<span>${name}</span> <small>${task}</small>`;
    b.onclick=()=>select(i);
    list.append(b);
  });
  menu.onchange=()=>select(+menu.value);
  $('benchNext').onclick=()=>select((active+1)%atlas.length);
  select(0);
})();
