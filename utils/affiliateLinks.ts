// HAKO — Liens partenaires (logements & activités) — fonctions pures
// V1 de « On t'aide » : recherches pré-filtrées (ville, dates, voyageurs)
// chez les partenaires. Ce sont des liens de marque simples : la commission
// est ajoutée à l'ouverture, par Travelpayouts (services/partnerService.ts
// → fonction serveur partner-link).

import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export type PartnerKind = 'lodging' | 'activities';
export type TransportKind = 'flight' | 'train' | 'bus';

export interface PartnerSearch {
  city: string;
  checkin: string;   // "YYYY-MM-DD"
  checkout: string;  // "YYYY-MM-DD"
  travelers: number;
  /** Plafond logement par nuit et par personne (budget du voyage), si connu. */
  maxPerNightPerPerson?: number | null;
}

export interface PartnerLink {
  id: string;
  name: string;
  kind: PartnerKind | 'transport';
  icon: IoniconName;
  tagline: string;
  url: string;
}

const MIN_TRAVELERS = 1;

function withParams(base: string, params: Record<string, string | null | undefined>): string {
  const query = Object.entries(params)
    .filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].length > 0)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
  return query.length > 0 ? `${base}?${query}` : base;
}

export function bookingUrl(search: PartnerSearch, aid?: string | null): string {
  const travelers = String(Math.max(MIN_TRAVELERS, search.travelers));
  // Filtre prix Booking : budget par nuit pour la chambre (= par personne × voyageurs)
  const maxRoom = search.maxPerNightPerPerson
    ? Math.round(search.maxPerNightPerPerson * Math.max(MIN_TRAVELERS, search.travelers))
    : null;
  return withParams('https://www.booking.com/searchresults.html', {
    ss: search.city,
    checkin: search.checkin,
    checkout: search.checkout,
    group_adults: travelers,
    no_rooms: '1',
    nflt: maxRoom ? `price=EUR-min-${maxRoom}-1` : null,
    aid: aid ?? null,
  });
}

export function hostelworldUrl(search: PartnerSearch, affiliate?: string | null): string {
  return withParams('https://www.hostelworld.com/search', {
    search_keywords: search.city,
    date_from: search.checkin,
    date_to: search.checkout,
    number_of_guests: String(Math.max(MIN_TRAVELERS, search.travelers)),
    affiliate: affiliate ?? null,
  });
}

export function getYourGuideUrl(search: PartnerSearch, partnerId?: string | null): string {
  return withParams('https://www.getyourguide.com/s/', {
    q: search.city,
    date_from: search.checkin,
    date_to: search.checkout,
    partner_id: partnerId ?? null,
  });
}

export function viatorUrl(search: PartnerSearch, pid?: string | null): string {
  return withParams('https://www.viator.com/searchResults/all', {
    text: search.city,
    pid: pid ?? null,
  });
}

/** Partenaires proposés pour une étape, dans l'ordre d'affichage (jamais trié par commission). */
export function partnerLinks(kind: PartnerKind, search: PartnerSearch): PartnerLink[] {
  if (kind === 'lodging') {
    return [
      {
        id: 'booking', name: 'Booking.com', kind, icon: 'bed-outline',
        tagline: 'Hôtels & apparts, annulation souvent gratuite',
        url: bookingUrl(search),
      },
      {
        id: 'hostelworld', name: 'Hostelworld', kind, icon: 'people-outline',
        tagline: 'Auberges & chambres privées, petits budgets',
        url: hostelworldUrl(search),
      },
    ];
  }
  return [
    {
      id: 'getyourguide', name: 'GetYourGuide', kind, icon: 'ticket-outline',
      tagline: 'Visites, coupe-files & activités à tes dates',
      url: getYourGuideUrl(search),
    },
    {
      id: 'viator', name: 'Viator', kind, icon: 'compass-outline',
      tagline: 'Excursions & expériences locales',
      url: viatorUrl(search),
    },
  ];
}

