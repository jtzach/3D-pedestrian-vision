'use strict';
/* Cross-section sensing experiment. Cameras are hypothetical fixed sensors.
   No access, motion or learned perception model is assumed. */
const scenes=require('./scenes.json');
const fs=require('fs'),path=require('path');
const {rays,partition,score,experiment}=require('./sensor');
function run(reference,n,range) {
  const records=scenes.map(s=>{
    const {sets,travel}=reference[s.id];
    if(!travel)throw Error('Use the output of measure.cjs as input. The proxy needs the separate optimum sets.');
    // Choose the viewpoint without using the true joint solutions. Break
    // proxy-score ties by entropy and then row-major sensor order.
    const v=experiment(s,travel,n,range).decision;
    const proxy={x:v.x,y:v.y,bits:v.bits,certified:score(v.groups,sets).certified};
    return {...experiment(s,sets,n,range),proxy};
  });
  const sum=f=>records.reduce((a,t)=>a+f(t),0);
  return {rays:n,range,sensors:sum(t=>t.n),random:sum(t=>t.random),entropyRandomTie:sum(t=>t.entropyMean),entropyBestTie:sum(t=>t.entropy.certified),
    separateProxy:sum(t=>t.proxy.certified),proxyBetter:sum(t=>+(t.proxy.certified>t.entropy.certified)),
    proxyWorse:sum(t=>+(t.proxy.certified<t.entropy.certified)),
    decision:sum(t=>t.decision.certified),strict:sum(t=>+t.strict),unresolvedScenes:sum(t=>+t.ambiguous),
    examples:records.filter(t=>t.strict)};
}
if(require.main===module) {
  const reference=JSON.parse(fs.readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,''));
  const out=[[72,8],[36,8],[144,8],[72,4],[72,16]].map(([n,r])=>run(reference,n,r));
  for (const {examples,...summary} of out)console.log(summary,examples.map(t=>t.id));
  fs.writeFileSync(path.join(__dirname,'views.json'),JSON.stringify(out,null,1)+'\n');
}
module.exports={rays,partition,score,experiment,run};
