// HAKO — Hook Fiche d'un logement ou d'une activité (app/trip/[id]/option.tsx)
// Charge l'option, les autres options de l'étape et le groupe ; décide
// (logement : « Mon choix », un seul par étape ; activité : « Partant » /
// « Bof »), réserve, modifie le prix ou la note. Mises à jour optimistes,
// et en temps réel quand un ami vote ou commente.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/contexts/AuthContext';
import { useTripStops } from '@/hooks/useTripStops';
import { voteActivity } from '@/services/activityBoardService';
import { markWishBooked, unmarkWishBooked } from '@/services/bookingService';
import { pickLodging } from '@/services/lodgingBoardService';
import { realtimeChannel, supabase } from '@/services/supabase';
import { archiveWishOption, deleteWishOption, getWishOption, updateWishOption, WishOptionData } from '@/services/wishOptionService';
import { ActivityVote, nextActivityVote } from '@/utils/activityDecision';
import { tripEvents } from '@/utils/events';
import { stopLodging } from '@/utils/lodgingDecision';
import { localDayIso, nightsBetween } from '@/utils/tripStops';
import { computeWishStatus, majorityThreshold } from '@/utils/wishVotes';

const CHANNEL_PREFIX = 'wish-option';
const REALTIME_DEBOUNCE_MS = 400;

