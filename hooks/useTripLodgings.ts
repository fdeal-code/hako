// HAKO — Logements réservés placés sur une carte (mini cartes du tableau de bord)
// Même source que la carte plein écran (getTripMap : envies réservées +
// documents « Logement », position gardée dans le document).
// Rechargé au retour sur l'écran et quand le voyage change (tripEvents).

import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { getTripMap } from '@/services/tripMapService';
import { MapPlace } from '@/types/tripMap';
import { tripEvents } from '@/utils/events';

export function useTripLodgings(tripId: string): MapPlace[] {
  const [lodgings, setLodgings] = useState<MapPlace[]>([]);

  const load = useCallback(() => {
    if (!tripId) return;
    void getTripMap(tripId).then(({ data }) => {
      if (data) setLodgings(data.places.filter(p => p.lodging));
    });
  }, [tripId]);

  useFocusEffect(load);
  useEffect(() => tripEvents.subscribe(load), [load]);
  return lodgings;
}
