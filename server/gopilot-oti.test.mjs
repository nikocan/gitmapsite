import assert from "node:assert/strict";
import test from "node:test";
import {checkOtiVoice} from "./gopilot-oti.mjs";

test("Oti aborts an expired voice check without opening a socket",async()=>{
  let opened=0;
  await assert.rejects(checkOtiVoice({key:"mock",userId:"one",signal:AbortSignal.abort(),Socket:class {constructor(){opened++}}}));
  assert.equal(opened,0);
});
test("One isolated Oti turn, with no duplicate generation, hidden errors or microphone input",async()=>{
  const calls=[];
  let peer;
  class VoicePeer {
    constructor(){peer=this}
    emit(type,detail={}){this.onmessage?.({data:JSON.stringify({type,...detail})})}
    close(){this.closed=true}
    send(raw){calls.push(JSON.parse(raw))}
  }
  const promise=checkOtiVoice({key:"mock",userId:"one",signal:AbortSignal.timeout(2000),Socket:VoicePeer});
  for(const event of ["session.created","session.created","session.updated","session.updated"])peer.emit(event);
  assert.deepEqual(calls.map(c=>c.type),["session.update","response.create"]);
  assert.deepEqual(calls[0].session.tools,[]);
  assert.equal(calls[1].response.conversation,"none");
  assert.equal(calls[1].response.input[0].content[0].type,"input_text");
  peer.emit("error",{error:{code:"invalid_api_key",message:"secret-do-not-forward"}});
  await assert.rejects(promise,e=>e.message.includes("Kişisel")&&!e.message.includes("secret"));
  assert.ok(peer.closed);
});
test("An unrelated response cannot satisfy the Oti test",async()=>{
  let peer;
  const controller=new AbortController();
  const result=checkOtiVoice({key:"mock",userId:"two",signal:controller.signal,Socket:class {
    constructor(){peer=this}
    send(){}
    close(){}
    emit(type,response){this.onmessage({data:JSON.stringify({type,response})})}
  }});
  peer.emit("session.created");peer.emit("session.updated");
  peer.emit("response.created",{id:"wanted"});
  peer.emit("response.done",{id:"wrong",status:"completed"});
  controller.abort();
  await assert.rejects(result,/zaman aşımına/);
});
