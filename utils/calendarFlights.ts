// HAKO — Import des vols depuis le calendrier du téléphone (fonctions pures)
// Quand on touche « Ajouter à Calendrier » sous un e-mail de réservation
// (Apple Mail, Gmail…), le vol arrive dans le calendrier : on le reconnaît
// (mot « Vol », compagnie, numéro « U2 4477 », aéroports « (LYS) »), on garde
// ceux qui tombent pendant le voyage et on en fait une réservation à vérifier.
// Aucun import local : testable avec node --test (tests/calendarFlights.test.ts).

import type { CalendarEventLite, CalendarFlight, ParsedBooking } from '../types/bookingImport';

/** Le vol aller part souvent la veille, le retour le lendemain de la fin. */
const WINDOW_DAYS = 1;
const MIN_DIGITS_CODE_ONLY = 3;

/** Compagnies courantes : nom affiché + codes IATA / OACI. */
export const AIRLINES: readonly { name: string; codes: readonly string[] }[] = [
  { name: 'easyJet', codes: ['U2', 'EZY', 'EC', 'EJU', 'DS', 'EZS'] },
  { name: 'Ryanair', codes: ['FR', 'RYR', 'RK', 'RUK'] },
  { name: 'Air France', codes: ['AF', 'AFR'] },
  { name: 'Transavia', codes: ['TO', 'HV', 'TVF', 'TRA'] },
  { name: 'Vueling', codes: ['VY', 'VLG'] },
  { name: 'Volotea', codes: ['V7', 'VOE'] },
  { name: 'Lufthansa', codes: ['LH', 'DLH'] },
  { name: 'KLM', codes: ['KL', 'KLM'] },
  { name: 'British Airways', codes: ['BA', 'BAW'] },
  { name: 'Iberia', codes: ['IB', 'IBE'] },
  { name: 'TAP', codes: ['TP', 'TAP'] },
  { name: 'Wizz Air', codes: ['W6', 'WZZ'] },
  { name: 'Royal Air Maroc', codes: ['AT', 'RAM'] },
  { name: 'Air Arabia', codes: ['3O', 'G9', 'ABY'] },
  { name: 'Emirates', codes: ['EK', 'UAE'] },
  { name: 'Qatar Airways', codes: ['QR', 'QTR'] },
  { name: 'Turkish Airlines', codes: ['TK', 'THY'] },
  { name: 'Swiss', codes: ['LX', 'SWR'] },
  { name: 'ITA Airways', codes: ['AZ', 'ITY'] },
  { name: 'Norwegian', codes: ['DY', 'D8', 'NOZ'] },
  { name: 'Eurowings', codes: ['EW', 'EWG'] },
  { name: 'Air Europa', codes: ['UX', 'AEA'] },
  { name: 'Corsair', codes: ['SS', 'CRL'] },
  { name: 'Air Caraïbes', codes: ['TX', 'FWI'] },
  { name: 'French bee', codes: ['BF', 'FBU'] },
  { name: 'Air Corsica', codes: ['XK', 'CCM'] },
  { name: 'Brussels Airlines', codes: ['SN', 'BEL'] },
  { name: 'Aegean', codes: ['A3', 'AEE'] },
  { name: 'Pegasus', codes: ['PC', 'PGT'] },
  { name: 'Jet2', codes: ['LS', 'EXS'] },
  { name: 'Finnair', codes: ['AY', 'FIN'] },
  { name: 'SAS', codes: ['SK', 'SAS'] },
  { name: 'Delta', codes: ['DL', 'DAL'] },
  { name: 'United', codes: ['UA', 'UAL'] },
  { name: 'American Airlines', codes: ['AA', 'AAL'] },
  { name: 'Air Canada', codes: ['AC', 'ACA'] },
];

const BY_CODE = new Map(AIRLINES.flatMap(a => a.codes.map(c => [c, a.name] as const)));
const FLIGHT_WORD = /\b(vol|flight|vuelo|flug|volo|voo|avion)\b|✈/i;
const AIRPORT_WORD = /\b(a[ée]roport|airport|aeropuerto|aeroporto|flughafen|terminal)\b/i;
// « U2 4477 », « EZY4477 », « AF 1234 » (en majuscules, dans le titre)
const FLIGHT_NO = /\b([A-Z][A-Z0-9]|[0-9][A-Z]|[A-Z]{3})\s?(\d{1,4})[A-Z]?\b/g;
// « LYS → RAK », « LYS-RAK », « CDG > JFK »
const ROUTE = /\b([A-Z]{3})\s*(?:→|➔|➝|->|–|—|-|>|✈\uFE0F?)\s*([A-Z]{3})\b/;
// « Aéroport Lyon-Saint Exupéry (LYS) »
const IATA_PAREN = /\(([A-Z]{3})\)/g;
// « Vol pour Marrakech », « Flight to Lisbon »
const DESTINATION = /\b(?:pour|vers|to|à destination de)\s+([A-ZÀ-Ý][\p{L}' .-]*?)(?=\s*(?:\(|$|,|·|\|))/u;

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function airlineIn(text: string): string | null {
  return AIRLINES.find(a => new RegExp(`(^|[^\\p{L}])${escapeRe(a.name)}([^\\p{L}]|$)`, 'iu').test(text))?.name ?? null;
}

function flightNumber(title: string): { code: string; number: string; known: boolean } | null {
  let fallback: { code: string; number: string; known: boolean } | null = null;
  for (const m of title.matchAll(FLIGHT_NO)) {
    const code = m[1] ?? '';
    const number = m[2] ?? '';
    if (BY_CODE.has(code)) return { code, number, known: true };
    fallback ??= { code, number, known: false };
  }
  return fallback;
}

function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + n)).toISOString().slice(0, 10);
}

