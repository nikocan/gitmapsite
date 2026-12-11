import test from 'node:test';
import assert from 'node:assert/strict';
import {resumePlan as r} from './workflow-resume.mjs';
test('skips completed',()=>assert.deepEqual(r([{id:'a'},{id:'b'}],['a']).map(s=>s.id),['b']));
test('unknown checkpoint rejected',()=>assert.throws(()=>r([{id:'a'}],['b'])));
test('mutation requires review',()=>assert.equal(r([{id:'a',mutates:true}],[])[0].requiresReview,true));
