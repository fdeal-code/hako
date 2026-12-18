// HAKO — Service lien d'invitation (rejoindre un voyage via WhatsApp)
// Pattern service : ServiceResult<T> (voir tripService.ts).

import * as Crypto from 'expo-crypto';

import { supabase } from '@/services/supabase';
import { serviceError, ServiceResult } from '@/services/tripService';
import { InvitePreview } from '@/types/invite';
import { track } from '@/services/telemetryService';

const TABLE = 'trip_invite_links';
const INVALID_TOKEN = 'invalid_token';

/** Lien actif du voyage, créé au besoin (un seul lien partagé par voyage). */
export async function getOrCreateInviteToken(
  tripId: string,
  userId: string,
): Promise<ServiceResult<string>> {
  const { data: existing, error: readError } = await supabase
    .from(TABLE)
    .select('token')
    .eq('trip_id', tripId)
    .eq('revoked', false)
    .limit(1)
    .maybeSingle();
  if (readError) return serviceError(readError.message);
  const found = existing as { token: string } | null;
  if (found) return { data: found.token, error: null };

  const token = Crypto.randomUUID().replace(/-/g, '');
  const { error } = await supabase.from(TABLE).insert({ token, trip_id: tripId, created_by: userId });
  if (error) return serviceError(error.message);
  return { data: token, error: null };
}

/** Aperçu du voyage (fonctionne aussi sans compte). null si le lien est invalide. */
export async function getInvitePreview(token: string): Promise<ServiceResult<InvitePreview | null>> {
  const { data, error } = await supabase.rpc('get_invite_preview', { p_token: token });
  if (error) return serviceError(error.message);
  const raw = data as Partial<InvitePreview> | null;
  if (!raw?.trip_id) return { data: null, error: null };
  // Champs ajoutés par la migration 20261218100000 : valeurs par défaut si elle n'est pas encore appliquée
  return {
    data: {
      ...(raw as InvitePreview),
      inviter_avatar_url: raw.inviter_avatar_url ?? null,
      members: raw.members ?? (raw.member_names ?? []).map(name => ({ name, avatar_url: null })),
      stops: raw.stops ?? [],
    },
    error: null,
  };
}

/** Rejoint le voyage (connecté). Retourne l'id du voyage. */
export async function joinTripWithToken(token: string): Promise<ServiceResult<string>> {
  const { data, error } = await supabase.rpc('join_trip_with_token', { p_token: token });
  if (error) {
    return serviceError(error.message.includes(INVALID_TOKEN)
      ? 'Ce lien d’invitation n’est plus valide.'
      : error.message);
  }
  track('trip_joined', { via: 'link' }, data as string);
  return { data: data as string, error: null };
}

/**
 * Lien du billet d'une invitation reçue dans l'app (accueil, notifications) :
 * on ouvre alors la même carte d'embarquement qu'avec le lien WhatsApp.
 */
export async function inviteTokenForInvitation(invitationId: string): Promise<ServiceResult<string>> {
  const { data, error } = await supabase.rpc('invite_token_for_invitation', { p_invitation_id: invitationId });
  if (error) return serviceError(error.message);
  if (typeof data !== 'string' || !data) return serviceError(INVALID_TOKEN);
  return { data, error: null };
}
