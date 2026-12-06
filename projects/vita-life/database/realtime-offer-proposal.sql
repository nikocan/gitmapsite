-- Private proposal; requires durable quotes and voice outbox.
begin;
alter table vita_private.voice_jobs add column offer_digest text check(offer_digest is null or offer_digest ~ '^[0-9a-f]{64}$');
create function vita_private.claim_realtime_offer(p_user uuid,p_tenant uuid,p_request text,p_session uuid,p_session_expires timestamptz,p_digest text)
returns table(claim_id uuid,model text,deadline timestamptz)
language plpgsql security invoker set search_path=pg_catalog,vita_private as $$
declare c uuid;
begin
 if p_digest is null or p_digest !~ '^[0-9a-f]{64}$' then return; end if;
 perform 1 from vita_private.profiles where user_id=p_user and tenant_id=p_tenant and status='active' and adult_eligible for update;
 if not found then return; end if;
 if not exists(select 1 from vita_private.voice_jobs j join vita_private.budget_reservations b using(user_id,tenant_id,request_id) join vita_private.voice_quotes q on q.user_id=j.user_id and q.tenant_id=j.tenant_id and q.consumed_request_id=j.request_id where j.user_id=p_user and j.tenant_id=p_tenant and j.request_id=p_request and j.auth_session_id=p_session and j.state='pending' and j.offer_digest is null and b.state='reserved' and b.provider='openai' and q.auth_session_id=j.auth_session_id and q.quote_id=b.quote_id and q.provider=b.provider and q.model=b.model and q.amount_micro=b.amount_micro) then return; end if;
 c:=vita_private.claim_voice(p_user,p_tenant,p_request,p_session,p_session_expires);
 if c is null then return; end if;
 update vita_private.voice_jobs j set offer_digest=p_digest where j.user_id=p_user and j.tenant_id=p_tenant and j.request_id=p_request and j.claim_id=c and j.offer_digest is null;
 if not found then raise exception 'OFFER_BIND_FAILED'; end if;
 return query select j.claim_id,b.model,j.deadline from vita_private.voice_jobs j join vita_private.budget_reservations b using(user_id,tenant_id,request_id) where j.user_id=p_user and j.tenant_id=p_tenant and j.request_id=p_request and j.claim_id=c;
end $$;
revoke all on function vita_private.claim_realtime_offer(uuid,uuid,text,uuid,timestamptz,text) from public,anon,authenticated,service_role;
commit;
