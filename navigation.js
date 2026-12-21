(() => {
  const menu = document.querySelector('.menu');
  const links = Array.from(document.querySelectorAll('#sections a'));
  const sections = links.map(a => document.querySelector(a.hash));
  function activeSection() {
    const nearEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
    const requested = links.findIndex(a=>a.hash===location.hash);
    const atBottom = requested>=0 && sections[requested].getBoundingClientRect().top>=48 ? requested : links.length-1;
    const index = nearEnd ? atBottom : Math.max(0,
      sections.findLastIndex(section => section.getBoundingClientRect().top <= 114));
    links.forEach((a,i) => {
      if (i===index) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  }
  function toggle(open) {menu.setAttribute('aria-expanded',String(open));}
  menu.addEventListener('click',()=>toggle(menu.getAttribute('aria-expanded')!=='true'));
  document.addEventListener('click',e=>{if(e.target!==menu)toggle(false);});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && menu.getAttribute('aria-expanded')==='true'){
      toggle(false); menu.focus();
    }
  });
  document.addEventListener('focusin',e=>{if(!e.target.closest('nav')) toggle(false);});
  function followHash(){
    const hash=location.hash;
    if (['#task','#method','#time','#geometry','#trace'].includes(hash)){
      location.replace('examples.html'+hash);
    } else if (hash==='#study'||hash==='#protocol'){
      // Earlier proposals link here for the detailed study design.
      location.replace('https://github.com/jtzach/3D-pedestrian-vision#experiment');
    } else if (['#step7','#routes','#more-scans','#controls'].includes(hash)){
      const details=document.querySelector(hash);
      details.open=true;
      details.scrollIntoView();
    }
    activeSection();
  }
  window.addEventListener('hashchange',followHash);
  window.addEventListener('scroll',activeSection,{passive:true});
  window.addEventListener('resize',activeSection);
  window.addEventListener('load',activeSection);
  followHash();
})();

// The site and presentation share the same simulated views and station geometry.
(() => {
  const {plan,drawViews}=window.SceneViews;
  const $=id=>document.getElementById(id);
  const modes=[...document.querySelectorAll('[data-view]')];
  const visits=[...document.querySelectorAll('[data-visit]')];
  const camera=document.querySelector('#cameras canvas');
  const notes={
    A:'<strong>No. Gate 2 is blocked.</strong> The shortest walk is 40 m. Select Visit B to see where the barrier moves.',
    B:'<strong>No. Gate 1 is blocked.</strong> The walk is still 40 m. Select “Merge visits” to see what happens if the model loses track of time.',
    pooled:'<strong>A false shortcut.</strong> Combining gate 1 from A with gate 2 from B gives a 24 m route. On both days the passenger had to walk 40 m.',
    swap:'<strong>Yes, on visit A.</strong> Swapping the dates on the two views of gate 2 puts both openings on visit A. The 24 m route is now possible.',
    masked:'<strong>Unknown.</strong> With gate 1 hidden on visit B, we can verify the 40 m bypass. We need another view to rule out the 24 m route.'
  };
  function render(mode){
    $('visitsIllustration').innerHTML=plan(mode);
    for(const b of modes)b.setAttribute('aria-pressed',String(b.dataset.view===mode));
    $('verdict4d').innerHTML=notes[mode];
  }
  let visit='A', frame=0, elapsed=0, since=0;
  function paint(){
    drawViews(camera,visit,.14+.86*(elapsed/5500));
  }
  function stop(){
    cancelAnimationFrame(frame);frame=0;
    $('motion').textContent=elapsed>=5500?'Replay views':elapsed?'Resume':'Play views';
  }
  function move(t){
    elapsed=Math.min(5500,Math.max(0,t-since));paint();
    if(elapsed<5500)frame=requestAnimationFrame(move);else stop();
  }
  function select(v){
    visit=v;elapsed=0;stop();
    for(const b of visits)b.setAttribute('aria-pressed',String(b.dataset.visit===v));
    camera.setAttribute('aria-label','Simulated visit '+v+'. Gate '+(v==='A'?'1 is open and gate 2 is blocked.':'1 is blocked and gate 2 is open.'));
    paint();
  }
  $('motion').onclick=()=>{
    if(frame){stop();return;}
    if(elapsed>=5500)elapsed=0;
    since=performance.now()-elapsed;
    $('motion').textContent='Pause';
    frame=requestAnimationFrame(move);
  };
  for(const b of modes)b.onclick=()=>{
    render(b.dataset.view);
    if(['A','B'].includes(b.dataset.view))select(b.dataset.view);
    if(b.dataset.view==='masked')select('B');
  };
  for(const b of visits)b.onclick=()=>{select(b.dataset.visit);render(visit);};
  $('tour').addEventListener('click',stop);
  render('A');select('A');
  function ready(){paint();drawViews($('pairFrames'),'A',.82);}
  ready();document.fonts.ready.then(ready);
})();
