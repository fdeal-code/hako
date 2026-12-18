// HAKO — Point de départ et transport d'un voyage (« Comment vous y allez ? »)
// Table trip_departures : un départ pour tout le groupe (userId null) et,
// si besoin, un départ perso qui le remplace pour la personne.

import { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';

import type { PartnerLink } from '@/utils/affiliateLinks';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export type DepartureMode = 'flight' | 'train' | 'car' | 'bus' | 'undecided';
export type DepartureScope = 'group' | 'me';

export interface TripDeparture {
  id: string;
  tripId: string;
  userId: string | null;   // null = tout le groupe
  placeName: string;
  lat: number | null;
  lng: number | null;
  mode: DepartureMode;
  booked: boolean;         // transport déjà réservé
}

export interface DepartureInput {
  tripId: string;
  scope: DepartureScope;
  placeName: string;
  /** Texte complet pour retrouver la position (« Lyon, France ») */
  placeQuery: string;
  mode: DepartureMode;
  booked: boolean;
}

export const DEPARTURE_MODES: readonly { mode: DepartureMode; label: string; icon: IoniconName }[] = [
  { mode: 'flight', label: 'Avion', icon: 'airplane' },
  { mode: 'train', label: 'Train', icon: 'train' },
  { mode: 'car', label: 'Voiture', icon: 'car' },
  { mode: 'bus', label: 'Bus', icon: 'bus' },
  { mode: 'undecided', label: 'Pas encore décidé', icon: 'help-circle-outline' },
];

/** Billets à proposer (pas encore réservé). */
export interface TransportOffer {
  from: string;
  to: string;
  departDate: string;
  returnDate: string | null;
  passengers: number;
  links: PartnerLink[];
}
