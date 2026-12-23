import test from 'node:test';
import assert from 'node:assert/strict';
import {localModelEndpoint as e} from './local-ai-gateway.mjs';
test('ollama discovery',()=>assert.equal(e('ollama'),'http://127.0.0.1:11434/api/tags'));
test('remote origin denied',()=>assert.throws(()=>e('ollama','http://example.com:11434')));
test('LM Studio discovery',()=>assert.equal(e('lmstudio'),'http://127.0.0.1:1234/v1/models'));
