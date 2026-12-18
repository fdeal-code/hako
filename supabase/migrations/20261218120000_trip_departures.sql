-- ═════════════════════════════════════════════════════════════
-- HAKO — Point de départ et transport (« Comment vous y allez ? »)
-- Juste après la création d'un voyage (et plus tard depuis ses réglages),
-- on note d'où l'on part et comment : pour tout le groupe (user_id null)
-- ou juste pour soi (user_id = soi). Le départ perso remplace celui du
-- groupe pour la personne. Sert à la carte (trajet aller / retour).
-- Réservé aux membres du voyage ; le départ d'un autre membre ne se
-- modifie pas, celui du groupe se modifie par n'importe quel membre.
-- ═════════════════════════════════════════════════════════════

create table if not exists public.trip_departures (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips(id) on delete cascade,
  user_id    uuid references public.profiles(id) on delete cascade,      -- null = tout le groupe
  place_name text not null check (char_length(trim(place_name)) between 1 and 120),
  lat        double precision,
  lng        double precision,
  mode       text not null default 'undecided' check (mode in ('flight', 'train', 'car', 'bus', 'undecided')),
  booked     boolean not null default false,                               -- transport déjà réservé
  updated_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Un seul départ de groupe et un seul départ par personne et par voyage
create unique index if not exists trip_departures_one_per_scope
  on public.trip_departures (trip_id, coalesce(user_id, '00000000-0000-0000-0000-000000000000'::uuid));

alter table public.trip_departures enable row level security;

drop policy if exists trip_departures_select on public.trip_departures;
create policy trip_departures_select on public.trip_departures for select
  using (public.is_trip_member(trip_id));

drop policy if exists trip_departures_insert on public.trip_departures;
create policy trip_departures_insert on public.trip_departures for insert
  with check (public.is_trip_member(trip_id) and (user_id is null or user_id = auth.uid()));

drop policy if exists trip_departures_update on public.trip_departures;
create policy trip_departures_update on public.trip_departures for update
  using (public.is_trip_member(trip_id) and (user_id is null or user_id = auth.uid()))
  with check (public.is_trip_member(trip_id) and (user_id is null or user_id = auth.uid()));

drop policy if exists trip_departures_delete on public.trip_departures;
create policy trip_departures_delete on public.trip_departures for delete
  using (public.is_trip_member(trip_id) and (user_id is null or user_id = auth.uid()));
