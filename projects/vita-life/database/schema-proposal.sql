-- Schema proposal for a dedicated VITA LIFE Supabase/PostgreSQL instance.
-- Not an applied migration. Never run in another product's database.
begin;
create schema vita_private;
revoke all on schema vita_private from public, anon, authenticated;
-- v1 deliberately supports one private workspace per user, not shared tenants.
create table vita_private.profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 tenant_id uuid not null unique default gen_random_uuid(),
 status text not null default 'active' check (status in ('active','disabled')),
 adult_eligible boolean not null default false,
 adult_attested_at timestamptz,
 created_at timestamptz not null default now(),
 unique(user_id,tenant_id),
 check (not adult_eligible or adult_attested_at is not null)
);
create table vita_private.characters (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null, tenant_id uuid not null,
 name text not null check (char_length(btrim(name)) between 1 and 60),
 appearance text not null default 'elif' check (appearance in ('elif','arda')),
 style text not null default 'Samimi' check (style in ('Samimi','Enerjik','Sakin')),
 created_at timestamptz not null default now(),
 foreign key(owner_id,tenant_id) references vita_private.profiles(user_id,tenant_id) on delete cascade,
 unique(id,owner_id,tenant_id)
);
create index characters_owner on vita_private.characters(owner_id,tenant_id);
create table vita_private.consents (
 user_id uuid not null, tenant_id uuid not null,
 scope text not null check (scope in ('memory.personal','microphone.live','camera.share','location.share','motion.training','connector.read','connector.write')),
 policy_version text not null check (char_length(policy_version) between 1 and 80),
 status text not null check (status in ('granted','revoked')),
 granted_at timestamptz not null, expires_at timestamptz not null,
 revoked_at timestamptz,
 primary key(user_id,tenant_id,scope),
 foreign key(user_id,tenant_id) references vita_private.profiles(user_id,tenant_id) on delete cascade,
 check(expires_at>granted_at),
 check((status='granted' and revoked_at is null) or (status='revoked' and revoked_at>=granted_at and revoked_at is not null))
);
-- Keep personal memory separate from fictional story data. Never store raw audio/video here.
create table vita_private.personal_memories (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null, tenant_id uuid not null, character_id uuid not null,
 body text not null check (char_length(btrim(body)) between 1 and 4000),
 created_at timestamptz not null default now(),
 foreign key(character_id,owner_id,tenant_id) references vita_private.characters(id,owner_id,tenant_id) on delete cascade
);
create index personal_memories_owner on vita_private.personal_memories(owner_id,tenant_id,character_id);
create table vita_private.fictional_stories (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null, tenant_id uuid not null, character_id uuid not null,
 title text not null check (char_length(btrim(title)) between 1 and 120),
 body text not null check (char_length(btrim(body)) between 1 and 8000),
 created_at timestamptz not null default now(),
 foreign key(character_id,owner_id,tenant_id) references vita_private.characters(id,owner_id,tenant_id) on delete cascade
);
create index fictional_stories_owner on vita_private.fictional_stories(owner_id,tenant_id,character_id);
-- No public policies or browser grants. A least-privilege backend role and
-- transaction-bound authorization are a later gate; do not expose this schema.
alter table vita_private.profiles enable row level security;
alter table vita_private.characters enable row level security;
alter table vita_private.consents enable row level security;
alter table vita_private.personal_memories enable row level security;
alter table vita_private.fictional_stories enable row level security;
revoke all on all tables in schema vita_private from public, anon, authenticated, service_role;
revoke all on schema vita_private from service_role;
commit;
