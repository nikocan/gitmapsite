import test from 'node:test';
import assert from 'node:assert/strict';
import {createAuthSessionReader} from '../server/auth-session-reader.mjs';
const now=1700000000000,u='00000000-0000-0000-0000-000000000001',s='10000000-0000-0000-0000-000000000001';
const request={userId:u,sessionId:s};
const row={id:s,user_id:u,created_at:new Date(now-60000),refreshed_at:new Date(now-30000),not_after:null};
function fixture(rows=[row],over={}){
 const calls=[];const pool={query:async(sql,params)=>{calls.push({sql,params});if(rows instanceof Error)throw rows;return {rows}}};
 return {calls,read:createAuthSessionReader({pool,maxSessionMs:3600000,maxIdleMs:600000,clock:()=>now,...over})};
}
test('auth reader: projects only scoped session and conservative expiry',async()=>{const f=fixture();assert.deepEqual(await f.read(request),{id:s,userId:u,revoked:false,expiresAt:now+570000});assert.deepEqual(f.calls[0].params,[s,u]);assert.equal(f.calls[0].sql.includes('auth.sessions'),true);assert.equal(f.calls[0].sql.includes('u.deleted_at is null'),true);assert.equal(f.calls[0].sql.includes('u.is_anonymous is false'),true);assert.equal(f.calls[0].sql.includes('u.banned_until'),true)});
test('auth reader: absent, duplicate, foreign session or owner fails closed',async()=>{for(const rows of [[],[row,row],[{...row,id:u}],[{...row,user_id:s}]])assert.equal(await fixture(rows).read(request),null)});
test('auth reader: absolute lifetime and inactivity independently enforced',async()=>{for(const rows of [[{...row,created_at:new Date(now-3600000)}],[{...row,created_at:new Date(now-900000),refreshed_at:new Date(now-600000)}],[{...row,not_after:new Date(now)}]])assert.equal(await fixture(rows).read(request),null)});
test('auth reader: explicit server expiry is the earlier bound',async()=>{const f=fixture([{...row,not_after:new Date(now+10000)}]);assert.equal((await f.read(request)).expiresAt,now+10000)});
test('auth reader: no refresh timestamp falls back to creation, not current time',async()=>{const f=fixture([{...row,refreshed_at:null}]);assert.equal((await f.read(request)).expiresAt,now+540000)});
test('auth reader: malformed, future and reversed timestamps denied',async()=>{for(const changed of [{created_at:null},{refreshed_at:undefined},{not_after:'invalid'},{created_at:new Date(now+1)},{refreshed_at:new Date(now+1)},{refreshed_at:new Date(now-90000)}])assert.equal(await fixture([{...row,...changed}]).read(request),null)});
test('auth reader: invalid request and database failure fail closed',async()=>{const f=fixture(new Error('private'));assert.equal(await f.read({userId:'bad',sessionId:s}),null);assert.equal(f.calls.length,0);assert.equal(await f.read(request),null)});
test('auth reader: requires explicit bounded policy',()=>{for(const x of [{maxSessionMs:undefined},{maxIdleMs:0},{maxIdleMs:3600001},{maxSessionMs:31*86400000}])assert.throws(()=>fixture([row],x),/EXPLICIT_SESSION_POLICY_REQUIRED/)});
