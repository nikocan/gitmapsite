import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFile} from "node:fs/promises";

const source=await readFile(new URL("../spectrum/openai-workspace.js",import.meta.url),"utf8");
function fixture(){
 const events=[];
 const root={dispatchEvent:event=>events.push(event)};
 vm.runInNewContext(source,{window:root,CustomEvent,Date});
 return {root,contract:root.GitmappOpenAIWorkspace,events};
}
const json=value=>JSON.parse(JSON.stringify(value));

test("active model catalog offers only supported OpenAI text accounts",()=>{
 const {contract:c}=fixture();
 const result=c.catalog({platform:[{id:"gpt-5.4"},{id:"gpt-image-1"},{id:"gpt-realtime"},{id:"gemini-4-neon"}],byok:[{provider:"openai"},{provider:"chatgpt"},{provider:"anthropic"}],antigravityModels:[{id:"legacy"}],chatgptEnabled:true});
 assert.deepEqual(json(result.platform),[{id:"gpt-5.4"}]);
 assert.deepEqual(json(result.byok),[{provider:"openai"}]);
 assert.deepEqual(json(result.antigravityModels),[]);
 assert.equal(result.chatgptEnabled,false);
 assert.equal(c.normalizeChoice({provider:"chatgpt",model:"gpt-5.4"}).provider,"gitmapp");
 assert.equal(c.normalizeChoice({provider:"gitmapp",model:"gemini-4-neon"}).autoModel,true);
 assert.equal(c.normalizeChoice({provider:"openai",model:"gpt-5.4"}).provider,"openai");
 assert.deepEqual(json(c.modes([])),[]);
});
test("image selection comes from the live catalog and stored aliases normalize",()=>{
 const {contract:c}=fixture(), data=c.imageCatalog({models:[{id:"gpt-image-1"},{id:"nano-banana"}]});
 assert.equal(data.models.length,1);
 assert.equal(c.imageModel("nano-banana-3",data),"auto");
 assert.equal(c.imageModel("gpt-image-1",data),"gpt-image-1");
 assert.equal(c.imageCatalog({available:false,models:[{id:"gpt-image-1"}]}).available,false);
});
test("generated draft media stores a private asset reference and hydrates with an authorized API call",async()=>{
 const {contract:c}=fixture(), calls=[];
 const stored=c.mediaReference({assetId:"own image",url:"data:image/png;base64,AAAA",type:"image"});
 assert.deepEqual(json(stored),{assetId:"own image",type:"image",src:"openai"});
 assert.equal(c.mediaReference({url:"data:image/png;base64,AAAA"}),null);
 const restored=await c.hydrateMedia(stored,async(...args)=>{calls.push(args);return {data:"data:image/png;base64,AAAA"}});
 assert.equal(restored.url,"data:image/png;base64,AAAA");
 assert.deepEqual(calls,[["GET","/api/media/assets/own%20image"]]);
 await assert.rejects(c.hydrateMedia(stored,async()=>({url:"https://invalid.test/token"})),/Kayıtlı görsel açılamadı/);
});
test("voice final turns append once to the current text thread and never to a previous scope",()=>{
 const {root,contract:c,events}=fixture();let messages=[{role:"user",content:"Metin sorum"}];
 const install=scope=>c.installConversation({scope,getMessages:()=>messages,getContext:()=>({provider:"openai"}),getBusy:()=>false,onTurn:next=>{messages=next},sendText:text=>text,focusComposer:()=>true});
 const release=install("one"),previous=root.__gmConversation;
 assert.equal(previous.appendVoiceTurn({id:"one-turn",role:"assistant",content:"Sesli yanıt",model:"gpt-realtime"}),true);
 previous.appendVoiceTurn({id:"one-turn",role:"assistant",content:"Sesli yanıt"});
 assert.equal(messages.length,2);
 assert.equal(messages[1].voice,true);
 assert.equal(previous.getContext().provider,"openai");
 assert.equal(previous.getContext().conversationScope,"one");
 install("two");
 assert.equal(previous.appendVoiceTurn({role:"user",content:"Geç kalan ses"}),false);
 release();
 assert.equal(root.__gmConversation.scope,"two");
 assert.equal(root.__gmConversation.appendVoiceTurn({scope:"one",role:"user",content:"Yanlış konuşma"}),false);
 assert.equal(messages.length,2);
 assert.equal(events.filter(event=>event.type==="gm:conversation-changed").length,2);
});
