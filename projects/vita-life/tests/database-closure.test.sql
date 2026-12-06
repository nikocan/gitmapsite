-- Disposable CI only.
begin;
insert into auth.users(id) values ('00000000-0000-0000-0000-000000000005');
insert into vita_private.profiles(user_id,tenant_id,adult_eligible,adult_attested_at) values ('00000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000005',true,now());
insert into vita_private.budget_periods(user_id,tenant_id,period,limit_micro) values ('00000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000005','2026-12-01',1000);
insert into vita_private.consents(user_id,tenant_id,scope,policy_version,status,granted_at,expires_at) values ('00000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000005','microphone.live','vita-consent-v1','granted',now()-interval '1 minute',now()+interval '10 minutes');
do $$
declare u uuid:='00000000-0000-0000-0000-000000000005'; t uuid:='10000000-0000-0000-0000-000000000005'; s uuid:='20000000-0000-0000-0000-000000000005'; c uuid; c2 uuid; l uuid; l2 uuid; r text;
begin
 foreach r in array array['anon','authenticated','service_role'] loop
  if has_table_privilege(r,'vita_private.realtime_calls','SELECT,INSERT,UPDATE,DELETE') or has_function_privilege(r,'vita_private.claim_realtime_closures(integer)','EXECUTE') or has_function_privilege(r,'vita_private.bind_realtime_call(uuid,uuid,text,uuid,text,boolean)','EXECUTE') or has_function_privilege(r,'vita_private.request_realtime_closure(uuid,uuid,text,text,text)','EXECUTE') or has_function_privilege(r,'vita_private.finish_realtime_closure(uuid,uuid,text,text,uuid,boolean)','EXECUTE') then raise exception 'Unexpected grant %',r; end if;
 end loop;
 if vita_private.queue_voice(u,t,s,now()+interval '5 minutes',now()+interval '2 minutes','2026-12-01','job1','q1','openai','model',400)<>'QUEUED' then raise exception 'Queue failed'; end if;
 c:=vita_private.claim_voice(u,t,'job1',s,now()+interval '5 minutes');
 if c is null then raise exception 'Claim failed'; end if;
 if vita_private.bind_realtime_call(u,t,'job1',gen_random_uuid(),'rtc_one',false)<>'CLAIM_MISMATCH' then raise exception 'Wrong claim bound'; end if;
 if vita_private.bind_realtime_call(u,t,'job1',c,'rtc_one',false)<>'BOUND' then raise exception 'Bind failed'; end if;
 if vita_private.bind_realtime_call(u,t,'job1',c,'rtc_one',false)<>'REPLAY' then raise exception 'Replay failed'; end if;
 if vita_private.bind_realtime_call(u,t,'job1',c,'rtc_other',false)<>'CONFLICT' then raise exception 'Identity overwritten'; end if;
 if exists(select 1 from vita_private.claim_realtime_closures(10)) then raise exception 'Active call closed prematurely'; end if;
 if vita_private.request_realtime_closure(u,t,'job1','rtc_wrong','user_hangup')<>'NOT_FOUND' then raise exception 'Wrong call targeted'; end if;
 update vita_private.consents set status='revoked',revoked_at=now() where user_id=u and scope='microphone.live';
 select closure_claim_id into l from vita_private.claim_realtime_closures(10) where request_id='job1' and reason='consent_revoked';
 if l is null then raise exception 'Revocation not claimed'; end if;
 if exists(select 1 from vita_private.claim_realtime_closures(10)) then raise exception 'Duplicate closure claim'; end if;
 if vita_private.finish_realtime_closure(u,t,'job1','rtc_one',gen_random_uuid(),true)<>'CLAIM_MISMATCH' then raise exception 'Wrong closure claim accepted'; end if;
 if vita_private.finish_realtime_closure(u,t,'job1','rtc_one',l,false)<>'RECORDED' then raise exception 'Unconfirmed not retained'; end if;
 if exists(select 1 from vita_private.claim_realtime_closures(10)) then raise exception 'Backoff ignored'; end if;
 update vita_private.realtime_calls set next_attempt_at=now()-interval '1 second' where user_id=u and request_id='job1';
 select closure_claim_id into l2 from vita_private.claim_realtime_closures(10) where request_id='job1';
 if l2 is null or l2=l then raise exception 'Retry lease failed'; end if;
 update vita_private.realtime_calls set claim_expires_at=now()-interval '1 second' where user_id=u and request_id='job1';
 if vita_private.finish_realtime_closure(u,t,'job1','rtc_one',l2,true)<>'CLAIM_MISMATCH' then raise exception 'Expired lease accepted'; end if;
 select closure_claim_id into l from vita_private.claim_realtime_closures(10) where request_id='job1';
 if l is null or l=l2 then raise exception 'Expired lease not recovered'; end if;
 if vita_private.finish_realtime_closure(u,t,'job1','rtc_one',l,true)<>'RECORDED' then raise exception 'Closure failed'; end if;
 if exists(select 1 from vita_private.claim_realtime_closures(10)) then raise exception 'Closed call reclaimed'; end if;
 if not exists(select 1 from vita_private.budget_periods where user_id=u and tenant_id=t and reserved_micro=400 and spent_micro=0) then raise exception 'Closure released funds'; end if;
 update vita_private.consents set status='granted',revoked_at=null where user_id=u and scope='microphone.live';
 if vita_private.queue_voice(u,t,s,now()+interval '5 minutes',now()+interval '2 minutes','2026-12-01','job2','q2','openai','model',200)<>'QUEUED' then raise exception 'Queue 2 failed'; end if;
 c2:=vita_private.claim_voice(u,t,'job2',s,now()+interval '5 minutes');
 if vita_private.bind_realtime_call(u,t,'job2',c2,'rtc_one',true)<>'CONFLICT' then raise exception 'Duplicate provider identity'; end if;
 if vita_private.bind_realtime_call(u,t,'job2',c2,'rtc_two',true)<>'BOUND' then raise exception 'Uncertain bind failed'; end if;
 select closure_claim_id into l from vita_private.claim_realtime_closures(10) where request_id='job2' and reason='exchange_uncertain';
 if l is null then raise exception 'Uncertain call not claimed'; end if;
end $$;
rollback;
select 'VITA realtime closure checks passed' as result;
