-- ═════════════════════════════════════════════════════════════
-- HAKO — Album amélioré : likes, épingle « magazine », date de prise de vue
-- - photo_likes : un cœur par membre et par photo ; les plus likées
--   alimentent le best-of du magazine.
-- - trip_photos.pinned : « Épingler dans le magazine » (elle apparaîtra quoi
--   qu'il arrive). N'importe quel membre peut épingler ; on passe par une
--   fonction pour ne permettre de changer QUE cette colonne.
-- - trip_photos.taken_at : date et heure de la photo (EXIF), pour la ranger
--   dans son jour du voyage (day_date existait déjà, jamais rempli).
-- ═════════════════════════════════════════════════════════════

alter table public.trip_photos add column if not exists pinned boolean not null default false;
alter table public.trip_photos add column if not exists taken_at timestamp; -- heure locale de la photo

create table if not exists public.photo_likes (
  photo_id   uuid not null references public.trip_photos(id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (photo_id, user_id)
);

-- Membre du voyage de la photo (sans repasser par la RLS de trip_photos)
create or replace function public.is_photo_member(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.trip_photos ph
      join public.trip_members tm on tm.trip_id = ph.trip_id
     where ph.id = p and tm.user_id = auth.uid()
  );
$$;

alter table public.photo_likes enable row level security;

drop policy if exists photo_likes_select on public.photo_likes;
create policy photo_likes_select on public.photo_likes for select
  using (public.is_photo_member(photo_id));

drop policy if exists photo_likes_insert on public.photo_likes;
create policy photo_likes_insert on public.photo_likes for insert
  with check (user_id = auth.uid() and public.is_photo_member(photo_id));

drop policy if exists photo_likes_delete on public.photo_likes;
create policy photo_likes_delete on public.photo_likes for delete
  using (user_id = auth.uid());

-- Épingler / désépingler une photo du voyage (membres uniquement)
create or replace function public.set_photo_pinned(p_photo uuid, p_pinned boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_photo_member(p_photo) then
    raise exception 'Photo introuvable ou accès refusé' using errcode = '42501';
  end if;
  update public.trip_photos set pinned = p_pinned where id = p_photo;
end $$;

revoke all on function public.set_photo_pinned(uuid, boolean) from public, anon;
grant execute on function public.set_photo_pinned(uuid, boolean) to authenticated;

-- Temps réel : les likes des autres apparaissent sans recharger
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'photo_likes') then
    alter publication supabase_realtime add table public.photo_likes;
  end if;
end $$;
