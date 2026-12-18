// HAKO — Invitation en carte d'embarquement (fonctions pures)
// Transforme l'aperçu d'un lien d'invitation en champs de billet :
// codes « ROM », dates « 02 JUIN », durée, budget, qui embarque déjà,
// numéro de billet et code-barres (dessinés à partir du lien).
// Maquette Figma 945:4513. Aucun import local : testable avec node --test.

export interface BoardingPassSource {
  name: string;
  destination: string;
  start_date: string | null;
  end_date: string | null;
  budget_per_person: number | null;
  member_count: number;
  member_names: readonly string[];
  stops: readonly string[];
}

export interface RouteEnd { code: string; label: string }

const MONTHS_UPPER = ['JANV.', 'FÉVR.', 'MARS', 'AVR.', 'MAI', 'JUIN', 'JUIL.', 'AOÛT', 'SEPT.', 'OCT.', 'NOV.', 'DÉC.'];
const MONTHS_LOWER = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const DAY_MS = 86_400_000;
const BARCODE_BARS = 36;
const BARCODE_MAX_WIDTH = 4;
const TICKET_DIGITS = 4;
const SHOWN_NAMES = 3;

function plain(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Code façon aéroport : « Rome » → « ROM », « Évora » → « EVO ». */
export function placeCode(place: string): string {
  const letters = plain(place).replace(/[^A-Za-z]/g, '').toUpperCase();
  return letters.slice(0, 3) || '···';
}

function parts(day: string): [number, number, number] | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** « 2026-06-02 » → « 02 JUIN ». */
export function dayLabel(day: string | null): string {
  const p = day ? parts(day) : null;
  if (!p) return 'À définir';
  return `${String(p[2]).padStart(2, '0')} ${MONTHS_UPPER[p[1] - 1] ?? ''}`;
}

/** Durée en jours, départ et retour compris : du 2 au 9 juin → « 8 jours ». */
export function durationLabel(start: string | null, end: string | null): string {
  const a = start ? parts(start) : null;
  const b = end ? parts(end) : null;
  if (!a || !b) return 'À définir';
  const days = Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / DAY_MS) + 1;
  if (days < 1) return 'À définir';
  return `${days} jour${days > 1 ? 's' : ''}`;
}

/** « ≈ 600 € », « ≈ 1 200 € » (espace insécable), ou « Libre ». */
export function budgetLabel(perPerson: number | null): string {
  if (!perPerson || perPerson <= 0) return 'Libre';
  const n = String(Math.round(perPerson)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
  return `≈ ${n} €`;
}

/** Départ : on ne connaît pas la ville de chacun → « TOI · Chez toi ». */
export const ROUTE_FROM: RouteEnd = { code: 'TOI', label: 'Chez toi' };

/** Arrivée : première étape (sinon la destination), « Rome + 2 étapes ». */
export function routeTo(source: Pick<BoardingPassSource, 'destination' | 'stops'>): RouteEnd {
  const first = source.stops[0] ?? source.destination.split(',')[0]?.trim() ?? source.destination;
  const more = Math.max(0, source.stops.length - 1);
  return { code: placeCode(first), label: more > 0 ? `${first} + ${more} étape${more > 1 ? 's' : ''}` : first };
}

/** « Hugo, Léa et Alex embarquent déjà », « Hugo, Léa et 3 autres… ». */
export function boardingLine(memberNames: readonly string[], memberCount: number): string {
  const names = memberNames.filter(Boolean).slice(0, SHOWN_NAMES);
  const total = Math.max(memberCount, names.length);
  if (names.length === 0) return 'Sois le premier à embarquer';
  if (total === 1) return `${names[0]} embarque déjà`;
  const others = total - names.length;
  const listed = others > 0 ? [...names, `${others} autre${others > 1 ? 's' : ''}`] : names;
  return `${listed.slice(0, -1).join(', ')} et ${listed[listed.length - 1]} embarquent déjà`;
}

/** Numéro de billet : « HAKO-K7XQ · GROUPE ITALIE ». */
export function ticketCode(token: string, destination: string): string {
  const group = (destination.split(',')[0] ?? destination).trim().toUpperCase();
  return `HAKO-${token.slice(0, TICKET_DIGITS).toUpperCase()} · GROUPE ${group}`;
}

/** Largeurs des barres du code-barres (1 à 4), toujours les mêmes pour un même lien. */
export function barcodeBars(token: string): number[] {
  const seed = token || 'hako';
  return Array.from({ length: BARCODE_BARS }, (_, i) => (seed.charCodeAt(i % seed.length) * (i + 7)) % BARCODE_MAX_WIDTH + 1);
}

/** « 2 → 9 juin », « 28 juin → 3 juil. » (texte du partage). */
export function dateRange(start: string | null, end: string | null): string | null {
  const a = start ? parts(start) : null;
  const b = end ? parts(end) : null;
  if (!a || !b) return null;
  const left = a[1] === b[1] ? `${a[2]}` : `${a[2]} ${MONTHS_LOWER[a[1] - 1]}`;
  return `${left} → ${b[2]} ${MONTHS_LOWER[b[1] - 1]}`;
}
