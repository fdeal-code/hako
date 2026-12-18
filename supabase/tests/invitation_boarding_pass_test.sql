-- HAKO — Test : invitation reçue → lien du billet (migration 20261218140000)
-- O organise un voyage et invite I par e-mail ; X n'est pas invité.
-- Le bloc se termine TOUJOURS par une exception : rien n'est gardé.
--   npx supabase db query --linked -f supabase/tests/invitation_boarding_pass_test.sql

do $$
declare
  o uuid; i uuid; x uuid; i_email text; trip uuid; inv uuid; tok text; tok2 text; joined uuid;
  n integer;
  ok text := ''; ko text := '';
begin
  select id into o from public.profiles order by id limit 1;
  select p.id, lower(u.email) into i, i_email from public.profiles p join auth.users u on u.id = p.id
   where p.id <> o and u.email is not null order by p.id limit 1;
  select id into x from public.profiles where id not in (o, i) order by id limit 1;
  if i is null or x is null then raise exception 'Pas assez de profils'; end if;

  insert into public.trips (name, destination, start_date, end_date, owner_id)
    values ('Test billet', 'Italie', '2027-06-02', '2027-06-09', o) returning id into trip;
  insert into public.trip_members (trip_id, user_id, role) values (trip, o, 'owner') on conflict do nothing;
  insert into public.invitations (trip_id, invited_by, invited_email, status)
    values (trip, o, i_email, 'pending') returning id into inv;

  perform set_config('role', 'authenticated', true);

  -- ═══ X (pas invité) n'obtient pas le lien ═══
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated', 'email', 'intrus@example.com')::text, true);
  begin
    tok := public.invite_token_for_invitation(inv);
    ko := ko || ' | FUITE : X obtient le lien';
  exception when others then ok := ok || ' | X n''obtient pas le lien'; end;

  -- ═══ I (invité) obtient le lien, toujours le même ═══
  perform set_config('request.jwt.claims', json_build_object('sub', i, 'role', 'authenticated', 'email', i_email)::text, true);
  tok := public.invite_token_for_invitation(inv);
  tok2 := public.invite_token_for_invitation(inv);
  if tok is not null and tok = tok2 then ok := ok || ' | I obtient le lien (un seul par voyage)'; else ko := ko || ' | lien absent ou différent'; end if;
  if public.get_invite_preview(tok) is not null then ok := ok || ' | le billet s''affiche'; else ko := ko || ' | pas de billet'; end if;

  -- ═══ I embarque : membre + invitation acceptée ═══
  joined := public.join_trip_with_token(tok);
  if joined = trip and public.is_trip_member(trip) then ok := ok || ' | I est membre'; else ko := ko || ' | I pas membre'; end if;
  select count(*) into n from public.invitations where id = inv and status = 'accepted';
  if n = 1 then ok := ok || ' | invitation acceptée'; else ko := ko || ' | invitation toujours en attente'; end if;

  begin
    tok := public.invite_token_for_invitation(inv);
    ko := ko || ' | lien encore donné après acceptation';
  exception when others then ok := ok || ' | plus de lien une fois acceptée'; end;

  raise exception E'RESULTATS\nOK :%\nPROBLEMES :%', ok, coalesce(nullif(ko, ''), ' aucun');
end $$;
