-- Disposable database only.
begin;
insert into auth.users(id) values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
insert into vita_private.profiles(user_id,tenant_id) values
 ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001'),
 ('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002');
insert into vita_private.budget_periods(user_id,tenant_id,period,limit_micro) values
 ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','2026-12-01',1000),
 ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','2027-01-01',1000);
do $$
declare u uuid:='00000000-0000-0000-0000-000000000001'; t uuid:='10000000-0000-0000-0000-000000000001'; p date:='2026-12-01'; r text;
begin
 foreach r in array array['anon','authenticated','service_role'] loop
  if has_schema_privilege(r,'vita_private','USAGE') or has_table_privilege(r,'vita_private.budget_periods','SELECT,INSERT,UPDATE,DELETE') or has_table_privilege(r,'vita_private.budget_reservations','SELECT,INSERT,UPDATE,DELETE') or has_function_privilege(r,'vita_private.reserve_budget(uuid,uuid,date,text,text,text,text,bigint)','EXECUTE') or has_function_privilege(r,'vita_private.finish_budget(uuid,uuid,text,text,bigint,text)','EXECUTE') then raise exception 'Unexpected grant: %',r; end if;
 end loop;
 if vita_private.reserve_budget(u,t,p,'r1','q1','voice','eco',600)<>'RESERVED' then raise exception 'Reserve failed'; end if;
 if vita_private.reserve_budget(u,t,p,'r1','q1','voice','eco',600)<>'REPLAY' then raise exception 'Replay failed'; end if;
 if vita_private.reserve_budget(u,t,'2027-01-01','r1','q1','voice','eco',600)<>'IDEMPOTENCY_CONFLICT' then raise exception 'Cross period duplicate'; end if;
 if vita_private.reserve_budget(u,t,p,'r2','q2','voice','eco',401)<>'BUDGET_EXCEEDED' then raise exception 'Overbudget accepted'; end if;
 if vita_private.reserve_budget(u,'10000000-0000-0000-0000-000000000002',p,'r2','q2','voice','eco',1)<>'SCOPE_MISMATCH' then raise exception 'Foreign tenant accepted'; end if;
 if vita_private.reserve_budget(u,t,p,'r2','q2','voice','eco',400)<>'RESERVED' then raise exception 'Exact remainder denied'; end if;
 if vita_private.finish_budget(u,t,'r1','settle',200,'receipt1')<>'SETTLED' then raise exception 'Settlement failed'; end if;
 if vita_private.finish_budget(u,t,'r1','settle',200,'receipt1')<>'REPLAY' then raise exception 'Settlement replay failed'; end if;
 if vita_private.finish_budget(u,t,'r2','settle',200,'receipt1')<>'DUPLICATE_RECEIPT' then raise exception 'Duplicate receipt accepted'; end if;
 if vita_private.finish_budget(u,t,'r2','cancel',null,'proof2')<>'CANCELLED' then raise exception 'Cancellation failed'; end if;
 if vita_private.finish_budget(u,t,'r2','settle',200,'receipt2')<>'TERMINAL_RESERVATION' then raise exception 'Terminal reservation reopened'; end if;
 if not exists(select 1 from vita_private.budget_periods where user_id=u and tenant_id=t and period=p and spent_micro=200 and reserved_micro=0) then raise exception 'Wrong balance'; end if;
 if vita_private.reserve_budget(u,t,p,'r3','q3','voice','eco',800)<>'RESERVED' then raise exception 'Third reserve failed'; end if;
 if vita_private.finish_budget(u,t,'r3','settle',900,'receipt3')<>'SETTLED' then raise exception 'Overrun must be recorded'; end if;
 if vita_private.reserve_budget(u,t,p,'r4','q4','voice','eco',1)<>'BUDGET_EXCEEDED' then raise exception 'Overrun must block new dispatch'; end if;
 if not exists(select 1 from vita_private.budget_periods where user_id=u and tenant_id=t and period=p and spent_micro=1100 and reserved_micro=0) then raise exception 'Overrun accounting wrong'; end if;
end $$;
rollback;
select 'VITA durable budget checks passed' as result;
-- Committed fixture for two independent concurrent CI connections; disposable only.
insert into auth.users(id) values ('00000000-0000-0000-0000-000000000003');
insert into vita_private.profiles(user_id,tenant_id) values ('00000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000003');
insert into vita_private.budget_periods(user_id,tenant_id,period,limit_micro) values ('00000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000003','2026-12-01',1000);
