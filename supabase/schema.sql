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
