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
  window.VSI={letters,opts,photos,options};
})();
