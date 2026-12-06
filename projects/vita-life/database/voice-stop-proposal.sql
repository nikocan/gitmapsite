-- Private proposal. Requires realtime-offer-proposal and realtime-closure-proposal.
begin;
alter table vita_private.voice_jobs add column stop_requested_at timestamptz;
-- Serialize against claim_voice via the owner row and job lock. A never-claimed
-- pending job is proven not dispatched by this transition, not by a client claim.
create function vita_private.stop_voice_request(p_user uuid,p_tenant uuid,p_request text,p_session uuid)
returns text language plpgsql security invoker set search_path=pg_catalog,vita_private as $$
declare j vita_private.voice_jobs%rowtype; c vita_private.realtime_calls%rowtype; r text; n timestamptz:=clock_timestamp();
begin
 if p_session is null or p_request is null then return 'INVALID'; end if;
 perform 1 from vita_private.profiles where user_id=p_user and tenant_id=p_tenant for update;
 if not found then return 'NOT_FOUND'; end if;
 select * into j from vita_private.voice_jobs where user_id=p_user and tenant_id=p_tenant and request_id=p_request and auth_session_id=p_session for update;
 if not found then return 'NOT_FOUND'; end if;
 if j.state='pending' and j.claim_id is null and j.offer_digest is null then
  update vita_private.voice_jobs set state='not_dispatched',claim_id=gen_random_uuid(),claimed_at=n,outcome_id='cancelled_before_dispatch',stop_requested_at=n where user_id=p_user and tenant_id=p_tenant and request_id=p_request;
  r:=vita_private.finish_budget(p_user,p_tenant,p_request,'cancel',null,'cancelled_before_dispatch');
  if r<>'CANCELLED' then raise exception 'PENDING_CANCEL_FAILED'; end if;
  return 'CANCELLED_BEFORE_DISPATCH';
 end if;
 update vita_private.voice_jobs set stop_requested_at=coalesce(stop_requested_at,n) where user_id=p_user and tenant_id=p_tenant and request_id=p_request;
 select * into c from vita_private.realtime_calls where user_id=p_user and tenant_id=p_tenant and request_id=p_request for update;
 if found then
  r:=vita_private.request_realtime_closure(p_user,p_tenant,p_request,c.provider_session_id,'user_hangup');
  if r not in ('REQUESTED','REPLAY') then raise exception 'CLOSURE_QUEUE_FAILED'; end if;
  return 'CLOSURE_REQUESTED';
 end if;
 -- Dispatch may be in flight. The durable stop marker blocks delivery and a
 -- subsequently bound provider call is queued for closure. Keep budget reserved.
 return 'STOP_RECORDED';
end $$;
revoke all on function vita_private.stop_voice_request(uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
commit;
