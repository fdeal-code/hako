// HAKO — Service profil (stats, modification du pseudo et de la photo)
// Pattern service : ServiceResult<T> (voir tripService.ts).

import { supabase } from '@/services/supabase';
import { getFriendStatus } from '@/services/friendService';
import { fileExtension, uploadLocalFile } from '@/services/storageService';
import { serviceError, ServiceResult } from '@/services/tripService';
import { PassportTrip, ProfilePassport, UserProfileView } from '@/types/profile';

export interface ProfileStats { trips: number; wishes: number; pendingRequests: number }

export async function getProfileStats(userId: string): Promise<ServiceResult<ProfileStats>> {
  const [trips, wishes, requests] = await Promise.all([
    supabase.from('trip_members').select('*', { count: 'exact', head: true }).eq('user_id', userId),
    supabase.from('wishes').select('*', { count: 'exact', head: true }).eq('added_by', userId).or('type.is.null,type.neq.orga'),
    supabase.from('friendships').select('*', { count: 'exact', head: true }).eq('addressee_id', userId).eq('status', 'pending'),
  ]);
  const failed = trips.error ?? wishes.error ?? requests.error;
  if (failed) return serviceError(failed.message);
  return { data: { trips: trips.count ?? 0, wishes: wishes.count ?? 0, pendingRequests: requests.count ?? 0 }, error: null };
}

interface TripJoin { trip: { id: string; name: string; destination: string | null; start_date: string; end_date: string; cover_image_url: string | null } | null }
interface StopRow { trip_id: string; position: number; lat: number | null; lng: number | null; country_code: string | null }

/**
 * Le passeport du profil : ses voyages (avec les étapes situées, pour les
 * pays et les kilomètres), son numéro (rang d'inscription) et son année
 * d'arrivée sur HAKO.
 */
export async function getProfilePassport(userId: string): Promise<ServiceResult<ProfilePassport>> {
  const [joins, me] = await Promise.all([
    supabase.from('trip_members').select('trip:trips(id, name, destination, start_date, end_date, cover_image_url)').eq('user_id', userId),
    supabase.from('profiles').select('created_at').eq('id', userId).single(),
  ]);
  if (joins.error) return serviceError(joins.error.message);
  if (me.error) return serviceError(me.error.message);
  const createdAt = (me.data as { created_at: string }).created_at;

  const rows = ((joins.data ?? []) as unknown as TripJoin[]).flatMap(j => (j.trip ? [j.trip] : []));
  const ids = rows.map(t => t.id);
  const [stops, rank] = await Promise.all([
    ids.length > 0
      ? supabase.from('trip_stops').select('trip_id, position, lat, lng, country_code').in('trip_id', ids)
      : Promise.resolve({ data: [] as StopRow[], error: null }),
    supabase.from('profiles').select('*', { count: 'exact', head: true }).lte('created_at', createdAt),
  ]);
  if (stops.error) return serviceError(stops.error.message);
  if (rank.error) return serviceError(rank.error.message);

  const byTrip = new Map<string, StopRow[]>();
  ((stops.data ?? []) as StopRow[]).forEach(s => byTrip.set(s.trip_id, [...(byTrip.get(s.trip_id) ?? []), s]));
  const trips: PassportTrip[] = rows.map(t => ({
    id: t.id, name: t.name, destination: t.destination ?? '', startDate: t.start_date, endDate: t.end_date, coverUrl: t.cover_image_url,
    stops: (byTrip.get(t.id) ?? []).map(s => ({ lat: s.lat, lng: s.lng, countryCode: s.country_code, position: s.position })),
  }));
  return { data: { number: rank.count ?? 1, memberSince: createdAt.slice(0, 4), trips }, error: null };
}

/**
 * Profil d'un autre voyageur : identité, passeport réduit aux voyages faits
 * ensemble (les règles d'accès ne laissent voir que les voyages dont on est
 * membre), où en est l'amitié.
 */
export async function getUserProfile(viewerId: string, userId: string): Promise<ServiceResult<UserProfileView>> {
  const [profile, passport, friend] = await Promise.all([
    supabase.from('profiles').select('id, nickname, avatar_url').eq('id', userId).maybeSingle(),
    getProfilePassport(userId),
    getFriendStatus(viewerId, userId),
  ]);
  if (profile.error) return serviceError(profile.error.message);
  if (!profile.data) return serviceError('Ce profil n’existe plus.');
  if (passport.error !== null) return serviceError(passport.error);
  if (friend.error !== null) return serviceError(friend.error);
  const p = profile.data as { id: string; nickname: string | null; avatar_url: string | null };
  return {
    data: { id: p.id, nickname: p.nickname?.trim() || 'Voyageur', avatarUrl: p.avatar_url, passport: passport.data, friend: friend.data },
    error: null,
  };
}

export interface ProfileUpdate { userId: string; email: string; nickname: string; photoUri: string | null; currentAvatar: string | null }

/** Enregistre pseudo + photo (envoyée dans avatars/<uid>/). Renvoie l'URL de l'avatar. */
export async function updateProfile(input: ProfileUpdate): Promise<ServiceResult<string | null>> {
  let avatarUrl = input.currentAvatar;
  if (input.photoUri) {
    const { data: url, error } = await uploadLocalFile('avatars', `${input.userId}/profile.${fileExtension(input.photoUri)}`, input.photoUri);
    if (error !== null) return serviceError(error);
    avatarUrl = `${url}?t=${Date.now()}`; // casse le cache de l'ancienne photo
  }
  const nickname = input.nickname.trim();
  const { error: authError } = await supabase.auth.updateUser({ data: { nickname, avatar_url: avatarUrl } });
  if (authError) return serviceError(authError.message);
  const { error } = await supabase.from('profiles').upsert({ id: input.userId, email: input.email, nickname, avatar_url: avatarUrl }, { onConflict: 'id' });
  if (error) return serviceError(error.message);
  return { data: avatarUrl, error: null };
}
