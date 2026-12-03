-- ═════════════════════════════════════════════════════════════
-- HAKO — Anecdotes : le carnet des phrases cultes du groupe
-- Pendant le voyage, n'importe quel membre note ce qu'un autre a dit
-- (140 caractères max), avec le jour et le lieu. Chacun peut voter (un
-- cœur par personne) ; les 4 plus votées iront dans le magazine.
-- Réservé aux membres du voyage ; on ne modifie / supprime que les siennes.
-- ═════════════════════════════════════════════════════════════

create table if not exists public.anecdotes (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips(id) on delete cascade,
  author_id  uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  speaker_id uuid not null references public.profiles(id) on delete cascade, -- qui l'a dit
  content    text not null check (char_length(trim(content)) between 1 and 140),
  day_date   date,                                                           -- jour du voyage
  stop_id    uuid references public.trip_stops(id) on delete set null,
  place      text check (place is null or char_length(place) <= 80),
  created_at timestamptz not null default now()
);

create index if not exists anecdotes_trip_idx on public.anecdotes (trip_id, created_at desc);

create table if not exists public.anecdote_votes (
  anecdote_id uuid not null references public.anecdotes(id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (anecdote_id, user_id)
);

-- Membre du voyage de l'anecdote (sans repasser par la RLS des anecdotes)
create or replace function public.is_anecdote_member(a uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.anecdotes an
      join public.trip_members tm on tm.trip_id = an.trip_id
     where an.id = a and tm.user_id = auth.uid()
  );
$$;

alter table public.anecdotes enable row level security;
alter table public.anecdote_votes enable row level security;

drop policy if exists anecdotes_select on public.anecdotes;
create policy anecdotes_select on public.anecdotes for select
  using (public.is_trip_member(trip_id));

-- On ajoute en son nom, et la personne citée doit faire partie du voyage
drop policy if exists anecdotes_insert on public.anecdotes;
create policy anecdotes_insert on public.anecdotes for insert
  with check (
    author_id = auth.uid()
    and public.is_trip_member(trip_id)
    and exists (select 1 from public.trip_members tm where tm.trip_id = anecdotes.trip_id and tm.user_id = anecdotes.speaker_id)
  );

drop policy if exists anecdotes_update on public.anecdotes;
create policy anecdotes_update on public.anecdotes for update
  using (author_id = auth.uid())
  with check (author_id = auth.uid() and public.is_trip_member(trip_id));

drop policy if exists anecdotes_delete on public.anecdotes;
create policy anecdotes_delete on public.anecdotes for delete
  using (author_id = auth.uid());

drop policy if exists anecdote_votes_select on public.anecdote_votes;
create policy anecdote_votes_select on public.anecdote_votes for select
  using (public.is_anecdote_member(anecdote_id));

drop policy if exists anecdote_votes_insert on public.anecdote_votes;
create policy anecdote_votes_insert on public.anecdote_votes for insert
  with check (user_id = auth.uid() and public.is_anecdote_member(anecdote_id));

drop policy if exists anecdote_votes_delete on public.anecdote_votes;
create policy anecdote_votes_delete on public.anecdote_votes for delete
  using (user_id = auth.uid());

-- Temps réel : les anecdotes et les votes des autres apparaissent sans recharger
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'anecdotes') then
    alter publication supabase_realtime add table public.anecdotes;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'anecdote_votes') then
    alter publication supabase_realtime add table public.anecdote_votes;
  end if;
end $$;
