// HAKO — Magazine (fonctions pures) : assemblage des pages, prix
// Règles de la bibliothèque de modèles (Figma « Magazine · Modèles ») :
//  - couverture et sommaire toujours ; quatrième de couverture toujours en
//    dernière page ;
//  - récit adapté au voyage : un chapitre par étape (road trip), sinon par
//    journée (les plus riches) ; chaque chapitre = ouverture + récit ;
//  - pages Groupe et Données seulement si les données existent ;
//  - pages Photo pour compléter : toujours un multiple de 4 pages (impression).
// Aucun import local : testable avec node --test (tests/magazine.test.ts).

import type { MagazinePage, MagazinePhoto, MagazineQuote, MagazineSource, ProgrammeLine } from '../types/magazine';

export const MAGAZINE_MIN_PAGES = 8;
export const MAX_DAY_CHAPTERS = 3;
export const MAX_PROGRAMME = 6;
export const MAX_QUOTES = 4;
export const BESTOF_SIZE = 9;
export const BESTOF_MIN = 6;
export const COPIES_DISCOUNT_FROM = 4;
export const COPIES_DISCOUNT = 0.1;

export type MagazineFormatId = 'magazine' | 'book';
/** Formats proposés à la commande (prix livraison incluse). */
export const MAGAZINE_FORMATS: Record<MagazineFormatId, { title: string; detail: string; price: number }> = {
  magazine: { title: 'Magazine A4', detail: 'papier mat · agrafé', price: 15 },
  book: { title: 'Livre photo', detail: '36 pages · couverture rigide', price: 45 },
};

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DAY_MS = 86_400_000;
const EARTH_KM = 6371;

function utc(day: string): Date {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
}

/** « Mardi 2 juin » */
export function longDay(day: string): string {
  const d = utc(day);
  const w = WEEKDAYS[d.getUTCDay()] ?? '';
  return `${w.charAt(0).toUpperCase()}${w.slice(1)} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()] ?? ''}`;
}

/** « Juin 2027 » */
export function monthYear(day: string): string {
  const d = utc(day);
  const m = MONTHS[d.getUTCMonth()] ?? '';
  return `${m.charAt(0).toUpperCase()}${m.slice(1)} ${d.getUTCFullYear()}`;
}

/** « 02 → 09 juin 2027 » */
export function dateRange(start: string, end: string): string {
  const a = utc(start); const b = utc(end);
  const dd = (d: Date) => String(d.getUTCDate()).padStart(2, '0');
  const sameMonth = a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear();
  return sameMonth
    ? `${dd(a)} → ${dd(b)} ${MONTHS[b.getUTCMonth()]} ${b.getUTCFullYear()}`
    : `${dd(a)} ${MONTHS[a.getUTCMonth()]} → ${dd(b)} ${MONTHS[b.getUTCMonth()]} ${b.getUTCFullYear()}`;
}

function daysBetween(start: string, end: string): string[] {
  const n = Math.round((utc(end).getTime() - utc(start).getTime()) / DAY_MS);
  return Array.from({ length: Math.max(0, n) + 1 }, (_, i) => new Date(utc(start).getTime() + i * DAY_MS).toISOString().slice(0, 10));
}

/** Kilomètres à vol d'oiseau d'étape en étape (null si moins de deux étapes situées). */
export function tripKm(stops: MagazineSource['stops']): number | null {
  const located = stops.filter((s): s is typeof s & { lat: number; lng: number } => s.lat !== null && s.lng !== null);
  if (located.length < 2) return null;
  let km = 0;
  for (let i = 1; i < located.length; i++) {
    const a = located[i - 1]!; const b = located[i]!;
    const dLat = ((b.lat - a.lat) * Math.PI) / 180;
    const dLng = ((b.lng - a.lng) * Math.PI) / 180;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
    km += 2 * EARTH_KM * Math.asin(Math.sqrt(h));
  }
  return Math.round(km);
}

/** Les plus belles d'abord : épinglées, puis les plus likées. */
function ranked(photos: readonly MagazinePhoto[]): MagazinePhoto[] {
  return [...photos].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.likes - a.likes);
}

