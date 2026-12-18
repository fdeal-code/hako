// HAKO — Hook Carte du voyage
// Étapes + trajets (avec leur billet) + lieux du groupe, filtre par ville.
// Pendant le voyage, la ville du jour est sélectionnée d'emblée.
// Avec un point de départ (le mien, sinon celui du groupe) : trajet aller / retour.

import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/contexts/AuthContext';
import { useTripStops } from '@/hooks/useTripStops';
import { getDepartures } from '@/services/departureService';
import { getTripMap } from '@/services/tripMapService';
import { TripDeparture } from '@/types/departure';
import { MapPlace, MapTicket } from '@/types/tripMap';
import { myDeparture } from '@/utils/departures';
import { regionForPoints, stopPoints } from '@/utils/mapRegion';
import { buildLegs, placesForStop } from '@/utils/tripMap';
import { localDayIso, stopForDay } from '@/utils/tripStops';

export function useTripMap(tripId: string | undefined) {
  const { session } = useAuth();
  const me = session?.user?.id ?? '';
  const { stops, loading: stopsLoading } = useTripStops(tripId);
  const [departures, setDepartures] = useState<TripDeparture[]>([]);
  const [tickets, setTickets] = useState<MapTicket[]>([]);
  const [places, setPlaces] = useState<MapPlace[]>([]);
  const [loaded, setLoaded] = useState(false);
  /** null = « Tout le voyage » ; undefined = pas encore choisi (ville du jour par défaut) */
  const [picked, setPicked] = useState<string | null | undefined>(undefined);

  const refresh = useCallback(() => {
    if (!tripId) return;
    void getTripMap(tripId).then(({ data, error }) => {
      if (error !== null) console.log('[CARTE] chargement', error);
      if (data) { setTickets(data.tickets); setPlaces(data.places); }
      setLoaded(true);
    });
    void getDepartures(tripId).then(({ data }) => setDepartures(data ?? []));
  }, [tripId]);

  useFocusEffect(refresh);

  const todayStop = useMemo(() => stopForDay(stops, localDayIso(new Date())), [stops]);
  const selectedStopId = picked === undefined ? todayStop?.id ?? null : picked;
  const selectedStop = stops.find(s => s.id === selectedStopId) ?? null;

  const departure = useMemo(() => myDeparture(departures, me), [departures, me]);
  const departurePoint = useMemo(() => (departure && departure.lat !== null && departure.lng !== null
    ? { latitude: departure.lat, longitude: departure.lng }
    : null), [departure]);
  const legs = useMemo(() => buildLegs(stops, tickets, departure), [stops, tickets, departure]);
  const visiblePlaces = useMemo(() => placesForStop(places, selectedStopId), [places, selectedStopId]);

  /** Cadrage : tout le trajet, ou la ville choisie avec ses lieux. */
  const region = useMemo(() => {
    if (!selectedStop) return regionForPoints(departurePoint ? [departurePoint, ...stopPoints(stops)] : stopPoints(stops));
    const pts = visiblePlaces.map(p => ({ latitude: p.latitude, longitude: p.longitude }));
    if (selectedStop.lat !== null && selectedStop.lng !== null) pts.push({ latitude: selectedStop.lat, longitude: selectedStop.lng });
    return regionForPoints(pts);
  }, [selectedStop, stops, visiblePlaces, departurePoint]);

  return {
    stops, legs, departure, departurePoint, places: visiblePlaces, allPlaces: places, todayStop, selectedStop, selectedStopId,
    selectStop: setPicked, region, loaded: loaded && !stopsLoading, refresh,
  };
}
