-- Disposable database only. Run as the test database owner after schema-proposal.sql.
begin;
insert into auth.users(id) values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
insert into vita_private.profiles(user_id,tenant_id) values
 ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001'),
 ('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002');
do $$
declare t text; r text; 
begin
 if exists(select 1 from vita_private.profiles where adult_eligible) then raise exception 'adult flag default must be false'; end if;
 begin
  update vita_private.profiles set adult_eligible=true where user_id='00000000-0000-0000-0000-000000000001';
  raise exception 'adult attestation required';
 exception when check_violation then null; end;
 foreach t in array array['profiles','characters','consents','personal_memories','fictional_stories'] loop
  if not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='vita_private' and c.relname=t and c.relrowsecurity) then raise exception 'RLS disabled: %',t; end if;
  foreach r in array array['anon','authenticated','service_role'] loop
   if has_schema_privilege(r,'vita_private','USAGE') or has_table_privilege(r,'vita_private.'||t,'SELECT,INSERT,UPDATE,DELETE') then raise exception 'Unexpected access: % %',r,t; end if;
  end loop;
 end loop;
end $$;
insert into vita_private.characters(id,owner_id,tenant_id,name) values
 ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Elif');
do $$ begin
 begin
  insert into vita_private.characters(owner_id,tenant_id,name) values ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002','Wrong');
  raise exception 'Cross-tenant character accepted';
 exception when foreign_key_violation then null; end;
 begin
  insert into vita_private.personal_memories(owner_id,tenant_id,character_id,body) values ('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001','Test');
  raise exception 'Cross-owner memory accepted';
 exception when foreign_key_violation then null; end;
 begin
  insert into vita_private.consents(user_id,tenant_id,scope,policy_version,status,granted_at,expires_at) values ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','camera.share','v1','granted',now(),now());
  raise exception 'Invalid consent expiry accepted';
 exception when check_violation then null; end;
 begin
  insert into vita_private.consents(user_id,tenant_id,scope,policy_version,status,granted_at,expires_at) values ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','camera.share','v1','revoked',now(),now()+interval '1 hour');
  raise exception 'Missing revocation timestamp accepted';
 exception when check_violation then null; end;
end $$;
insert into vita_private.consents(user_id,tenant_id,scope,policy_version,status,granted_at,expires_at) values
 ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','camera.share','vita-consent-v1','granted',now(),now()+interval '1 hour');
do $$ begin
 begin
  insert into vita_private.consents select * from vita_private.consents where scope='camera.share';
  raise exception 'Duplicate consent accepted';
 exception when unique_violation then null; end;
end $$;
insert into vita_private.personal_memories(owner_id,tenant_id,character_id,body) values ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','Personal memory');
insert into vita_private.fictional_stories(owner_id,tenant_id,character_id,title,body) values ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','Fiction','Fictional story');
delete from auth.users where id='00000000-0000-0000-0000-000000000001';
do $$ begin
 if exists(select 1 from vita_private.profiles where user_id='00000000-0000-0000-0000-000000000001') or exists(select 1 from vita_private.characters) or exists(select 1 from vita_private.consents) or exists(select 1 from vita_private.personal_memories) or exists(select 1 from vita_private.fictional_stories) then raise exception 'Cascade cleanup failed'; end if;
 if (select count(*) from vita_private.profiles)<>1 then raise exception 'Other tenant removed'; end if;
end $$;
rollback;
select 'VITA schema checks passed' as result;
