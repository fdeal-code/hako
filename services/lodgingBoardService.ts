// HAKO — Service Logements à choisir : options par étape et « Mon choix »
// Pattern service : ServiceResult<T> (voir tripService.ts).

import { supabase } from '@/services/supabase';
import { track } from '@/services/telemetryService';
import { serviceError, ServiceResult } from '@/services/tripService';
import { LodgingMember, LodgingOption } from '@/types/lodging';
import { pickChanges } from '@/utils/lodgingDecision';
import { computeWishStatus, WishVoteValue } from '@/utils/wishVotes';

const OPTION_FIELDS = 'id, title, description, link_url, image_url, photos, price_per_person, google_rating, address, stop_id, '
  + 'status, booked_at, booked_by, added_by, created_at, wish_votes(user_id, vote), wish_comments(count)';

interface OptionRowDb extends Omit<LodgingOption, 'comment_count'> {
  wish_comments: { count: number }[] | null;
}

interface MemberRowDb {
  user_id: string;
  profile: { nickname: string | null; avatar_url: string | null } | null;
}

export async function getLodgingBoard(tripId: string): Promise<ServiceResult<{ options: LodgingOption[]; members: LodgingMember[] }>> {
  const [options, members] = await Promise.all([
    supabase.from('wishes').select(OPTION_FIELDS).eq('trip_id', tripId).eq('category', 'hotel').neq('status', 'archived'),
    supabase.from('trip_members').select('user_id, profile:profiles(nickname, avatar_url)').eq('trip_id', tripId),
  ]);
  if (options.error) return serviceError(options.error.message);
  if (members.error) return serviceError(members.error.message);
  return {
    data: {
      options: ((options.data ?? []) as unknown as OptionRowDb[]).map(({ wish_comments, ...o }) => ({
        ...o, comment_count: wish_comments?.[0]?.count ?? 0,
      })),
      members: ((members.data ?? []) as unknown as MemberRowDb[]).map(m => ({
        id: m.user_id, nickname: m.profile?.nickname ?? 'Voyageur', avatarUrl: m.profile?.avatar_url ?? null,
      })),
    },
    error: null,
  };
}

/** Recalcule le statut (À voter / En débat / Validée) des logements touchés. */
export async function refreshStatuses(wishIds: readonly string[], memberCount: number): Promise<void> {
  if (wishIds.length === 0) return;
  const { data } = await supabase.from('wishes').select('id, status, booked_at, wish_votes(vote)').in('id', wishIds);
  const rows = (data ?? []) as { id: string; status: string; booked_at: string | null; wish_votes: { vote: WishVoteValue }[] | null }[];
  await Promise.all(rows.map(r => {
    const next = computeWishStatus(r.wish_votes ?? [], memberCount);
    return next !== r.status ? supabase.from('wishes').update({ status: next }).eq('id', r.id) : Promise.resolve(null);
  }));
}

/** « Mon choix » pour une étape : un seul logement par personne. */
export async function pickLodging(input: {
  userId: string;
  tripId: string;
  targetId: string;
  stopOptionIds: readonly string[];
  currentPickId: string | null;
  memberCount: number;
}): Promise<ServiceResult<true>> {
  const { remove, add } = pickChanges(input.stopOptionIds, input.currentPickId, input.targetId);
  if (remove.length > 0) {
    const { error } = await supabase.from('wish_votes').delete().eq('user_id', input.userId).in('wish_id', remove);
    if (error) return serviceError(error.message);
  }
  if (add) {
    const { error } = await supabase.from('wish_votes').upsert({ wish_id: add, user_id: input.userId, vote: 'up' }, { onConflict: 'wish_id,user_id' });
    if (error) return serviceError(error.message);
    track('wish_voted', { vote: 'up', lodging: true }, input.tripId);
  }
  await refreshStatuses([...remove, ...(add ? [add] : [])], input.memberCount);
  return { data: true, error: null };
}
