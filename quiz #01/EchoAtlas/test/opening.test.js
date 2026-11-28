import test from 'node:test';
import assert from 'node:assert/strict';
import { compose } from '../src/edition.js';

const archive = { edition: 1, from: 0, to: 8, tracks: ['Voice'], records: [] };

test('an empty register still has a track', () => {
  assert.deepEqual(compose(archive), [{ name:'Voice', spans:[{start:0,end:8,key:null,text:null}] }]);
});

test('one full-window cue is readable', () => {
  const row = {key:'C1', rev:1, published:1, action:'SHOW', track:'Voice', start:0, end:8, priority:1, text:'Doors open'};
  assert.deepEqual(compose({...archive, records:[row]})[0].spans,
    [{start:0,end:8,key:'C1',text:'Doors open'}]);
});
