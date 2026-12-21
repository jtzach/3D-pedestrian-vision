(function(){
  'use strict';
  const V=window.VSI, $=id=>document.getElementById(id);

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
      $('questionView').innerHTML=v==='frames'?V.photos():'<img src="vsi/'+(chosen?'solution':'plan')+'.svg" alt="'+(chosen?'Reconstructed path with three numbered turns':'Landmarks reconstructed from the video')+'">';
    }
    const explanation=chosen?'<strong>'+(chosen==='D'?'Correct. ':'Try again. ')+'</strong>'+stepText[chosen]:'';
    const note=v==='plan'?'Estimated from the room video.':'Choose one sequence for all three turns.';
    $('quizResult').innerHTML=explanation||note;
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

  const views={
    reconstruction:['The fitted room outline is approximate. Scale assumes a 1.30 m camera height.','Top-down view of the reconstructed points.'],
    solution:['1   Left 74°    ·    2   Right 106°    ·    3   Left 121°','Predicted turns at the plant, rug edge and chair.'],
    centre:['1   Left 74°    ·    2   Back 149°    ·    3   Back 164°','Stopping at the rug centre changes the final two turns.']
  };
  function inspect(view){
    const [label,alt]=views[view];
    $('computed').src='vsi/'+view+'.svg';
    $('computed').alt=alt;
    $('computedNote').textContent=label;
    all('[data-inspect]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.inspect===view)));
  }
  all('[data-inspect]').forEach(b=>b.onclick=()=>inspect(b.dataset.inspect));
  inspect('solution');
})();
