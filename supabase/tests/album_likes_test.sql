-- HAKO — Test de l'album amélioré (migration 20261203110000)
-- A et B sont membres d'un voyage, X n'en est pas membre.
-- Le bloc se termine TOUJOURS par une exception : rien n'est modifié.
--   npx supabase db query --linked -f supabase/tests/album_likes_test.sql

do $$
declare
  a uuid; b uuid; x uuid; trip uuid; ph uuid;
  n integer; pin boolean;
  ok text := ''; ko text := '';
begin
  select m1.trip_id, m1.user_id, m2.user_id into trip, a, b
    from public.trip_members m1 join public.trip_members m2 on m2.trip_id = m1.trip_id and m2.user_id <> m1.user_id
   limit 1;
  if trip is null then raise exception 'Aucun voyage à deux membres'; end if;
  select p.id into x from public.profiles p
   where not exists (select 1 from public.trip_members tm where tm.trip_id = trip and tm.user_id = p.id) limit 1;

  perform set_config('role', 'authenticated', true);

  -- ═══ A ajoute une photo et l'aime ═══
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  insert into public.trip_photos (trip_id, uploaded_by, photo_url, day_date, taken_at)
    values (trip, a, 'https://example.com/test.jpg', '2027-06-04', '2027-06-04 21:12') returning id into ph;
  insert into public.photo_likes (photo_id, user_id) values (ph, a);
  begin
    insert into public.photo_likes (photo_id, user_id) values (ph, a);
    ko := ko || ' | double like accepté';
  exception when others then ok := ok || ' | un like par personne'; end;

  -- ═══ B aime et épingle ═══
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  insert into public.photo_likes (photo_id, user_id) values (ph, b);
  select count(*) into n from public.photo_likes where photo_id = ph;
  if n = 2 then ok := ok || ' | B voit les 2 likes'; else ko := ko || ' | likes vus : ' || n; end if;
  begin
    insert into public.photo_likes (photo_id, user_id) values (ph, a);
    ko := ko || ' | FUITE : B like au nom de A';
  exception when others then ok := ok || ' | on like en son nom'; end;
  perform public.set_photo_pinned(ph, true);
  select pinned into pin from public.trip_photos where id = ph;
  if pin then ok := ok || ' | B épingle la photo'; else ko := ko || ' | B ne peut pas épingler'; end if;
  update public.trip_photos set photo_url = 'https://pirate.example' where id = ph;
  get diagnostics n = row_count;
  if n = 0 then ok := ok || ' | B ne modifie pas la photo de A'; else ko := ko || ' | FUITE : B modifie la photo'; end if;
  delete from public.photo_likes where photo_id = ph and user_id = a;
  get diagnostics n = row_count;
  if n = 0 then ok := ok || ' | B ne retire pas le like de A'; else ko := ko || ' | FUITE : B retire le like de A'; end if;

  -- ═══ X (hors voyage) ═══
  if x is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
    select count(*) into n from public.photo_likes where photo_id = ph;
    if n = 0 then ok := ok || ' | X ne voit pas les likes'; else ko := ko || ' | FUITE : X voit les likes'; end if;
    begin
      insert into public.photo_likes (photo_id, user_id) values (ph, x);
      ko := ko || ' | FUITE : X like';
    exception when others then ok := ok || ' | X ne like pas'; end;
    begin
      perform public.set_photo_pinned(ph, false);
      ko := ko || ' | FUITE : X désépingle';
    exception when others then ok := ok || ' | X n''épingle pas'; end;
  end if;

  raise exception E'RESULTATS\nOK :%\nPROBLEMES :%', ok, coalesce(nullif(ko, ''), ' aucun');
end $$;
