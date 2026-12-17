'use strict';
const fs=require('node:fs'),path=require('node:path');
const M=require('./planner');
const layouts=[
  {id:'station',starts:[[0,5,16,5],[16,5,0,5]],caps:[4,6],extra:[4,6],
   walls:[
    '####...###...####',
    '#...............#',
    '#..###.....###..#',
    '#..###.###.###..#',
    '##.....###.....##',
    '.................',
    '##..##.....##..##',
    '#...##.###.##...#',
    '#......###......#',
    '#..###.....###..#',
    '####...###...####']},
  {id:'clinic',starts:[[0,5,16,5],[8,0,8,10]],caps:[5,5],extra:[6,5],
   walls:[
    '##...##...##...##',
    '.#...##...##...#.',
    '.................',
    '.###.##...##.###.',
    '.###.##..###.###.',
    '.................',
    '.###.###..##.###.',
    '.###.##...##.###.',
    '.................',
    '.#...##...##...#.',
    '##...##...##...##']},
  {id:'gallery',starts:[[0,2,16,8],[16,2,0,8]],caps:[5,5],extra:[2,2],
   walls:[
    '.....##...##.....',
    '..#...........#..',
    '....####.####....',
    '.##...........##.',
    '.##.##.###.##.##.',
    '....##.....##....',
    '.##.##.###.##.##.',
    '.##...........##.',
    '....####.####....',
    '..#...........#..',
    '.....##...##.....']},
  {id:'terminal',starts:[[0,8,16,2],[0,2,16,8]],caps:[6,6],extra:[3,3],
   walls:[
    '.####..###..####.',
    '.....#.....#.....',
    '.................',
    '.###.#.###.#.###.',
    '...#.#.....#.#...',
    '##.....###.....##',
    '...#.#.....#.#...',
    '.###.#.###.#.###.',
    '.................',
    '.....#.....#.....',
    '.####..###..####.']}
];
function make(i,seed,relocate=false) {
  let a=Math.imul(seed+7919*i,2654435761)>>>0;
  const rnd=()=>((a=Math.imul(1664525,a)+1013904223>>>0)/4294967296);
  const pick=arr=>arr[Math.floor(rnd()*arr.length)];
  const {id,starts,caps,extra,walls}=layouts[i], points=[],objs=[];
  const skip=starts.flatMap(([x,y,u,v])=>[x+17*y,u+17*v]);
  const free=(x,y)=>walls[y]?.[x]==='.'&&!skip.includes(x+17*y);
  for(let y=0;y<11;y++)for(let x=0;x<17;x++){
    if(!free(x,y)||x===0||x===16||y===0||y===10)continue;
    const offsets=[];
    for(const [u,v] of [[1,0],[0,1],[-1,0],[0,-1]])for(const t of [1,2]){
      if(!free(x+t*u,y+t*v))break;
      offsets.push([t*u,t*v]);
    }
    const traffic=i===0?(y===5?9:y===6||y===4?4:1):i===1?(y===5||x===8?6:1):i===2?(y===3||y===7||x===8?3:1):(x===6||x===10||y===2||y===8?3:1);
    points.push({x,y,offsets,score:-Math.log(1-rnd())/Math.sqrt(traffic)});
  }
  points.sort((a,b)=>a.score-b.score);
  const hidden=[];
  for(const p of points){
    if(objs.length<7&&p.offsets.length){
      objs.push([p.x,p.y,...pick(p.offsets)]);
    }else if(hidden.length<4)hidden.push([p.x,p.y]);
    if(hidden.length===4&&objs.length===7)break;
  }
  const agents=starts.map(([x,y,u,v],j)=>[x,y,u,v,Math.abs(x-u)+Math.abs(y-v)+extra[j]+pick([0,1,2]),caps[j]+pick([-1,0,1])]);
  const scene={id:id+'-'+seed,grid:walls,agents,hidden,objects:objs,budget:3};
  if(relocate){
    scene.id+='-R';
    const spare=points.filter(p=>!hidden.concat(objs).some(([x,y])=>p.x===x&&p.y===y));
    scene.alternates=hidden.map(([x,y])=>{
      // Park each hidden object in one of two nearby, mutually exclusive positions.
      const options=spare.filter(p=>Math.abs(p.x-x)+Math.abs(p.y-y)<=4);
      const b=pick((options.length?options:spare).slice(0,5));
      spare.splice(spare.indexOf(b),1);
      return [b.x,b.y];
    });
  }
  return scene;
}
function analyze(s,full=false) {
  const cases=Array.from({length:16},(_,world)=>M.solve(s,world,{all:full}));
  const opt=cases.map(x=>x.opt),T=M.policy(opt,4)();
  const levels=opt.map(t=>t[0]<0?-1:M.size(t[0]));
  const solvable=levels.filter(n=>n>0).length;
  return {id:s.id,solvable,expected:T.expected,best:T.best,levels:levels.join(''),options:new Set(opt.map(t=>t.join('.'))).size,
    tied:opt.filter(t=>t.length>1).length,zero:T.correct,one:Math.max(T.correct,...T.tests.map(t=>t.one)),hard:levels.filter(n=>n>=2).length,sets:opt,valid:cases.map(t=>t.valid)};
}
// Curated development pool. Eight seeds per template, paired with the same
// four test locations under a different model of hidden occupancy.
const seeds=[[5,9,23,125,144,335,351,4],[4,21,57,110,116,120,193,238],
             [62,98,32,70,121,175,241,296],[3,8,12,48,53,181,238,240]];
function suite(){
  return seeds.flatMap((list,i)=>list.flatMap(seed=>[make(i,seed),make(i,seed,true)]));
}
if(require.main===module)fs.writeFileSync(path.join(__dirname,'scenes.json'),JSON.stringify(suite(),null,1)+'\n');
module.exports={make,layouts,analyze,suite};
