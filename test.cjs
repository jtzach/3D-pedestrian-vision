// Run with node test.cjs. Tests model outputs and drawing inputs, not pixels.
'use strict';
const assert = require('node:assert/strict');
global.window = {};
for (const name of ['engine', 'phantom', 'terminal', 'transit', 'streets']) {
  require('./' + name + '.js');
}
const {demos} = window;
assert.deepEqual([...demos.keys()].sort((a,b) => a-b), [1,2,3,4,5,6,7,8,9,10]);

let depth = 0, frames = 0;
const draw = (...args) => {
  for (const x of args) if (typeof x === 'number') assert.ok(Number.isFinite(x));
};
const canvas = new Proxy({
  measureText: text => ({width: String(text).length * 10}),
  save() { depth++; },
  restore() { assert.ok(--depth >= 0, 'Unmatched canvas restore'); }
}, {get: (target, key) => target[key] ?? draw});

function build(id, changes = {}) {
  const {controls, build} = demos.get(id);
  const defaults = Object.fromEntries(controls.map(([k,,,index,,value]) => [k, value ?? index]));
  const render = build({...defaults, ...changes});
  return t => {
    const result = render(canvas, t);
    frames++;
    assert.equal(depth, 0, 'Unbalanced canvas in lab ' + id);
    assert.equal(result.metrics.length, 3);
    assert.ok(result.time && result.note);
    assert.doesNotMatch(JSON.stringify(result), /NaN|Infinity|undefined|null/);
    return result;
  };
}
const values = (id, changes, t = 1) => build(id, changes)(t).metrics.map(([,v]) => v);

// Each model must be seekable, including at the player loop boundary.
for (const [id, spec] of demos) {
  const run = build(id), paused = run(.33);
  run(0); run(.5); run(1);
  assert.deepEqual(run(.33), paused, 'Replay changed lab ' + id);
  for (const [key,,low,high] of spec.controls) {
    const options = Array.isArray(low) ? low.keys() : [low, high];
    for (const value of options) values(id, {[key]:value});
  }
}

// Gate order changes feasibility while the merged map stays the same.
assert.deepEqual(values(1), ['52.5 s','63 s','On time']);
assert.deepEqual(values(1,{order:1}), ['52.5 s','77.5 s','Missed']);
assert.equal(values(1,{order:2})[1], '52.5 s');
assert.deepEqual(values(1,{error:4}), ['52.5 s','67 s','On time']);
assert.deepEqual(values(1,{error:5}), ['52.5 s','77.5 s','At risk']);
assert.deepEqual(values(1,{error:5,verify:2}), ['52.5 s','77.5 s','At risk']);
assert.deepEqual(values(1,{error:5,verify:1}), ['52.5 s','68 s','On time']);
assert.equal(values(2,{},0)[1], '0.0 m');
assert.equal(values(2)[1], '3.5 m');
assert.equal(values(2,{gap:100})[1], '0.1 m'); // Exact fit, slight lateral shift.
assert.deepEqual(values(2,{movement:1}), ['27.1 m','7.0 m','2']);
assert.equal(values(2,{movement:3})[0], 'No route');
assert.deepEqual(values(2,{movement:4}), ['27.1 m','7.0 m','4']);
assert.equal(values(2,{movement:2,gap:200})[2], '0');
assert.deepEqual(values(3), ['7 min','-1 min','08:20']);
assert.equal(values(3,{wait:2})[2], '08:10'); // Ties board.
assert.equal(values(3,{access:1})[1], '+3 min');
assert.deepEqual(values(4,{policy:0}), ['24 / 24','94','22 s']);
assert.deepEqual(values(4), ['24 / 24','0','24 s']);
for (let waves=2; waves<=9; waves++) for (let gap=1; gap<=5; gap++) {
  assert.equal(values(4,{waves,gap,policy:1})[1], '0');
}
assert.deepEqual(values(5), ['2 / 3','75%','56%']);
assert.equal(values(5,{wall:3})[1], '100%');
assert.deepEqual(values(6,{},2/12), ['135','0','135']);
assert.deepEqual(values(6,{policy:1}), ['0','0','0']);
assert.deepEqual(values(7), ['20 min','4.6 min','15.4 min']);
assert.deepEqual(values(7,{weight:0}), ['15 min','15.0 min','0.0 min']);
assert.deepEqual(values(8), ['2387 m','2191 m','8%']);
for (let mix=0; mix<4; mix++) {
  const scores = [1,2,3].map(remove => parseInt(values(8,{mix,remove})[1],10));
  assert.equal(parseInt(values(8,{mix})[1],10), Math.min(...scores));
}
assert.deepEqual(values(9), ['7 / 7','0','93 s']);
assert.equal(values(9,{policy:0})[2], '97 s');
assert.match(build(9)(1).note, /\b8\.0 seconds\b/); // Mean saving per pickup.
assert.equal(values(10)[2], '1404 h');
assert.equal(values(10,{policy:2})[2], '1272 h');
console.log('Passed ' + demos.size + ' models, ' + frames + ' sampled frames.');
