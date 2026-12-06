-- Disposable PostgreSQL CI only.
begin;
insert into auth.users(id) values ('00000000-0000-0000-0000-000000000004');
insert into vita_private.profiles(user_id,tenant_id,adult_eligible,adult_attested_at) values ('00000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000004',true,now());
insert into vita_private.budget_periods(user_id,tenant_id,period,limit_micro) values ('00000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000004','2026-12-01',1000);
insert into vita_private.consents(user_id,tenant_id,scope,policy_version,status,granted_at,expires_at) values ('00000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000004','microphone.live','vita-consent-v1','granted',now()-interval '1 minute',now()+interval '10 minutes');
do $$
declare u uuid:='00000000-0000-0000-0000-000000000004'; t uuid:='10000000-0000-0000-0000-000000000004'; s uuid:='20000000-0000-0000-0000-000000000004'; c uuid; e timestamptz:=now()+interval '5 minutes'; d timestamptz:=now()+interval '1 minute'; r text;
begin
 foreach r in array array['anon','authenticated','service_role'] loop
  if has_table_privilege(r,'vita_private.voice_jobs','SELECT,INSERT,UPDATE,DELETE') or has_function_privilege(r,'vita_private.queue_voice(uuid,uuid,uuid,timestamptz,timestamptz,date,text,text,text,text,bigint)','EXECUTE') or has_function_privilege(r,'vita_private.claim_voice(uuid,uuid,text,uuid,timestamptz)','EXECUTE') or has_function_privilege(r,'vita_private.record_voice_outcome(uuid,uuid,text,uuid,text,text)','EXECUTE') then raise exception 'Unexpected grant %',r; end if;
 end loop;
 if vita_private.queue_voice(u,t,s,e,d,'2026-12-01','job1','q1','voice','eco',600)<>'QUEUED' then raise exception 'Queue failed'; end if;
 if vita_private.queue_voice(u,t,s,e,d,'2026-12-01','job1','q1','voice','eco',600)<>'REPLAY' then raise exception 'Duplicate queue'; end if;
 if vita_private.queue_voice(u,t,s,e,d,'2026-12-01','job2','q2','voice','eco',401)<>'BUDGET_EXCEEDED' then raise exception 'Overbudget accepted'; end if;
 if (select count(*) from vita_private.voice_jobs where user_id=u)<>1 then raise exception 'Unexpected job count'; end if;
 if vita_private.claim_voice(u,t,'job1',gen_random_uuid(),e) is not null then raise exception 'Wrong session claimed'; end if;
 update vita_private.consents set status='revoked',revoked_at=now() where user_id=u and scope='microphone.live';
 if vita_private.claim_voice(u,t,'job1',s,e) is not null then raise exception 'Revoked consent claimed'; end if;
 update vita_private.consents set status='granted',revoked_at=null where user_id=u and scope='microphone.live';
 c:=vita_private.claim_voice(u,t,'job1',s,e);
 if c is null then raise exception 'Claim failed'; end if;
 if vita_private.claim_voice(u,t,'job1',s,e) is not null then raise exception 'Duplicate claim'; end if;
 if vita_private.record_voice_outcome(u,t,'job1',gen_random_uuid(),'accepted','provider1')<>'CLAIM_MISMATCH' then raise exception 'Wrong claim recorded'; end if;
 if vita_private.record_voice_outcome(u,t,'job1',c,'uncertain','timeout')<>'RECORDED' then raise exception 'Uncertain outcome lost'; end if;
 if vita_private.record_voice_outcome(u,t,'job1',c,'uncertain','timeout')<>'REPLAY' then raise exception 'Outcome replay failed'; end if;
 if vita_private.record_voice_outcome(u,t,'job1',c,'accepted','provider1')<>'TERMINAL' then raise exception 'Uncertain state overwritten'; end if;
 if vita_private.claim_voice(u,t,'job1',s,e) is not null then raise exception 'Uncertain job reclaimed'; end if;
 if not exists(select 1 from vita_private.budget_periods where user_id=u and tenant_id=t and reserved_micro=600 and spent_micro=0) then raise exception 'Uncertain funds released'; end if;
end $$;
rollback;
select 'VITA voice outbox checks passed' as result;
