// HAKO — Bande « Vol trouvé dans ton calendrier » (tableau de bord du voyage)
// Seulement si l'accès au calendrier est déjà accordé (on ne le demande pas
// ici) : les vols pendant le voyage, moins ceux déjà ajoutés et ceux écartés.
// Relu au retour dans l'app (après « Ajouter à Calendrier » dans Mail).

import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { getImportedReferences } from '@/services/bookingImportService';
import { calendarAccess, dismissFlights, findTripFlights, getDismissedFlights } from '@/services/calendarService';
import { CalendarFlight } from '@/types/bookingImport';
import { isDuplicate } from '@/utils/bookingImport';
import { tripEvents } from '@/utils/events';

export function useCalendarFlightHint(tripId: string, startDate: string | null, endDate: string | null) {
  const [flights, setFlights] = useState<CalendarFlight[]>([]);

  const load = useCallback(async () => {
    if (!tripId || !startDate || !endDate) return [];
    if (await calendarAccess(false) !== 'granted') return [];
    const [found, refs, dismissed] = await Promise.all([
      findTripFlights(startDate, endDate), getImportedReferences(tripId), getDismissedFlights(tripId),
    ]);
    const known = refs.data ?? [];
    return (found.data ?? []).filter(f => !dismissed.includes(f.eventId) && !isDuplicate(f.booking, known));
  }, [tripId, startDate, endDate]);

  useEffect(() => {
    let alive = true;
    const refresh = () => { void load().then(list => { if (alive) setFlights(list); }); };
    refresh();
    const off = tripEvents.subscribe(refresh);
    const sub = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => { alive = false; off(); sub.remove(); };
  }, [load]);

  const dismiss = useCallback(() => {
    const ids = flights.map(f => f.eventId);
    setFlights([]);
    void dismissFlights(tripId, ids);
  }, [flights, tripId]);

  return { flights, dismiss };
}
