-- HAKO — Test du plan du magazine (migration 20261203120000)
-- A et B sont membres d'un voyage, X n'en est pas membre.
-- Le bloc se termine TOUJOURS par une exception : rien n'est modifié.
--   npx supabase db query --linked -f supabase/tests/trip_magazines_test.sql

do $$
declare
  a uuid; b uuid; x uuid; trip uuid;
  n integer;
  ok text := ''; ko text := '';
begin
  select m1.trip_id, m1.user_id, m2.user_id into trip, a, b
    from public.trip_members m1 join public.trip_members m2 on m2.trip_id = m1.trip_id and m2.user_id <> m1.user_id
   limit 1;
  if trip is null then raise exception 'Aucun voyage à deux membres'; end if;
  select p.id into x from public.profiles p
   where not exists (select 1 from public.trip_members tm where tm.trip_id = trip and tm.user_id = p.id) limit 1;
  delete from public.trip_magazines where trip_id = trip; -- annulé à la fin

  perform set_config('role', 'authenticated', true);

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  insert into public.trip_magazines (trip_id, specs, updated_by) values (trip, '[{"t":"cover","style":"photo"}]', a);
  ok := ok || ' | A enregistre le plan';
  begin
    insert into public.trip_magazines (trip_id, specs, updated_by) values (trip, '{"t":"x"}', a)
      on conflict (trip_id) do update set specs = excluded.specs;
    ko := ko || ' | plan non-tableau accepté';
  exception when others then ok := ok || ' | le plan est une liste'; end;

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.trip_magazines where trip_id = trip;
  if n = 1 then ok := ok || ' | B voit le plan'; else ko := ko || ' | B ne voit pas le plan'; end if;
  update public.trip_magazines set specs = '[{"t":"cover","style":"typo"}]', updated_by = b where trip_id = trip;
  get diagnostics n = row_count;
  if n = 1 then ok := ok || ' | B retouche le plan'; else ko := ko || ' | B ne peut pas retoucher'; end if;
  begin
    update public.trip_magazines set updated_by = a where trip_id = trip;
    ko := ko || ' | FUITE : B signe au nom de A';
  exception when others then ok := ok || ' | on signe en son nom'; end;

  if x is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
    select count(*) into n from public.trip_magazines where trip_id = trip;
    if n = 0 then ok := ok || ' | X ne voit pas le plan'; else ko := ko || ' | FUITE : X voit le plan'; end if;
    update public.trip_magazines set specs = '[]', updated_by = x where trip_id = trip;
    get diagnostics n = row_count;
    if n = 0 then ok := ok || ' | X ne modifie pas'; else ko := ko || ' | FUITE : X modifie le plan'; end if;
    delete from public.trip_magazines where trip_id = trip;
    get diagnostics n = row_count;
    if n = 0 then ok := ok || ' | X ne supprime pas'; else ko := ko || ' | FUITE : X supprime le plan'; end if;
  end if;

  raise exception E'RESULTATS\nOK :%\nPROBLEMES :%', ok, coalesce(nullif(ko, ''), ' aucun');
end $$;
