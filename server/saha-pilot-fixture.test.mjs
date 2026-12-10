import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFixture, quoteMetrics, readFixture, transition } from './saha-pilot-fixture.mjs';
const rep={team:'istanbul-pilot',id:'merve-demo',role:'rep'};
const center={team:'istanbul-pilot',id:'merkez-demo',role:'manager'};
const costs={ai:5000,field:10000,development:20000,depreciation:5000,hosting:2000,processing:1000,commission:2000};
const offer={id:'offer',type:'quote',price:50000,costs,deposit:15000};
const accepted=()=>transition(transition(createFixture(),rep,offer),rep,{id:'accept',type:'accept',version:1});
const approve={id:'approve',type:'approve',version:1};
const paid={id:'paid',type:'fixture-deposit',version:1,amount:15000,verifiedFixture:true};
test('aynı taslak ve tekrar eden olay',()=>{
  const start=createFixture();
  const event={id:'iced',type:'menu-add',label:'Soğuk kahve'};
  const end=transition(start,rep,event);
  assert.equal(readFixture(end,center).draft,start.draft);
  assert.deepEqual(end.menu,['Filtre kahve','Soğuk kahve']);
  assert.equal(transition(end,rep,event),end);
  assert.throws(()=>readFixture(end,{...center,team:'baska'}),/forbidden/);
});
test('kâr ve bilinmeyen gider',()=>{
  assert.deepEqual(quoteMetrics(50000,costs),{cost:45000,profit:5000,margin:10});
  assert.throws(()=>quoteMetrics(50000,{...costs,hosting:null}),/unknown_cost/);
  assert.equal(readFixture(accepted(),rep).quote.metrics,undefined);
});
test('tek karar, doğrulanmış ön ödeme ve tekrar olayı',()=>{
  const a=accepted();
  assert.throws(()=>transition(a,rep,approve),/decision_not_allowed/);
  assert.throws(()=>transition(a,center,paid),/deposit_not_allowed/);
  const b=transition(a,center,approve);
  assert.throws(()=>transition(b,center,{...paid,verifiedFixture:false}),/unverified/);
  assert.throws(()=>transition(b,center,{...paid,amount:14999}),/unverified/);
  const c=transition(b,center,paid);
  assert.equal(c.stage,'ready');
  assert.equal(transition(c,center,paid),c);
  assert.throws(()=>transition(c,center,{...paid,id:'new-paid'}),/approved_work_locked/);
});
test('revize teklif eski kabul ve onayı taşımıyor',()=>{
  const b=transition(transition(accepted(),center,approve),rep,{...offer,id:'offer2',price:52000});
  assert.equal(b.quote.version,2);
  assert.equal(b.quote.accepted,false);
  assert.equal(b.quote.approved,false);
  assert.throws(()=>transition(b,rep,{id:'old-accept',type:'accept',version:1}),/wrong_quote_version/);
});