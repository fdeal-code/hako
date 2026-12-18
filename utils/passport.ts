// HAKO — Profil « Passeport » (fonctions pures) : tampons des pays visités,
// kilomètres parcourus, ordre des voyages, badge « J-12 ».
// Aucun import local : testable avec node --test (tests/passport.test.ts).

import type { CountryStamp, PassportTrip } from '../types/profile';

const DAY_MS = 86_400_000;
const EARTH_KM = 6371;
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

// Abréviation du tampon : les trois premières lettres du nom français
// (Italie → ITA, Portugal → POR, Espagne → ESP, Maroc → MAR).
const STAMP: Record<string, string> = {
  AD: 'AND', AE: 'EAU', AL: 'ALB', AR: 'ARG', AT: 'AUT', AU: 'AUS', BA: 'BOS', BE: 'BEL', BG: 'BUL', BR: 'BRÉ',
  CA: 'CAN', CH: 'SUI', CL: 'CHL', CN: 'CHN', CO: 'COL', CR: 'CRI', CU: 'CUB', CY: 'CYP', CZ: 'TCH', DE: 'ALL',
  DK: 'DAN', DO: 'DOM', DZ: 'ALG', EC: 'ÉQU', EE: 'EST', EG: 'ÉGY', ES: 'ESP', FI: 'FIN', FR: 'FRA', GB: 'R-U',
  GR: 'GRÈ', HR: 'CRO', HU: 'HON', ID: 'IDN', IE: 'IRL', IL: 'ISR', IN: 'IND', IS: 'ISL', IT: 'ITA', JO: 'JOR',
  JP: 'JAP', KE: 'KEN', KH: 'CAM', KR: 'COR', LK: 'SRI', LT: 'LIT', LU: 'LUX', LV: 'LET', MA: 'MAR', MC: 'MON',
  ME: 'MNE', MT: 'MLT', MU: 'MUS', MV: 'MDV', MX: 'MEX', MY: 'MYS', NL: 'P-B', NO: 'NOR', NZ: 'N-Z', PE: 'PÉR',
  PH: 'PHI', PL: 'POL', PT: 'POR', RO: 'ROU', RS: 'SER', SE: 'SUÈ', SG: 'SIN', SI: 'SLO', SK: 'SVK', SN: 'SÉN',
  TH: 'THA', TN: 'TUN', TR: 'TUR', TZ: 'TAN', US: 'USA', VN: 'VIE', ZA: 'AFS',
};

function utc(day: string): number {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

/** Les pays visités, du plus récent au plus ancien, un tampon par pays (année de la dernière visite). */
export function countryStamps(trips: readonly PassportTrip[], today: string): CountryStamp[] {
  const seen = new Map<string, CountryStamp>();
  [...trips]
    .filter(t => t.startDate.slice(0, 10) <= today)                 // voyages commencés : pays « visités »
    .sort((a, b) => b.startDate.localeCompare(a.startDate))
    .forEach(t => t.stops.forEach(s => {
      const country = s.countryCode?.toUpperCase();
      if (!country || seen.has(country)) return;
      seen.set(country, { country, code: STAMP[country] ?? country, year: t.startDate.slice(0, 4) });
    }));
  return [...seen.values()];
}

/** Kilomètres à vol d'oiseau, d'étape en étape, sur tous les voyages commencés. */
export function passportKm(trips: readonly PassportTrip[], today: string): number {
  let km = 0;
  trips.filter(t => t.startDate.slice(0, 10) <= today).forEach(t => {
    const pts = [...t.stops].sort((a, b) => a.position - b.position)
      .filter((s): s is typeof s & { lat: number; lng: number } => s.lat !== null && s.lng !== null);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!; const b = pts[i]!;
      const dLat = ((b.lat - a.lat) * Math.PI) / 180;
      const dLng = ((b.lng - a.lng) * Math.PI) / 180;
      const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
      km += 2 * EARTH_KM * Math.asin(Math.sqrt(h));
    }
  });
  return Math.round(km);
}

/** Ordre des cartes « Tes voyages » : à venir et en cours (le plus proche d'abord), puis passés (le plus récent d'abord). */
export function sortPassportTrips(trips: readonly PassportTrip[], today: string): PassportTrip[] {
  const ahead = trips.filter(t => t.endDate.slice(0, 10) >= today).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const past = trips.filter(t => t.endDate.slice(0, 10) < today).sort((a, b) => b.startDate.localeCompare(a.startDate));
  return [...ahead, ...past];
}

/** Badge d'une carte : « J-12 », « Demain », « En cours », ou rien (voyage passé). */
export function tripBadge(trip: PassportTrip, today: string): string | null {
  if (trip.endDate.slice(0, 10) < today) return null;
  const days = Math.round((utc(trip.startDate) - utc(today)) / DAY_MS);
  if (days <= 0) return 'En cours';
  return days === 1 ? 'Demain' : `J-${days}`;
}

/** « Juin 2026 » */
export function monthYearLabel(day: string): string {
  const m = MONTHS[Number(day.slice(5, 7)) - 1] ?? '';
  return `${m.charAt(0).toUpperCase()}${m.slice(1)} ${day.slice(0, 4)}`;
}

/** « 2 140 » (espace fine insécable entre les milliers) */
export function thousands(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202F');
}

/** « N° 0042 » */
export function passportNumber(n: number): string {
  return `N° ${String(Math.max(1, n)).padStart(4, '0')}`;
}
