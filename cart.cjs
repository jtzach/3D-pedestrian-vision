/* Deliberately constructed follow-up case. One extra fixed cart. */
const m=require('./measure'),D=require('./depth'),reading=require('./reading'),assert=require('node:assert/strict');
const s=JSON.parse(JSON.stringify(reading));
s.target[2]=64;s.boxes.table[2]=315;s.boxes.wing[3]=255;s.boxes.desk[1]=255;
s.boxes.cart=[470,300,500,335];s.patches=[{name:'cart',index:1,cut:325}];
const image=(b,c,table=160)=>D.render(s,b,c,96,64,{...D.heights,cart:85,table});
function difference(c,table=160){
 const a=image(0,c,table),b=image(1,c,table);return a.filter((v,i)=>v!==b[i]).length;
}
function test(){
 const pixels=[D.west,...D.cameras].map(c=>difference(c));
 console.log('Depth change [west, initial, shelf, wing, cabinet]',pixels,'lowered',difference(D.west,78));
 assert.deepEqual(pixels,[0,0,1250,0,0]);assert.equal(difference(D.west,78),20);
 for(const grid of [5,1]){
  const outcomes=m.solve({...s,grid}).worlds;
  for(const w of outcomes){
    console.log('grid',grid,'cart',w.bits,JSON.stringify([w.initial,w.one,w.optimal[0]]));
    assert.deepEqual([w.initial.guard.turns,w.one.guard.turns,w.optimal[0].guard.turns],[2,2+w.bits,2]);
    assert.ok([w.initial,w.one,w.optimal[0]].every(a=>a.guard.length===345));
    assert.deepEqual(w.optimal.map(a=>a.id),[w.bits?'0,-75':'0,45']);
  }
 }
 for(const w of m.solve({...s,step:1}).worlds){
   const feasible=w.valid.map(a=>a.d[1]);
   for(let d=-80;d<=80;d++)
    assert.equal(feasible.includes(d),d<=-72||(!w.bits&&d>=42&&d<=75));
   for(let d=-3;d<=3;d++)assert.ok(feasible.includes((w.bits?-75:45)+d));
 }
}
if(require.main===module)test();
module.exports=s;
