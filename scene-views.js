// Schematic geometry. Only the support relations come from 3DSSG.
(() => {
  const ink='#2e2d29', sub='#57595b', red='#8c1515', teal='#00695e';
  const text=(x,y,s,size=23,weight=550,color=ink,anchor='middle')=>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" font-weight="${weight}" font-size="${size}" fill="${color}">${s}</text>`;
  const frame=(body,desc,height=400)=>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 ${height}" role="img" aria-label="${desc}" font-family="Source Sans 3, Segoe UI, sans-serif">${body}</svg>`;
  const cushion=(id,x,y,angle,floor)=>{
    const [main,light,dark]=id===7?['#107977','#52aaa0','#08534f']:['#b7492e','#eb9465','#8c3424'];
    return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(1 ${floor?.64:1})">
      <ellipse cx="0" cy="33" rx="43" ry="12" fill="#402c1f" opacity=".19"/>
      <path d="M-43-32 Q-39-39 -29-35 Q0-42 29-34 Q43-39 42-29 Q49 0 41 23 Q46 39 34 35 Q2 41-31 34 Q-46 39-41 25 Q-50 2-43-32Z" fill="${dark}"/>
      <path d="M-41-33 Q-36-38-30-34 Q-2-41 29-34 Q43-38 40-28 Q47-6 39 22 Q42 31 33 30 Q4 36-32 30 Q-43 33-39 20 Q-49-2-41-33Z" fill="${main}"/>
      <path d="M-38-30L-30-32Q-1-38 28-32L37-33M-39-26Q-43-3-39 13" fill="none" stroke="${light}" stroke-width="2.5"/>
      <path d="M-33-30L-24-20M33 26L26 19M34-30L24-22M-34 25L-25 16" stroke="${dark}" stroke-width="2" opacity=".45"/>
      <path d="M-24-3L-2-22L21-3L-2 17ZM-17-3L-2-16L14-3L-2 10Z" fill="none" stroke="#fff" stroke-width="1.5" opacity=".38"/>
      <circle cx="-2" cy="-3" r="3.1" fill="${dark}"/>
    </g>`;
  };
  function room(state){
    const floor=state==='floor', mask=state==='masked', mixed=state==='pooled', reverse=state==='reverse';
    return `<rect width="336" height="245" rx="7" fill="#f1ede5"/>
      <path d="M0 0H120L24 171H0ZM135 0H206L110 171H39Z" fill="#fffdf5" opacity=".66"/>
      <path d="M0 163H336V245H0Z" fill="#e1cfb8"/>
      <path d="M0 154H336V165H0Z" fill="#f8f6ec"/><path d="M0 165H336M0 180H336M0 206H336M0 238H336M80 165L25 245M141 165L122 245M205 165L223 245M268 165L320 245" fill="none" stroke="#c5a889" stroke-width="1" opacity=".67"/>
      <path d="M0 165H28L0 202ZM41 165H115L53 245H0V218Z" fill="#fff5da" opacity=".48"/>
      <ellipse cx="186" cy="182" rx="133" ry="22" fill="#68533a" opacity=".19"/>
      <g fill="#795034"><path d="M88 121l12-2-4 60H85ZM238 122l11-2 2 58h-10Z"/>
      <path d="M76 137h17l-13 59H68ZM243 137h17l9 59h-12Z"/></g>
      <path d="M79 88L78 45Q79 24 96 24Q164 17 241 24Q258 25 258 45L253 120L82 121Z" fill="#556570"/>
      <path d="M88 91L87 41Q87 26 104 26Q166 22 230 26Q249 26 249 42L246 108L92 108Z" fill="#93a6af"/>
      <path d="M92 101L88 43Q87 26 105 27H235" fill="none" stroke="#c6d1d1" stroke-width="3"/>
      <path d="M91 96L246 96L257 138H79Z" fill="#596b76"/>
      <path d="M84 101Q162 95 252 101L259 131L75 130Z" fill="#a2b5bc"/>
      <rect x="74" y="126" width="188" height="25" rx="8" fill="#7e919d"/>
      <path d="M81 128H256" stroke="#bcc8cb" stroke-width="2"/>
      <path d="M76 150H261V160H76Z" fill="#785239"/>
      <path d="M62 90L72 74H92L89 142L69 151L61 141Z M242 75H263L274 90L268 142L248 151L244 133Z" fill="#526876"/>
      <rect x="61" y="88" width="26" height="68" rx="7" fill="#829aa7"/><rect x="247" y="88" width="26" height="68" rx="7" fill="#829aa7"/>
      <path d="M62 90L71 73H91L87 90ZM243 73H263L272 90H247Z" fill="#b9c9cc"/>
      ${floor||mixed?cushion(7,104,200,-10,true):cushion(7,126,78,-9,false)}
      ${floor||reverse?cushion(8,213,208,9,true):mask?'':cushion(8,207,80,10,false)}
      ${mask?`<path fill="#f7f6f1" opacity=".97" d="M163 13H319V231H163Z"/><rect x="163" y="13" width="156" height="218" fill="none" stroke="#aea58e" stroke-width="2" stroke-dasharray="6 5"/>${text(241,114,'Support',21,600,sub)}${text(241,138,'hidden',21,600,sub)}`:''}`;
  }
  const twin=(mode='both',hero=false)=>{
    const pooled=mode==='pooled', partial=mode==='masked';
    let body='';
    if(pooled){
      body=`<g transform="translate(192 47)">${room('pooled')}</g>`+text(360,30,'Pooled observations',27,650,red)+text(360,327,'An unsupported combination',24,620,red);
    }else{
      const dimA=mode==='second', dimB=mode==='first';
      const view=(x,label,state,note,dim)=>`<g transform="translate(${x} 47)" opacity="${dim?.33:1}">${text(168,-17,label,27,660)}${room(state)}${text(168,280,note,24,600,state==='masked'?red:teal)}</g>`;
      body=mode==='swap'
        ?view(10,'Control A','pooled','One on each',false)+view(374,'Control B','reverse','One on each',false)
        :view(10,'Visit A','floor','Both on the floor',dimA)+view(374,'Visit B',partial?'masked':'chair',partial?'One support hidden':'Both on the chair',dimB);
    }
    if(!hero)body+=text(360,380,pooled?'Illustrative error after dropping visit labels':'Schematic from 3RScan and 3DSSG annotations',20,460,sub);
    return frame(body,mode==='swap'?'A controlled exchange of the orange cushion records creates a mixed pair on both visits.':pooled?'A pooled view combines one floor observation and one chair observation.':'Two schematic visits. Both cushions lie on the floor in A. '+(partial?'One support in B is hidden.':'Both lie on a chair in B.'),hero?343:400);
  };
  function ledger(kind){
    const positive=kind==='yes', masked=kind==='unknown'||kind==='uncertain';
    let a=text(24,49,positive?'Both cushions on the chair?':'One on each surface?',32,660,ink,'start');
    const rows=[['Visit','Cushion 7','Cushion 8','Match'],['A','Floor','Floor','No'],['B','Chair',masked?'?':'Chair',masked?'?':positive?'Yes':'No']];
    for(const [j,row] of rows.entries()){
      const y=114+j*75;
      a+=`<path d="M24 ${y+21}H696" stroke="#bdbbb5" stroke-width="1.4"/>`;
      row.forEach((v,i)=>{a+=text([80,265,454,630][i],y,v,j?28:25,j===0||i===3?650:510,i===3&&j?(v==='Yes'?teal:v==='?'?'#8b5924':red):ink);});
    }
    a+=text(360,353,masked?'Unknown  ·  check visit B':positive?'Yes  ·  visit B':'No  ·  both visits rule it out',29,680,masked?'#805525':positive?teal:red);
    return frame(a,'Two visits, one row per scan. '+(masked?'Insufficient evidence.':positive?'Visit B supports both.':'Neither matches.'));
  }
  function site(){
    const view=(x,second)=>{
      let a=`<g transform="translate(${x} 52)"><rect width="335" height="236" fill="#eeeae1" rx="6"/><path d="M0 174H335V236H0Z" fill="#d9d4c9"/>
      <path d="M25 42V185M137 42V185M25 50H137M25 165H137" stroke="#445a67" stroke-width="9"/>
      ${second?'<path d="M25 79H137M25 108H137M25 136H137" stroke="#546f7d" stroke-width="7"/>':'<path d="M25 79H137M25 108H137M25 136H137" stroke="#9e9d8c" stroke-dasharray="6 7" stroke-width="3"/>'}
      <path d="M178 218H313L292 175H184Z" stroke="#b87b20" fill="none" stroke-width="3" stroke-dasharray="8 4"/>
      ${second?'':'<path d="M187 103H204V181H302" stroke="#54616a" fill="none" stroke-width="7"/><rect x="209" y="124" width="80" height="53" fill="#af5632"/><path d="M246 124V177" stroke="#e9b38c" stroke-width="11"/><circle cx="220" cy="193" r="10" fill="#343a3e"/><circle cx="285" cy="193" r="10" fill="#343a3e"/>'}
      ${text(167,-19,second?'Visit B':'Visit A',27,650)}${text(167,276,second?'Complete, cart gone':'Incomplete, cart present',24,560)}</g>`;
      return a;
    };
    return frame(view(10,false)+view(375,true)+text(360,380,'Illustrative construction sequence',21,500,sub),'The cart is present before the shelving is complete and gone in the later visit.');
  }
  window.SceneViews={twin,ledger,site};
})();
