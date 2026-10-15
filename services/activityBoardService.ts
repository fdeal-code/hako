// HAKO — Service Activités à comparer : options par étape et votes
// Pattern service : ServiceResult<T> (voir tripService.ts).

import { refreshStatuses } from '@/services/lodgingBoardService';
import { supabase } from '@/services/supabase';
import { track } from '@/services/telemetryService';
import { serviceError, ServiceResult } from '@/services/tripService';
import { ActivityOption } from '@/types/activity';
import { LodgingMember } from '@/types/lodging';
import { ActivityVote } from '@/utils/activityDecision';

const OPTION_FIELDS = 'id, title, description, link_url, image_url, photos, price_per_person, duration_minutes, category, google_rating, address, stop_id, '
  + 'status, booked_at, booked_by, added_by, created_at, wish_votes(user_id, vote), wish_comments(count)';

interface OptionRowDb extends Omit<ActivityOption, 'comment_count'> {
  wish_comments: { count: number }[] | null;
}

interface MemberRowDb {
  user_id: string;
  profile: { nickname: string | null; avatar_url: string | null } | null;
}

/** Les envies « lieu » hors logements (activités, visites, restos…) encore en jeu. */
export async function getActivityBoard(tripId: string): Promise<ServiceResult<{ options: ActivityOption[]; members: LodgingMember[] }>> {
  const [options, members] = await Promise.all([
    supabase.from('wishes').select(OPTION_FIELDS)
      .eq('trip_id', tripId).eq('type', 'place').neq('status', 'archived')
      .or('category.is.null,category.neq.hotel'),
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

/** « Partant » / « Bof » sur une activité (null = retirer mon vote), puis statut recalculé. */
export async function voteActivity(input: {
  userId: string;
  tripId: string;
  wishId: string;
  vote: ActivityVote | null;
  memberCount: number;
}): Promise<ServiceResult<true>> {
  if (input.vote === null) {
    const { error } = await supabase.from('wish_votes').delete().eq('user_id', input.userId).eq('wish_id', input.wishId);
    if (error) return serviceError(error.message);
  } else {
    const { error } = await supabase.from('wish_votes').upsert({ wish_id: input.wishId, user_id: input.userId, vote: input.vote }, { onConflict: 'wish_id,user_id' });
    if (error) return serviceError(error.message);
    track('wish_voted', { vote: input.vote, board: 'activities' }, input.tripId);
  }
  await refreshStatuses([input.wishId], input.memberCount);
  return { data: true, error: null };
}
