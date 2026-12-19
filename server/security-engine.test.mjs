import test from 'node:test';
import assert from 'node:assert/strict';
import {authorizeTool as a,redactSecrets} from './security-engine.mjs';
test('unknown tool denied',()=>assert.equal(a({tool:'shell'}).allowed,false));
test('mutation requires approval',()=>assert.equal(a({tool:'write',allowedTools:['write'],mutates:true}).allowed,false));
test('redacts bearer',()=>assert.equal(redactSecrets('Bearer abc'),'Bearer [REDACTED]'));
