-- Private PostgreSQL proposal, requires voice-outbox-proposal.sql.
-- No production grants or migration; server verifies actual Auth sessions separately.
begin;
create table vita_private.realtime_calls (
 user_id uuid not null, tenant_id uuid not null, request_id text not null,
 provider_session_id text not null unique check(provider_session_id ~ '^rtc_[A-Za-z0-9_-]{1,120}$'),
 state text not null default 'open' check(state in ('open','pending','closing','closed','unconfirmed')),
 reason text check(reason in ('deadline','consent_revoked','session_revoked','profile_disabled','user_hangup','exchange_uncertain','delivery_denied','persistence_failed')),
 closure_claim_id uuid unique, claim_expires_at timestamptz, next_attempt_at timestamptz not null default now(),
 attempts integer not null default 0 check(attempts between 0 and 100),
 closed_at timestamptz,
 primary key(user_id,tenant_id,request_id),
 foreign key(user_id,tenant_id,request_id) references vita_private.voice_jobs(user_id,tenant_id,request_id) on delete restrict,
 check((state='open' and reason is null and closure_claim_id is null and claim_expires_at is null and closed_at is null)
 or (state in ('pending','unconfirmed') and reason is not null and closure_claim_id is null and claim_expires_at is null and closed_at is null)
 or (state='closing' and reason is not null and closure_claim_id is not null and claim_expires_at is not null and closed_at is null)
 or (state='closed' and reason is not null and closure_claim_id is null and claim_expires_at is null and closed_at is not null))
);
alter table vita_private.realtime_calls enable row level security;
revoke all on vita_private.realtime_calls from public,anon,authenticated,service_role;
create index realtime_calls_sweep_idx on vita_private.realtime_calls(state,next_attempt_at);
-- Exact dispatch claim binding. Provider identity is never replaced.
create function vita_private.bind_realtime_call(p_user uuid,p_tenant uuid,p_request text,p_claim uuid,p_call text,p_uncertain boolean)
returns text language plpgsql security invoker set search_path=pg_catalog,vita_private as $$
declare j vita_private.voice_jobs%rowtype; c vita_private.realtime_calls%rowtype;
begin
 if p_call is null or p_call !~ '^rtc_[A-Za-z0-9_-]{1,120}$' or p_claim is null or p_uncertain is null then return 'INVALID'; end if;
 select * into j from vita_private.voice_jobs where user_id=p_user and tenant_id=p_tenant and request_id=p_request for update;
 if not found or j.claim_id is distinct from p_claim or j.state not in ('dispatching','accepted','uncertain') then return 'CLAIM_MISMATCH'; end if;
 if not exists(select 1 from vita_private.budget_reservations r where r.user_id=p_user and r.tenant_id=p_tenant and r.request_id=p_request and r.provider='openai') then return 'INVALID_PROVIDER'; end if;
 select * into c from vita_private.realtime_calls where user_id=p_user and tenant_id=p_tenant and request_id=p_request for update;
 if found then
  if c.provider_session_id=p_call then return 'REPLAY'; else return 'CONFLICT'; end if;
 end if;
 insert into vita_private.realtime_calls(user_id,tenant_id,request_id,provider_session_id,state,reason)
 values(p_user,p_tenant,p_request,p_call,case when p_uncertain or j.state='uncertain' then 'pending' else 'open' end,case when p_uncertain or j.state='uncertain' then 'exchange_uncertain' end)
 on conflict do nothing;
 if not found then return 'CONFLICT'; end if;
 return 'BOUND';
end $$;
create function vita_private.request_realtime_closure(p_user uuid,p_tenant uuid,p_request text,p_call text,p_reason text)
returns text language plpgsql security invoker set search_path=pg_catalog,vita_private as $$
declare c vita_private.realtime_calls%rowtype;
begin
 if p_reason is null or p_reason not in ('deadline','consent_revoked','session_revoked','profile_disabled','user_hangup','exchange_uncertain','delivery_denied','persistence_failed') then return 'INVALID'; end if;
 select * into c from vita_private.realtime_calls where user_id=p_user and tenant_id=p_tenant and request_id=p_request and provider_session_id=p_call for update;
 if not found then return 'NOT_FOUND'; end if;
 if c.state<>'open' then return 'REPLAY'; end if;
 update vita_private.realtime_calls set state='pending',reason=p_reason,next_attempt_at=clock_timestamp() where user_id=p_user and tenant_id=p_tenant and request_id=p_request;
 return 'REQUESTED';
