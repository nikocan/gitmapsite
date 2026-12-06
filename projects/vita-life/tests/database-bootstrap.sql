-- Disposable PostgreSQL CI only. Mimics auth.users and role names; not Supabase Auth.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users(id uuid primary key);
