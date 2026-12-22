create schema extensions;
create schema auth;
create role authenticated;
create role anon;
grant usage on schema auth to public;
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create table auth.users(id uuid primary key,raw_user_meta_data jsonb);
create publication supabase_realtime;
