// HAKO — Hook Activités à comparer (app/trip/[id]/activities.tsx)
// Options par étape (ou tout le voyage), « Partant » / « Bof » sur chacune,
// validation à la majorité. Mises à jour optimistes, et en temps réel quand
// un ami vote ou propose une activité.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/contexts/AuthContext';
import { useTripOverview } from '@/hooks/useTripOverview';
import { useTripStops } from '@/hooks/useTripStops';
import { getActivityBoard, voteActivity } from '@/services/activityBoardService';
import { realtimeChannel, supabase } from '@/services/supabase';
import { ActivityOption } from '@/types/activity';
import { LodgingMember } from '@/types/lodging';
import { activityBoard, ActivityVote, nextActivityVote } from '@/utils/activityDecision';
import { tripEvents } from '@/utils/events';
import { computeWishStatus } from '@/utils/wishVotes';

const CHANNEL_PREFIX = 'trip-activities';
const REALTIME_DEBOUNCE_MS = 400;

export function useActivityBoard(tripId: string, initialStopId: string | null) {
  const { session } = useAuth();
  const me = session?.user?.id ?? '';
  const { overview } = useTripOverview(tripId);
  const { stops } = useTripStops(tripId);
  const [options, setOptions] = useState<ActivityOption[] | null>(null);
  const [members, setMembers] = useState<LodgingMember[]>([]);
  const [error, setError] = useState<string | null>(null);
  // null = tout le voyage
  const [stopId, setStopId] = useState<string | null>(initialStopId);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!tripId) return;
    void getActivityBoard(tripId).then(({ data, error: err }) => {
      if (data) { setOptions(data.options); setMembers(data.members); } else setOptions(prev => prev ?? []);
      setError(err);
    });
  }, [tripId]);

  useFocusEffect(load);
  useEffect(() => tripEvents.subscribe(load), [load]);

  useEffect(() => {
    if (!tripId) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const later = () => { if (timer) clearTimeout(timer); timer = setTimeout(load, REALTIME_DEBOUNCE_MS); };
    const channel = realtimeChannel(`${CHANNEL_PREFIX}-${tripId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wishes', filter: `trip_id=eq.${tripId}` }, later)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wish_votes' }, later)
      .subscribe();
    return () => { if (timer) clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [tripId, load]);

  const memberCount = Math.max(1, members.length || overview?.member_count || 1);
  const stop = stops.find(s => s.id === stopId) ?? null;

  /** Nombre d'activités par étape (pastilles). */
  const countByStop = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of options ?? []) if (o.stop_id) map.set(o.stop_id, (map.get(o.stop_id) ?? 0) + 1);
    return map;
  }, [options]);

  const board = useMemo(
    () => activityBoard((options ?? []).filter(o => !stop || o.stop_id === stop.id), me),
    [options, stop, me],
  );

  const vote = useCallback(async (option: ActivityOption, pressed: ActivityVote) => {
    if (!me || busyId) return;
    const next = nextActivityVote(board.myVotes[option.id] ?? null, pressed);
    // Optimiste : vote et statut mis à jour tout de suite
    setOptions(prev => (prev ?? []).map(o => {
      if (o.id !== option.id) return o;
      const votes = [...(o.wish_votes ?? []).filter(v => v.user_id !== me), ...(next ? [{ user_id: me, vote: next }] : [])];
      const status = o.booked_at ? o.status : computeWishStatus(votes.map(v => ({ vote: v.vote === 'down' ? 'down' as const : 'up' as const })), memberCount);
      return { ...o, wish_votes: votes, status };
    }));
    setBusyId(option.id);
    const { error: err } = await voteActivity({ userId: me, tripId, wishId: option.id, vote: next, memberCount });
    setBusyId(null);
    if (err !== null) setError(err);
    tripEvents.emit();
  }, [me, busyId, board, tripId, memberCount]);

  const member = useCallback((id: string) => members.find(m => m.id === id) ?? null, [members]);
  /** L'étape d'une activité (dates du lien, ville de la recherche). */
  const stopOf = useCallback((id: string | null) => stops.find(s => s.id === id) ?? null, [stops]);

  return {
    me, stops, stop, setStopId, countByStop, board, memberCount, members, member, stopOf,
    loading: options === null, error, vote, busyId,
  };
}
