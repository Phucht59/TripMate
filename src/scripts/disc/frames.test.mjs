import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleIndices} from '../../services/api/src/disc/evidence.ts';
import {frames} from './frames.mjs';

test('K18 preserves short albums and the first photo, even with repeats',()=>{
  for(let n=0;n<=5;n++)assert.deepEqual(frames(Array(n).fill('x')),sampleIndices(n));
  assert.deepEqual(frames(Array(105).fill('same')),[0]);
  assert.deepEqual(frames(Array.from({length:105},(_,i)=>i)),[0,26,52,78,104]);
});
test('K18 covers a distinct late group missed by regular sampling without extra file reads',()=>{
  for(let tail=84;tail<105;tail++){
    const groups=Array.from({length:105},(_,i)=>i===tail?'scenic':'series-'+(i%4));
    const chosen=frames(groups);
    assert.equal(chosen[0],0);
    assert.equal(chosen.length,5);
    assert.equal(new Set(chosen.map(i=>groups[i])).size,5);
    assert(chosen.includes(tail));
    assert.deepEqual([...chosen].sort((a,b)=>a-b),chosen);
  }
});
test('K18 extra view is bounded, additive and only taken from another group',()=>{
  const groups=Array.from({length:105},(_,i)=>i);
  const five=frames(groups),six=frames(groups,true);
  assert.equal(six.length,6);
  assert(five.every(i=>six.includes(i)));
  assert.equal(six.find(i=>!five.includes(i)),91);
  assert.equal(frames(groups.map(i=>i%4),true).length,4);
  for(let n=6;n<=105;n++){
    const repeated=groups.slice(0,n).map(i=>i%7);
    assert.equal(frames(repeated,true).length,6);
    assert(frames(repeated).every(i=>frames(repeated,true).includes(i)));
  }
});

test('K18 an ambiguous repeated album gets one chance at a singleton away from the anchors',()=>{
  for(const index of [6,19,48,67,83,88,96,100]){
    const groups=Array.from({length:105},(_,i)=>i===index?'other':i%8);
    const five=frames(groups);
    assert.equal(five.length,5);
    assert(!five.includes(index));
    assert(frames(groups,true).includes(index));
  }
});
