// HAKO — Hook Logements à choisir (app/trip/[id]/lodgings.tsx)
// Options par étape, « Mon choix » (un seul logement par étape et par
// personne), choix du groupe à la majorité. Mises à jour optimistes, et en
// temps réel quand un ami choisit.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/contexts/AuthContext';
import { useTripOverview } from '@/hooks/useTripOverview';
import { useTripStops } from '@/hooks/useTripStops';
import { getLodgingBoard, pickLodging } from '@/services/lodgingBoardService';
import { realtimeChannel, supabase } from '@/services/supabase';
import { LodgingMember, LodgingOption } from '@/types/lodging';
import { tripEvents } from '@/utils/events';
import { pickChanges, stopLodging } from '@/utils/lodgingDecision';
import { nightsBetween } from '@/utils/tripStops';

const CHANNEL_PREFIX = 'trip-lodgings';
const REALTIME_DEBOUNCE_MS = 400;

export function useLodgingBoard(tripId: string, initialStopId: string | null) {
  const { session } = useAuth();
  const me = session?.user?.id ?? '';
  const { overview } = useTripOverview(tripId);
  const { stops } = useTripStops(tripId);
  const [options, setOptions] = useState<LodgingOption[] | null>(null);
  const [members, setMembers] = useState<LodgingMember[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [stopId, setStopId] = useState<string | null>(initialStopId);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!tripId) return;
    void getLodgingBoard(tripId).then(({ data, error: err }) => {
      if (data) { setOptions(data.options); setMembers(data.members); } else setOptions(prev => prev ?? []);
      setError(err);
    });
  }, [tripId]);

  useFocusEffect(load);
  useEffect(() => tripEvents.subscribe(load), [load]);

  // Un ami choisit ou propose un logement → on recharge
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
  const stop = stops.find(s => s.id === stopId) ?? stops[0] ?? null;
  const nights = stop ? nightsBetween(stop.start_date, stop.end_date) : 0;

  /** Résumé de chaque étape (pastilles d'étape). */
  const byStop = useMemo(() => {
    const map = new Map<string, ReturnType<typeof stopLodging<LodgingOption>>>();
    for (const s of stops) map.set(s.id, stopLodging((options ?? []).filter(o => o.stop_id === s.id), me, memberCount));
    return map;
  }, [stops, options, me, memberCount]);

  const board = stop ? byStop.get(stop.id) ?? null : null;

  const pick = useCallback(async (option: LodgingOption) => {
    if (!board || !me || busyId) return;
    const ids = board.candidates.map(c => c.id);
    const { remove, add } = pickChanges(ids, board.myPickId, option.id);
    // Optimiste : on déplace mon choix tout de suite
    setOptions(prev => (prev ?? []).map(o => {
      if (remove.includes(o.id)) return { ...o, wish_votes: (o.wish_votes ?? []).filter(v => v.user_id !== me) };
      if (o.id === add) return { ...o, wish_votes: [...(o.wish_votes ?? []).filter(v => v.user_id !== me), { user_id: me, vote: 'up' }] };
      return o;
    }));
    setBusyId(option.id);
    const { error: err } = await pickLodging({ userId: me, tripId, targetId: option.id, stopOptionIds: ids, currentPickId: board.myPickId, memberCount });
    setBusyId(null);
    if (err !== null) setError(err);
    tripEvents.emit();
  }, [board, me, busyId, tripId, memberCount]);

  const member = useCallback((id: string) => members.find(m => m.id === id) ?? null, [members]);

  return {
    me, stops, stop, setStopId, byStop, board, nights, memberCount, members, member,
    loading: options === null, error, pick, busyId,
    budgetPerPerson: overview?.budget_per_person ?? null,
    tripNights: overview?.start_date && overview.end_date ? nightsBetween(overview.start_date, overview.end_date) : 0,
  };
}
