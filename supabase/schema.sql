-- RepWise: one row per workout, private to its owner.
create table if not exists public.workouts (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  data jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.workouts enable row level security;

drop policy if exists "Read own workouts" on public.workouts;
drop policy if exists "Add own workouts" on public.workouts;
drop policy if exists "Change own workouts" on public.workouts;
drop policy if exists "Delete own workouts" on public.workouts;
create policy "Read own workouts" on public.workouts for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own workouts" on public.workouts for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change own workouts" on public.workouts for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own workouts" on public.workouts for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.workouts from anon;
grant select, insert, update, delete on public.workouts to authenticated;

-- Tiny call for the keep-alive job, so the free project never pauses for inactivity.
create or replace function public.ping() returns timestamptz language sql stable as $$ select now() $$;
revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;

-- Friends: each signed-in user shares weekly stats with their friends only.
create table if not exists public.friend_stats (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null default '' check (char_length(name) <= 40),
  code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  week_start date,
  week_workouts int not null default 0,
  week_minutes int not null default 0,
  streak int not null default 0,
  last_workout date,
  updated_at timestamptz not null default now()
);

-- Friendships are stored both ways and only changed through add_friend / remove_friend.
create table if not exists public.follows (
  follower uuid not null references auth.users on delete cascade,
  followee uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);

create table if not exists public.cheers (
  id bigint generated always as identity primary key,
  from_user uuid not null default auth.uid() references auth.users on delete cascade,
  to_user uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists cheers_to_user on public.cheers (to_user, created_at desc);

alter table public.friend_stats enable row level security;
alter table public.follows enable row level security;
alter table public.cheers enable row level security;

create or replace function public.is_friend(other uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from follows where follower = auth.uid() and followee = other)
$$;

drop policy if exists "Read own and friends' stats" on public.friend_stats;
drop policy if exists "Add own stats" on public.friend_stats;
drop policy if exists "Change own stats" on public.friend_stats;
create policy "Read own and friends' stats" on public.friend_stats for select to authenticated
  using ((select auth.uid()) = user_id or public.is_friend(user_id));
create policy "Add own stats" on public.friend_stats for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change own stats" on public.friend_stats for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Read own friendships" on public.follows;
create policy "Read own friendships" on public.follows for select to authenticated using ((select auth.uid()) = follower);

drop policy if exists "Read own cheers" on public.cheers;
drop policy if exists "Cheer friends" on public.cheers;
create policy "Read own cheers" on public.cheers for select to authenticated using ((select auth.uid()) in (from_user, to_user));
create policy "Cheer friends" on public.cheers for insert to authenticated with check ((select auth.uid()) = from_user and public.is_friend(to_user));

revoke all on public.friend_stats, public.follows, public.cheers from anon;
grant select, insert, update on public.friend_stats to authenticated;
grant select on public.follows to authenticated;
grant select, insert on public.cheers to authenticated;

create or replace function public.add_friend(friend_code text) returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  them uuid;
  their_name text;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  select user_id, name into them, their_name from friend_stats where code = upper(trim(friend_code));
  if them is null then raise exception 'No one has that code.'; end if;
  if them = me then raise exception 'That''s your own code.'; end if;
  insert into follows (follower, followee) values (me, them), (them, me) on conflict do nothing;
  return their_name;
end $$;

create or replace function public.remove_friend(friend uuid) returns void language sql security definer set search_path = public as $$
  delete from follows where (follower = auth.uid() and followee = friend) or (follower = friend and followee = auth.uid())
$$;

revoke all on function public.is_friend(uuid), public.add_friend(text), public.remove_friend(uuid) from public;
grant execute on function public.is_friend(uuid), public.add_friend(text), public.remove_friend(uuid) to authenticated;

-- Workout reminders: one row per device that allowed notifications. The send-reminders edge
-- function (run every 5 minutes by pg_cron) pushes to devices whose local reminder time has come.
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  p256dh text not null,
  auth text not null,
  remind_at time not null,
  time_zone text not null,
  days smallint[] not null default '{0,1,2,3,4,5,6}', -- 0 = Monday
  last_sent date,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "Manage own subscriptions" on public.push_subscriptions;
create policy "Manage own subscriptions" on public.push_subscriptions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.push_subscriptions from anon;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
