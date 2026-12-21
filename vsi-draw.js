(function(){
  'use strict';
  const ink='#272d2c',sub='#545958',green='#00695b',red='#aa3b21',blue='#355c73',muted='#cbd3d0',plum='#8c1515';
  const w=(x,y,t,size=25,c=ink,weight=600,anchor='middle')=>`<text x="${x}" y="${y}" fill="${c}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}">${t}</text>`;
  const rect=(x,y,b,h,c='#fff',r=6,stroke='none',sw=1.8)=>`<rect x="${x}" y="${y}" width="${b}" height="${h}" fill="${c}" rx="${r}" stroke="${stroke}" stroke-width="${sw}"/>`;
  const line=(d,c=ink,b=4,dash='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${b}" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="${dash}"/>`;
  const dot=(x,y,r,c=ink)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const svg=(a,desc)=>`<svg viewBox="0 0 720 400" xmlns="http://www.w3.org/2000/svg" font-family="Source Sans 3, Segoe UI, sans-serif" role="img" aria-label="${desc}">${a}</svg>`;
  const letters=['A','B','C','D'],opts=[['Back','Right','Right'],['Right','Right','Left'],['Left','Right','Right'],['Left','Right','Left']];
  const pin=(x,y,n,col=green,r=18)=>dot(x,y,r+3,'white')+dot(x,y,r,col)+w(x,y+8,n,23,'white',680);
  function photos(names=['start','chair','table'],highlight=-1){
    const labels={start:'Stool',plant:'Plant',chair:'Chair &amp; rug',table:'Dining table'};
    const stamps={start:'1:33',plant:'1:29',chair:'1:53',table:'3:14'};
    let s='';
    names.forEach((key,i)=>{
      const x=6+239*i,c=highlight===i?green:ink;
      s+=`<image href="vsi/${key}.jpg" x="${x}" y="16" width="228" height="304" preserveAspectRatio="xMidYMid slice"/>`
        +rect(x+7,274,74,38,'#20211fee',4)+w(x+44,301,stamps[key],22,'#fff')
        +w(x+114,365,labels[key],28,c,680);
      if(i===highlight)s+=line(`M${x} 324h228`,green,8);
    });
    return svg(s,'Three selected frames from the ARKitScenes video of the room.');
  }
  function sketch(n=3,choice='',skeleton=false){
    // Diagram of the published turn sequence. No measured coordinates.
    const mutedRoute='#98aaa6';
    let a=rect(10,9,699,377,'#fcfbf7',2,'#636d69',3)
      +line('M16 95V16H700V380H589 M14 183V380H475','#394742',5)
      +rect(122,104,449,147,'#eee4d8',1,'#d7c0a3')+rect(130,112,433,131,'none',1,'#d4b28e')
      +line('M290 125h130M290 232h130','#d7c0a3',2,'6 7')
      +rect(427,22,203,62,'#d4b789',20,'#967849')+w(528,61,'Dining table',25,ink,670)
      +w(223,145,'Rug',27)+rect(565,131,112,84,'#e1c49c',27,'#987850',3)
      +line('M581 143Q660 137 663 160V192Q662 204 646 204','#a68b66',4)
      +w(621,183,'Chair',24)
      +rect(560,274,48,48,'#384449')+rect(621,274,48,48,'#384449')+dot(584,298,14,'#869495')+dot(645,298,14,'#869495')
      +w(615,353,'Speakers',24)+dot(68,299,23,'#d5bb94')+dot(68,299,17,'#e8d6bd')+w(67,353,'Stool',25)
      +dot(300,299,18,'#789965')+dot(314,293,13,'#416c52')+dot(308,309,12,'#63865a')+w(309,353,'Plant',25);
    if(!skeleton){
      a+=line('M68 299H250V181H518V86',mutedRoute,4,'5 10')
       +line('M68 299H250M135 286l14 13-14 13',blue,8)+dot(68,299,9,blue);
      const seg=['M250 299V181M239 233l11-12 11 12','M250 181H518M384 170l12 11-12 11','M518 181V86M506 101l12-13 12 13'];
      const roots=[[250,299],[250,181],[518,181]];
      const error=choice==='A'||choice==='B'?0:choice==='C'?2:3;
      for(let j=0;j<3;j++){
        const reached=j<n;
        if(reached)a+=line(seg[j],green,8);
      }
      if(error!==3){
        const d={A:'M250 303H164M177 291l-13 12 13 12',B:'M250 299V364M239 351l11 13 11-13',C:'M518 181V268M507 255l11 13 11-13'};
        a+=line(d[choice],red,7,'9 5');
      }
      roots.forEach(([x,y],j)=>{a+=pin(x,y,j===error?(choice==='A'?'B':'R'):j<n?['L','R','L'][j]:'?',j===error?red:j<n?green:blue,17);});
    }
    return svg(a,'Schematic floor plan of the stool, plant, rug, wicker chair and table. '+(skeleton?'No route marked.':`Turns shown in order: ${opts[3].slice(0,n).join(', ')||'none'}.`)+(choice&&choice!=='D'?' The dashed branch shows the first wrong turn in '+choice+'.':''));
  }
  function options(mode=''){
    let a=w(210,47,'Plant',26,sub)+w(417,47,'Rug',26,sub)+w(605,47,'Chair',26,sub);
    opts.forEach((row,i)=>{
      const y=100+80*i,answer=mode==='solution'&&i===3;
      a+=rect(15,y-35,689,69,answer?'#daeee9':i%2?'#f4f4ef':'white',5)
        +pin(59,y,letters[i],answer?green:blue,20);
      row.forEach((t,j)=>{
        const high=mode==='compare'&&i>=2&&j===2;
        if(high)a+=rect(536,y-27,138,54,'#fae3cf',5);
        a+=w([210,417,605][j],y+10,t,31,answer?green:high?red:ink,answer||high?700:520);
      });
    });
    return svg(a,'Four possible turn sequences. '+opts.map((a,i)=>letters[i]+' '+a.join(', ')).join('. '));
  }
  function counts(filtered=false){
    const orig=[76,80,38],kept=[30,46,38];
    let a=w(12,40,filtered?'Filtered subset  /  full set':'Missing turns per question',30,ink,670,'start');
    orig.forEach((n,j)=>{
      const y=76+87*j,s=filtered?kept[j]:n;
      a+=w(13,y+33,['One','Two','Three or more'][j],25,ink,600,'start')+rect(200,y,4.7*n,43,'#e5e9e7',2)+rect(200,y,4.7*s,43,j===2?plum:green,2)+w(696,y+34,filtered?s+' / '+n:n,28,ink,680,'end');
    });
    a+=line('M12 333H704',muted,2)+w(12,380,filtered?'114 of the original 194 questions':'194 questions in 194 indoor videos',27,ink,610,'start');
    return svg(a,filtered?'30 one-turn, 46 two-turn and 38 longer questions retained.':'76 one-turn, 80 two-turn, 38 longer routes.');
  }
  function spatial(){
    let a=rect(9,11,694,377,'#f6f5f0',3)
      +rect(390,25,290,172,'#e3eeec',0)+rect(390,198,290,174,'#e8eef5',0)
      +line('M30 365V24H681V374H30V365 M390 25V73M390 142V197H474M562 197H681 M390 197V375',ink,6)
      +w(191,72,'Hallway',29)+w(553,68,'Bedroom',28)+w(535,343,'Bathroom',28)
      +line('M168 300V108H519V277',green,9)
      +line('M153 233l15-17 15 17M336 93l16 15-16 15M504 260l15 17 15-17',green,8)
      +pin(168,108,'?',blue,22)+pin(519,108,'?',blue,22)+dot(168,300,13,blue)+w(168,346,'Start',24)+dot(519,277,12,green);
    return svg(a,'Illustration of two missing turns on a route through three rooms.');
  }
  function clinical(){
    let a=rect(8,9,700,380,'#f8f8f4',5)+line('M34 344V37H682V344H610M511 344H34',ink,6)
      +w(161,96,'Start',25,blue)+dot(85,89,13,blue)
      +rect(280,37,106,210,'#ddd7c9',3,'#9b927e')+rect(294,51,78,43,'white',4)
      +w(333,190,'Bed',23)+rect(445,228,70,115,'#adc3cd',5,'#527080')+w(480,291,'Cart',22)
      +line('M85 89V289H414V141H561V345',green,8)+line('M547 329l14 16 14-16',green,8)
      +pin(85,289,'?',blue)+pin(414,141,'?',blue)+w(560,381,'Room 24',25);
    return svg(a,'Illustrative hospital route around a bed and a cart.');
  }
  window.VSI={ink,sub,green,red,blue,muted,plum,w,rect,line,dot,svg,pin,letters,opts,photos,sketch,options,counts,spatial,clinical};
})();