/** Réserve de photos : on évite de répéter une photo d'une page à l'autre. */
class PhotoPool {
  private used = new Set<string>();
  private all: MagazinePhoto[];
  constructor(all: MagazinePhoto[]) { this.all = all; }
  take(n: number, filter: (p: MagazinePhoto) => boolean = () => true): MagazinePhoto[] {
    const out = this.all.filter(p => !this.used.has(p.id) && filter(p)).slice(0, n);
    out.forEach(p => this.used.add(p.id));
    return out;
  }
  left(): number { return this.all.filter(p => !this.used.has(p.id)).length; }
}

interface Chapter { title: string; subtitle: string; days: string[]; firstDay: string }

/** Chapitres : une étape = un chapitre (road trip), sinon les journées les plus riches. */
export function buildChapters(src: MagazineSource): Chapter[] {
  if (src.stops.length >= 2) {
    return src.stops.map((s, i) => {
      const nights = Math.max(0, Math.round((utc(s.endDate).getTime() - utc(s.startDate).getTime()) / DAY_MS));
      const from = i > 0 ? `${src.stops[i - 1]!.name} → ${s.name}` : s.name;
      return {
        title: `${s.name}.`,
        subtitle: [from, nights > 0 ? `${nights} nuit${nights > 1 ? 's' : ''}` : null].filter(Boolean).join(' · '),
        days: daysBetween(s.startDate, s.endDate),
        firstDay: s.startDate.slice(0, 10),
      };
    });
  }
  const richness = (day: string) =>
    src.photos.filter(p => p.dayDate === day).length + 2 * src.planning.filter(p => p.day === day).length;
  const days = daysBetween(src.trip.startDate, src.trip.endDate).filter(d => richness(d) > 0);
  const chosen = [...days].sort((a, b) => richness(b) - richness(a) || a.localeCompare(b)).slice(0, MAX_DAY_CHAPTERS).sort();
  const place = src.stops[0]?.name ?? src.trip.destination;
  return chosen.map(day => {
    const n = Math.round((utc(day).getTime() - utc(src.trip.startDate).getTime()) / DAY_MS) + 1;
    return { title: `Jour ${n}.`, subtitle: place, days: [day], firstDay: day };
  });
}

function quoteOf(src: MagazineSource, days: readonly string[], used: Set<MagazineQuote>): MagazineQuote | null {
  const dayNumbers = new Set(days.map(d => Math.round((utc(d).getTime() - utc(src.trip.startDate).getTime()) / DAY_MS) + 1));
  const quote = src.quotes.find(q => !used.has(q) && q.dayNumber !== null && dayNumbers.has(q.dayNumber)) ?? null;
  if (quote) used.add(quote);
  return quote;
}

