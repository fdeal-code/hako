// HAKO — Carte du voyage : calculs purs (trajets, billets, durées, lieux)
// Testés dans tests/tripMap.test.ts.

import type { DepartureMode } from '../types/departure';
import type { LegMode, MapLeg, MapPlace, MapPoint, MapTicket } from '../types/tripMap';

const MINUTES_PER_DAY = 1440;
const MINUTES_PER_HOUR = 60;
const ROAD_FACTOR = 1.3;          // route ≈ 1,3 × vol d'oiseau
const DRIVE_KMH = 75;
const TRAVEL_CATEGORIES = ['flight', 'transport'];
const EARTH_KM = 6371;
/** Au-delà, sans transport choisi, on suppose l'avion (sinon la voiture). */
const FLIGHT_GUESS_KM = 700;

/** Distance à vol d'oiseau en km (équirectangulaire, suffisant entre deux villes). */
function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const rad = Math.PI / 180;
  const x = (bLng - aLng) * rad * Math.cos(((aLat + bLat) / 2) * rad);
  const y = (bLat - aLat) * rad;
  return Math.sqrt(x * x + y * y) * EARTH_KM;
}

export interface LegStop {
  id: string;
  place_name: string;
  lat: number | null;
  lng: number | null;
  start_date: string;
  end_date: string;
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const mentions = (text: string | undefined, city: string) => !!text && norm(text).includes(norm(city));

function minutes(time: string | undefined): number | null {
  if (!time) return null;
  const [h, m] = time.split(':').map(Number);
  return Number.isFinite(h) ? (h ?? 0) * MINUTES_PER_HOUR + (m ?? 0) : null;
}

/** Durée d'un billet (départ → arrivée, passage de minuit géré). */
export function ticketDuration(ticket: MapTicket | null): number | null {
  const dep = minutes(ticket?.details?.departure);
  const arr = minutes(ticket?.details?.arrival);
  if (dep === null || arr === null) return null;
  return (arr - dep + MINUTES_PER_DAY) % MINUTES_PER_DAY || null;
}

/** « 1 h 30 », « 45 min », « 13 h ». */
export function formatDuration(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const m = Math.round(totalMinutes % MINUTES_PER_HOUR);
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`;
}

/** Temps de route estimé à partir de la distance à vol d'oiseau. */
export function driveMinutes(km: number): number {
  return Math.round(((km * ROAD_FACTOR) / DRIVE_KMH) * MINUTES_PER_HOUR);
}

function modeOf(ticket: MapTicket | null): LegMode {
  if (!ticket) return 'car';
  return ticket.category === 'flight' ? 'flight' : 'train';
}

/** Billet d'un trajet : même jour, la ville d'arrivée (ou de départ) citée en priorité. */
export function ticketForLeg(tickets: readonly MapTicket[], date: string, from: string, to: string): MapTicket | null {
  const sameDay = tickets.filter(t => TRAVEL_CATEGORIES.includes(t.category) && t.event_date?.slice(0, 10) === date);
  return sameDay.find(t => mentions(t.details?.to, to) || mentions(t.title, to))
    ?? sameDay.find(t => mentions(t.details?.from, from) || mentions(t.title, from))
    ?? sameDay[0]
    ?? null;
}

/** Transport du trajet aller / retour : celui choisi, sinon deviné par la distance. */
export function legModeFor(mode: DepartureMode, distanceKm: number | null): LegMode {
  if (mode !== 'undecided') return mode;
  return distanceKm !== null && distanceKm < FLIGHT_GUESS_KM ? 'car' : 'flight';
}

/** Point de départ du voyageur (« Comment vous y allez ? »). */
export interface LegDeparture { placeName: string; lat: number | null; lng: number | null; mode: DepartureMode }

const pointOf = (lat: number | null, lng: number | null): MapPoint | null =>
  (lat !== null && lng !== null ? { latitude: lat, longitude: lng } : null);

/** Trajet entre le point de départ et une étape (aller ou retour). */
function departureLeg(
  dep: LegDeparture, stop: LegStop, date: string, ticket: MapTicket | null, way: 'out' | 'back', sameAs: LegMode | null = null,
): MapLeg {
  const km = dep.lat !== null && dep.lng !== null && stop.lat !== null && stop.lng !== null
    ? Math.round(distanceKm(dep.lat, dep.lng, stop.lat, stop.lng))
    : null;
  // Pas encore décidé : le billet trouvé fait foi, sinon le retour reprend le transport de l'aller
  const mode = dep.mode !== 'undecided' ? dep.mode
    : ticket ? modeOf(ticket)
      : sameAs ?? legModeFor(dep.mode, km);
  const home = pointOf(dep.lat, dep.lng);
  const city = pointOf(stop.lat, stop.lng);
  return way === 'out'
    ? {
      key: `out-home-${stop.id}`, fromLabel: dep.placeName, toLabel: stop.place_name, date, mode, ticket,
      durationMinutes: ticketDuration(ticket), distanceKm: km, fromStopId: null, toStopId: stop.id, fromPoint: home, toPoint: city,
    }
    : {
      key: `back-home-${stop.id}`, fromLabel: stop.place_name, toLabel: dep.placeName, date, mode, ticket,
      durationMinutes: ticketDuration(ticket), distanceKm: km, fromStopId: stop.id, toStopId: null, fromPoint: city, toPoint: home,
    };
}

/**
 * Trajets du voyage : l'aller (depuis le point de départ s'il est connu,
 * sinon le vol du premier jour), un trajet entre chaque étape, puis le retour.
 */
export function buildLegs(stops: readonly LegStop[], tickets: readonly MapTicket[], departure: LegDeparture | null = null): MapLeg[] {
  const legs: MapLeg[] = [];
  const used = new Set<string>();
  const first = stops[0];
  const last = stops[stops.length - 1];
  const flights = tickets.filter(t => t.category === 'flight');

  const outbound = first ? flights.find(f => f.event_date?.slice(0, 10) === first.start_date) : undefined;
  if (first && departure) {
    const ticket = outbound ?? ticketForLeg(tickets, first.start_date, departure.placeName, first.place_name);
    if (ticket) used.add(ticket.id);
    legs.push(departureLeg(departure, first, first.start_date, ticket, 'out'));
  } else if (first && outbound) {
    used.add(outbound.id);
    legs.push({
      key: `out-${outbound.id}`, fromLabel: outbound.details?.from ?? 'Départ', toLabel: outbound.details?.to ?? first.place_name,
      date: first.start_date, mode: 'flight', ticket: outbound, durationMinutes: ticketDuration(outbound),
      distanceKm: null, fromStopId: null, toStopId: first.id, fromPoint: null, toPoint: pointOf(first.lat, first.lng),
    });
  }

  for (let i = 0; i < stops.length - 1; i++) {
    const from = stops[i];
    const to = stops[i + 1];
    if (!from || !to) continue;
    const ticket = ticketForLeg(tickets.filter(t => !used.has(t.id)), from.end_date, from.place_name, to.place_name);
    if (ticket) used.add(ticket.id);
    const km = from.lat !== null && from.lng !== null && to.lat !== null && to.lng !== null
      ? Math.round(distanceKm(from.lat, from.lng, to.lat, to.lng))
      : null;
    legs.push({
      key: `leg-${from.id}-${to.id}`, fromLabel: from.place_name, toLabel: to.place_name, date: from.end_date,
      mode: modeOf(ticket), ticket, durationMinutes: ticketDuration(ticket), distanceKm: km,
      fromStopId: from.id, toStopId: to.id, fromPoint: pointOf(from.lat, from.lng), toPoint: pointOf(to.lat, to.lng),
    });
  }

  const inbound = last ? flights.find(f => !used.has(f.id) && f.event_date?.slice(0, 10) === last.end_date) : undefined;
  if (last && departure) {
    const ticket = inbound ?? ticketForLeg(tickets.filter(t => !used.has(t.id)), last.end_date, last.place_name, departure.placeName);
    const outMode = legs.find(l => l.key.startsWith('out-home'))?.mode ?? null;
    legs.push(departureLeg(departure, last, last.end_date, ticket, 'back', outMode));
  } else if (last && inbound) {
    legs.push({
      key: `back-${inbound.id}`, fromLabel: inbound.details?.from ?? last.place_name, toLabel: inbound.details?.to ?? 'Retour',
      date: last.end_date, mode: 'flight', ticket: inbound, durationMinutes: ticketDuration(inbound),
      distanceKm: null, fromStopId: last.id, toStopId: null, fromPoint: pointOf(last.lat, last.lng), toPoint: null,
    });
  }
  return legs;
}

/** Lieux d'une étape (ou de tout le voyage si stopId null), logements d'abord puis par horaire. */
export function placesForStop(places: readonly MapPlace[], stopId: string | null): MapPlace[] {
  return places
    .filter(p => stopId === null || p.stopId === stopId)
    .sort((a, b) => {
      if (a.booked !== b.booked) return a.booked ? -1 : 1;
      const ka = `${a.plannedDay ?? '9999'}${a.plannedTime ?? '99:99'}`;
      const kb = `${b.plannedDay ?? '9999'}${b.plannedTime ?? '99:99'}`;
      return ka.localeCompare(kb) || a.title.localeCompare(b.title);
    });
}

// ─── Logements réservés (maison sur la carte) ────────────────────────────────

const SAME_LODGING_KM = 0.3;
const GENERIC_LODGING = /^(logement|h[ôo]tel|airbnb|appartement|location)\s*[·:-]?\s*/i;

const key = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Ce qu'on cherche pour situer un logement réservé : son adresse, sinon son
 * nom + la ville de l'étape. null si on n'a que « Logement · Porto » (on ne
 * met pas une maison au centre-ville au hasard).
 */
export function lodgingQuery(title: string, address: string | null | undefined, city: string | null): string | null {
  if (address?.trim()) return city && !key(address).includes(key(city)) ? `${address.trim()}, ${city}` : address.trim();
  const name = title.replace(GENERIC_LODGING, '').trim();
  if (!name || (city && key(name) === key(city))) return null;
  return city ? `${name}, ${city}` : name;
}

/** Étape d'un jour (la dernière qui le couvre, comme stopForDay). */
export function stopIdForDay(stops: readonly { id: string; start_date: string; end_date: string }[], day: string | null): string | null {
  if (!day) return null;
  let match: string | null = null;
  for (const s of stops) if (s.start_date <= day && day <= s.end_date) match = s.id;
  return match;
}

/**
 * Lieux du groupe + logements venus des documents, sans doublon : un document
 * est ignoré si une envie logement réservée est au même endroit ou a le même nom.
 */
export function mergeLodgings(places: readonly MapPlace[], fromDocs: readonly MapPlace[]): MapPlace[] {
  const homes = places.filter(p => p.lodging);
  const extra = fromDocs.filter(d => !homes.some(h =>
    distanceKm(h.latitude, h.longitude, d.latitude, d.longitude) < SAME_LODGING_KM || key(h.title) === key(d.title)));
  return [...places, ...extra];
}
