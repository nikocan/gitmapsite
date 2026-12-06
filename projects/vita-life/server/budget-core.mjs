// Pure USD-micro ledger transition. One user/tenant and fixed billing period per ledger.
// NOT durable or concurrency-safe on its own. Persist atomically under a DB row lock.
// Amounts are integer millionths of USD; quotes must be produced by a trusted server catalog.
// An outstanding reservation must never be released merely because a request timed out.
const MAX=1_000_000_000_000;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&!['__proto__','prototype','constructor'].includes(x);
const amount=x=>Number.isSafeInteger(x)&&x>=0&&x<=MAX;
const positive=x=>amount(x)&&x>0;
const fail=code=>({ok:false,code});
function createLedger({userId,tenantId,period,limit}={}){
 if(!id(userId)||!id(tenantId)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(period||'')||!amount(limit))throw Error('INVALID_LEDGER');
 return {userId,tenantId,period,limit,spent:0,reserved:0,revision:0,entries:[]};
}
function summary(s){
 return {limit:s.limit,spent:s.spent,reserved:s.reserved,available:Math.max(0,s.limit-s.spent-s.reserved),overBudget:s.spent+s.reserved>s.limit,warning:s.limit>0&&(s.spent+s.reserved)*5>=s.limit*4};
}
function transition(s,c){
 // s must be a validated, authoritative ledger from persistence, never from the browser.
 if(!s||!c||c.userId!==s.userId||c.tenantId!==s.tenantId||c.period!==s.period)return fail('SCOPE_MISMATCH');
 if(!id(c.requestId)||!['reserve','settle','cancel'].includes(c.type))return fail('INVALID_COMMAND');
 const old=s.entries.find(e=>e.id===c.requestId);
 const success=(ledger,replayed=false)=>({ok:true,ledger,replayed,summary:summary(ledger)});
 const next=(entry,spent,reserved)=>success({...s,spent,reserved,revision:s.revision+1,entries:old?s.entries.map(e=>e.id===old.id?entry:e):[...s.entries,entry]});
 if(c.type==='reserve'){
  if(!positive(c.amount)||!id(c.provider)||!id(c.model)||!id(c.quoteId))return fail('INVALID_QUOTE');
  if(old){
   if(old.amount!==c.amount||old.provider!==c.provider||old.model!==c.model||old.quoteId!==c.quoteId)return fail('IDEMPOTENCY_CONFLICT');
   return success(s,true);
  }
  if(s.entries.length>=10000)return fail('LEDGER_CAPACITY');
  if(c.amount>summary(s).available)return fail('BUDGET_EXCEEDED');
  return next({id:c.requestId,amount:c.amount,provider:c.provider,model:c.model,quoteId:c.quoteId,status:'reserved'},s.spent,s.reserved+c.amount);
 }
 if(!old)return fail('RESERVATION_NOT_FOUND');
 if(c.type==='settle'){
  // Actual charge, even above reservation, must be recorded; no silent truncation.
  if(!amount(c.actual)||!id(c.receiptId))return fail('INVALID_RECEIPT');
  if(old.status==='settled')return old.actual===c.actual&&old.receiptId===c.receiptId?success(s,true):fail('IDEMPOTENCY_CONFLICT');
  if(old.status!=='reserved')return fail('TERMINAL_RESERVATION');
  if(s.entries.some(e=>e.receiptId===c.receiptId))return fail('DUPLICATE_RECEIPT');
  if(!Number.isSafeInteger(s.spent+c.actual))return fail('AMOUNT_OVERFLOW');
  return next({...old,status:'settled',actual:c.actual,receiptId:c.receiptId},s.spent+c.actual,s.reserved-old.amount);
 }
 // Only a trusted proof of never dispatched / definitively zero charge can cancel.
 if(c.confirmedNoCharge!==true||!id(c.evidenceId))return fail('NO_CHARGE_UNCONFIRMED');
 if(old.status==='cancelled')return old.evidenceId===c.evidenceId?success(s,true):fail('IDEMPOTENCY_CONFLICT');
 if(old.status!=='reserved')return fail('TERMINAL_RESERVATION');
 return next({...old,status:'cancelled',evidenceId:c.evidenceId},s.spent,s.reserved-old.amount);
}

export {createLedger,transition,summary};
