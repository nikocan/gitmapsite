import {DatabaseSync} from "node:sqlite";
import assert from "node:assert/strict";
import test from "node:test";
import {voiceMeter} from "./gopilot-voice.mjs";

test("Oti yalnız bağlı dakikayı bir kez işler, yetkisiz yenilemeyi engeller, kredi bitince görüşmeyi kapatır",t=>{
  const db=new DatabaseSync(":memory:");t.after(()=>db.close());
  db.exec("CREATE TABLE users(id TEXT,credits INTEGER);INSERT INTO users VALUES('u',12)");
  let now=1000,cost=6,remaining=12,closed=0;
  const need=(ok,status)=>{if(!ok)throw Object.assign(new Error(),{status})};
  const meter=voiceMeter({db,need,clock:()=>now,rate:()=>cost,platformKey:()=>"fixture",
    charge:(user,rt)=>{need(remaining>=rt.credits,402);return remaining-=rt.credits},
    fetchImpl:async(url)=>{assert.match(url,/rtc_x\/hangup$/);closed++;return {ok:true}}});
  const user={id:"u"};
  assert.throws(()=>meter.prepare(user,0),{status:409});
  assert.throws(()=>meter.register(user,6,"model",null),{status:502});
  const {id}=meter.register(user,meter.prepare(user,6),"model","/v1/realtime/calls/rtc_x");
  assert.equal(remaining,12);
  assert.throws(()=>meter.tick({id:"b"},{id}),{status:404});
  assert.equal(meter.tick(user,{id}).spent,6);
  cost=10;
  for(let j=1;j<12;j++){now+=10000;assert.equal(meter.tick(user,{id}).spent,j===6?6:0)}
  now+=10000;assert.throws(()=>meter.tick(user,{id}),{status:402});
  assert.equal(closed,1);assert.equal(remaining,0);
  assert.throws(()=>meter.tick(user,{id}),{status:404});
});
