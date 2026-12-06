-- Private PostgreSQL proposal. Requires budget-proposal.sql. No live migration.
-- All inputs are trusted backend data. Actual Auth session verification and
-- server role grants remain deployment gates.
begin;
create table vita_private.voice_jobs (
 user_id uuid not null, tenant_id uuid not null, request_id text not null,
 auth_session_id uuid not null, deadline timestamptz not null,
 state text not null default 'pending' check(state in ('pending','dispatching','accepted','uncertain','not_dispatched','rejected_no_charge')),
 claim_id uuid unique, claimed_at timestamptz, outcome_id text,
 created_at timestamptz not null default now(),
 primary key(user_id,tenant_id,request_id),
 foreign key(user_id,tenant_id,request_id) references vita_private.budget_reservations(user_id,tenant_id,request_id) on delete restrict,
 check(deadline>created_at),
 check((state='pending' and claim_id is null and claimed_at is null and outcome_id is null) or
 (state='dispatching' and claim_id is not null and claimed_at is not null and outcome_id is null) or
 (state in ('accepted','uncertain','not_dispatched','rejected_no_charge') and claim_id is not null and claimed_at is not null and outcome_id is not null)),
 check(outcome_id is null or outcome_id ~ '^[A-Za-z0-9_-]{1,128}$')
);
alter table vita_private.voice_jobs enable row level security;
revoke all on vita_private.voice_jobs from public,anon,authenticated,service_role;
-- Scope lock order: profile, consent, budget, reservation, job.
-- Queue + reservation must commit or roll back together.
create function vita_private.queue_voice(p_user uuid,p_tenant uuid,p_session uuid,p_session_expires timestamptz,p_deadline timestamptz,p_period date,p_request text,p_quote text,p_provider text,p_model text,p_amount bigint)
returns text language plpgsql security invoker set search_path=pg_catalog,vita_private as $$
declare result text; grant_row vita_private.consents%rowtype; n timestamptz;
begin
 perform 1 from vita_private.profiles where user_id=p_user and tenant_id=p_tenant and status='active' and adult_eligible for update;
 if not found then return 'DENIED'; end if;
 select * into grant_row from vita_private.consents where user_id=p_user and tenant_id=p_tenant and scope='microphone.live' for update;
 n:=clock_timestamp();
 if not found or grant_row.status<>'granted' or grant_row.policy_version<>'vita-consent-v1' or grant_row.granted_at>n or grant_row.expires_at<=n then return 'DENIED'; end if;
 if p_session is null or p_session_expires is null or p_deadline is null or p_deadline<=n or p_deadline>n+interval '1 hour' or p_deadline>least(p_session_expires,grant_row.expires_at) then return 'INVALID_DEADLINE'; end if;
 result:=vita_private.reserve_budget(p_user,p_tenant,p_period,p_request,p_quote,p_provider,p_model,p_amount);
 if result<>'RESERVED' then return result; end if;
 insert into vita_private.voice_jobs(user_id,tenant_id,request_id,auth_session_id,deadline,created_at) values(p_user,p_tenant,p_request,p_session,p_deadline,n);
 return 'QUEUED';
end $$;
-- Backend MUST pass freshly verified actual auth session, not a user claim.
-- A dispatching job is never automatically returned to pending.
create function vita_private.claim_voice(p_user uuid,p_tenant uuid,p_request text,p_session uuid,p_session_expires timestamptz)
returns uuid language plpgsql security invoker set search_path=pg_catalog,vita_private as $$
declare g vita_private.consents%rowtype; r vita_private.budget_reservations%rowtype; j vita_private.voice_jobs%rowtype; n timestamptz; c uuid;
begin
 perform 1 from vita_private.profiles where user_id=p_user and tenant_id=p_tenant and status='active' and adult_eligible for update;
 if not found then return null; end if;
 select * into g from vita_private.consents where user_id=p_user and tenant_id=p_tenant and scope='microphone.live' for update;
 if not found then return null; end if;
 select * into r from vita_private.budget_reservations where user_id=p_user and tenant_id=p_tenant and request_id=p_request;
 if not found then return null; end if;
 perform 1 from vita_private.budget_periods where user_id=p_user and tenant_id=p_tenant and period=r.period for update;
 select * into r from vita_private.budget_reservations where user_id=p_user and tenant_id=p_tenant and request_id=p_request for update;
 if r.state<>'reserved' then return null; end if;
 select * into j from vita_private.voice_jobs where user_id=p_user and tenant_id=p_tenant and request_id=p_request for update;
 if not found or j.state<>'pending' then return null; end if;
 n:=clock_timestamp();
 if p_session is distinct from j.auth_session_id or p_session_expires is null or p_session_expires<=n or j.deadline<=n or j.deadline>least(p_session_expires,g.expires_at) or g.status<>'granted' or g.policy_version<>'vita-consent-v1' or g.granted_at>n then return null; end if;
 c:=gen_random_uuid();
 update vita_private.voice_jobs set state='dispatching',claim_id=c,claimed_at=n where user_id=p_user and tenant_id=p_tenant and request_id=p_request;
 return c;
end $$;
-- A matching immutable claim may record exactly one result. No automatic retry
-- or budget release here: verified settlement/reconciliation is separate.
create function vita_private.record_voice_outcome(p_user uuid,p_tenant uuid,p_request text,p_claim uuid,p_state text,p_outcome text)
returns text language plpgsql security invoker set search_path=pg_catalog,vita_private as $$
declare j vita_private.voice_jobs%rowtype;
begin
 if p_claim is null or p_state is null or p_state not in ('accepted','uncertain','not_dispatched','rejected_no_charge') or p_outcome is null or p_outcome !~ '^[A-Za-z0-9_-]{1,128}$' then return 'INVALID_OUTCOME'; end if;
 select * into j from vita_private.voice_jobs where user_id=p_user and tenant_id=p_tenant and request_id=p_request for update;
 if not found or j.claim_id is distinct from p_claim then return 'CLAIM_MISMATCH'; end if;
 if j.state=p_state and j.outcome_id=p_outcome then return 'REPLAY'; end if;
 if j.state<>'dispatching' then return 'TERMINAL'; end if;
 update vita_private.voice_jobs set state=p_state,outcome_id=p_outcome where user_id=p_user and tenant_id=p_tenant and request_id=p_request;
 return 'RECORDED';
end $$;
revoke all on function vita_private.queue_voice(uuid,uuid,uuid,timestamptz,timestamptz,date,text,text,text,text,bigint) from public,anon,authenticated,service_role;
revoke all on function vita_private.claim_voice(uuid,uuid,text,uuid,timestamptz) from public,anon,authenticated,service_role;
revoke all on function vita_private.record_voice_outcome(uuid,uuid,text,uuid,text,text) from public,anon,authenticated,service_role;
commit;
