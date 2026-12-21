// Illustrative geometry. Each camera approaches a single gate from its own side of the concourse.
(() => {
  'use strict';
  const ink='#242e31', muted='#576267', teal='#00695c', red='#a63724', amber='#8f5705';
  const data={
    A:['Open','Blocked'],B:['Blocked','Open'],pooled:['Open · A','Open · B'],
    swap:['Open','Open'], masked:['Unknown','Open'], network:['Gate 1','Gate 2']
  };
  function plan(mode='network'){
    const states=data[mode], plain=mode==='network', mixed=mode==='pooled', direct=mode==='swap';
    const color=mixed||mode==='masked'?amber:direct?teal:'#99a5a5';
    const alt=plain?'From the entrance to the platform, a 24 metre path through two gates or a 40 metre bypass.':
      'Gate 1 '+states[0]+'. Gate 2 '+states[1]+'. The bypass is 40 metres.';
    const tx=(x,y,s,size=25,c=ink,w=620)=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+c+'" font-weight="'+w+'">'+s+'</text>';
    const path=(d,c,w,dash='')=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'" stroke-linejoin="round" fill="none"/>';
    const via=direct||mixed||plain?'#778789':teal;
    let a='<svg role="img" aria-label="'+alt+'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 400" text-anchor="middle" font-family="Source Sans 3, Segoe UI, sans-serif">';
    // The entrance and platform are 24 m apart. Bypass legs are 8 m each.
    a+='<rect x="3" y="6" width="714" height="384" rx="8" fill="#f3f4f1"/>';
    a+=path('M24 265H94V87H626V265H696 M94 265H626','#c8cfcd',76);
    a+=path('M24 265H94V87H626V265H696 M94 265H626','#fff',69);
    for(let i=0;i<5;i++){
      a+=path('M'+(181+i*87)+' 138v76 M'+(205+i*87)+' 138v76','#e3e7e4',2);
    }
    a+=path('M94 265V87H626V265',via,via===teal?10:5);
    a+=path('M94 265H626',plain?ink:color,direct?10:6,direct||plain?'':'11 10');
    a+=path('M485 73l16 14-16 14 M81 169l13-16 13 16 M613 159l13 16 13-16',via,6);
    a+=tx(360,39,'Bypass · 40 m',26,via===teal?teal:muted);
    a+=tx(42,183,'8 m',22,muted)+tx(678,183,'8 m',22,muted);
    a+=tx(360,341,'Direct · 24 m',25,direct||mixed?color:ink);
    for(const [i,s] of states.entries()){
      const x=227+i*266;
      const c=s==='Blocked'?red:s==='Unknown'?amber:plain?ink:teal;
      a+='<rect x="'+(x-94)+'" y="138" width="188" height="80" fill="#f3f4f1"/>';
      if(!plain)a+=tx(x,165,'Gate '+(i+1),23,muted,500);
      a+=tx(x,plain?192:199,s,29,c,680);
      a+=path('M'+x+' 222v22 M'+x+' 286v22',ink,10);
      if(s==='Blocked')a+=path('M'+x+' 240v50',red,11)+path('M'+(x-11)+' 254l22 22m-22 0l22-22','white',10)+path('M'+(x-11)+' 254l22 22m-22 0l22-22',red,5);
      else if(s==='Unknown')a+='<circle cx="'+x+'" cy="265" r="20" fill="#f9e9c6"/>'+tx(x,276,'?',33,amber);
      else a+=path('M'+(x-9)+' 253l14 12-14 12',c,6);
    }
    for(const [x,k,name] of [[94,'E','Entrance'],[626,'P','Platform']]){
      a+='<circle cx="'+x+'" cy="265" r="26" fill="'+ink+'"/>'+tx(x,275,k,30,'white',700)+tx(x,361,name,26);
    }
    return a+'</svg>';
  }

  // Perspective projection on a 348 x 340 viewport. Distances are in metres.
  function camera(c,index,blocked,f){
    c.save();
    c.beginPath();c.rect(0,0,350,340);c.clip();
    const d=6.1-3.1*f, cx=.18*Math.sin(f*3.1+index*.8), h=1.48+.012*Math.sin(10*f);
    const pt=(x,y,z)=>[175+(x-cx)*263/(d+z),153+(h-y)*263/(d+z)];
    function poly(points,fill,line,width=.65){
      c.beginPath();
      for(const [i,q] of points.entries())c[i?'lineTo':'moveTo'](...pt(...q));
      c.closePath();c.fillStyle=fill;c.fill();
      if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke();}
    }
    const face=(x,y,X,Y,z,fill,line)=>poly([[x,y,z],[X,y,z],[X,Y,z],[x,Y,z]],fill,line);
    const floor=(x,z,X,Z,y,fill,line)=>poly([[x,y,z],[X,y,z],[X,y,Z],[x,y,Z]],fill,line);
    const side=(x,z,Z,y,Y,fill,line)=>poly([[x,y,z],[x,y,Z],[x,Y,Z],[x,Y,z]],fill,line);
    const block=(x,y,X,Y,z,t,front,edge,top)=>{
      side(x<cx?X:x,z,z+t,y,Y,edge);
      if(Y<h)floor(x,z,X,z+t,Y,top);
      if(y>h)floor(x,z,X,z+t,y,edge);
      face(x,y,X,Y,z,front);
    };
    const lettering=(x,y,z,str,size,color)=>{
      c.font='650 '+(size*263/(d+z))+'px "Source Sans 3", Arial, sans-serif';
      c.fillStyle=color;c.textAlign='center';c.fillText(str,...pt(x,y,z));
    };
    const near=-d+.25, accent=index?'#375671':'#18736d';
    face(-2.2,0,2.2,3.8,9,'#b7c8c9');
    for(let n=-2;n<=2;n++){
      face(n*.83-.39,.14,n*.83+.39,3.2,8.95,'#edf6f5');
      face(n*.83-.39,.14,n*.83+.39,1.08+Math.cos(n)*.32,8.9,'#b3c9c4');
    }
    floor(-2.2,near,2.2,9,0,'#caccc6');
    floor(-2.2,near,2.2,9,3.8,'#dfe5e3');
    for(let i=-3;i<=3;i++)floor(i*.7-.006,near,i*.7+.006,9,.001,'#a3aba9');
    for(let z=9;z>near;z-=.9)floor(-2.2,z,2.2,z+.012,.001,'#a3aba9');
    for(const k of [-1,1]){
      const x=k*2.2;
      side(x,near,9,0,3.8,k===1?'#bcc9c8':'#e9ede9');
      side(x,near,9,.06,.24,'#647577');
      side(x,near,9,1.57,1.65,accent);
      floor(k*.77,near,k*.84,9,.004,'#ebc461');
      for(let z=8;z>near;z-=2.2){
        const a=Math.max(near,z-1.72);
        floor(k*.68,a,k*.91,z,3.79,'#fffefa');
        if(z-1.5<near)continue;
        side(x,z-1.46,z-.23,.66,2.7,'#52676b');
        side(x,z-1.39,z-.3,.75,2.63,'#e1e6df');
        side(x,z-1.33,z-.36,1.22,2.23,index?'#b47a50':'#649994');
        for(let l=0;l<3;l++)side(x,z-1.24,z-.54,.87+l*.1,.9+l*.1,'#768785');
        block(k<0?-2.2:1.99,0,k<0?-1.99:2.2,3.8,z,.22,'#95a4a4','#748789','#ecedea');
      }
    }
    floor(-2.2,-.48,2.2,.9,.008,'#3544461d');
    for(const k of [-1,1]){
      const left=k<0?-2.2:1,right=k<0?-1:2.2;
      block(left,0,right,3.8,0,.4,'#a7b6b5','#697e80','#ced4cf');
      face(left,.24,right,2.64,-.02,'#dbe1de');
      face(left,1.57,right,1.65,-.03,accent);
      block(k*1.03-.07,0,k*1.03+.07,3.8,-.08,.24,'#46585d','#384a4b','#809292');
      block(k*.82-.117,0,k*.82+.117,1.19,-.18,.52,'#536369','#354449','#cedad7');
      face(k*.82-.068,.95,k*.82+.068,1.12,-.19,blocked?'#ff8b67':'#5affc2');
      face(k*.82-.022,2.94,k*.82+.022,3.8,-.03,'#405054');
    }
    block(-1.28,2.34,1.28,3.05,-.14,.18,'#21363e','#162831','#52646b');
    face(-1.24,2.38,-.63,3.01,-.15,accent);
    lettering(-.94,2.57,-.16,'0'+(index+1),.38,'white');
    lettering(.30,2.56,-.16,'Platform',.36,'white');
    if(blocked){
      floor(-.86,-.47,.84,.12,.02,'#3440422b');
      for(const y of [.37,.87]){
        block(-.85,y,.85,y+.22,-.215,.06,'#ba4429','#773623','#ea835c');
        for(let i=-.82;i<.67;i+=.29)poly([[i,y,-.224],[i+.14,y,-.224],[i+.265,y+.22,-.224],[i+.125,y+.22,-.224]],'#feebce');
      }
      face(-.44,.55,.44,.92,-.24,'#953324');lettering(0,.66,-.25,'STOP',.24,'#fff');
    }else{
      poly([[-.06,-.00,-1.74],[.06,0,-1.74],[.06,0,-1.18],[.23,0,-1.18],[0,0,-.8],[-.23,0,-1.18],[-.06,0,-1.18]],'#ffffff');
    }
    c.restore();
  }
  function drawViews(canvas,mode,f){
    const c=canvas.getContext('2d');
    c.setTransform(canvas.width/720,0,0,canvas.height/400,0,0);
    c.clearRect(0,0,720,400);
    for(let i=0;i<2;i++){
      const state=data[mode][i];
      c.save();c.translate(i*370,0);camera(c,i,state==='Blocked',Math.max(0,Math.min(1,f)));
      c.textAlign='center';c.fillStyle=state==='Blocked'?red:teal;
      c.font='650 27px "Source Sans 3", Arial, sans-serif';
      c.fillText('Gate '+(i+1)+' · '+state,175,379);c.restore();
    }
  }
  window.SceneViews={plan,drawViews};
})();