end $$;
-- Server-side sweep: deadlines, profile and current consent. Actual auth-session
-- revocation is signaled by trusted backend via request_realtime_closure.
-- Locks only call rows; concurrent workers skip each other's claims.
create function vita_private.claim_realtime_closures(p_limit integer)
returns table(user_id uuid,tenant_id uuid,request_id text,provider_session_id text,closure_claim_id uuid,claim_expires_at timestamptz,reason text)
language plpgsql security invoker set search_path=pg_catalog,vita_private as $$
declare n timestamptz:=clock_timestamp();
begin
 if p_limit is null or p_limit<1 or p_limit>25 then return; end if;
 return query
 with eligible as (
  select c.user_id,c.tenant_id,c.request_id,
   coalesce(c.reason,case when j.deadline<=n then 'deadline' when p.status<>'active' or not p.adult_eligible then 'profile_disabled' else 'consent_revoked' end) as why
  from vita_private.realtime_calls c
  join vita_private.voice_jobs j using(user_id,tenant_id,request_id)
  join vita_private.profiles p using(user_id,tenant_id)
  where c.attempts<100 and (
   (c.state='open' and (j.deadline<=n or p.status<>'active' or not p.adult_eligible or not exists(select 1 from vita_private.consents g where g.user_id=c.user_id and g.tenant_id=c.tenant_id and g.scope='microphone.live' and g.status='granted' and g.policy_version='vita-consent-v1' and g.granted_at<=n and g.expires_at>n)))
   or (c.state in ('pending','unconfirmed') and c.next_attempt_at<=n)
   or (c.state='closing' and c.claim_expires_at<=n))
  order by c.next_attempt_at,c.user_id,c.request_id limit p_limit for update of c skip locked
 ), updated as (
  update vita_private.realtime_calls c set state='closing',reason=e.why,closure_claim_id=gen_random_uuid(),claim_expires_at=n+interval '5 minutes',attempts=c.attempts+1
  from eligible e where c.user_id=e.user_id and c.tenant_id=e.tenant_id and c.request_id=e.request_id
  returning c.user_id,c.tenant_id,c.request_id,c.provider_session_id,c.closure_claim_id,c.claim_expires_at,c.reason
 )
 select u.user_id,u.tenant_id,u.request_id,u.provider_session_id,u.closure_claim_id,u.claim_expires_at,u.reason from updated u;
end $$;
create function vita_private.finish_realtime_closure(p_user uuid,p_tenant uuid,p_request text,p_call text,p_claim uuid,p_closed boolean)
returns text language plpgsql security invoker set search_path=pg_catalog,vita_private as $$
declare c vita_private.realtime_calls%rowtype; n timestamptz:=clock_timestamp();
begin
 if p_claim is null or p_closed is null then return 'INVALID'; end if;
 select * into c from vita_private.realtime_calls where user_id=p_user and tenant_id=p_tenant and request_id=p_request and provider_session_id=p_call for update;
 if not found or c.state<>'closing' or c.closure_claim_id is distinct from p_claim or c.claim_expires_at<=n then return 'CLAIM_MISMATCH'; end if;
 update vita_private.realtime_calls set state=case when p_closed then 'closed' else 'unconfirmed' end,
 closure_claim_id=null,claim_expires_at=null,closed_at=case when p_closed then n end,
 next_attempt_at=n+make_interval(secs=>least(300,10*c.attempts))
 where user_id=p_user and tenant_id=p_tenant and request_id=p_request;
 return 'RECORDED';
end $$;
revoke all on function vita_private.bind_realtime_call(uuid,uuid,text,uuid,text,boolean) from public,anon,authenticated,service_role;
revoke all on function vita_private.request_realtime_closure(uuid,uuid,text,text,text) from public,anon,authenticated,service_role;
revoke all on function vita_private.claim_realtime_closures(integer) from public,anon,authenticated,service_role;
revoke all on function vita_private.finish_realtime_closure(uuid,uuid,text,text,uuid,boolean) from public,anon,authenticated,service_role;
commit;
