// HAKO — Hook « Comment vous y allez ? » (app/trip/[id]/getting-there.tsx)
// D'où l'on part (recherche de ville), pour tout le groupe ou juste moi,
// en quoi, et si c'est déjà réservé ; prérempli avec ce qui existe.

import { useCallback, useEffect, useRef, useState } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { getDepartures, saveDeparture } from '@/services/departureService';
import { CitySuggestion, searchCities } from '@/services/placesService';
import { DepartureMode, DepartureScope, TripDeparture } from '@/types/departure';
import { initialScope, myDeparture } from '@/utils/departures';
import { tripEvents } from '@/utils/events';

const MIN_QUERY_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 300;

interface PickedPlace { name: string; query: string; detail: string | null }

export function useTripDeparture(tripId: string) {
  const { session } = useAuth();
  const me = session?.user?.id ?? '';
  const [departures, setDepartures] = useState<TripDeparture[] | null>(null);
  const [place, setPlace] = useState<PickedPlace | null>(null);
  const [scope, setScope] = useState<DepartureScope>('group');
  const [mode, setMode] = useState<DepartureMode | null>(null);
  const [booked, setBooked] = useState<boolean | null>(null);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<CitySuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Prérempli avec mon départ (ou celui du groupe)
  useEffect(() => {
    if (!tripId || !me) return;
    void getDepartures(tripId).then(({ data }) => {
      const list = data ?? [];
      setDepartures(list);
      const current = myDeparture(list, me);
      if (!current) return;
      setPlace({ name: current.placeName, query: current.placeName, detail: null });
      setScope(initialScope(list, me));
      setMode(current.mode);
      setBooked(current.booked);
    });
  }, [tripId, me]);

  const search = useCallback((text: string) => {
    setQuery(text);
    if (debounce.current) clearTimeout(debounce.current);
    if (text.trim().length < MIN_QUERY_LENGTH) { setSuggestions([]); setSearching(false); return; }
    setSearching(true);
    debounce.current = setTimeout(() => {
      void searchCities(text).then(results => { setSuggestions(results); setSearching(false); });
    }, SEARCH_DEBOUNCE_MS);
  }, []);

  const pick = useCallback((city: CitySuggestion) => {
    setPlace({ name: city.structured_formatting.main_text, query: city.description, detail: city.structured_formatting.secondary_text });
    setQuery('');
    setSuggestions([]);
  }, []);

  const clearPlace = useCallback(() => setPlace(null), []);

  /** Choisir le transport remet la question « déjà réservé ? » à zéro si elle ne s'applique plus. */
  const chooseMode = useCallback((m: DepartureMode) => {
    setMode(m);
    if (m === 'car' || m === 'undecided') setBooked(false);
  }, []);

  const groupDeparture = departures?.find(d => d.userId === null) ?? null;
  const canSave = !!place && !!mode && !saving;

  const save = useCallback(async (): Promise<string | null> => {
    if (!place || !mode || !me) return 'Indique d’où tu pars et en quoi.';
    setSaving(true);
    const { error } = await saveDeparture(me, {
      tripId, scope, placeName: place.name, placeQuery: place.query, mode, booked: booked ?? false,
    });
    setSaving(false);
    if (error === null) tripEvents.emit();
    return error;
  }, [place, mode, me, tripId, scope, booked]);

  return {
    loaded: departures !== null, groupDeparture,
    place, pick, clearPlace, query, search, suggestions, searching,
    scope, setScope, mode, chooseMode, booked, setBooked,
    canSave, saving, save,
  };
}
