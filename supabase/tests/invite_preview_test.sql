-- HAKO — Test de l'aperçu d'invitation (migration 20261218100000)
-- Sans compte, un lien valide montre le voyage (étapes, membres, photo de
-- qui invite) ; un lien révoqué ou inconnu ne montre rien ; les tables
-- restent fermées à l'anonyme. Le bloc se termine TOUJOURS par une
-- exception : rien n'est gardé.
--   npx supabase db query --linked -f supabase/tests/invite_preview_test.sql

do $$
declare
  owner uuid; trip uuid; tok text := 'testtoken' || md5(random()::text);
  p json; n integer;
  ok text := ''; ko text := '';
begin
  select id into owner from public.profiles order by id limit 1;
  insert into public.trips (name, destination, start_date, end_date, owner_id)
    values ('Test carte', 'Italie', '2027-06-02', '2027-06-09', owner) returning id into trip;
  insert into public.trip_members (trip_id, user_id, role) values (trip, owner, 'owner') on conflict do nothing;
  insert into public.trip_stops (trip_id, position, place_name, start_date, end_date) values
    (trip, 1, 'Florence', '2027-06-05', '2027-06-09'),
    (trip, 0, 'Rome', '2027-06-02', '2027-06-05');
  insert into public.trip_invite_links (token, trip_id, created_by) values (tok, trip, owner);

  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);

  p := public.get_invite_preview(tok);
  if p is null then ko := ko || ' | lien valide sans aperçu';
  else
    if (p->'stops')::text = '["Rome", "Florence"]' then ok := ok || ' | étapes dans l’ordre'; else ko := ko || ' | étapes : ' || (p->'stops')::text; end if;
    if json_array_length(p->'members') between 1 and 3 then ok := ok || ' | membres (3 au plus)'; else ko := ko || ' | membres : ' || (p->'members')::text; end if;
    if p::jsonb ? 'inviter_avatar_url' then ok := ok || ' | photo de qui invite'; else ko := ko || ' | pas de photo de qui invite'; end if;
    if (p->>'already_member')::boolean = false then ok := ok || ' | anonyme pas membre'; else ko := ko || ' | anonyme vu comme membre'; end if;
  end if;

  if public.get_invite_preview('inconnu' || md5(random()::text)) is null then ok := ok || ' | lien inconnu : rien'; else ko := ko || ' | FUITE : lien inconnu'; end if;

  begin
    select count(*) into n from public.trip_stops where trip_id = trip;
    if n = 0 then ok := ok || ' | étapes fermées à l’anonyme'; else ko := ko || ' | FUITE : étapes lisibles'; end if;
  exception when others then ok := ok || ' | étapes fermées à l’anonyme'; end;

  perform set_config('role', 'postgres', true);
  update public.trip_invite_links set revoked = true where token = tok;
  perform set_config('role', 'anon', true);
  if public.get_invite_preview(tok) is null then ok := ok || ' | lien révoqué : rien'; else ko := ko || ' | FUITE : lien révoqué'; end if;

  raise exception E'RESULTATS\nOK :%\nPROBLEMES :%', ok, coalesce(nullif(ko, ''), ' aucun');
end $$;
