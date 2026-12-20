(function(){
  "use strict";
  // Independent browser search for this single-floor example. Score the
  // two branches before and after the last instruction, using the same map.
  function decode(side,greedy){
    const map=[
      [0,0,"start"],[3,0,"clock"],[3,3,"bench"],[3,-3,"bench"],
      [7,3,"gate"],[7,-3,"gate"],[10,3*side,"platform"]
    ];
    const links=[[0,1,1],[1,2,.65],[1,3,.95],[2,4,1],[3,5,1],[side===1?4:5,6,1]];
    const choices=["left","right","back","up","down"],turn=[1,-1,2,null,null];
    const headings=[[1,0],[0,1],[-1,0],[0,-1]],rows=[];
    const surviving={clock:0,bench:0,gate:0,platform:0};
    for(const a of choices.keys())for(const b of choices.keys()){
      let node=0,h=0,score=1;
      for(const [move,label] of [[-1,"clock"],[a,"bench"],[b,"gate"],[-1,"platform"]]){
        if(move>=0){
          if(turn[move]===null)break;
          h=(4+h+turn[move])%4;
        }
        const [dx,dy]=headings[h];
        const e=links.find(([i,j])=>i===node&&map[j][2]===label&&
          Math.sign(map[j][0]-map[i][0])===dx&&Math.sign(map[j][1]-map[i][1])===dy);
        if(!e)break;
        node=e[1];score*=e[2];surviving[label]++;
      }
      if(node>=4)rows.push({pair:[choices[a],choices[b]],score,valid:node===6,sign:Math.sign(map[node][1])});
    }
    const rank=rows.filter(v=>greedy||v.valid).sort((a,b)=>b.score-a.score);
    return {selected:rank[0],rows,total:choices.length**2,surviving};
  }
  // Both branches reach a gate. An unseen gate may be open or closed.
  function checkFrames(rows,lower,upper){
    const seen=v=>v.sign===1?upper:lower;
    const possible=rows.filter(v=>!seen(v)||v.valid);
    const confirmed=rows.filter(v=>seen(v)&&v.valid);
    const status=possible.length>1?"ambiguous":!possible.length?"unsupported":
      confirmed.length===0?"insufficient":"supported";
    return {status,possible,confirmed};
  }
  if(typeof module!=="undefined"){module.exports=decode;decode.checkFrames=checkFrames;return;}
  const $=id=>document.getElementById(id);
  const c=$("scene").getContext("2d"),reduce=window.matchMedia("(prefers-reduced-motion: reduce)");
  let greedy=false,side=1,raf;
  const visible={lower:true,upper:true};
  function audit(rows){
    for(const v of rows){
      const key=v.sign===1?"upper":"lower",btn=$(key);
      btn.setAttribute("aria-pressed",visible[key]);
      btn.classList.toggle("closed",visible[key]&&!v.valid);
      btn.querySelector("strong").textContent=visible[key]?(v.valid?"Open":"Closed"):"Hidden";
    }
    const {status,possible,confirmed}=checkFrames(rows,visible.lower,visible.upper);
    const title=document.createElement("b");
    const turns=v=>v.pair.join(" → ");
    let reason;
    if(status==="supported"){
      title.textContent="Only "+turns(confirmed[0])+" is supported.";
      reason="One frame shows a way through. The other rules out the rival route. Try hiding the closed gate.";
    }else if(status==="insufficient"){
      title.textContent="One possibility, no confirmed crossing.";
      reason="Only "+turns(possible[0])+" could work. The camera never shows whether that gate opens.";
    }else{
      title.textContent="Two possible turn sequences.";
      reason=confirmed.length?"We can verify "+turns(confirmed[0])+", but the unseen gate could also be open. The answer is no longer unique.":"Neither crossing is visible. The bench scores favour right → left, but they cannot tell us whether either gate opens.";
    }
    $("proof").replaceChildren(title,reason);
  }
  for(const key of Object.keys(visible))$(key).onclick=()=>{
    visible[key]=!visible[key];audit(decode(side,greedy).rows);
  };
  function show(animate=true){
    const {selected,rows,total,surviving}=decode(side,greedy);
    audit(rows);
    const {pair,valid,sign}=selected;
    $("a").textContent=pair[0];$("b").textContent=pair[1];
    $("greedy").setAttribute("aria-pressed",greedy);
    $("whole").setAttribute("aria-pressed",!greedy);
    const local=rows.find(v=>v.sign===-1);
    const result=valid?"Platform reached.":"Wrong gate.";
    const reason=!valid?"The stronger bench match (0.95) leads to a closed gate. Try checking the full route.":local.valid?"The stronger bench match (0.95) now leads to the platform. Both methods agree.":"Only the weaker bench match (0.65) leads through an open gate. The final clue fixes the first turn.";
    const lead=document.createElement("b");lead.textContent=result+" ";
    $("verdict").replaceChildren(lead,reason);
    $("pairs").replaceChildren();
    for(const v of rows){
      const tr=document.createElement("tr");
      for(const cell of [v.pair.join(" → "),v.score.toFixed(2),v.valid?"Open":"Closed"]){
        const td=document.createElement("td");td.textContent=cell;tr.append(td);
      }
      $("pairs").append(tr);
    }
    $("count").textContent="Five actions per blank give "+total+" pairs. "+surviving.bench+" fit the bench clue, "+surviving.gate+" reach a gate and only "+surviving.platform+" reaches the platform. Both turns stay uncertain until the last instruction.";
    cancelAnimationFrame(raf);
    const start=performance.now();
    function draw(now){
      const t=animate?Math.min(1,Math.max(0,(now-start)/4450)):1;
      window.drawStation(c,side,sign,valid,t);
      if(t<1)raf=requestAnimationFrame(draw);
    }
    draw(start);
  }
  $("swap").onclick=()=>{side*=-1;show(!reduce.matches);};
  $("greedy").onclick=()=>{greedy=true;show(!reduce.matches);};
  $("whole").onclick=()=>{greedy=false;show(!reduce.matches);};
  $("replay").onclick=()=>show(true);
  // Illustrate the four fixed Python gate_geometry.py test cases.
  const map=$("tourMap"),answer=$("tourResult");
  const firstText=answer.textContent,firstAlt=map.alt;
  function compareTours(sharedPath){
    $("samePoints").setAttribute("aria-pressed",!sharedPath);
    $("samePath").setAttribute("aria-pressed",sharedPath);
    map.alt=sharedPath?"The same camera path sees the upper gate open in tour C and the lower gate open in tour D. The turns change from left then right to right then left.":firstAlt;
    map.src=sharedPath?"gate-pixels.svg?v=en2":"gate-poses.svg?v=en2";
    answer.textContent=sharedPath?"In C and D both clips use the same camera positions. Now the image coordinates tell us which gate is open. The first turn still reverses.":firstText;
  }
  $("samePoints").onclick=()=>compareTours(false);
  $("samePath").onclick=()=>compareTours(true);
  const clip=document.querySelector("video");
  const stamps=document.querySelectorAll(".stamps button");
  stamps.forEach(btn=>btn.addEventListener("click",()=>{
    clip.pause();
    clip.currentTime=Number(btn.dataset.time);
  }));
  clip.addEventListener("timeupdate",()=>{
    stamps.forEach(btn=>btn.setAttribute("aria-pressed",Math.abs(clip.currentTime-Number(btn.dataset.time))<.8));
  });
  show(!reduce.matches);
})();