export function useWishOption(tripId: string, wishId: string) {
  const { session } = useAuth();
  const me = session?.user?.id ?? '';
  const { stops } = useTripStops(tripId);
  const [data, setData] = useState<WishOptionData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!tripId || !wishId) return;
    void getWishOption(tripId, wishId).then(({ data: d, error: err }) => {
      if (d) setData(d);
      setError(err);
    });
  }, [tripId, wishId]);

  useFocusEffect(load);
  useEffect(() => tripEvents.subscribe(load), [load]);

  useEffect(() => {
    if (!tripId || !wishId) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const later = () => { if (timer) clearTimeout(timer); timer = setTimeout(load, REALTIME_DEBOUNCE_MS); };
    const channel = realtimeChannel(`${CHANNEL_PREFIX}-${wishId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wishes', filter: `trip_id=eq.${tripId}` }, later)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wish_votes' }, later)
      .subscribe();
    return () => { if (timer) clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [tripId, wishId, load]);

  const option = data?.option ?? null;
  const members = useMemo(() => data?.members ?? [], [data]);
  const memberCount = Math.max(1, members.length);
  const isLodging = option?.category === 'hotel';
  const stop = stops.find(s => s.id === option?.stop_id) ?? null;
  const nights = stop ? nightsBetween(stop.start_date, stop.end_date) : 0;
  const member = useCallback((id: string | null) => members.find(m => m.id === id) ?? null, [members]);

  /** Logement : où en est le choix de l'étape (cette option + les autres). */
  const lodging = useMemo(
    () => (option && isLodging ? stopLodging([option, ...(data?.siblings ?? [])], me, memberCount) : null),
    [option, isLodging, data, me, memberCount],
  );

  const votes = useMemo(() => option?.wish_votes ?? [], [option]);
  const going = votes.filter(v => v.vote === 'up').map(v => v.user_id);
  const notGoing = votes.filter(v => v.vote === 'down').map(v => v.user_id);
  const myVote = (votes.find(v => v.user_id === me)?.vote ?? null) as ActivityVote | null;
  const waiting = members.filter(m => !votes.some(v => v.user_id === m.id));

  /** Remplace les votes de l'option affichée (mise à jour optimiste). */
  const setOptionVotes = useCallback((next: { user_id: string; vote: string }[]) => {
    setData(prev => {
      if (!prev) return prev;
      const status = prev.option.booked_at ? prev.option.status
        : computeWishStatus(next.map(v => ({ vote: v.vote === 'down' ? 'down' as const : 'up' as const })), Math.max(1, prev.members.length));
      return { ...prev, option: { ...prev.option, wish_votes: next, status } };
    });
  }, []);

  /** Logement : « Je préfère celui-ci » (ou retirer mon choix). */
  const pick = useCallback(async () => {
    if (!option || !lodging || !me || busy) return;
    const mine = lodging.myPickId === option.id;
    setOptionVotes(mine ? votes.filter(v => v.user_id !== me) : [...votes.filter(v => v.user_id !== me), { user_id: me, vote: 'up' }]);
    setBusy(true);
    const { error: err } = await pickLodging({
      userId: me, tripId, targetId: option.id, stopOptionIds: lodging.candidates.map(c => c.id), currentPickId: lodging.myPickId, memberCount,
    });
    setBusy(false);
    if (err !== null) setError(err);
    tripEvents.emit();
  }, [option, lodging, me, busy, votes, setOptionVotes, tripId, memberCount]);

  /** Activité : « Partant » / « Bof » (même bouton une 2e fois → on retire). */
  const vote = useCallback(async (pressed: ActivityVote) => {
    if (!option || !me || busy) return;
    const next = nextActivityVote(myVote, pressed);
    setOptionVotes([...votes.filter(v => v.user_id !== me), ...(next ? [{ user_id: me, vote: next }] : [])]);
    setBusy(true);
    const { error: err } = await voteActivity({ userId: me, tripId, wishId: option.id, vote: next, memberCount });
    setBusy(false);
    if (err !== null) setError(err);
    tripEvents.emit();
  }, [option, me, busy, myVote, votes, setOptionVotes, tripId, memberCount]);

  /** « J'ai réservé » : logement → check-in au planning ; dépense partagée si montant. */
  const book = useCallback(async (amount: number | null) => {
    if (!option || !me) return { error: 'Session expirée.', planned: false, expenseCreated: false };
    setBusy(true);
    const { data: res, error: err } = await markWishBooked({
      kind: isLodging ? 'lodging' : 'activity',
      wishId: option.id,
      tripId,
      title: option.title,
      userId: me,
      amount,
      checkInDay: stop?.start_date ?? stops[0]?.start_date ?? localDayIso(new Date()),
      stopId: option.stop_id,
      memberIds: members.map(m => m.id),
      today: localDayIso(new Date()),
    });
    setBusy(false);
    if (err !== null) return { error: err, planned: false, expenseCreated: false };
    load();
    tripEvents.emit();
    return { error: null, planned: res.planned, expenseCreated: res.expenseCreated };
  }, [option, me, isLodging, tripId, stop, stops, members, load]);

  const unbook = useCallback(async () => {
    if (!option) return;
    const { error: err } = await unmarkWishBooked(option.id);
    if (err !== null) setError(err);
    load();
    tripEvents.emit();
  }, [option, load]);

  const update = useCallback(async (patch: { price_per_person?: number | null; description?: string | null; duration_minutes?: number | null }) => {
    if (!option) return;
    setData(prev => (prev ? { ...prev, option: { ...prev.option, ...patch } } : prev));
    const { error: err } = await updateWishOption(option.id, patch);
    if (err !== null) { setError(err); load(); }
    tripEvents.emit();
  }, [option, load]);

  const archive = useCallback(async () => {
    if (!option) return null;
    const { error: err } = await archiveWishOption(option.id);
    tripEvents.emit();
    return err;
  }, [option]);

  const remove = useCallback(async () => {
    if (!option) return null;
    const { error: err } = await deleteWishOption(option.id);
    tripEvents.emit();
    return err;
  }, [option]);

  return {
    me, option, siblings: data?.siblings ?? [], members, member, memberCount, stop, nights, isLodging,
    loading: data === null && error === null, error,
    lodging, going, notGoing, myVote, waiting, needed: majorityThreshold(memberCount),
    busy, pick, vote, book, unbook, update, archive, remove,
  };
}
