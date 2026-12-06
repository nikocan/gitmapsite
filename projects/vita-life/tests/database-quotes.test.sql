begin;
insert into auth.users(id) values ('00000000-0000-0000-0000-000000000006');
insert into vita_private.profiles(user_id,tenant_id,adult_eligible,adult_attested_at) values ('00000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000006',true,now());
insert into vita_private.budget_periods(user_id,tenant_id,period,limit_micro) values ('00000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000006',date_trunc('month',now() at time zone 'UTC')::date,1000);
insert into vita_private.consents(user_id,tenant_id,scope,policy_version,status,granted_at,expires_at) values ('00000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000006','microphone.live','vita-consent-v1','granted',now()-interval '1 minute',now()+interval '10 minutes');
do $$
declare u uuid:='00000000-0000-0000-0000-000000000006'; t uuid:='10000000-0000-0000-0000-000000000006'; s uuid:='20000000-0000-0000-0000-000000000006'; p date:=date_trunc('month',now() at time zone 'UTC')::date; n timestamptz:=clock_timestamp(); r text; d timestamptz;
begin
 -- Avoid non-deterministic month rollover fixture in the final three minutes.
 if n+interval '3 minutes'>=(p+interval '1 month') at time zone 'UTC' then raise exception 'Run this time-dependent fixture outside UTC month rollover'; end if;
 foreach r in array array['anon','authenticated','service_role'] loop
  if has_table_privilege(r,'vita_private.voice_quotes','SELECT,INSERT,UPDATE,DELETE') or has_function_privilege(r,'vita_private.consume_voice_quote(uuid,uuid,uuid,timestamptz,text,text,text,text,bigint,integer)','EXECUTE') then raise exception 'Unexpected grant %',r; end if;
 end loop;
 insert into vita_private.voice_quotes(user_id,tenant_id,quote_id,auth_session_id,provider,model,catalog_version,amount_micro,max_ms,period,issued_at,expires_at) values
 (u,t,'q1',s,'openai','model','v1',400,30000,p,n,n+interval '60 seconds'),
 (u,t,'q2',s,'openai','model','v1',700,30000,p,n,n+interval '60 seconds'),
 (u,t,'q3',s,'openai','model','v1',100,30000,p,n-interval '80 seconds',n-interval '1 second');
 select result into r from vita_private.consume_voice_quote(u,t,gen_random_uuid(),n+interval '5 minutes','r1','q1','openai','model',400,30000);
 if r<>'QUOTE_UNAVAILABLE' then raise exception 'Foreign session accepted'; end if;
 select result into r from vita_private.consume_voice_quote(u,t,s,n+interval '5 minutes','r1','q1','openai','model',1,30000);
 if r<>'QUOTE_UNAVAILABLE' then raise exception 'Price tampering accepted'; end if;
 select result into r from vita_private.consume_voice_quote(u,t,s,n+interval '5 minutes','r1','q1','openai','other',400,30000);
 if r<>'QUOTE_UNAVAILABLE' then raise exception 'Model tampering accepted'; end if;
 select result into r from vita_private.consume_voice_quote(u,t,s,n+interval '5 minutes','r1','q1','openai','model',400,1000);
 if r<>'QUOTE_UNAVAILABLE' then raise exception 'Duration tampering accepted'; end if;
 select result into r from vita_private.consume_voice_quote(u,t,s,n+interval '5 minutes','r3','q3','openai','model',100,30000);
 if r<>'QUOTE_UNAVAILABLE' then raise exception 'Expired quote accepted'; end if;
 if exists(select 1 from vita_private.voice_jobs where user_id=u) then raise exception 'Denied admission created job'; end if;
 select result,deadline into r,d from vita_private.consume_voice_quote(u,t,s,n+interval '5 minutes','r1','q1','openai','model',400,30000);
 if r<>'QUEUED' or d is null then raise exception 'Admission failed %',r; end if;
 select result into r from vita_private.consume_voice_quote(u,t,s,n+interval '5 minutes','r2','q1','openai','model',400,30000);
 if r<>'QUOTE_UNAVAILABLE' then raise exception 'Reused quote accepted'; end if;
 select result into r from vita_private.consume_voice_quote(u,t,s,n+interval '5 minutes','r2','q2','openai','model',700,30000);
 if r<>'BUDGET_EXCEEDED' then raise exception 'Budget limit ignored %',r; end if;
 if exists(select 1 from vita_private.voice_quotes where user_id=u and quote_id='q2' and consumed_request_id is not null) then raise exception 'Denied quote consumed'; end if;
 if not exists(select 1 from vita_private.voice_quotes where user_id=u and quote_id='q1' and consumed_request_id='r1') then raise exception 'Successful quote not consumed'; end if;
 if not exists(select 1 from vita_private.budget_periods where user_id=u and reserved_micro=400 and spent_micro=0) then raise exception 'Incorrect reserve'; end if;
 if (select count(*) from vita_private.voice_jobs where user_id=u)<>1 then raise exception 'Duplicate job'; end if;
end $$;
rollback;
select 'VITA durable quote checks passed' as result;
