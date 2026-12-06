-- Private PostgreSQL proposal; apply only after voice-outbox-proposal.sql.
-- Inputs are server-owned verified quotes and freshly verified auth context.
begin;
create table vita_private.voice_quotes (
 user_id uuid not null, tenant_id uuid not null, quote_id text not null check(quote_id ~ '^[A-Za-z0-9_-]{1,128}$'),
 auth_session_id uuid not null, provider text not null check(provider='openai'),
 model text not null check(model ~ '^[A-Za-z0-9_-]{1,128}$'), catalog_version text not null check(catalog_version ~ '^[A-Za-z0-9_-]{1,128}$'),
 amount_micro bigint not null check(amount_micro between 1 and 1000000000000),
 max_ms integer not null check(max_ms between 1000 and 3600000),
 period date not null check(extract(day from period)=1),
 issued_at timestamptz not null, expires_at timestamptz not null,
 consumed_request_id text, consumed_at timestamptz,
 primary key(user_id,tenant_id,quote_id),
 foreign key(user_id,tenant_id) references vita_private.profiles(user_id,tenant_id) on delete restrict,
 foreign key(user_id,tenant_id,consumed_request_id) references vita_private.voice_jobs(user_id,tenant_id,request_id) on delete restrict,
 unique(user_id,tenant_id,consumed_request_id),
 check(expires_at>issued_at and expires_at<=issued_at+interval '120 seconds'),
 check(period=(date_trunc('month',issued_at at time zone 'UTC'))::date),
 check(expires_at+make_interval(secs=>max_ms/1000.0)<=((period+interval '1 month') at time zone 'UTC')),
 check((consumed_request_id is null and consumed_at is null) or (consumed_request_id is not null and consumed_at is not null))
);
alter table vita_private.voice_quotes enable row level security;
revoke all on vita_private.voice_quotes from public,anon,authenticated,service_role;
-- Lock profile first, consistent with queue_voice. Quote consumption, reservation
-- and outbox creation occur in one transaction; failed admission leaves quote unused.
create function vita_private.consume_voice_quote(p_user uuid,p_tenant uuid,p_session uuid,p_session_expires timestamptz,p_request text,p_quote text,p_provider text,p_model text,p_amount bigint,p_max_ms integer)
returns table(result text,deadline timestamptz)
language plpgsql security invoker set search_path=pg_catalog,vita_private as $$
declare q vita_private.voice_quotes%rowtype; n timestamptz; d timestamptz; r text;
begin
 if p_session is null or p_session_expires is null or p_request is null or p_request !~ '^[A-Za-z0-9_-]{1,128}$' then return query select 'INVALID_REQUEST'::text,null::timestamptz; return; end if;
 perform 1 from vita_private.profiles where user_id=p_user and tenant_id=p_tenant and status='active' and adult_eligible for update;
 if not found then return query select 'DENIED'::text,null::timestamptz; return; end if;
 select * into q from vita_private.voice_quotes where user_id=p_user and tenant_id=p_tenant and quote_id=p_quote for update;
 n:=clock_timestamp();
 if not found or q.auth_session_id is distinct from p_session or q.provider is distinct from p_provider or q.model is distinct from p_model or q.amount_micro is distinct from p_amount or q.max_ms is distinct from p_max_ms or q.issued_at>n or q.expires_at<=n or q.consumed_request_id is not null then return query select 'QUOTE_UNAVAILABLE'::text,null::timestamptz; return; end if;
 d:=n+make_interval(secs=>q.max_ms/1000.0);
 if d>p_session_expires or d>((q.period+interval '1 month') at time zone 'UTC') then return query select 'INVALID_DEADLINE'::text,null::timestamptz; return; end if;
 r:=vita_private.queue_voice(p_user,p_tenant,p_session,p_session_expires,d,q.period,p_request,q.quote_id,q.provider,q.model,q.amount_micro);
 if r<>'QUEUED' then return query select r,null::timestamptz; return; end if;
 update vita_private.voice_quotes set consumed_request_id=p_request,consumed_at=n where user_id=p_user and tenant_id=p_tenant and quote_id=p_quote;
 return query select 'QUEUED'::text,d;
end $$;
revoke all on function vita_private.consume_voice_quote(uuid,uuid,uuid,timestamptz,text,text,text,text,bigint,integer) from public,anon,authenticated,service_role;
commit;
