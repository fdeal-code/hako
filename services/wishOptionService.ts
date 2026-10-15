// HAKO — Service Fiche d'un logement ou d'une activité
// L'option, les autres options de la même étape (pour comparer) et les
// membres du voyage ; modification du prix / de la note, archivage.
// Pattern service : ServiceResult<T> (voir tripService.ts).

import { supabase } from '@/services/supabase';
import { serviceError, ServiceResult } from '@/services/tripService';
import { ActivityOption, WishOptionDetail } from '@/types/activity';
import { LodgingMember } from '@/types/lodging';

const BASE_FIELDS = 'id, title, description, link_url, image_url, photos, price_per_person, duration_minutes, category, google_rating, address, stop_id, '
  + 'status, booked_at, booked_by, added_by, created_at, wish_votes(user_id, vote), wish_comments(count)';
const DETAIL_FIELDS = `${BASE_FIELDS}, trip_id, type, latitude, longitude, booked_amount`;

interface CountRow { wish_comments: { count: number }[] | null }

function withCount<T extends CountRow>({ wish_comments, ...o }: T): Omit<T, 'wish_comments'> & { comment_count: number } {
  return { ...o, comment_count: wish_comments?.[0]?.count ?? 0 };
}

export interface WishOptionData {
  option: WishOptionDetail;
  /** Les autres options de la même étape et du même genre (logements, ou activités) */
  siblings: ActivityOption[];
  members: LodgingMember[];
}

export async function getWishOption(tripId: string, wishId: string): Promise<ServiceResult<WishOptionData>> {
  const [one, members] = await Promise.all([
    supabase.from('wishes').select(DETAIL_FIELDS).eq('id', wishId).maybeSingle(),
    supabase.from('trip_members').select('user_id, profile:profiles(nickname, avatar_url)').eq('trip_id', tripId),
  ]);
  if (one.error) return serviceError(one.error.message);
  if (!one.data) return serviceError('Cette envie n’existe plus.');
  if (members.error) return serviceError(members.error.message);
  const option = withCount(one.data as unknown as WishOptionDetail & CountRow) as WishOptionDetail;

  let query = supabase.from('wishes').select(BASE_FIELDS)
    .eq('trip_id', tripId).eq('type', 'place').neq('status', 'archived').neq('id', wishId);
  query = option.category === 'hotel' ? query.eq('category', 'hotel') : query.or('category.is.null,category.neq.hotel');
  query = option.stop_id ? query.eq('stop_id', option.stop_id) : query.is('stop_id', null);
  const siblings = await query;
  if (siblings.error) return serviceError(siblings.error.message);

  return {
    data: {
      option,
      siblings: ((siblings.data ?? []) as unknown as (ActivityOption & CountRow)[]).map(s => withCount(s) as ActivityOption),
      members: ((members.data ?? []) as unknown as { user_id: string; profile: { nickname: string | null; avatar_url: string | null } | null }[])
        .map(m => ({ id: m.user_id, nickname: m.profile?.nickname ?? 'Voyageur', avatarUrl: m.profile?.avatar_url ?? null })),
    },
    error: null,
  };
}

export async function updateWishOption(
  wishId: string,
  patch: { price_per_person?: number | null; description?: string | null; duration_minutes?: number | null },
): Promise<ServiceResult<true>> {
  const { error } = await supabase.from('wishes').update(patch).eq('id', wishId);
  if (error) return serviceError(error.message);
  return { data: true, error: null };
}

export async function archiveWishOption(wishId: string): Promise<ServiceResult<true>> {
  return updateStatus(wishId, 'archived');
}

async function updateStatus(wishId: string, status: string): Promise<ServiceResult<true>> {
  const { error } = await supabase.from('wishes').update({ status }).eq('id', wishId);
  if (error) return serviceError(error.message);
  return { data: true, error: null };
}

export async function deleteWishOption(wishId: string): Promise<ServiceResult<true>> {
  const { error } = await supabase.from('wishes').delete().eq('id', wishId);
  if (error) return serviceError(error.message);
  return { data: true, error: null };
}
