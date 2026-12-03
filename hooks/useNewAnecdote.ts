// HAKO — Hook « Nouvelle anecdote » (app/trip/[id]/anecdote-new.tsx)
// Ajout en 10 secondes : qui l'a dit, la phrase (140 caractères), et
// « Quand ? » rempli tout seul (aujourd'hui pendant le voyage, l'étape du
// jour et l'heure) ; on peut choisir un autre jour du voyage.

import { useCallback, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { useTripOverview } from '@/hooks/useTripOverview';
import { useTripStops } from '@/hooks/useTripStops';
import { addAnecdote, getAnecdoteMembers } from '@/services/anecdoteService';
import { AnecdoteMember } from '@/types/anecdote';
import { ANECDOTE_MAX_LENGTH, defaultAnecdoteDay, tripDayNumber } from '@/utils/anecdotes';
import { tripEvents } from '@/utils/events';
import { localDayIso, stopForDay, tripDays } from '@/utils/tripStops';

function clock(date: Date): string {
  return `${date.getHours()} h ${String(date.getMinutes()).padStart(2, '0')}`;
}

export function useNewAnecdote(tripId: string) {
  const { session } = useAuth();
  const me = session?.user?.id ?? '';
  const { overview } = useTripOverview(tripId);
  const { stops } = useTripStops(tripId);
  const [members, setMembers] = useState<AnecdoteMember[]>([]);
  const [speakerId, setSpeakerId] = useState<string | null>(null);
  const [content, setContentRaw] = useState('');
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [now] = useState(() => new Date());

  useEffect(() => {
    if (!tripId) return;
    void getAnecdoteMembers(tripId).then(({ data }) => { if (data) setMembers(data); });
  }, [tripId]);

  // Moi en dernier (« Toi »), les autres dans l'ordre du voyage
  const speakers = useMemo(() => [...members.filter(m => m.id !== me), ...members.filter(m => m.id === me)], [members, me]);

  const today = localDayIso(now);
  const start = overview?.start_date?.slice(0, 10) ?? null;
  const end = overview?.end_date?.slice(0, 10) ?? null;
  const days = useMemo(() => (start && end ? tripDays(start, end) : []), [start, end]);
  const day = pickedDay ?? (start && end ? defaultAnecdoteDay(start, end, today) : null);
  const stop = day ? stopForDay(stops, day) : null;
  const dayNumber = day && start ? tripDayNumber(start, day) : null;
  const when = [
    dayNumber !== null ? `Jour ${dayNumber}` : null,
    stop?.place_name ?? null,
    day === today ? clock(now) : null,
  ].filter(Boolean).join(' · ') || 'Pendant le voyage';

  const setContent = useCallback((v: string) => setContentRaw(v.slice(0, ANECDOTE_MAX_LENGTH)), []);
  const canSave = !!speakerId && content.trim().length > 0 && !saving;

  /** Enregistre l'anecdote. Renvoie une erreur, ou null. */
  const save = useCallback(async (): Promise<string | null> => {
    if (!me || !speakerId) return 'Choisis qui a dit ça.';
    setSaving(true);
    const { error } = await addAnecdote({
      tripId, authorId: me, speakerId, content, dayDate: day, stopId: stop?.id ?? null, place: stop?.place_name ?? null,
    });
    setSaving(false);
    if (error !== null) return error;
    tripEvents.emit();
    return null;
  }, [me, speakerId, tripId, content, day, stop]);

  return {
    me, speakers, speakerId, setSpeakerId, content, setContent, maxLength: ANECDOTE_MAX_LENGTH,
    days, day, setDay: setPickedDay, dayNumberOf: (d: string) => (start ? tripDayNumber(start, d) : null),
    when, canSave, saving, save,
  };
}
