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
    } else if (['#step7','#routes','#more-scans'].includes(hash)){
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


// Derived from study/results.json. The scan IDs are sorted, not chronological.
(() => {
  const {twin,site}=window.SceneViews;
  const plot=document.getElementById('visitsIllustration');
  const modeButtons=Array.from(document.querySelectorAll('[data-view]'));
  const notes={
    both:'<strong>No.</strong> The cushions are together in each scan. Both rest on the floor in A and both rest on the chair in B.',
    pooled:'<strong>Misleading combination.</strong> Dropping the visit labels lets a floor observation from A appear beside a chair observation from B.',
    swap:'<strong>Yes, in this control.</strong> Switch the dates of the orange cushion’s two records. The same four facts now give a different answer.',
    masked:'<strong>Unknown.</strong> Hide one support label in B. Visit A still rules out the arrangement, but B no longer does.'
  };
  function render(mode){
    plot.innerHTML=twin(mode,true);
    for(const button of modeButtons)button.setAttribute('aria-pressed',String(button.dataset.view===mode));
    document.getElementById('verdict4d').innerHTML=notes[mode];
  }
  for(const button of modeButtons)button.addEventListener('click',()=>render(button.dataset.view));
  render('both');
  document.getElementById('bay').innerHTML=site();
  document.getElementById('diagramPair').innerHTML=twin('both',true);
  const matrix=[["0f2f2719", 0, 0], ["4acaebcc", 0, 1], ["4acaebce", 0, 0], ["50e7c0b1", 0, 1], ["531cfefe", 0, 1], ["754e884c", 0, -1], ["8eabc401", 1, 0], ["8eabc403", 1, 0]];
  const display=(col)=>matrix.map(row=>'<td title="'+row[0]+'"><span aria-label="'+
    (row[col]===1?'Recorded':row[col]===0?'No record':'Missing object annotation')+'">'+
    (row[col]===1?'●':row[col]===0?'–':'?')+'</span></td>').join('');
  document.getElementById('eightScans').innerHTML=
    '<table><caption>Scan IDs in alphabetical order</caption><thead><tr><th>Scan</th>'+
    matrix.map(row=>'<th scope="col" title="'+row[0]+'">'+row[0].slice(0,4)+'</th>').join('')+
    '</tr></thead><tbody><tr><th scope="row">Plant on table</th>'+display(1)+
    '</tr><tr><th scope="row">Cushion leaning</th>'+display(2)+
    '</tr></tbody></table><small>● Recorded &nbsp; – No record &nbsp; ? Object unannotated</small>';
})();
