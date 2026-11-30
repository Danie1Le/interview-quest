-- Sync storage (spec 4.8, ADR 0004). Paste once into the Supabase SQL editor of the project.
-- The anon key in the app is public; row-level security below is what keeps each learner to their own row.

-- One row per learner: the same data a backup file holds (state + boards), with per-entry change times.
create table public.progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null check (octet_length(data::text) < 1000000), -- under 1 MB of JSON
  updated_at timestamptz not null default now()
);

alter table public.progress enable row level security;
-- Only the four rights the policies below cover. TRUNCATE (which skips row-level security), REFERENCES
-- and TRIGGER come with Supabase's default grants, so they are taken back from both roles.
revoke all on public.progress from anon, authenticated;
grant select, insert, update, delete on public.progress to authenticated;

-- Signed-in learners only, and only their own row. No policy for anon, so it sees nothing.
create policy "progress: read own row" on public.progress
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "progress: insert own row" on public.progress
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "progress: update own row" on public.progress
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "progress: delete own row" on public.progress
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Delete my synced data: removes the caller's account (and so their email); the cascade removes their row.
-- Security definer so it may delete from auth.users, which callers cannot touch; it only ever deletes
-- the caller. An empty search_path and fully qualified names keep it from running anyone else's objects.
create function public.delete_my_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = (select auth.uid());
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
