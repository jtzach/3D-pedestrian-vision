// Explanatory vector illustrations. Quantitative panels use measured or worked examples.
function diagram(a,n=0,course=''){
 const ink='#133e38',leaf='#047960',mint='#a4ebc9',green='#4ad39e',blue='#475ac1',sky='#a9bbff',warm='#ffac70',rust='#a74717',white='#fffcf2',fog='#94b7ab',thin='#42645d';
 const high=n>=2,end=n>=4;
 let s='',heading='';
 const rec=(x,y,w,h,fill,stroke='none',r=6,extra='')=>s+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="2" '+extra+'/>';
 const txt=(x,y,str,col=white,size=18,anchor='middle',bold=590)=>s+='<text x="'+x+'" y="'+y+'" fill="'+col+'" font-size="'+size+'" text-anchor="'+anchor+'" font-weight="'+bold+'">'+esc(str)+'</text>';
 const line=(d,col=white,w=3,dash='')=>s+='<path d="'+d+'" stroke="'+col+'" fill="none" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="'+dash+'"/>';
 const fill=(d,col,op=1)=>s+='<path d="'+d+'" fill="'+col+'" opacity="'+op+'"/>';
 const dot=(x,y,r=6,col=white,border='none')=>s+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+col+'" stroke="'+border+'" stroke-width="2"/>';
 const tag=(x,y,w,name,bg=white,fg=ink)=>{rec(x-w/2,y-18,w,36,bg);txt(x,y+6,name,fg,17)};
 const marker=(x,y,t,c=warm)=>{dot(x,y,15,c);txt(x,y+6,t,ink,17)};
 const guided=(d,c=green)=>{line(d,c,5);if(high)line(d,white,1.8,'3 15')};
 const label=(title)=>heading=title;
 const table=(x,y,w,h,st='')=>{rec(x,y,w,h,'#d7dfd1','#96a598',4);if(st)txt(x+w/2,y+h/2+6,st,ink,16)};
 const pill=(x,y,name,w=134,col=mint)=>tag(x,y,w,name,col);
 const drawBox=(x,y,w,h,c)=>{
    fill('M'+x+' '+y+'l'+w+' '+(-w*.35)+' '+w+' '+w*.35+' '+(-w)+' '+w*.35+'Z',c);
    fill('M'+x+' '+y+'l'+w+' '+w*.35+'v'+h+'l-'+w+' -'+w*.35+'Z',c,.75);
    fill('M'+(x+w)+' '+(y+w*.35)+'l'+w+' -'+w*.35+'v'+h+'l-'+w+' '+w*.35+'Z',c,.45)
 };
 const cue=high?warm:mint;
 const one=(...names)=>names.includes(a);
 const brain=(x,y,k,q,col=mint)=>{dot(x,y,k,col);txt(x,y+6,q,ink,k<35?15:19)};
 const room=()=>{rec(29,31,582,310,white,'#c7d9cb',10);for(let x=69;x<600;x+=46)line('M'+x+' 33V339','#e9eee5',1);for(let y=74;y<330;y+=44)line('M32 '+y+'H609','#e9eee5',1)};
 const arrow=(x,y,dx,dy,c=warm)=>{const a=Math.atan2(dy,dx),e=x+dx,f=y+dy;line('M'+x+' '+y+'L'+e+' '+f,c,4);for(const h of [-.57,.57])line('M'+e+' '+f+'l'+(-13*Math.cos(a+h))+' '+(-13*Math.sin(a+h)),c,4)};
 if(one('rail','bandroute','window','events','railproof','bothbands','robust','order','orderB','sweep')&&course!=='respace'){
    const order=one('order','orderB','sweep'),r=rooms[order?3:5];
    const o=a==='robust'&&high?held(r,-82):r.options[order?(a==='order'||!high?0:3):(a==='rail'?3:a==='bandroute'?0:a==='robust'?3:4)];
    s+='<g transform="translate(0 42) scale(.412)">'+floor(r,o,-1,a==='bandroute').replace('<svg ','<svg width="1016" height="736" style="width:1016px;height:736px;max-height:none" ')+'</g>';
    if(order){
      label('INTERLOCKING CARTS');tag(529,110,184,'B   →   70 cm',high?mint:white);
      arrow(529,143,0,40);tag(529,220,184,'A   ↑   70 cm',end?mint:white);
      txt(528,294,high?'B opens the sweep':'Check both orders',white,17);
    }else{
      label('SIGNED SLIDE  /  CENTIMETRES');
      const pos=t=>182+1.52*t;
      line('M494 45V320',fog,2);
      for(let t=-90;t<=90;t+=10)dot(494,pos(t),3,white);
      const err=a==='robust'&&high?2:0;
      for(let [lo,hi] of r.intervals){rec(506,pos(lo),19,(hi-lo)*1.52,'#eaaf8a','none',1);if(hi-lo>=2*err)rec(506,pos(lo+err),19,(hi-lo-2*err)*1.52,mint,'none',1)}
      txt(537,56,err?'−88…−82':'−90…−80',mint,17,'start');txt(537,188,'0',fog,17,'start');
      txt(537,305,err?'Closed':'75…78',err?warm:mint,17,'start');
      if(one('events','railproof'))for(const t of r.critical)line('M470 '+pos(t)+'h10',warm,2);
      else arrow(445,pos(o.moves[0]?.dy||0),34,0,warm);
      txt(506,353,err?'±2 cm tolerance':'Dots every 10 cm',fog,15);
    }
 }else if(one('strip','points','split','box','hit','height','tape','band','fine','flat')){
   label('CLEARANCE  /  SCHEMATIC');
   const left=234,right=406;
   rec(44,37,552,302,white,'none',11);
   table(51,48,183,277);table(406,48,183,277);
   const full=a==='fine',b=a==='band',inset=b?9:full?2.3:0;
   rec(left+3,40,right-left-6,295,'#bdebd8','none',0);
   if(full||b){for(const x of [234,406])rec(x-inset,48,2*inset,277,warm,'none',0)}
   if(one('points','hit','height','box','tape','split')){
    for(let i=0;i<136;i++){let x=i%2?left-8-i%23:right+8+i%27,y=58+(i*29%252);dot(x,y,2.4,ink)}
    if(a!=='box'||!high){for(let i=0;i<25;i++)dot(right-3-(i*13)%22,171+(i*7)%29,3.8,rust)}
    if(a==='height')for(let j=0;j<3;j++){rec(62,95+j*60,128,40,j<=Math.min(2,n)?ink:'#b1c8b7');txt(126,121+j*60,[60,100,180][j]+' cm',j<=Math.min(2,n)?mint:ink)}
   }
   line('M320 299V82',leaf,4,'7 9');arrow(320,92,0,-28,leaf);
   line('M234 122H406M234 112v20M406 112v20',ink,2);tag(320,111,102,'72 cm',ink,mint);
   if(one('hit','points','tape')&&high){line('M234 201H383',rust,3);tag(308,222,127,'62.4 cm',warm)}
   if(a==='split'){line('M57 183H582',rust,4,'9 8');tag(320,184,190,high?'One hallway':'A boundary?',warm)}
   if(b||full)tag(320,228,149,b?'68 to 76':'71 to 73',b?warm:mint);
   tag(320,307,143,'70 cm path',leaf,white);
 }else if(one('grid','edges','classes','cubes')){
   label('THREE MAPPING RESOLUTIONS');
   for(let j=0;j<3;j++){
    const x=35+j*201,k=[2,4,8][j],w=81/k;
    for(let l=0;l<k;l++)for(let m=0;m<k;m++)drawBox(x+(l+m)*w,144+(m-l)*w*.36,w-.8,55,(j===Math.min(n,2)?warm:[mint,'#a4d5c6',sky][j]));
    txt(x+80,272,[8,4,1][j]+' cm',white,24);txt(x+80,304,['Coarse','Intermediate','Fine'][j],fog,17);
   }
 }else if(one('eye','side','crop','ray','cameras','smooth','curve','story','render','seal')){
   label('PLAN VIEW  /  CAMERA CENTRES');room();
   table(227,107,99,131,'Booth');table(411,111,114,50,'Shelf');table(469,224,94,88,'Desk');
   const touring=one('curve','smooth','story','cameras'),side=one('side','seal')||touring&&high;
   if(touring){
    const p='M101 192Q131 60 313 68Q430 69 387 234Q367 301 452 301';
    line(p,blue,4,a==='cameras'?'2 10':'');
   }
   if(!touring||!high){
     fill('M101 192L227 116V225Z',leaf,.17);line('M101 192L227 170',leaf,4);line('M227 170L411 136',rust,3,'7 7');
     dot(226,170,7,rust);
   }
   if(side){fill('M366 68L411 154L509 111Z',blue,.17);line('M366 68L411 136',blue,4)}
   if(a==='crop')line('M101 192l106 -146M101 192l85 107',rust,3,'7 5');
   marker(101,192,'A',mint);if(side||touring)marker(366,68,'B',sky);if(touring||a==='seal')marker(390,284,'C',warm);
   if(!touring)tag(171,300,high?222:186,a==='side'?'Clear sight line':a==='seal'?'Choose B or C':'Hidden surface',ink,mint);
 }else if(one('paths','trade','layout','backtrack','slide','shrink','edit','loss','propose','record','sweep')){
   label('EDITABLE PLAN  /  SCHEMATIC');room();table(62,194,109,91,'Booth');table(499,140,91,157,'Desk');
   const long=one('loss','trade','slide','sweep')||a==='edit'&&high;
   table(208,206,long?123:68,98,'Shelf');
   const up=a==='trade'&&end,down=one('slide','trade','sweep')&&!up;
   const cy=up?49:down?159:100;
   if(down||up)rec(353,100,60,45,'none',rust,3,'stroke-dasharray="6 4"');
   if(a==='sweep')rec(353,100,60,105,'#ffb58177','none',0);
   rec(353,cy,a==='shrink'&&high?40:60,45,warm,rust);
   line('M77 122H563',leaf,5,down||up?'':'8 5');dot(77,122,7,leaf);dot(563,122,7,leaf);
   const shape=down?'M315 182V240H452V306':'M315 182H452V306';
   if(!long)line('M315 182V306H452',blue,3,'7 8');
   if(long&&a==='loss')line('M315 182V206',rust,4);
   if(down){line('M315 182H452V306',rust,2,'5 7');guided('M315 182H342V306H452',blue)}
   else guided(shape,blue);
   dot(315,182,7,blue);dot(452,306,7,blue);
   if(a==='trade')tag(161,66,182,up?'75 cm up':'45 cm down',up?mint:warm);
   if(a==='backtrack'){dot(409,67,15,high?leaf:rust);txt(409,73,high?'✓':'×',white,20)}
 }else if(one('graph','nodes','sight','choose','pairgraph','fusiongraph','layers','prompt','fork','compare','abstain','quizcontrol','filter','textonly','priorities','budget','quiz','proof','seal')){
   const sets={
     graph:['Building','Room','Shelf','Chair','Booth','Camera A','Camera B'],
     sight:['Room','Cameras','Door','Booth','Side view','Blocked','Visible'],
     choose:['Question','Best edit?','Shelf','Chair','Cabinet','Observe','Commit'],
     nodes:['Room','Objects','Shelf','Table','Chair','Near','Beside'],
     prompt:['Request','Description','Desk','Window','Chair','Facing','Beside'],
     pairgraph:['Two scans','Evidence','Shape','Edges','Labels','Match','Check pose'],
     fusiongraph:['Two views','Combine','Image','Words','Depth','Rank','Verify'],
     layers:['Same space','Register','Points','Plan','Photo','Pose','Depth'],
     fork:['One input','Two rooms','Short','?','Long','45 cm ↓','75 cm ↑'],
     budget:['Trip','Two limits','Length','AND','Turns','Pass','Fail'],
     priorities:['Trip','Criteria','Time','Crowds','Turns','Observe','Ask'],
     quiz:['Question','Answer','A','B','C','Geometry?','Guess?'],
     textonly:['Question','No image','Words','Order','Priors','Prediction','Test'],
     quizcontrol:['Same prompt','Change','Object','Width','View','Same edit','New edit'],
     filter:['Test cases','Check cues','Text','Order','Image','Keep','Flag'],
     abstain:['Two chairs','Permission','A','?','B','Check ID','Defer'],
     proof:['65 commands','Compare','Zero','Up / down','Left / right','Minimum','Ties'],
     compare:['Observation','Same solver','No edit','New view','Fixed view','Verify','Defer']
   };
   const list=sets[a]||sets.nodes;label('ILLUSTRATIVE RELATIONS');
   line('M320 75V115M320 149V178H117V203M320 178V203M320 178H523V203M117 239V269L200 301M523 239V269L440 301',fog,2);
   if(high)line('M320 147V178H117V201M117 237V269L200 301',mint,4);
   if(end)line('M320 178H523V201M523 237V269L440 301',warm,4);
   [[320,59],[320,132],[117,220],[320,220],[523,220],[200,312],[440,312]].forEach(([x,y],i)=>tag(x,y,i<2?178:154,list[i],i===0?mint:i===4||i===6?warm:i===2||i===5?mint:white));
 }else if(one('scans','anchors','splitviews','twins','visits','masks','swap','permit','register','match','residual','partial','fusion','rotate')){
    label(one('partial','fusion','rotate')?'TWO SURFACE SAMPLES':'TWO OBSERVATIONS  /  SCHEMATIC');
    const changed=a==='swap'||a==='permit'||a==='residual';
    for(let i=0;i<2;i++){
      const left=i*314+22,offset=i&&a==='scans'?17:0;
      rec(left,66,280,250,'#204f49',thin);
      txt(left+140,51,i?'Visit B':'Visit A',white,18);
      line('M'+(left+27)+' 150V93H'+(left+248)+'V280H'+(left+27)+'V208',fog,3);
      if(a==='splitviews'&&i===0){pill(left+140,145,'By the shelf',159);tag(left+140,231,173,'Near a column');continue}
      for(let j=0;j<2;j++){
        const x=left+90+95*j+offset,y=150+72*j+(i&&j?17:0),swap=i&&changed&&high;
        const id=(swap?1-j:j),c=id?warm:mint;
        if(one('partial','fusion','rotate','masks')){
          for(let k=0;k<110;k++){
            const l=k%11,b=Math.floor(k/11);
            if(a!=='masks'&&i&&l>6&&!high)continue;
            dot(x-29+l*5.5,y-25+b*5,2.1,i&&l>6&&a!=='masks'?sky:c)
          }
          if(a==='rotate'&&i)arrow(x-47,y-22,0,38,white);
        }else{
          rec(x-30,y-25,60,53,c,'none',9);rec(x-26,y-25,52,10,ink,'none',4);
          txt(x,y+11,id?'B':'A',ink,22);
        }
      }
      if(one('anchors','register','residual','match','scans'))for(let [x,y] of [[27,93],[248,93],[248,280]])dot(x+left,y,7,sky,white);
    }
    if(a==='match'||a==='register')line('M144 148L393 148M244 221L470 238',white,2.2,'6 7');
    if(a==='permit')tag(320,335,217,'A may move',mint);
 }else if(one('bridges','broken','energy','parabola','drift','detour','alternate','walk')){
   if(a==='drift'){
     label('ANGULAR ERROR  /  EXAGGERATED');line('M62 275H570',white,3);line('M62 275L570 132',warm,4);
     line('M570 132V275',sky,4,'5 7');dot(62,275,9,mint);tag(306,308,100,'4 m',mint);tag(494,173,136,'≈ 7 cm',sky);
     txt(297,99,'4 m × sin(1°)',mint, 30);
   }else if(a==='parabola'||a==='energy'){
     label('TOY BRIDGE POTENTIALS');line('M74 63V302H580',fog,2);
     for(const [fn,c] of [[x=>(x-2)**2,sky],[x=>2*(x-5)**2,warm],[x=>(x-2)**2+2*(x-5)**2,mint]]){
       let p='';for(let i=0;i<=100;i++){let x=i*.06,y=fn(x);if(y<27)p+=(p?'L':'M')+(75+x*82)+' '+(302-y*8.6)}
       line(p,c,c===mint?5:3)
     }
     for(const t of [2,4,5])txt(75+82*t,332,t,white,18);
     dot(403,250,7,mint);line('M403 250V302',mint,2,'4 4');tag(461,117,131,'Min at 4',mint);
   }else if(one('bridges','broken')){
     label('SHARED BOUNDARY');line('M44 255Q115 65 302 133',mint,6);
     line('M302 '+(a==='broken'?'215':'133')+'Q485 308 582 81',warm,6);
     dot(302,133,10,mint);if(a==='broken'){dot(302,215,10,warm);line('M302 145V203',white,2,'4 4')}
     tag(153,277,134,'Section 1',mint);tag(480,277,134,'Section 2',warm);
   }else{
     const walk=a==='walk';label(walk?'OUTDOOR STUDY  /  DISTANCES':'ROUTE COMPARISON  /  SCHEMATIC');
     if(walk){
       for(const [i,t,v] of [[0,'Suggested',.85],[1,'Shortest retained',.91],[2,'Longest retained',1.15]]){
         txt(60,78+93*i,t,white,17,'start');rec(60,90+93*i,380*v,20,i?mint:warm);txt(60+380*v+15,107+93*i,v.toFixed(2)+' km',white,18,'start')
       }
     }else{
       const d='M48 124H124V74H210V124H290V74H370V124H456V74H589';
       guided(d,a==='detour'?warm:fog);dot(48,124,8,white);dot(589,74,8,white);
       txt(320,166,'10.40 m   /   10 turns',warm,20);
       guided('M48 260V189H589V210',a==='alternate'?mint:fog);
       dot(48,260,8,white);dot(589,210,8,white);
       txt(320,290,'10.70 m   /   2 turns',mint,20)
     }
   }
 }else{
    const rows={
       height:[['60 cm',1,3],['100 cm',2,3],['180 cm',3,3]],
       audit:[['No start route',36,109],['Detours',61,109],['Direct',12,109]],
       inventory:[['Matched keys',272,272],['Chair + door¹',127,272],['Two doors¹',11,272]],
       baseline:[['Start rule',3132,3456],['Remaining',324,3456]],
       temporal:[['Per visit AP',1,1],['Stable IDs',1,1],['Swapped IDs',0,1]],
       fscore:[['Both found',100,100],['Miss one',66.7,100],['Swap one',50,100]],
       splitmass:[['Chair A',.4938,1],['Chair B',.4938,1]],
       sharp:[['Chair A',.896,1],['Chair B',.0001,1]]
    }[a];
    if(!rows)throw Error('Missing diagram for '+a);
    label(a==='inventory'?'¹ HELD-OUT GROUPS ONLY':a==='baseline'?'3,456 CONSTRUCTED CASES':a==='audit'?'ORIGINAL POSES  /  TWO ROOMS':'CONTROLLED INPUTS');
    rows.forEach(([t,v,total],i)=>{
      const y=rows.length===2?121+i*100:88+i*91;
      txt(30,y+7,t,white,19,'start');rec(209,y-11,303,23,thin);if(v)rec(209,y-11,Math.max(3,303*v/total),23,i&&high?warm:mint);
      txt(605,y+7,a==='temporal'?v.toFixed(2):a==='fscore'?v+'%':v,white,21,'end')
    });
 }
 return '<svg class="diagram" viewBox="0 0 640 366" role="img" aria-label="'+esc(heading.toLowerCase())+'"><g>'+s+'</g><text x="26" y="17" font-size="12" font-weight="680" letter-spacing="2" fill="'+fog+'">'+esc(heading)+'</text></svg>';
}