/** Le jour tombe pendant le voyage (avec un jour de marge avant et après). */
export function inTripWindow(day: string, tripStart: string, tripEnd: string): boolean {
  return day >= addDays(tripStart, -WINDOW_DAYS) && day <= addDays(tripEnd, WINDOW_DAYS);
}

/** Bornes de lecture du calendrier pour un voyage. */
export function tripWindow(tripStart: string, tripEnd: string): { from: string; to: string } {
  return { from: addDays(tripStart, -WINDOW_DAYS), to: addDays(tripEnd, WINDOW_DAYS) };
}

/** Un événement du calendrier → réservation de vol, ou null si ce n'est pas un vol. */
export function flightFromEvent(ev: CalendarEventLite): ParsedBooking | null {
  const title = ev.title.trim();
  const place = ev.location?.trim() ?? '';
  const notes = ev.notes?.trim() ?? '';
  const all = [title, place, notes].join('\n');

  const no = flightNumber(title);
  const route = ROUTE.exec(title) ?? ROUTE.exec(place) ?? ROUTE.exec(notes);
  const parens = [...`${title}\n${place}\n${notes}`.matchAll(IATA_PAREN)].map(m => m[1] ?? '');
  const byCode = no?.known ? BY_CODE.get(no.code) : undefined;
  const airline = airlineIn(title) ?? byCode ?? airlineIn(all);

  const hasWord = FLIGHT_WORD.test(title);
  const hasPlace = !!route || parens.length > 0 || AIRPORT_WORD.test(`${place}\n${notes}`);
  const codeOnly = !!no?.known && (no.number.length >= MIN_DIGITS_CODE_ONLY || hasPlace);
  const isFlight = ((hasWord || !!airlineIn(title)) && (!!no || hasPlace)) || codeOnly || (!!no && !!route);
  if (!isFlight) return null;

  const from = route?.[1] ?? parens[0] ?? (place ? place.split(',')[0]?.trim() ?? null : null);
  const to = route?.[2] ?? parens[1] ?? DESTINATION.exec(title)?.[1]?.trim() ?? null;
  const reference = no ? `${no.code} ${no.number}` : null;
  const name = from && to ? `Vol ${from} → ${to}` : to ? `Vol pour ${to}` : reference ? `Vol ${reference}` : title;
  const sameDay = ev.endDay === ev.startDay;

  return {
    kind: 'flight',
    title: name,
    provider: airline,
    reference,
    start_date: ev.startDay,
    start_time: ev.allDay ? null : ev.startTime,
    end_date: sameDay ? null : ev.endDay,
    end_time: ev.allDay ? null : ev.endTime,
    from_place: from,
    to_place: to,
    address: null,
    city: null,
    travelers: [],
    total_price: null,
    currency: null,
    notes: null,
  };
}

/** Les vols du calendrier pendant le voyage, dans l'ordre, sans doublons (même vol dans deux calendriers). */
export function flightsForTrip(events: readonly CalendarEventLite[], tripStart: string, tripEnd: string): CalendarFlight[] {
  const seen = new Set<string>();
  const out: CalendarFlight[] = [];
  const sorted = [...events].sort((a, b) => `${a.startDay} ${a.startTime ?? ''}`.localeCompare(`${b.startDay} ${b.startTime ?? ''}`));
  for (const ev of sorted) {
    if (!inTripWindow(ev.startDay, tripStart, tripEnd)) continue;
    const booking = flightFromEvent(ev);
    if (!booking) continue;
    const key = `${booking.reference ?? booking.title}|${booking.start_date}|${booking.start_time ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ eventId: ev.id, booking });
  }
  return out;
}

/** Une ligne courte pour la bande du tableau de bord : « easyJet U2 4477 · LYS → RAK · 31/12 ». */
export function flightLine(b: ParsedBooking): string {
  const route = b.from_place && b.to_place ? `${b.from_place} → ${b.to_place}` : b.title;
  const who = [b.provider, b.reference].filter(Boolean).join(' ');
  const day = b.start_date ? `${b.start_date.slice(8, 10)}/${b.start_date.slice(5, 7)}` : null;
  return [who || null, route, day].filter(Boolean).join(' · ');
}
