-- HAKO — Test des anecdotes (migration 20261203100000)
-- A et B sont membres d'un voyage, X n'en est pas membre.
-- Le bloc se termine TOUJOURS par une exception : rien n'est modifié.
--   npx supabase db query --linked -f supabase/tests/anecdotes_test.sql

do $$
declare
  a uuid; b uuid; x uuid; trip uuid; an uuid;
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

  -- ═══ A note une phrase de B ═══
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  insert into public.anecdotes (trip_id, author_id, speaker_id, content) values (trip, a, b, 'Je connais un raccourci.') returning id into an;
  ok := ok || ' | A ajoute une phrase de B';

  begin
    insert into public.anecdotes (trip_id, author_id, speaker_id, content) values (trip, a, x, 'Hors voyage');
    ko := ko || ' | FUITE : phrase attribuée à quelqu''un hors du voyage';
  exception when others then ok := ok || ' | personne citée = membre du voyage'; end;

  begin
    insert into public.anecdotes (trip_id, author_id, speaker_id, content) values (trip, b, b, 'Usurpation');
    ko := ko || ' | FUITE : A ajoute au nom de B';
  exception when others then ok := ok || ' | on ajoute en son nom'; end;

  begin
    insert into public.anecdotes (trip_id, author_id, speaker_id, content) values (trip, a, b, repeat('x', 141));
    ko := ko || ' | phrase de plus de 140 caractères acceptée';
  exception when others then ok := ok || ' | 140 caractères max'; end;

  insert into public.anecdote_votes (anecdote_id, user_id) values (an, a);
  begin
    insert into public.anecdote_votes (anecdote_id, user_id) values (an, a);
    ko := ko || ' | double vote accepté';
  exception when others then ok := ok || ' | un vote par personne'; end;

  -- ═══ B vote, ne supprime pas la phrase de A ═══
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.anecdotes where id = an;
  if n = 1 then ok := ok || ' | B voit la phrase'; else ko := ko || ' | B ne voit pas la phrase'; end if;
  insert into public.anecdote_votes (anecdote_id, user_id) values (an, b);
  select count(*) into n from public.anecdote_votes where anecdote_id = an;
  if n = 2 then ok := ok || ' | B voit les 2 votes'; else ko := ko || ' | votes : ' || n; end if;
  delete from public.anecdotes where id = an;
  get diagnostics n = row_count;
  if n = 0 then ok := ok || ' | B ne supprime pas la phrase de A'; else ko := ko || ' | FUITE : B supprime la phrase de A'; end if;

  -- ═══ X (hors voyage) ne voit rien ═══
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  select count(*) into n from public.anecdotes where id = an;
  if n = 0 then ok := ok || ' | X ne voit pas la phrase'; else ko := ko || ' | FUITE : X voit la phrase'; end if;
  select count(*) into n from public.anecdote_votes where anecdote_id = an;
  if n = 0 then ok := ok || ' | X ne voit pas les votes'; else ko := ko || ' | FUITE : X voit les votes'; end if;
  begin
    insert into public.anecdote_votes (anecdote_id, user_id) values (an, x);
    ko := ko || ' | FUITE : X vote';
  exception when others then ok := ok || ' | X ne vote pas'; end;

  -- ═══ A supprime sa phrase ═══
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  delete from public.anecdotes where id = an;
  get diagnostics n = row_count;
  if n = 1 then ok := ok || ' | A supprime sa phrase'; else ko := ko || ' | A ne peut pas supprimer sa phrase'; end if;

  raise exception E'RESULTATS\nOK :%\nPROBLEMES :%', ok, coalesce(nullif(ko, ''), ' aucun');
end $$;
