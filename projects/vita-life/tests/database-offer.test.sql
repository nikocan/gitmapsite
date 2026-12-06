begin;
insert into auth.users(id) values ('00000000-0000-0000-0000-000000000006');
insert into vita_private.profiles(user_id,tenant_id,adult_eligible,adult_attested_at) values ('00000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000006',true,now());
insert into vita_private.budget_periods(user_id,tenant_id,period,limit_micro) values ('00000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000006',date_trunc('month',now() at time zone 'UTC')::date,1000);
insert into vita_private.consents(user_id,tenant_id,scope,policy_version,status,granted_at,expires_at) values ('00000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000006','microphone.live','vita-consent-v1','granted',now()-interval '1 minute',now()+interval '10 minutes');
do $$
declare u uuid:='00000000-0000-0000-0000-000000000006'; t uuid:='10000000-0000-0000-0000-000000000006'; s uuid:='20000000-0000-0000-0000-000000000006'; p date:=date_trunc('month',now() at time zone 'UTC')::date; n timestamptz:=clock_timestamp(); r text; c uuid; digest text:=repeat('a',64);
begin
 if n+interval '3 minutes'>=(p+interval '1 month') at time zone 'UTC' then raise exception 'Run fixture outside UTC month rollover'; end if;
 foreach r in array array['anon','authenticated','service_role'] loop
  if has_function_privilege(r,'vita_private.claim_realtime_offer(uuid,uuid,text,uuid,timestamptz,text)','EXECUTE') then raise exception 'Unexpected execute privilege'; end if;
 end loop;
 insert into vita_private.voice_quotes(user_id,tenant_id,quote_id,auth_session_id,provider,model,catalog_version,amount_micro,max_ms,period,issued_at,expires_at) values
 (u,t,'q1',s,'openai','model','v1',400,30000,p,n,n+interval '60 seconds'),
 (u,t,'q2',s,'openai','model','v1',200,30000,p,n,n+interval '60 seconds');
 select result into r from vita_private.consume_voice_quote(u,t,s,n+interval '5 minutes','r1','q1','openai','model',400,30000);
 if r<>'QUEUED' then raise exception 'Admission failed %',r; end if;
 if exists(select 1 from vita_private.claim_realtime_offer(u,t,'r1',gen_random_uuid(),n+interval '5 minutes',digest)) then raise exception 'Foreign session claimed'; end if;
 if exists(select 1 from vita_private.claim_realtime_offer(u,t,'r1',s,n+interval '5 minutes','invalid')) then raise exception 'Invalid digest claimed'; end if;
 if exists(select 1 from vita_private.claim_realtime_offer(u,t,'r1',s,n-interval '1 second',digest)) then raise exception 'Expired session claimed'; end if;
 select claim_id into c from vita_private.claim_realtime_offer(u,t,'r1',s,n+interval '5 minutes',digest);
 if c is null then raise exception 'Offer claim failed'; end if;
 if not exists(select 1 from vita_private.voice_jobs where user_id=u and request_id='r1' and state='dispatching' and claim_id=c and offer_digest=digest) then raise exception 'Digest not bound'; end if;
 if exists(select 1 from vita_private.claim_realtime_offer(u,t,'r1',s,n+interval '5 minutes',repeat('b',64))) then raise exception 'Second offer claimed'; end if;
 select result into r from vita_private.consume_voice_quote(u,t,s,n+interval '5 minutes','r2','q2','openai','model',200,30000);
 if r<>'QUEUED' then raise exception 'Admission 2 failed'; end if;
 update vita_private.consents set status='revoked',revoked_at=now() where user_id=u and scope='microphone.live';
 if exists(select 1 from vita_private.claim_realtime_offer(u,t,'r2',s,n+interval '5 minutes',digest)) then raise exception 'Revoked consent claimed'; end if;
 if not exists(select 1 from vita_private.budget_periods where user_id=u and reserved_micro=600 and spent_micro=0) then raise exception 'Budget altered by claim'; end if;
end $$;
rollback;
select 'VITA offer claim checks passed' as result;
