-- ═════════════════════════════════════════════════════════════
-- HAKO — Invitation en carte d'embarquement (Figma 945:4513)
-- get_invite_preview renvoie en plus : la photo de qui invite, les étapes
-- (noms, dans l'ordre) et les 3 premiers membres avec leur photo.
-- Mêmes règles qu'avant : lisible sans compte avec un lien valide
-- (SECURITY DEFINER), rien d'autre du voyage n'est exposé. Les anciennes
-- clés restent : les versions précédentes de l'app continuent de marcher.
-- Test : supabase/tests/invite_preview_test.sql
-- ═════════════════════════════════════════════════════════════

create or replace function public.get_invite_preview(p_token text)
returns json
language sql
security definer
stable
set search_path = public
as $$
  select json_build_object(
    'trip_id',            t.id,
    'name',               t.name,
    'destination',        t.destination,
    'start_date',         t.start_date,
    'end_date',           t.end_date,
    'cover_image_url',    t.cover_image_url,
    'budget_per_person',  t.budget_per_person,
    'inviter',            public.nickname_of(l.created_by),
    'inviter_avatar_url', (select p.avatar_url from public.profiles p where p.id = l.created_by),
    'member_count',       (select count(*) from public.trip_members tm where tm.trip_id = t.id),
    'member_names',       coalesce((
                            select json_agg(public.nickname_of(m.user_id))
                            from (select user_id from public.trip_members where trip_id = t.id limit 3) m
                          ), '[]'::json),
    'members',            coalesce((
                            select json_agg(json_build_object('name', public.nickname_of(m.user_id), 'avatar_url', p.avatar_url))
                            from (select user_id from public.trip_members where trip_id = t.id limit 3) m
                            left join public.profiles p on p.id = m.user_id
                          ), '[]'::json),
    'stops',              coalesce((
                            select json_agg(s.place_name order by s.position)
                            from public.trip_stops s where s.trip_id = t.id
                          ), '[]'::json),
    'wish_count',         (select count(*) from public.wishes w where w.trip_id = t.id and w.status <> 'archived'),
    'already_member',     (auth.uid() is not null and public.is_trip_member(t.id))
  )
  from public.trip_invite_links l
  join public.trips t on t.id = l.trip_id
  where l.token = p_token and not l.revoked;
$$;

grant execute on function public.get_invite_preview(text) to anon, authenticated;
