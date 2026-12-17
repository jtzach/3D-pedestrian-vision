'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const load=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const records=load(process.argv[2]),ref=load(process.argv[3]),scenes=require('./scenes.json');
let count=0;
assert.deepEqual(Object.keys(records).sort(),scenes.map(s=>s.id).sort());
for(const scene of scenes){
  const k=scene.id,a=records[k],b=ref[k];
  for(const field of ['sets','expected','fixed','best','correct','certified','zero','one'])
    assert.deepEqual(a[field],b[field],k+' / '+field);
  assert(Math.abs(a.random-b.random)<1e-8);
  assert.equal(a.totals.falseCertificates,b.false_corner_certificates);
  count+=a.sets.length;
}
const selected=loadText('selected.js').split('const moveLessScenes = ')[1].trim().replace(/;$/,'');
function loadText(file){return fs.readFileSync(path.join(__dirname,file),'utf8')}
for(const scene of JSON.parse(selected))assert.deepEqual(scene,scenes.find(s=>s.id===scene.id));
assert.deepEqual(require('./measure.cjs').summarize(Object.values(records)),require('./results.json').all);
console.log('Verified '+count+' worlds, all tied optima, policy bounds and four browser examples.');
if(process.argv[4]&&process.argv[5]){
  const follow=load(process.argv[4]),other=load(process.argv[5]);
  assert.equal(Object.keys(follow).length,64);
  for(const [id,r] of Object.entries(follow))assert.deepEqual(r.sets,other[id],id);
  console.log('Verified all optimal sets in the follow-up.');
}
