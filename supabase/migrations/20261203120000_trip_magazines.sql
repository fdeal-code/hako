-- ═════════════════════════════════════════════════════════════
-- HAKO — Magazine : le plan du numéro retouché par le groupe
-- HAKO pré-assemble le magazine ; quand quelqu'un réordonne, change un
-- style, supprime ou ajoute une page, le plan (liste de modèles) est
-- enregistré ici, une ligne par voyage, pour que tout le groupe voie le
-- même numéro. Sans ligne : le plan proposé par HAKO.
-- Réservé aux membres du voyage.
-- ═════════════════════════════════════════════════════════════

create table if not exists public.trip_magazines (
  trip_id    uuid primary key references public.trips(id) on delete cascade,
  specs      jsonb not null check (jsonb_typeof(specs) = 'array' and jsonb_array_length(specs) <= 200),
  updated_by uuid not null default auth.uid() references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.trip_magazines enable row level security;

drop policy if exists trip_magazines_select on public.trip_magazines;
create policy trip_magazines_select on public.trip_magazines for select
  using (public.is_trip_member(trip_id));

drop policy if exists trip_magazines_insert on public.trip_magazines;
create policy trip_magazines_insert on public.trip_magazines for insert
  with check (public.is_trip_member(trip_id) and updated_by = auth.uid());

drop policy if exists trip_magazines_update on public.trip_magazines;
create policy trip_magazines_update on public.trip_magazines for update
  using (public.is_trip_member(trip_id))
  with check (public.is_trip_member(trip_id) and updated_by = auth.uid());

-- « Revenir au magazine proposé par HAKO »
drop policy if exists trip_magazines_delete on public.trip_magazines;
create policy trip_magazines_delete on public.trip_magazines for delete
  using (public.is_trip_member(trip_id));
