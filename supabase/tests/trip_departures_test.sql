-- HAKO — Test des points de départ (migration 20261218120000)
-- A et B sont membres d'un voyage, X n'en est pas membre.
-- Le bloc se termine TOUJOURS par une exception : rien n'est modifié.
--   npx supabase db query --linked -f supabase/tests/trip_departures_test.sql

do $$
declare
  a uuid; b uuid; x uuid; trip uuid; grp uuid; mine uuid;
  n integer;
  ok text := ''; ko text := '';
begin
  select m1.trip_id, m1.user_id, m2.user_id into trip, a, b
    from public.trip_members m1 join public.trip_members m2 on m2.trip_id = m1.trip_id and m2.user_id <> m1.user_id
   limit 1;
  if trip is null then raise exception 'Aucun voyage à deux membres'; end if;
  select p.id into x from public.profiles p
   where not exists (select 1 from public.trip_members tm where tm.trip_id = trip and tm.user_id = p.id) limit 1;
  if x is null then raise exception 'Aucun profil hors du voyage'; end if;

  perform set_config('role', 'authenticated', true);

  -- ═══ A : départ du groupe + départ perso ═══
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  delete from public.trip_departures where trip_id = trip;  -- partir d'une page blanche (annulé à la fin)
  insert into public.trip_departures (trip_id, user_id, place_name, mode) values (trip, null, 'Lyon', 'flight') returning id into grp;
  ok := ok || ' | A note le départ du groupe';
  insert into public.trip_departures (trip_id, user_id, place_name, mode, booked) values (trip, a, 'Paris', 'train', true) returning id into mine;
  ok := ok || ' | A note son départ perso';

  begin
    insert into public.trip_departures (trip_id, user_id, place_name) values (trip, null, 'Marseille');
    ko := ko || ' | deux départs de groupe acceptés';
  exception when others then ok := ok || ' | un seul départ de groupe'; end;

  begin
    insert into public.trip_departures (trip_id, user_id, place_name) values (trip, b, 'Usurpation');
    ko := ko || ' | FUITE : A note le départ de B';
  exception when others then ok := ok || ' | on ne note que son propre départ'; end;

  begin
    insert into public.trip_departures (trip_id, user_id, place_name, mode) values (trip, a, 'Nice', 'fusée');
    ko := ko || ' | transport inconnu accepté';
  exception when others then ok := ok || ' | transports connus seulement'; end;

  -- ═══ B voit tout, modifie le groupe, pas le départ de A ═══
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.trip_departures where trip_id = trip;
  if n = 2 then ok := ok || ' | B voit les 2 départs'; else ko := ko || ' | B voit ' || n || ' départ(s)'; end if;
  update public.trip_departures set place_name = 'Lyon Saint-Exupéry' where id = grp;
  get diagnostics n = row_count;
  if n = 1 then ok := ok || ' | B modifie le départ du groupe'; else ko := ko || ' | B ne modifie pas le départ du groupe'; end if;
  update public.trip_departures set place_name = 'Piraté' where id = mine;
  get diagnostics n = row_count;
  if n = 0 then ok := ok || ' | B ne modifie pas le départ de A'; else ko := ko || ' | FUITE : B modifie le départ de A'; end if;
  delete from public.trip_departures where id = mine;
  get diagnostics n = row_count;
  if n = 0 then ok := ok || ' | B ne supprime pas le départ de A'; else ko := ko || ' | FUITE : B supprime le départ de A'; end if;

  -- ═══ X (hors voyage) ne voit ni ne crée rien ═══
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  select count(*) into n from public.trip_departures where trip_id = trip;
  if n = 0 then ok := ok || ' | X ne voit rien'; else ko := ko || ' | FUITE : X voit ' || n || ' départ(s)'; end if;
  begin
    insert into public.trip_departures (trip_id, user_id, place_name) values (trip, x, 'Intrus');
    ko := ko || ' | FUITE : X ajoute un départ';
  exception when others then ok := ok || ' | X n''ajoute rien'; end;

  -- ═══ A supprime son départ ═══
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  delete from public.trip_departures where id = mine;
  get diagnostics n = row_count;
  if n = 1 then ok := ok || ' | A supprime son départ'; else ko := ko || ' | A ne peut pas supprimer son départ'; end if;

  raise exception E'RESULTATS\nOK :%\nPROBLEMES :%', ok, coalesce(nullif(ko, ''), ' aucun');
end $$;