/** Assemble le numéro : la liste des pages, dans l'ordre. */
export function assembleMagazine(src: MagazineSource): MagazinePage[] {
  const pool = new PhotoPool(ranked(src.photos));
  const pages: MagazinePage[] = [];
  let seq = 0;
  const id = (kind: string) => `${kind}-${++seq}`;

  pages.push({ id: id('cover'), kind: 'cover', photo: pool.take(1)[0] ?? null });
  pages.push({ id: id('toc'), kind: 'toc', photo: pool.take(1)[0] ?? null });

  const usedQuotes = new Set<MagazineQuote>(); // une phrase culte n'ouvre qu'un seul récit
  buildChapters(src).forEach((ch, i) => {
    const inChapter = (p: MagazinePhoto) => !!p.dayDate && ch.days.includes(p.dayDate);
    const quote = quoteOf(src, ch.days, usedQuotes);
    const programme: ProgrammeLine[] = src.planning
      .filter(p => ch.days.includes(p.day))
      .slice(0, MAX_PROGRAMME)
      .map(p => ({ time: p.time ? p.time.slice(0, 5) : '', title: p.title }));
    pages.push({
      id: id('opening'), kind: 'opening', chapter: i + 1,
      eyebrow: `Chapitre ${i + 1} · ${longDay(ch.firstDay)}`, title: ch.title, subtitle: ch.subtitle,
      photo: pool.take(1, inChapter)[0] ?? null,
    });
    const storyPhotos = pool.take(2, inChapter);
    if (programme.length > 0 || storyPhotos.length > 0 || quote) {
      pages.push({
        id: id('story'), kind: 'story', chapter: i + 1,
        rubric: `${ch.title.replace(/\.$/, '')} · Le récit`,
        headline: quote ? quote.text : programme.length > 0 ? 'Le programme, et tout ce qui n’était pas prévu.' : 'Ce qu’on en retient.',
        programme, quote, photos: storyPhotos,
      });
    }
    const full = pool.take(1, inChapter)[0];
    if (full) pages.push({ id: id('photo'), kind: 'photo', layout: 'full', photos: [full], caption: null });
  });

  const quotes = src.quotes.slice(0, MAX_QUOTES);
  if (quotes.length > 0) pages.push({ id: id('quotes'), kind: 'quotes', quotes, photos: pool.take(2) });
  pages.push({ id: id('stats'), kind: 'stats', photo: pool.take(1)[0] ?? null });
  if (src.awards.length > 0) pages.push({ id: id('awards'), kind: 'awards', photo: pool.take(1)[0] ?? null });
  if (src.photos.length >= BESTOF_MIN) pages.push({ id: id('bestof'), kind: 'bestof', photos: ranked(src.photos).slice(0, BESTOF_SIZE) });

  // Compléter jusqu'à un multiple de 4 (quatrième de couverture comprise)
  const target = Math.max(MAGAZINE_MIN_PAGES, Math.ceil((pages.length + 1) / 4) * 4);
  while (pages.length + 1 < target) {
    const left = pool.left();
    if (left >= 6) pages.push({ id: id('photo'), kind: 'photo', layout: 'grid6', photos: pool.take(6), caption: null });
    else if (left >= 3) pages.push({ id: id('photo'), kind: 'photo', layout: 'trio', photos: pool.take(3), caption: null });
    else if (left >= 2) pages.push({ id: id('photo'), kind: 'photo', layout: 'duo', photos: pool.take(2), caption: null });
    else if (left === 1) pages.push({ id: id('photo'), kind: 'photo', layout: 'full', photos: pool.take(1), caption: null });
    else pages.push({ id: id('notes'), kind: 'notes' });
  }
  pages.push({ id: id('back'), kind: 'back' });
  return pages;
}

/** Ce qui va dans le sommaire : les rubriques et leur page. */
export function tableOfContents(pages: readonly MagazinePage[]): { page: number; title: string; sub: string }[] {
  const out: { page: number; title: string; sub: string }[] = [];
  pages.forEach((p, i) => {
    const page = i + 1;
    if (p.kind === 'opening') out.push({ page, title: `${p.title.replace(/\.$/, '')}`, sub: p.subtitle });
    else if (p.kind === 'quotes') out.push({ page, title: 'Phrases cultes', sub: 'Ce qu’on a dit (et regretté)' });
    else if (p.kind === 'stats') out.push({ page, title: 'En chiffres', sub: 'Le voyage, version tableur' });
    else if (p.kind === 'awards') out.push({ page, title: 'Les awards', sub: 'Les trophées du groupe' });
    else if (p.kind === 'bestof') out.push({ page, title: 'Le best-of', sub: `Vos ${p.photos.length} meilleures photos` });
  });
  return out;
}

/** Prix d'une commande : −10 % dès 4 exemplaires. */
export function magazineTotal(unitPrice: number, copies: number): { subtotal: number; discount: number; total: number } {
  const n = Math.max(0, Math.floor(copies));
  const subtotal = unitPrice * n;
  const discount = n >= COPIES_DISCOUNT_FROM ? Math.round(subtotal * COPIES_DISCOUNT * 100) / 100 : 0;
  return { subtotal, discount, total: Math.round((subtotal - discount) * 100) / 100 };
}
