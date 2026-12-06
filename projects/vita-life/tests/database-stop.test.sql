begin;
insert into auth.users(id) values ('00000000-0000-0000-0000-000000000006');
insert into vita_private.profiles(user_id,tenant_id,adult_eligible,adult_attested_at) values ('00000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000006',true,now());
insert into vita_private.budget_periods(user_id,tenant_id,period,limit_micro) values ('00000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000006',date_trunc('month',now() at time zone 'UTC')::date,1000);
insert into vita_private.consents(user_id,tenant_id,scope,policy_version,status,granted_at,expires_at) values ('00000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000006','microphone.live','vita-consent-v1','granted',now()-interval '1 minute',now()+interval '10 minutes');
do $$
declare u uuid:='00000000-0000-0000-0000-000000000006'; t uuid:='10000000-0000-0000-0000-000000000006'; s uuid:='20000000-0000-0000-0000-000000000006'; p date:=date_trunc('month',now() at time zone 'UTC')::date; n timestamptz:=clock_timestamp(); r text; c uuid;
begin
 if n+interval '3 minutes'>=(p+interval '1 month') at time zone 'UTC' then raise exception 'Run fixture outside UTC month rollover'; end if;
 foreach r in array array['anon','authenticated','service_role'] loop
  if has_function_privilege(r,'vita_private.stop_voice_request(uuid,uuid,text,uuid)','EXECUTE') then raise exception 'Unexpected execute privilege'; end if;
 end loop;
 insert into vita_private.voice_quotes(user_id,tenant_id,quote_id,auth_session_id,provider,model,catalog_version,amount_micro,max_ms,period,issued_at,expires_at) values
 (u,t,'q1',s,'openai','model','v1',400,30000,p,n,n+interval '60 seconds'),
 (u,t,'q2',s,'openai','model','v1',200,30000,p,n,n+interval '60 seconds');
 select result into r from vita_private.consume_voice_quote(u,t,s,n+interval '5 minutes','r1','q1','openai','model',400,30000);
 if r<>'QUEUED' then raise exception 'Admission failed'; end if;
 if vita_private.stop_voice_request(u,t,'r1',gen_random_uuid())<>'NOT_FOUND' then raise exception 'Wrong session stopped'; end if;
 if vita_private.stop_voice_request(u,t,'r1',s)<>'CANCELLED_BEFORE_DISPATCH' then raise exception 'Cancel failed'; end if;
 if vita_private.stop_voice_request(u,t,'r1',s)<>'STOP_RECORDED' then raise exception 'Replay failed'; end if;
 if exists(select 1 from vita_private.claim_realtime_offer(u,t,'r1',s,n+interval '5 minutes',repeat('a',64))) then raise exception 'Cancelled job dispatched'; end if;
 if not exists(select 1 from vita_private.budget_periods where user_id=u and reserved_micro=0 and spent_micro=0) then raise exception 'Undispatched budget not released'; end if;
 select result into r from vita_private.consume_voice_quote(u,t,s,n+interval '5 minutes','r2','q2','openai','model',200,30000);
 if r<>'QUEUED' then raise exception 'Admission 2 failed'; end if;
 select claim_id into c from vita_private.claim_realtime_offer(u,t,'r2',s,n+interval '5 minutes',repeat('b',64));
 if c is null then raise exception 'Claim failed'; end if;
 if vita_private.stop_voice_request(u,t,'r2',s)<>'STOP_RECORDED' then raise exception 'In flight stop lost'; end if;
 if not exists(select 1 from vita_private.voice_jobs where user_id=u and request_id='r2' and stop_requested_at is not null and state='dispatching') then raise exception 'Stop marker missing'; end if;
 if vita_private.bind_realtime_call(u,t,'r2',c,'rtc_stop_test',false)<>'BOUND' then raise exception 'Bind failed'; end if;
 if vita_private.stop_voice_request(u,t,'r2',s)<>'CLOSURE_REQUESTED' then raise exception 'Known call not queued'; end if;
 if not exists(select 1 from vita_private.realtime_calls where user_id=u and request_id='r2' and state='pending' and reason='user_hangup') then raise exception 'Closure queue missing'; end if;
 if not exists(select 1 from vita_private.budget_periods where user_id=u and reserved_micro=200 and spent_micro=0) then raise exception 'In-flight budget released'; end if;
end $$;
rollback;
select 'VITA durable stop checks passed' as result;
