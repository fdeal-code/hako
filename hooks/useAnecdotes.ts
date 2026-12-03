// HAKO — Hook Anecdotes : liste du voyage, membres, filtres, votes
// Utilisé par le fil (app/trip/[id]/anecdotes.tsx), la tuile du dashboard
// d'après-voyage et « Les phrases cultes » du récap. Votes optimistes, et
// mise à jour en direct quand un ami ajoute ou vote.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/contexts/AuthContext';
import { useTripOverview } from '@/hooks/useTripOverview';
import { deleteAnecdote, getAnecdotes, voteAnecdote } from '@/services/anecdoteService';
import { realtimeChannel, supabase } from '@/services/supabase';
import { Anecdote, AnecdoteMember } from '@/types/anecdote';
import { anecdoteDays, AnecdoteFilter, filterAnecdotes, magazineQuotes, sortByVotes, tripDayNumber } from '@/utils/anecdotes';
import { tripEvents } from '@/utils/events';

const CHANNEL_PREFIX = 'trip-anecdotes';
const REALTIME_DEBOUNCE_MS = 400;

export function useAnecdotes(tripId: string | undefined) {
  const { session } = useAuth();
  const me = session?.user?.id ?? '';
  const { overview } = useTripOverview(tripId ?? '');
  const [anecdotes, setAnecdotes] = useState<Anecdote[] | null>(null);
  const [members, setMembers] = useState<AnecdoteMember[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<AnecdoteFilter>({ kind: 'all' });

  const load = useCallback(() => {
    if (!tripId) return;
    void getAnecdotes(tripId).then(({ data, error: err }) => {
      if (data) { setAnecdotes(data.anecdotes); setMembers(data.members); } else setAnecdotes(prev => prev ?? []);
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
      .on('postgres_changes', { event: '*', schema: 'public', table: 'anecdotes', filter: `trip_id=eq.${tripId}` }, later)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'anecdote_votes' }, later)
      .subscribe();
    return () => { if (timer) clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [tripId, load]);

  const list = useMemo(() => anecdotes ?? [], [anecdotes]);
  const visible = useMemo(() => filterAnecdotes(list, filter), [list, filter]);
  const days = useMemo(() => anecdoteDays(list), [list]);
  const top = useMemo(() => sortByVotes(list), [list]);
  const forMagazine = useMemo(() => magazineQuotes(list), [list]);

  const member = useCallback((id: string) => members.find(m => m.id === id) ?? null, [members]);
  const tripStart = overview?.start_date ?? null;
  const dayNumber = useCallback(
    (day: string | null) => (day && tripStart ? tripDayNumber(tripStart, day) : null),
    [tripStart],
  );

  /** Cœur (ou retrait), mis à jour tout de suite. */
  const toggleVote = useCallback(async (anecdote: Anecdote) => {
    if (!tripId || !me) return;
    const vote = !anecdote.votes.includes(me);
    setAnecdotes(prev => (prev ?? []).map(a => (a.id !== anecdote.id ? a : {
      ...a, votes: vote ? [...a.votes, me] : a.votes.filter(v => v !== me),
    })));
    const { error: err } = await voteAnecdote({ anecdoteId: anecdote.id, userId: me, tripId, vote });
    if (err !== null) { setError(err); load(); }
  }, [tripId, me, load]);

  const remove = useCallback(async (anecdote: Anecdote) => {
    setAnecdotes(prev => (prev ?? []).filter(a => a.id !== anecdote.id));
    const { error: err } = await deleteAnecdote(anecdote.id);
    if (err !== null) { setError(err); load(); }
  }, [load]);

  return {
    me, loading: anecdotes === null, error, all: list, visible, days, top, forMagazine,
    filter, setFilter, members, member, dayNumber, toggleVote, remove,
  };
}
