(() => {
  const menu = document.querySelector('.menu');
  const links = Array.from(document.querySelectorAll('#sections a'));
  const sections = links.map(a => document.querySelector(a.hash));
  function activeSection() {
    const nearEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
    const index = nearEnd ? links.length - 1 : Math.max(0,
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
    } else if (hash==='#step7'){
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