/**
 * Billets pour une envie validée (visite, activité) : recherche de l'activité
 * elle-même dans la ville de l'étape, à la date prévue si on la connaît.
 */
export function ticketLinks(activity: string, city: string | null, day: string | null): PartnerLink[] {
  const query = [activity, city].filter(Boolean).join(' ');
  return [
    {
      id: 'getyourguide', name: 'GetYourGuide', kind: 'activities', icon: 'ticket-outline',
      tagline: 'Billets, coupe-files et visites guidées',
      url: withParams('https://www.getyourguide.com/s/', {
        q: query, date_from: day, date_to: day,
      }),
    },
    {
      id: 'viator', name: 'Viator', kind: 'activities', icon: 'compass-outline',
      tagline: 'Excursions et expériences',
      url: withParams('https://www.viator.com/searchResults/all', { text: query }),
    },
  ];
}

// ─── Transport (« Comment vous y allez ? », pas encore réservé) ────────────────

export interface TransportSearch {
  /** Codes ville IATA (LYS, ROM…), null si inconnus */
  fromCode: string | null;
  toCode: string | null;
  departDate: string;        // "YYYY-MM-DD"
  returnDate: string | null; // "YYYY-MM-DD", null = aller simple
  passengers: number;
}

const MAX_PASSENGERS = 9;
const IATA = /^[A-Z]{3}$/;
const ddmm = (iso: string) => `${iso.slice(8, 10)}${iso.slice(5, 7)}`;

/**
 * Recherche de vols Aviasales déjà remplie :
 * aviasales.com/search/LYS0105ROM07052 = Lyon → Rome le 01/05, retour le 07/05, 2 voyageurs.
 */
export function aviasalesUrl(s: TransportSearch): string | null {
  if (!s.fromCode || !s.toCode || !IATA.test(s.fromCode) || !IATA.test(s.toCode) || s.fromCode === s.toCode) return null;
  const passengers = Math.min(MAX_PASSENGERS, Math.max(MIN_TRAVELERS, Math.round(s.passengers)));
  const back = s.returnDate ? ddmm(s.returnDate) : '';
  return `https://www.aviasales.com/search/${s.fromCode}${ddmm(s.departDate)}${s.toCode}${back}${passengers}`;
}

/** Omio (train, bus, avion) : son lien profond demande des identifiants de gares, on ouvre la recherche. */
export function omioUrl(): string {
  return 'https://www.omio.fr/';
}

/** Partenaires proposés pour y aller (jamais triés par commission). */
export function transportLinks(kind: TransportKind, s: TransportSearch): PartnerLink[] {
  const omio: PartnerLink = {
    id: 'omio', name: 'Omio', kind: 'transport', icon: kind === 'bus' ? 'bus-outline' : 'train-outline',
    tagline: kind === 'flight' ? 'Compare avion, train et bus' : 'Trains et bus en Europe, au même endroit',
    url: omioUrl(),
  };
  const flights = aviasalesUrl(s);
  if (kind !== 'flight') return [omio];
  return [
    ...(flights ? [{
      id: 'aviasales', name: 'Aviasales', kind: 'transport' as const, icon: 'airplane-outline' as IoniconName,
      tagline: 'Les vols à tes dates, déjà cherchés', url: flights,
    }] : []),
    omio,
  ];
}

/** eSIM data (checklist « Prêt pour le départ ? »). */
export function esimUrl(ref?: string | null): string {
  return withParams('https://www.airalo.com/', { ref: ref ?? null });
}

/** Assurance voyage (checklist « Prêt pour le départ ? »). */
export function insuranceUrl(ref?: string | null): string {
  return withParams('https://www.heymondo.fr/', { ref: ref ?? null });
}

export function checklistPartnerUrl(partner: 'esim' | 'insurance'): string {
  return partner === 'esim'
    ? esimUrl()
    : insuranceUrl();
}
