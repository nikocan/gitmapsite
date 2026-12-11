import test from 'node:test';
import assert from 'node:assert/strict';
import {diagnoseConnection as d} from './dot-connection-diagnostics.mjs';
test('Google login does not imply Gmail scope',()=>assert.equal(d({connected:true,requiredScopes:['gmail.readonly']}).code,'permission_missing'));
test('account mismatch requires user',()=>assert.equal(d({accountMatches:false}).automatic,false));
test('temporary failure permits retry',()=>assert.equal(d({connected:true,status:503}).automatic,true));
test('healthy connection',()=>assert.equal(d({connected:true}).code,'healthy'));
test('expired token requires authorization',()=>assert.equal(d({status:401}).automatic,false));
test('disconnected account needs connection before consent', () => {
  assert.equal(d({requiredScopes: ['gmail.readonly']}).code, 'not_connected');
});
test('forbidden response alone does not identify a missing scope', () => {
  assert.equal(d({connected: true, status: 403}).code, 'forbidden');
});
test('unexpected HTTP responses are unhealthy and never retried', () => {
  for (const status of [302, 404, 600]) {
    assert.deepEqual(d({connected: true, status}), {code: 'unexpected_response', action: 'check_provider', automatic: false});
  }
});
