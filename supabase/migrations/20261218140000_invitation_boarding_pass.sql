-- ═════════════════════════════════════════════════════════════
-- HAKO — Invitation reçue dans l'app → même billet que le lien
-- Toucher une invitation (accueil ou notifications) ouvre la carte
-- d'embarquement du lien d'invitation (app/join/[token].tsx).
--  • invite_token_for_invitation(id) : le lien actif du voyage (créé au
--    besoin, au nom de qui a invité), seulement pour la personne invitée
--    et tant que l'invitation est en attente. Rien d'autre n'est exposé.
--  • join_trip_with_token : en rejoignant, mes invitations en attente pour
--    ce voyage passent à « acceptée » (elles disparaissent de l'inbox).
-- Test : supabase/tests/invitation_boarding_pass_test.sql
-- ═════════════════════════════════════════════════════════════

create or replace function public.invite_token_for_invitation(p_invitation_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip uuid;
  v_by uuid;
  v_token text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select trip_id, invited_by into v_trip, v_by
    from public.invitations
   where id = p_invitation_id
     and status = 'pending'
     and lower(invited_email) = public.my_email();
  if v_trip is null then raise exception 'invalid_invitation'; end if;

  select token into v_token from public.trip_invite_links
   where trip_id = v_trip and not revoked limit 1;
  if v_token is null then
    v_token := replace(gen_random_uuid()::text, '-', '');
    insert into public.trip_invite_links (token, trip_id, created_by) values (v_token, v_trip, v_by);
  end if;
  return v_token;
end;
$$;
grant execute on function public.invite_token_for_invitation(uuid) to authenticated;

create or replace function public.join_trip_with_token(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip uuid;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  select trip_id into v_trip
  from public.trip_invite_links
  where token = p_token and not revoked;
  if v_trip is null then
    raise exception 'invalid_token';
  end if;
  if not public.is_trip_member(v_trip) then
    insert into public.trip_members (trip_id, user_id, role) values (v_trip, auth.uid(), 'member');
  end if;
  update public.invitations
     set status = 'accepted', accepted_at = now()
   where trip_id = v_trip and status = 'pending' and lower(invited_email) = public.my_email();
  return v_trip;
end;
$$;
grant execute on function public.join_trip_with_token(text) to authenticated;
