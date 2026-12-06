-- Disposable database proposal only; apply after schema-proposal.sql.
-- Server-owned procedures; not exposed to browser or Data API roles.
begin;
create table vita_private.budget_periods (
 user_id uuid not null, tenant_id uuid not null,
 period date not null check(extract(day from period)=1),
 limit_micro bigint not null check(limit_micro between 0 and 1000000000000),
 spent_micro bigint not null default 0 check(spent_micro>=0),
 reserved_micro bigint not null default 0 check(reserved_micro>=0),
 primary key(user_id,tenant_id,period),
 foreign key(user_id,tenant_id) references vita_private.profiles(user_id,tenant_id) on delete restrict
);
create table vita_private.budget_reservations (
 user_id uuid not null, tenant_id uuid not null, period date not null,
 request_id text not null check(request_id ~ '^[A-Za-z0-9_-]{1,128}$'),
 quote_id text not null check(quote_id ~ '^[A-Za-z0-9_-]{1,128}$'),
 provider text not null check(provider ~ '^[A-Za-z0-9_-]{1,128}$'),
 model text not null check(model ~ '^[A-Za-z0-9_-]{1,128}$'),
 amount_micro bigint not null check(amount_micro between 1 and 1000000000000),
 state text not null default 'reserved' check(state in ('reserved','settled','cancelled')),
 actual_micro bigint check(actual_micro between 0 and 1000000000000),
 receipt_id text check(receipt_id ~ '^[A-Za-z0-9_-]{1,128}$'),
 evidence_id text check(evidence_id ~ '^[A-Za-z0-9_-]{1,128}$'),
 created_at timestamptz not null default now(),
 primary key(user_id,tenant_id,request_id),
 foreign key(user_id,tenant_id,period) references vita_private.budget_periods(user_id,tenant_id,period) on delete restrict,
 unique(provider,receipt_id),
 check((state='reserved' and actual_micro is null and receipt_id is null and evidence_id is null)
 or (state='settled' and actual_micro is not null and receipt_id is not null and evidence_id is null)
 or (state='cancelled' and actual_micro is null and receipt_id is null and evidence_id is not null))
);
create index budget_reservations_period on vita_private.budget_reservations(user_id,tenant_id,period);
alter table vita_private.budget_periods enable row level security;
alter table vita_private.budget_reservations enable row level security;
revoke all on vita_private.budget_periods,vita_private.budget_reservations from public,anon,authenticated,service_role;

-- Trusted backend inputs only. Lock the owner row before period and reservation
-- so duplicate request IDs across periods and concurrent starts serialize.
create function vita_private.reserve_budget(p_user uuid,p_tenant uuid,p_period date,p_request text,p_quote text,p_provider text,p_model text,p_amount bigint)
returns text language plpgsql security invoker set search_path=pg_catalog,vita_private as $$
declare b vita_private.budget_periods%rowtype; r vita_private.budget_reservations%rowtype;
begin
 if p_amount is null or p_amount not between 1 and 1000000000000 or p_period is null or extract(day from p_period)<>1 or
    p_request is null or p_request !~ '^[A-Za-z0-9_-]{1,128}$' or p_quote is null or p_quote !~ '^[A-Za-z0-9_-]{1,128}$' or
    p_provider is null or p_provider !~ '^[A-Za-z0-9_-]{1,128}$' or p_model is null or p_model !~ '^[A-Za-z0-9_-]{1,128}$' then return 'INVALID_QUOTE'; end if;
 perform 1 from vita_private.profiles where user_id=p_user and tenant_id=p_tenant and status='active' for update;
 if not found then return 'SCOPE_MISMATCH'; end if;
 select * into r from vita_private.budget_reservations where user_id=p_user and tenant_id=p_tenant and request_id=p_request;
 if found then
  if r.period=p_period and r.quote_id=p_quote and r.provider=p_provider and r.model=p_model and r.amount_micro=p_amount then return 'REPLAY'; end if;
  return 'IDEMPOTENCY_CONFLICT';
 end if;
 select * into b from vita_private.budget_periods where user_id=p_user and tenant_id=p_tenant and period=p_period for update;
 if not found then return 'BUDGET_UNAVAILABLE'; end if;
 if b.spent_micro>b.limit_micro or b.reserved_micro>b.limit_micro-b.spent_micro or p_amount>b.limit_micro-b.spent_micro-b.reserved_micro then return 'BUDGET_EXCEEDED'; end if;
 insert into vita_private.budget_reservations(user_id,tenant_id,period,request_id,quote_id,provider,model,amount_micro) values(p_user,p_tenant,p_period,p_request,p_quote,p_provider,p_model,p_amount);
 update vita_private.budget_periods set reserved_micro=reserved_micro+p_amount where user_id=p_user and tenant_id=p_tenant and period=p_period;
 return 'RESERVED';
end $$;

-- Trusted provider receipt or confirmed no-charge proof; never client supplied.
create function vita_private.finish_budget(p_user uuid,p_tenant uuid,p_request text,p_mode text,p_actual bigint,p_proof text)
returns text language plpgsql security invoker set search_path=pg_catalog,vita_private as $$
declare r vita_private.budget_reservations%rowtype;
begin
 if p_mode is null or p_mode not in ('settle','cancel') or p_proof is null or p_proof !~ '^[A-Za-z0-9_-]{1,128}$' then return 'INVALID_PROOF'; end if;
 if (p_mode='settle' and (p_actual is null or p_actual not between 0 and 1000000000000)) or (p_mode='cancel' and p_actual is not null) then return 'INVALID_AMOUNT'; end if;
 -- Allow reconciliation even for a disabled account.
 perform 1 from vita_private.profiles where user_id=p_user and tenant_id=p_tenant for update;
 if not found then return 'SCOPE_MISMATCH'; end if;
 select * into r from vita_private.budget_reservations where user_id=p_user and tenant_id=p_tenant and request_id=p_request for update;
 if not found then return 'RESERVATION_NOT_FOUND'; end if;
 if r.state<>'reserved' then
  if (p_mode='settle' and r.state='settled' and r.actual_micro=p_actual and r.receipt_id=p_proof) or
     (p_mode='cancel' and r.state='cancelled' and r.evidence_id=p_proof) then return 'REPLAY'; end if;
  return 'TERMINAL_RESERVATION';
 end if;
 perform 1 from vita_private.budget_periods where user_id=p_user and tenant_id=p_tenant and period=r.period for update;
 if p_mode='settle' then
  begin
   update vita_private.budget_reservations set state='settled',actual_micro=p_actual,receipt_id=p_proof where user_id=p_user and tenant_id=p_tenant and request_id=p_request;
  exception when unique_violation then return 'DUPLICATE_RECEIPT'; end;
 else
  update vita_private.budget_reservations set state='cancelled',evidence_id=p_proof where user_id=p_user and tenant_id=p_tenant and request_id=p_request;
 end if;
 update vita_private.budget_periods set reserved_micro=reserved_micro-r.amount_micro,spent_micro=spent_micro+coalesce(p_actual,0)
 where user_id=p_user and tenant_id=p_tenant and period=r.period;
 return case when p_mode='settle' then 'SETTLED' else 'CANCELLED' end;
end $$;
revoke all on function vita_private.reserve_budget(uuid,uuid,date,text,text,text,text,bigint) from public,anon,authenticated,service_role;
revoke all on function vita_private.finish_budget(uuid,uuid,text,text,bigint,text) from public,anon,authenticated,service_role;
commit;
