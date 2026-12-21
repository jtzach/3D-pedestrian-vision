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
    const links={benchmarks:'experiment',routes:'results',method:'architecture',study:'armeni',station:'armeni',step7:'route-plan',protocol:'experiment',plans:'architecture'};
    const id=links[location.hash.slice(1)];
    if(typeof id==='string')document.getElementById(id)?.scrollIntoView();
    if(location.hash==='#plans')document.getElementById('plans').open=true;
    activeSection();
  }
  window.addEventListener('hashchange',followHash);
  window.addEventListener('scroll',activeSection,{passive:true});
  window.addEventListener('resize',activeSection);
  window.addEventListener('load',activeSection);
  followHash();
})();
