// One audio clock drives the transcript, the live experiments and the viewport.
// The room solver and camera renderer are the same ones used for manual exploration.
(() => {
  'use strict';
  const cues=window.moveLessCues;
  if (!cues?.length || typeof plan!=='function') return;
  const $=s=>document.querySelector(s), button=$('#tour'), guide=$('#guide'),
    voice=$('#voiceTrack'), play=$('#playTour'), seek=$('#seekTour'),
    picker=$('#chapters'), captions=$('#spoken'), mute=$('#muteTour'),
    cc=$('#ccTour'), speed=$('#rate'), message=$('#tourMessage');
  const end=Number(seek.max), chapters=cues.filter(c=>c.chapter);
  const details=[...document.querySelectorAll('main details')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const preview=location.protocol==='file:' && new URLSearchParams(location.search).get('preview')==='1';
  const clamp=t=>Math.max(0,Math.min(end,t));
  const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  const at=(list,t)=>list.findLastIndex(c=>c.at<=t+.0001);
  let cue=-1, chapter=-1, snapshot=null, frame=0, seekPending=null;

  // Specify every field, including hidden ones. Seeking backwards and jumping to
  // a chapter must yield the same experiment as playing through from the start.
  function showScene(scene) {
    const up=['up','watch','shortUp'].includes(scene);
    const down=['down','shortDown','slack','strict','close'].includes(scene);
    const proposal=['question','observe','compare','choose','evidence','edge43','edge50','physical','visit'].includes(scene);
    const later=proposal||['narrow','broad','wide','wideBroad'].includes(scene);
    const config={
      move:up?2:down?1:0,shelf:+!['shortUp','shortDown','close'].includes(scene),
      wing:0,slack:+(scene==='slack'),view:scene==='side'?1:scene==='low'||later?2:0,
      profile:proposal||['broad','wideBroad'].includes(scene)?70:50
    };
    const widths=scene==='clearance',wide=proposal||['wide','wideBroad'].includes(scene);
    const redraw=['move','shelf','wing','slack'].some(k=>state[k]!==config[k]) || $('#widths').checked!==widths;
    const camera=state.view!==config.view;
    const test=state.profile!==config.profile || $('#wider').checked!==wide;
    Object.assign(state,config);
    $('#widths').checked=widths;
    $('#wider').checked=wide;
    if (redraw) plan();
    if (camera) comparison();
    if (test) persona();
    document.body.dataset.scene=scene;
    details[0].open=scene==='evidence';
    details.slice(1).forEach(d=>d.open=false);
    const angle=scene==='edge50'||scene==='physical'?50:43;
    if (+$('#fieldAngle').value!==angle||$('#strictConfidence').checked) {
      $('#fieldAngle').value=angle;$('#strictConfidence').checked=false;renderMasks();
    }
  }

  // Frame the active figure above the controls, with a tighter crop on phones.
  function follow(instant=false) {
    const scene=document.body.dataset.scene;
    if (!scene) return;
    const free=guide.hidden ? innerHeight : guide.getBoundingClientRect().top-10;
    document.body.style.setProperty('--tour-height',Math.max(0,innerHeight-free)+'px');
    const compact=innerWidth<=850;
    const range=(from,to=from)=>{
      const start=$(from).getBoundingClientRect().top+scrollY;
      const bottom=$(to).getBoundingClientRect().bottom+scrollY;
      return {start,bottom,size:bottom-start};
    };
    const center=({start,bottom})=>(start+bottom-free)/2;
    const fits=r=>r.size+24<=free;
    let dest;
    if (['door','side','low'].includes(scene)) {
      const all=range('#vision .eyebrow','.scale');
      const subset=range('#vision .eye','.triple');
      dest=center(fits(all)?all:fits(subset)?subset:range('.triple'));
    } else if (['narrow','broad','wide','wideBroad'].includes(scene)) {
      const test=range('.persona'),withImages=range('.triple','.persona');
      dest=center(fits(withImages)?withImages:fits(test)?test:range('.persona .eye','#ranking'));
    } else if (['question','observe','compare','choose'].includes(scene)) {
      const all=range('#visit .eyebrow','.plan'),withVisit=range('#visit .eyebrow','.goal');
      const part={question:'#visit h2',observe:'.plan article:first-child',compare:'.plan article:nth-child(2)',choose:'.plan article:last-child'};
      dest=center(fits(withVisit)?withVisit:fits(all)?all:scene==='question'?range('#visit h2','.aim'):range(part[scene]));
    } else if (scene==='evidence') {
      const test=range('#visit details summary','#visit details p');
      dest=test.start-Math.max(18,(free-test.size)*.30);
    } else if (scene==='edge43'||scene==='edge50') {
      const field=range('#field h2','.fieldNote'),panel=range('#maskPanel');
      dest=fits(field)?center(field):fits(panel)?center(panel):Math.min(center(range('.maskResult')),range('.maskMetric').start-12);
    } else if (scene==='physical') {
      const checks=range('#physical');
      dest=center(fits(checks)?checks:range('#physical article'));
    } else if (scene==='visit') {
      dest=center(range('.goal'));
    } else {
      const room=range('.stage');
      const map=range('.visual');
      const summary=range('.visual','.travel');
      if (scene==='welcome') {
        dest=Math.max(0,range('#map').bottom-free+8);
      } else if (compact && (scene==='slack'||scene==='strict')) {
        dest=center(range('.explain'));
      } else if (fits(room)) {
        dest=center(room);
      } else if (fits(summary)) {
        dest=center(summary);
      } else {
        dest=center(fits(map)?map:range('#map'));
      }
    }
    dest=Math.max(0,Math.min(dest,document.documentElement.scrollHeight-innerHeight));
    const cut=instant||preview||reduced.matches||Math.abs(dest-scrollY)>innerHeight*1.65;
    if (cut || Math.abs(dest-scrollY)>20) window.scrollTo({top:dest,behavior:cut?'instant':'smooth'});
  }
  if (preview) {
    window.moveLessPreview=seconds=>{
      showScene(cues[at(cues,clamp(seconds))].scene);
      follow(true);
    };
    return;
  }
  const icons={
    play:'<path d="M7 4.5 20 12 7 19.5Z"/>',
    pause:'<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
    again:'<g fill="none" stroke-width="2.2"><path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/></g>',
    sound:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8M19 5q6 7 0 14"/>',
    muted:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 9l6 6M22 9l-6 6"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>'
  };
  const skip=forward=>'<g'+(forward?' transform="translate(24 0) scale(-1 1)"':'')+'><path d="M9 2 5 5l4 3M5 5h8a8.6 8.6 0 1 1-9 7"/></g><text x="12.2" y="16.5" text-anchor="middle" stroke="none" fill="currentColor" font-size="9" font-weight="700">10</text>';
  function icon(b,path,title) {
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>';
    if (title) {b.title=title;b.setAttribute('aria-label',title)}
  }
  icon($('#back10'),skip(false));icon($('#next10'),skip(true));icon($('#exitTour'),icons.close);
  function playIcon() {
    if (voice.ended || voice.currentTime>=end) icon(play,icons.again,'Replay tour');
    else if (voice.paused) icon(play,icons.play,'Play');
    else icon(play,icons.pause,'Pause');
  }
  const volume=()=>icon(mute,voice.muted?icons.muted:icons.sound,voice.muted?'Unmute':'Mute');
  volume();playIcon();
  chapters.forEach((c,i)=>picker.add(new Option(clock(c.at)+'  '+c.chapter,i)));
  function render(time,force=false,jump=false) {
    if (guide.hidden) return;
    const t=clamp(time),idx=at(cues,t),ch=at(chapters,t);
    if (ch!==chapter) {
      chapter=ch;picker.selectedIndex=ch;
      $('#chapterTitle').textContent=(ch+1)+'. '+chapters[ch].chapter;
    }
    if (idx!==cue||force) {
      const changed=force || cues[idx].scene!==cues[cue]?.scene;
      cue=idx;
      captions.textContent=cues[cue].text;
      if (changed) {
        showScene(cues[cue].scene);
        follow(jump);
      }
    }
    const output=clock(t);
    if ($('#elapsed').textContent!==output||force) {
      $('#elapsed').textContent=output;
      seek.setAttribute('aria-valuetext',output+' of 5:00');
    }
    seek.value=Math.floor(t);
    seek.style.setProperty('--played',(100*t/end)+'%');
  }
  function tick() {
    cancelAnimationFrame(frame);
    if (guide.hidden||voice.paused||voice.ended) return;
    if (!voice.seeking) render(voice.currentTime);
    frame=requestAnimationFrame(tick);
  }
  function go(seconds) {
    const t=clamp(seconds);
    if (!voice.readyState) seekPending=t;
    else voice.currentTime=t;
    render(t,true,true);
    playIcon();
  }
  function problem() {
    if (guide.hidden) return;
    message.textContent='Audio could not start. Press Play to retry, or use the timeline to read along.';
    message.hidden=false;
    playIcon();
  }
  function toggle() {
    if (guide.hidden) {
      snapshot={values:{...state},widths:$('#widths').checked,wide:$('#wider').checked,
        angle:$('#fieldAngle').value,strict:$('#strictConfidence').checked,open:details.map(el=>el.open)};
      guide.hidden=false;
      button.setAttribute('aria-expanded','true');
      play.focus({preventScroll:true});
    } else if (!voice.paused) {
      voice.pause();
      return;
    }
    if (voice.ended || voice.currentTime>=end) go(0);
    if (voice.error) voice.load();
    message.hidden=true;
    const start=voice.play();
    render(seekPending??voice.currentTime,true);
    start.catch(e=>{if(e.name!=='AbortError') problem()});
  }
  function stop() {
    voice.pause();guide.hidden=true;
    if (voice.readyState) voice.currentTime=0;
    cue=chapter=-1;seekPending=null;
    button.setAttribute('aria-expanded','false');
    delete document.body.dataset.scene;
    document.body.style.removeProperty('--tour-height');
    Object.assign(state,snapshot.values);
    $('#widths').checked=snapshot.widths;$('#wider').checked=snapshot.wide;
    $('#fieldAngle').value=snapshot.angle;$('#strictConfidence').checked=snapshot.strict;renderMasks();
    details.forEach((el,i)=>el.open=snapshot.open[i]);
    plan();comparison();persona();playIcon();
    button.focus({preventScroll:true});
  }
  button.onclick=play.onclick=toggle;
  $('#exitTour').onclick=stop;
  $('#back10').onclick=()=>go((seekPending??voice.currentTime)-10);
  $('#next10').onclick=()=>go((seekPending??voice.currentTime)+10);
  seek.oninput=()=>go(+seek.value);
  picker.onchange=()=>go(chapters[picker.selectedIndex].at);
  speed.onchange=()=>{voice.playbackRate=+speed.value;$('#rateLabel').textContent=speed.selectedOptions[0].text};
  mute.onclick=()=>{voice.muted=!voice.muted};
  cc.onclick=()=>{
    captions.hidden=!captions.hidden;
    cc.setAttribute('aria-pressed',String(!captions.hidden));
    follow(true);
  };
  voice.onvolumechange=volume;
  voice.onloadedmetadata=()=>{
    if (seekPending!==null) {voice.currentTime=seekPending;seekPending=null}
  };
  voice.onplay=playIcon;
  voice.onplaying=()=>{message.hidden=true;playIcon();tick()};
  voice.onpause=()=>{cancelAnimationFrame(frame);playIcon()};
  voice.onended=()=>{render(end);playIcon()};
  voice.onerror=problem;
  voice.onseeked=()=>{if(!voice.seeking) render(voice.currentTime);playIcon()};
  // A visitor can take over any example. Resuming restores the narrated scene.
  function explore(e) {
    if (!guide.hidden&&!guide.contains(e.target)&&!button.contains(e.target)) voice.pause();
  }
  document.addEventListener('click',e=>{if(e.target.closest('button,input,summary,a,label'))explore(e)},true);
  document.addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>3)explore(e)},{passive:true});
  document.addEventListener('touchmove',explore,{passive:true});
  document.addEventListener('keydown',e=>{
    if (guide.hidden||e.altKey||e.ctrlKey||e.metaKey) return;
    if (e.key==='Escape') {e.preventDefault();stop();return}
    if (e.target.closest('input,select,button,a,summary')) return;
    if (e.code==='Space') {e.preventDefault();toggle()}
    if (e.key==='ArrowRight'||e.key==='ArrowLeft') {
      e.preventDefault();go(voice.currentTime+(e.key==='ArrowRight'?10:-10));
    }
  });
  window.addEventListener('resize',()=>{if(!guide.hidden&&!voice.paused)follow(true)});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)voice.pause()});
  button.hidden=false;
})();
