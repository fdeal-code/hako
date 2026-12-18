// HAKO — Hook « Comment vous y allez ? » (app/trip/[id]/getting-there.tsx)
// D'où l'on part (recherche de ville), pour tout le groupe ou juste moi,
// en quoi, et si c'est déjà réservé ; prérempli avec ce qui existe.
// Pas encore réservé → billets proposés chez les partenaires (liens affiliés).

import { useCallback, useEffect, useRef, useState } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { getDepartures, getTransportOffer, saveDeparture } from '@/services/departureService';
import { openPartner } from '@/services/partnerService';
import { CitySuggestion, searchCities } from '@/services/placesService';
import { DepartureMode, DepartureScope, TransportOffer, TripDeparture } from '@/types/departure';
import { PartnerLink } from '@/utils/affiliateLinks';
import { canHaveTicket, initialScope, myDeparture } from '@/utils/departures';
import { tripEvents } from '@/utils/events';

const MIN_QUERY_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 300;

interface PickedPlace { name: string; query: string; detail: string | null }

/** Après l'enregistrement : ajouter le billet, voir les billets proposés, ou c'est fini. */
export type DepartureNext = 'import' | 'offers' | 'done';

/** joined = on vient de rejoindre le voyage : on parle d'abord de son propre départ. */
export function useTripDeparture(tripId: string, opts: { joined?: boolean } = {}) {
  const joined = opts.joined ?? false;
  const { session } = useAuth();
  const me = session?.user?.id ?? '';
  const [departures, setDepartures] = useState<TripDeparture[] | null>(null);
  const [place, setPlace] = useState<PickedPlace | null>(null);
  const [scope, setScope] = useState<DepartureScope>(joined ? 'me' : 'group');
  const [offer, setOffer] = useState<TransportOffer | null>(null);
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
      setScope(joined ? 'me' : initialScope(list, me));
      setMode(current.mode);
      setBooked(current.booked);
    });
  }, [tripId, me, joined]);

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

  const save = useCallback(async (): Promise<{ error: string | null; next: DepartureNext }> => {
    if (!place || !mode || !me) return { error: 'Indique d’où tu pars et en quoi.', next: 'done' };
    setSaving(true);
    const { error } = await saveDeparture(me, {
      tripId, scope, placeName: place.name, placeQuery: place.query, mode, booked: booked ?? false,
    });
    if (error !== null) { setSaving(false); return { error, next: 'done' }; }
    tripEvents.emit();
    if (!canHaveTicket(mode) || mode === 'undecided') { setSaving(false); return { error: null, next: 'done' }; }
    if (booked) { setSaving(false); return { error: null, next: 'import' }; }
    // Pas encore réservé : on prépare les billets à proposer
    const kind = mode === 'flight' || mode === 'train' || mode === 'bus' ? mode : 'flight';
    const res = await getTransportOffer(tripId, place.name, kind, scope);
    setSaving(false);
    if (res.error !== null || res.data.links.length === 0) return { error: null, next: 'done' };
    setOffer(res.data);
    return { error: null, next: 'offers' };
  }, [place, mode, me, tripId, scope, booked]);

  const openOffer = useCallback((link: PartnerLink) => {
    openPartner(link.url, link.id, 'getting_there', tripId);
  }, [tripId]);

  return {
    loaded: departures !== null, groupDeparture,
    place, pick, clearPlace, query, search, suggestions, searching,
    scope, setScope, mode, chooseMode, booked, setBooked,
    canSave, saving, save, offer, openOffer,
  };
}
