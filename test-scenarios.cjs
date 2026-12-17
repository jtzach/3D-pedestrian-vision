'use strict';
const assert = require('node:assert/strict');
const { search } = require('./scenarios.js');

// Independent closed-form allowable intervals for the schematic scenes.
// Each entry is [minimum, maximum] in whole centimetres. Empty means impossible.
const limits = [
  [[[8,10]], [[9,9]], []],
  [[[0,15]], [[10,15]], []],
  [[[7,11]], [[13,17]], []],
  [[], [[8,15],[12,18]]]
];

let tested = 0;
for (const [i, scene] of limits.entries()) {
  for (const [option, bounds] of scene.entries()) {
    const solutions = search(i, option);
    const count = bounds.length ? bounds.reduce((a,[lo,hi])=>a*(hi-lo+1),1) : 0;
    assert.equal(solutions.length, count);
    assert.equal(new Set(solutions.map(s => s.moves.join(','))).size, count);
    if (count) assert.deepEqual(solutions[0].moves, bounds.map(b => b[0]));
    for (const solution of solutions) {
      assert.equal(solution.moves.length,bounds.length);
      solution.moves.forEach((v,j) => {
        assert.ok(Number.isInteger(v) && v >= bounds[j][0] && v <= bounds[j][1]);
      });
    }
    tested++;
  }
}
console.log('Verified all ' + tested + ' combinations of scene and setting.');
