// HAKO — Magazine (fonctions pures) : assemblage des pages, prix
// Règles de la bibliothèque de modèles (Figma « Magazine · Modèles ») :
//  - couverture et sommaire toujours ; quatrième de couverture toujours en
//    dernière page ;
//  - récit adapté au voyage : un chapitre par étape (road trip), sinon par
//    journée (les plus riches) ; chaque chapitre = ouverture + récit ;
//  - pages Groupe et Données seulement si les données existent ;
//  - pages Photo pour compléter : toujours un multiple de 4 pages (impression).
// Aucun import local : testable avec node --test (tests/magazine.test.ts).

import type {
  CoverStyle, MagazinePage, MagazinePhoto, MagazineQuote, MagazineSource, PageSpec, PageTextKey, PhotoLayout, PlacedPage, ProgrammeLine, TemplateId,
} from '../types/magazine';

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
  /** Photos choisies à la main : les autres pages ne les reprennent pas. */
  reserve(ids: readonly string[]) { ids.forEach(id => this.used.add(id)); }
  take(n: number, filter: (p: MagazinePhoto) => boolean = () => true): MagazinePhoto[] {
    const out = this.all.filter(p => !this.used.has(p.id) && filter(p)).slice(0, n);
    out.forEach(p => this.used.add(p.id));
    return out;
  }
  left(): number { return this.all.filter(p => !this.used.has(p.id)).length; }
}

interface Chapter { key: string; title: string; subtitle: string; days: string[]; firstDay: string }

function dayChapter(src: MagazineSource, day: string): Chapter {
  const n = Math.round((utc(day).getTime() - utc(src.trip.startDate).getTime()) / DAY_MS) + 1;
  const stop = src.stops.find(s => s.startDate.slice(0, 10) <= day && day <= s.endDate.slice(0, 10));
  return { key: `day:${day}`, title: `Jour ${n}.`, subtitle: stop?.name ?? src.trip.destination, days: [day], firstDay: day };
}

function stopChapter(src: MagazineSource, i: number): Chapter | null {
  const s = src.stops[i];
  if (!s) return null;
  const nights = Math.max(0, Math.round((utc(s.endDate).getTime() - utc(s.startDate).getTime()) / DAY_MS));
  const from = i > 0 ? `${src.stops[i - 1]!.name} → ${s.name}` : s.name;
  return {
    key: `stop:${i}`,
    title: `${s.name}.`,
    subtitle: [from, nights > 0 ? `${nights} nuit${nights > 1 ? 's' : ''}` : null].filter(Boolean).join(' · '),
    days: daysBetween(s.startDate, s.endDate),
    firstDay: s.startDate.slice(0, 10),
  };
}

/** Journées qui ont du contenu, les plus riches d'abord. */
function richDays(src: MagazineSource): string[] {
  const richness = (day: string) =>
    src.photos.filter(p => p.dayDate === day).length + 2 * src.planning.filter(p => p.day === day).length;
  return daysBetween(src.trip.startDate, src.trip.endDate)
    .filter(d => richness(d) > 0)
    .sort((a, b) => richness(b) - richness(a) || a.localeCompare(b));
}

/** Le chapitre d'une clé « stop:1 » ou « day:2027-06-04 ». */
export function chapterOf(src: MagazineSource, key: string): Chapter | null {
  if (key.startsWith('stop:')) return stopChapter(src, Number(key.slice(5)));
  if (key.startsWith('day:')) return dayChapter(src, key.slice(4));
  return null;
}

/** Chapitres proposés : une étape = un chapitre (road trip), sinon les journées les plus riches. */
export function buildChapters(src: MagazineSource): Chapter[] {
  if (src.stops.length >= 2) return src.stops.map((_, i) => stopChapter(src, i)).filter((c): c is Chapter => c !== null);
  return richDays(src).slice(0, MAX_DAY_CHAPTERS).sort().map(d => dayChapter(src, d));
}

function quoteOf(src: MagazineSource, days: readonly string[], used: Set<MagazineQuote>): MagazineQuote | null {
  const dayNumbers = new Set(days.map(d => Math.round((utc(d).getTime() - utc(src.trip.startDate).getTime()) / DAY_MS) + 1));
  const quote = src.quotes.find(q => !used.has(q) && q.dayNumber !== null && dayNumbers.has(q.dayNumber)) ?? null;
  if (quote) used.add(quote);
  return quote;
}

/** « Au programme : TGV Lyon → Milan, pizza au Duomo. » (vide sans planning) */
export function programmeSummary(src: MagazineSource, days: readonly string[]): string {
  const titles = src.planning.filter(p => days.includes(p.day)).map(p => p.title.trim()).filter(Boolean);
  if (titles.length === 0) return '';
  const shown = titles.slice(0, 3);
  const more = titles.length - shown.length;
  return `Au programme : ${shown.join(', ')}${more > 0 ? ` et ${more} autre${more > 1 ? 's' : ''} moment${more > 1 ? 's' : ''}` : ''}.`;
}

/** Récit d'une étape de road trip : « Milan → Rome », « 480 km · 4 nuits ». null pour une journée. */
export function storyLeg(src: MagazineSource, key: string): { index: number; title: string; detail: string } | null {
  if (!key.startsWith('stop:')) return null;
  const index = Number(key.slice(5));
  const stop = src.stops[index];
  if (!stop) return null;
  const prev = index > 0 ? src.stops[index - 1] : undefined;
  const km = prev ? tripKm([prev, stop]) : null;
  const nights = Math.max(0, Math.round((utc(stop.endDate).getTime() - utc(stop.startDate).getTime()) / DAY_MS));
  return {
    index,
    title: prev ? `${prev.name} → ${stop.name}` : `Arrivée à ${stop.name}`,
    detail: [km !== null ? `${km} km` : null, nights > 0 ? `${nights} nuit${nights > 1 ? 's' : ''}` : null, dateRange(stop.startDate, stop.endDate)].filter(Boolean).join(' · '),
  };
}

/** Villes situées sur la carte */
function located(src: MagazineSource): number {
  return src.stops.filter(s => s.lat !== null && s.lng !== null).length;
}

export const PHOTO_COUNT: Record<PhotoLayout, number> = { full: 1, duo: 2, trio: 3, grid6: 6, grid9: 9 };
/** Photos prises par un chapitre : 1 pour l'ouverture, 3 pour le récit */
const CHAPTER_PHOTOS = 4;
export const MAX_LODGING_PAGES = 2;

/** Le plan proposé par HAKO (avant retouches du groupe). */
export function defaultSpecs(src: MagazineSource): PageSpec[] {
  const specs: PageSpec[] = [{ t: 'cover', style: 'photo' }, { t: 'toc' }];
  const chapters = buildChapters(src);
  chapters.forEach(ch => {
    specs.push({ t: 'chapter', key: ch.key }, { t: 'story', key: ch.key });
    // Après le récit, les photos du chapitre qui restent (1 pour l'ouverture et 3 pour le récit sont déjà prises)
    const left = src.photos.filter(p => !!p.dayDate && ch.days.includes(p.dayDate)).length - CHAPTER_PHOTOS;
    const layout: PhotoLayout | null = left >= 3 ? 'trio' : left === 2 ? 'duo' : left === 1 ? 'full' : null;
    if (layout) specs.push({ t: 'photo', layout, key: ch.key });
  });
  // Photos hors chapitres (sans date, ou d'un jour non raconté) : une planche
  const inChapters = new Set(chapters.flatMap(ch => ch.days));
  const spare = src.photos.filter(p => !p.dayDate || !inChapters.has(p.dayDate)).length;
  if (spare >= PHOTO_COUNT.grid6) specs.push({ t: 'photo', layout: 'grid6' });
  src.lodgings.slice(0, MAX_LODGING_PAGES).forEach((_, index) => specs.push({ t: 'lodging', index }));
  if (src.members.length >= 2) specs.push({ t: 'crew' });
  if (src.quotes.length > 0) specs.push({ t: 'quotes' });
  if (src.awards.length > 0) specs.push({ t: 'awards' });
  if (located(src) > 0) specs.push({ t: 'map' });
  specs.push({ t: 'stats' });
  if (src.stats.total > 0) specs.push({ t: 'budget' });
  if (src.photos.length >= BESTOF_MIN) specs.push({ t: 'bestof' });
  // Page de fin à compléter : seulement si elle prend la place d'une page « Nos notes » (sinon elle en ajouterait 3)
  if (materialize(src, specs).length % 4 !== 0) specs.push({ t: 'text', title: 'Ce qu’on retiendra', body: '' });
  return specs;
}

/**
 * Remplit un plan avec les données : photos sans doublon d'une page à
 * l'autre, pages sans données retirées, couverture toujours en premier,
 * complété jusqu'à un multiple de 4, quatrième de couverture à la fin.
 */
export function materialize(src: MagazineSource, specs: readonly PageSpec[]): PlacedPage[] {
  const pool = new PhotoPool(ranked(src.photos));
  const byId = new Map(src.photos.map(p => [p.id, p] as const));
  pool.reserve(specs.flatMap(sp => sp.edit?.photos ?? []));
  /** Les photos d'une page : celles choisies par le groupe, sinon celles de HAKO. */
  const photosOf = (sp: PageSpec | undefined, n: number, filter?: (p: MagazinePhoto) => boolean): MagazinePhoto[] => {
    const ids = sp?.edit?.photos;
    if (!ids || ids.length === 0) return pool.take(n, filter);
    const picked: MagazinePhoto[] = [];
    for (let i = 0; i < n; i++) {
      const own = ids[i] ? byId.get(ids[i]!) : undefined;
      const p = own ?? pool.take(1, filter)[0];
      if (p) picked.push(p);
    }
    return picked;
  };
  const customOf = (sp: PageSpec): MagazinePage['custom'] =>
    sp.edit && (sp.edit.title || sp.edit.subtitle || sp.edit.body) ? { title: sp.edit.title, subtitle: sp.edit.subtitle, body: sp.edit.body } : undefined;
  const usedQuotes = new Set<MagazineQuote>();
  const out: PlacedPage[] = [];
  let seq = 0;
  const id = (kind: string) => `${kind}-${++seq}`;
  const cover = specs.find((sp): sp is Extract<PageSpec, { t: 'cover' }> => sp.t === 'cover') ?? { t: 'cover', style: 'photo' };
  const coverPhotos = photosOf(cover, cover.style === 'grid' ? 4 : cover.style === 'photo' ? 1 : 0);
  out.push({ spec: specs.indexOf(cover), page: { id: id('cover'), kind: 'cover', style: cover.style, photo: coverPhotos[0] ?? null, photos: coverPhotos, custom: customOf(cover) } });

  specs.forEach((sp, index) => {
    const push = (page: MagazinePage) => out.push({ page: { ...page, custom: customOf(sp) }, spec: index });
    switch (sp.t) {
      case 'cover': return;
      case 'toc': push({ id: id('toc'), kind: 'toc', photo: photosOf(sp, 1)[0] ?? null }); return;
      case 'chapter': {
        const ch = chapterOf(src, sp.key);
        if (!ch) return;
        const n = out.filter(o => o.page.kind === 'opening').length + 1;
        push({
          id: id('opening'), kind: 'opening', chapter: n, eyebrow: `Chapitre ${n} · ${longDay(ch.firstDay)}`,
          title: ch.title, subtitle: ch.subtitle, body: programmeSummary(src, ch.days),
          photo: photosOf(sp, 1, p => !!p.dayDate && ch.days.includes(p.dayDate))[0] ?? null,
        });
        return;
      }
      case 'story': {
        const ch = chapterOf(src, sp.key);
        if (!ch) return;
        const n = out.filter(o => o.page.kind === 'opening').length;
        const quote = quoteOf(src, ch.days, usedQuotes);
        const programme: ProgrammeLine[] = src.planning.filter(p => ch.days.includes(p.day)).slice(0, MAX_PROGRAMME)
          .map(p => ({ time: p.time ? p.time.slice(0, 5) : '', title: p.title }));
        const name = ch.title.replace(/\.$/, '');
        const leg = storyLeg(src, sp.key);
        push({
          id: id('story'), kind: 'story', chapter: Math.max(1, n), rubric: leg ? `Étape ${leg.index + 1}` : `${name} · Le récit`,
          eyebrow: leg ? `Étape ${leg.index + 1} sur ${src.stops.length}` : `${name} · Le récit`,
          headline: leg ? leg.title : quote ? quote.text : 'Ce qu’on en retient.',
          subtitle: leg ? leg.detail : longDay(ch.firstDay),
          caption: quote ? `« ${quote.text} » — ${quote.speaker}` : programmeSummary(src, ch.days),
          programme, quote, photos: photosOf(sp, 3, p => !!p.dayDate && ch.days.includes(p.dayDate)),
        });
        return;
      }
      case 'text': push({ id: id('text'), kind: 'text', title: sp.title, body: sp.body, photo: photosOf(sp, 1)[0] ?? null }); return;
      case 'photo': {
        // Page d'un chapitre : ses photos seulement ; s'il en manque, la mise en page rétrécit (trio → duo → pleine page)
        const n = PHOTO_COUNT[sp.layout];
        const ch = sp.key && !sp.edit?.photos?.length ? chapterOf(src, sp.key) : null;
        const photos = photosOf(sp, n, ch ? p => !!p.dayDate && ch.days.includes(p.dayDate) : undefined);
        const layout: PhotoLayout = ch && photos.length < n ? (photos.length >= 3 ? 'trio' : photos.length === 2 ? 'duo' : 'full') : sp.layout;
        if (photos.length > 0) push({ id: id('photo'), kind: 'photo', layout, photos: photos.slice(0, PHOTO_COUNT[layout]), caption: null });
        return;
      }
      case 'lodging': {
        const lodging = src.lodgings[sp.index];
        if (lodging) push({ id: id('lodging'), kind: 'lodging', lodging, photo: sp.edit?.photos?.length ? photosOf(sp, 1)[0] ?? null : null });
        return;
      }
      case 'crew': if (src.members.length > 0) push({ id: id('crew'), kind: 'crew' }); return;
      case 'quotes': if (src.quotes.length > 0) push({ id: id('quotes'), kind: 'quotes', quotes: src.quotes.slice(0, MAX_QUOTES), photos: photosOf(sp, 2) }); return;
      case 'awards': if (src.awards.length > 0) push({ id: id('awards'), kind: 'awards', photo: photosOf(sp, 1)[0] ?? null }); return;
      case 'stats': push({ id: id('stats'), kind: 'stats', photo: photosOf(sp, 1)[0] ?? null }); return;
      case 'map': if (located(src) > 0) push({ id: id('map'), kind: 'map' }); return;
      case 'budget': if (src.stats.total > 0) push({ id: id('budget'), kind: 'budget', photo: photosOf(sp, 1)[0] ?? null }); return;
      case 'bestof': if (src.photos.length >= BESTOF_MIN) push({ id: id('bestof'), kind: 'bestof', photos: bestOf(src.photos, byId, sp.edit?.photos) }); return;
    }
  });

  // Compléter jusqu'à un multiple de 4 (quatrième de couverture comprise)
  const target = Math.max(MAGAZINE_MIN_PAGES, Math.ceil((out.length + 1) / 4) * 4);
  while (out.length + 1 < target) {
    const left = pool.left();
    const layout: PhotoLayout | null = left >= 6 ? 'grid6' : left >= 3 ? 'trio' : left >= 2 ? 'duo' : left === 1 ? 'full' : null;
    out.push({ spec: null, page: layout
      ? { id: id('photo'), kind: 'photo', layout, photos: pool.take(PHOTO_COUNT[layout]), caption: null }
      : { id: id('notes'), kind: 'notes' } });
  }
  out.push({ spec: null, page: { id: id('back'), kind: 'back' } });
  return out;
}

/** Le best-of : les photos choisies à leur place, les plus belles autour. */
function bestOf(photos: readonly MagazinePhoto[], byId: ReadonlyMap<string, MagazinePhoto>, ids: readonly string[] | undefined): MagazinePhoto[] {
  if (!ids || ids.length === 0) return ranked(photos).slice(0, BESTOF_SIZE);
  const chosen = new Set(ids);
  const rest = ranked(photos).filter(p => !chosen.has(p.id));
  const out: MagazinePhoto[] = [];
  for (let i = 0; i < BESTOF_SIZE; i++) {
    const p = (ids[i] ? byId.get(ids[i]!) : undefined) ?? rest.shift();
    if (p) out.push(p);
  }
  return out;
}

// ─── Retouches d'une page (éditeur de page) ──────────────────────────────────

/** Met une photo à un emplacement ; `current` : les photos affichées, gardées aux autres places. */
export function withPhoto(sp: PageSpec, current: readonly (string | null)[], slot: number, photoId: string): PageSpec {
  const photos = current.map(id => id ?? '');
  while (photos.length <= slot) photos.push('');
  photos[slot] = photoId;
  return { ...sp, edit: { ...sp.edit, photos } };
}

/** Réécrit un texte de la page (vide : on revient au texte de HAKO). */
export function withText(sp: PageSpec, key: PageTextKey, value: string): PageSpec {
  if (sp.t === 'text') return key === 'body' ? { ...sp, body: value } : key === 'title' ? { ...sp, title: value } : sp;
  if (key === 'body' && sp.t !== 'chapter' && sp.t !== 'story') return sp;
  const edit = { ...sp.edit, [key]: value.trim() ? value : undefined };
  return { ...sp, edit };
}

/** Une page photo ajoutée pour l'impression, gardée pour être retouchée. */
export function adoptedSpec(page: MagazinePage): PageSpec | null {
  if (page.kind !== 'photo') return null;
  return { t: 'photo', layout: page.layout, edit: { photos: page.photos.map(p => p.id) } };
}

/** Assemble le numéro proposé par HAKO : la liste des pages, dans l'ordre. */
export function assembleMagazine(src: MagazineSource): MagazinePage[] {
  return materialize(src, defaultSpecs(src)).map(p => p.page);
}

// ─── Bibliothèque de modèles (« Ajouter une page ») ──────────────────────────
export interface TemplateInfo { id: TemplateId; family: 'Photo' | 'Récit' | 'Groupe' | 'Données'; label: string; disabledReason: string | null }

/** Les modèles et, pour les grisés, pourquoi (pas assez de données). */
export function templateLibrary(src: MagazineSource, specs: readonly PageSpec[]): TemplateInfo[] {
  const photos = src.photos.length;
  const usedKeys = new Set(specs.filter(sp => sp.t === 'chapter').map(sp => (sp as { key: string }).key));
  const freeDay = richDays(src).find(d => !usedKeys.has(`day:${d}`));
  const freeStop = src.stops.findIndex((_, i) => !usedKeys.has(`stop:${i}`));
  const needPhotos = (n: number) => (photos >= n ? null : `${n} photo${n > 1 ? 's' : ''} minimum`);
  return [
    { id: 'photo-full', family: 'Photo', label: 'Pleine page', disabledReason: needPhotos(1) },
    { id: 'photo-duo', family: 'Photo', label: 'Duo', disabledReason: needPhotos(2) },
    { id: 'photo-trio', family: 'Photo', label: 'Trio', disabledReason: needPhotos(3) },
    { id: 'photo-grid6', family: 'Photo', label: 'Grille 6', disabledReason: needPhotos(6) },
    { id: 'photo-grid9', family: 'Photo', label: 'Grille 9', disabledReason: needPhotos(9) },
    { id: 'day', family: 'Récit', label: 'Journée', disabledReason: freeDay ? null : 'Pas d’autre journée à raconter' },
    { id: 'stop', family: 'Récit', label: 'Étape', disabledReason: src.stops.length < 2 ? '1 seule ville' : freeStop < 0 ? 'Toutes les étapes y sont' : null },
    { id: 'lodging', family: 'Récit', label: 'Notre QG', disabledReason: src.lodgings.length > 0 ? null : 'Aucun logement réservé' },
    { id: 'text', family: 'Récit', label: 'Texte libre', disabledReason: null },
    { id: 'crew', family: 'Groupe', label: 'Trombinoscope', disabledReason: src.members.length >= 2 ? null : 'Il faut être au moins deux' },
    { id: 'quotes', family: 'Groupe', label: 'Phrases cultes', disabledReason: src.quotes.length > 0 ? null : 'Aucune anecdote' },
    { id: 'awards', family: 'Groupe', label: 'Awards', disabledReason: src.awards.length > 0 ? null : 'Pas encore de trophée' },
    { id: 'stats', family: 'Données', label: 'Chiffres', disabledReason: null },
    { id: 'map', family: 'Données', label: 'Carte', disabledReason: located(src) > 0 ? null : 'Aucune ville située' },
    { id: 'budget', family: 'Données', label: 'Budget', disabledReason: src.stats.total > 0 ? null : 'Aucune dépense' },
  ];
}

/** Ce que l'ajout d'un modèle insère dans le plan (une ou deux pages). */
export function specsForTemplate(src: MagazineSource, specs: readonly PageSpec[], id: TemplateId): PageSpec[] {
  const usedKeys = new Set(specs.filter(sp => sp.t === 'chapter').map(sp => (sp as { key: string }).key));
  switch (id) {
    case 'photo-full': return [{ t: 'photo', layout: 'full' }];
    case 'photo-duo': return [{ t: 'photo', layout: 'duo' }];
    case 'photo-trio': return [{ t: 'photo', layout: 'trio' }];
    case 'photo-grid6': return [{ t: 'photo', layout: 'grid6' }];
    case 'photo-grid9': return [{ t: 'photo', layout: 'grid9' }];
    case 'day': {
      const day = richDays(src).find(d => !usedKeys.has(`day:${d}`));
      return day ? [{ t: 'chapter', key: `day:${day}` }, { t: 'story', key: `day:${day}` }] : [];
    }
    case 'stop': {
      const i = src.stops.findIndex((_, k) => !usedKeys.has(`stop:${k}`));
      return i >= 0 ? [{ t: 'chapter', key: `stop:${i}` }, { t: 'story', key: `stop:${i}` }] : [];
    }
    case 'lodging': {
      const used = new Set(specs.filter(sp => sp.t === 'lodging').map(sp => (sp as { index: number }).index));
      const i = src.lodgings.findIndex((_, k) => !used.has(k));
      return [{ t: 'lodging', index: i >= 0 ? i : 0 }];
    }
    case 'text': return [{ t: 'text', title: 'Ce qu’on retiendra', body: '' }];
    case 'crew': return [{ t: 'crew' }];
    case 'quotes': return [{ t: 'quotes' }];
    case 'awards': return [{ t: 'awards' }];
    case 'stats': return [{ t: 'stats' }];
    case 'map': return [{ t: 'map' }];
    case 'budget': return [{ t: 'budget' }];
  }
}

/** Nom et famille d'une page du plan, pour l'éditeur (« Récit · Journée »). */
export function specLabel(src: MagazineSource, sp: PageSpec): { title: string; detail: string } {
  const PHOTO: Record<PhotoLayout, string> = { full: 'Pleine page', duo: 'Duo', trio: 'Trio', grid6: 'Grille 6', grid9: 'Grille 9' };
  const COVER: Record<CoverStyle, string> = { photo: 'Photo', grid: 'Grille', typo: 'Typo' };
  switch (sp.t) {
    case 'cover': return { title: 'Couverture', detail: `Style ${COVER[sp.style]}` };
    case 'toc': return { title: 'Sommaire', detail: 'Automatique' };
    case 'chapter': { const ch = chapterOf(src, sp.key); return { title: ch?.title.replace(/\.$/, '') ?? 'Chapitre', detail: `Récit · ${sp.key.startsWith('stop:') ? 'Étape' : 'Journée'}` }; }
    case 'story': { const ch = chapterOf(src, sp.key); return { title: `Le récit · ${ch?.title.replace(/\.$/, '') ?? ''}`, detail: 'Récit · Programme et phrase culte' }; }
    case 'text': return { title: sp.title || 'Texte libre', detail: 'Récit · Texte libre' };
    case 'photo': return { title: 'Photos', detail: `Photo · ${PHOTO[sp.layout]}` };
    case 'lodging': return { title: src.lodgings[sp.index]?.name ?? 'Notre QG', detail: 'Récit · Notre QG' };
    case 'crew': return { title: 'Trombinoscope', detail: 'Groupe' };
    case 'quotes': return { title: 'Phrases cultes', detail: `Groupe · ${Math.min(MAX_QUOTES, src.quotes.length)} phrase${src.quotes.length > 1 ? 's' : ''}` };
    case 'awards': return { title: 'Les awards', detail: 'Groupe' };
    case 'stats': return { title: 'En chiffres', detail: 'Données · Chiffres' };
    case 'map': return { title: 'Le trajet', detail: 'Données · Carte' };
    case 'budget': return { title: 'Combien ça a coûté', detail: 'Données · Budget' };
    case 'bestof': return { title: 'Le best-of', detail: 'Photo · Best-of' };
  }
}

/** Styles proposés pour une page (couverture, mise en page photo). */
export function specStyles(sp: PageSpec): { label: string; spec: PageSpec }[] {
  const edit = sp.edit; // les photos et textes choisis suivent le changement de style
  if (sp.t === 'cover') return (['photo', 'grid', 'typo'] as const).map(style => ({ label: { photo: 'Photo', grid: 'Grille', typo: 'Typo' }[style], spec: { t: 'cover', style, edit } }));
  if (sp.t === 'photo') return (['full', 'duo', 'trio', 'grid6', 'grid9'] as const).map(layout => ({ label: { full: 'Pleine page', duo: 'Duo', trio: 'Trio', grid6: 'Grille 6', grid9: 'Grille 9' }[layout], spec: { t: 'photo', layout, edit } }));
  return [];
}

/** Lecture prudente d'un plan enregistré (null si illisible : on repart du plan HAKO). */
export function parseSpecs(raw: unknown): PageSpec[] | null {
  if (!Array.isArray(raw)) return null;
  const KINDS = new Set(['cover', 'toc', 'chapter', 'story', 'text', 'photo', 'lodging', 'crew', 'quotes', 'awards', 'stats', 'map', 'budget', 'bestof']);
  const ok = raw.every(x => !!x && typeof x === 'object' && KINDS.has((x as { t?: unknown }).t as string));
  return ok ? (raw as PageSpec[]) : null;
}

/** Ce qui va dans le sommaire : les rubriques et leur page. */
export function tableOfContents(pages: readonly MagazinePage[]): { page: number; title: string; sub: string }[] {
  const out: { page: number; title: string; sub: string }[] = [];
  pages.forEach((p, i) => {
    const page = i + 1;
    const own = p.custom?.title?.trim() || null; // titre réécrit par le groupe
    if (p.kind === 'opening') out.push({ page, title: `${(own ?? p.title).replace(/\.$/, '')}`, sub: p.custom?.subtitle?.trim() || p.subtitle });
    else if (p.kind === 'quotes') out.push({ page, title: own ?? 'Phrases cultes', sub: 'Ce qu’on a dit (et regretté)' });
    else if (p.kind === 'stats') out.push({ page, title: 'En chiffres', sub: own ?? 'Le voyage, version tableur' });
    else if (p.kind === 'awards') out.push({ page, title: own ?? 'Les awards', sub: 'Les trophées du groupe' });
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

/* ── Partir de zéro, avec de l'aide ── */

export const COVER_STYLES: CoverStyle[] = ['photo', 'grid', 'typo'];

/** Un numéro vierge : la couverture choisie et le sommaire (HAKO ajoute la quatrième et complète pour l'impression). */
export function starterSpecs(style: CoverStyle = 'photo'): PageSpec[] {
  return [{ t: 'cover', style }, { t: 'toc' }];
}

export interface GuideSuggestion { id: TemplateId; label: string; hint: string }

/**
 * L'ordre conseillé d'un numéro, et une phrase pour chaque page.
 * `once` : la page n'a de sens qu'une fois dans le numéro.
 */
const GUIDE: { id: TemplateId; hint: string; once?: PageSpec['t'] }[] = [
  { id: 'photo-full', hint: 'Ouvre avec ta plus belle photo, en grand.' },
  { id: 'stop', hint: 'Raconte une étape : le trajet, trois photos, une phrase.' },
  { id: 'day', hint: 'Raconte une journée : sa photo, son programme.' },
  { id: 'lodging', hint: 'Montre où vous avez dormi.', once: 'lodging' },
  { id: 'photo-grid6', hint: 'Une planche de photos, pour que chacun s’y retrouve.' },
  { id: 'crew', hint: 'Présente la bande, avec le trophée de chacun.', once: 'crew' },
  { id: 'quotes', hint: 'Les phrases que vous répétez encore.', once: 'quotes' },
  { id: 'awards', hint: 'Les trophées du groupe, du plus en retard au plus gourmand.', once: 'awards' },
  { id: 'map', hint: 'Le trajet, d’une ville à l’autre.', once: 'map' },
  { id: 'stats', hint: 'Le voyage en chiffres : kilomètres, lieux, photos.', once: 'stats' },
  { id: 'budget', hint: 'Combien ça a coûté, et à chacun.', once: 'budget' },
  { id: 'text', hint: 'Un mot pour finir : ce que vous retiendrez.', once: 'text' },
];
export const GUIDE_SIZE = 3;

/** Les prochaines pages conseillées (dans l'ordre d'un numéro), parmi celles qu'on peut remplir. */
export function guideSuggestions(src: MagazineSource, specs: readonly PageSpec[], limit = GUIDE_SIZE): GuideSuggestion[] {
  const library = templateLibrary(src, specs);
  const has = new Set(specs.map(sp => sp.t));
  const photoPages = specs.filter(sp => sp.t === 'photo').length;
  return GUIDE.filter(g => {
    const info = library.find(t => t.id === g.id);
    if (!info || info.disabledReason !== null) return false;
    if (g.once && has.has(g.once)) return false;
    if (g.id === 'photo-full') return photoPages === 0;
    if (g.id === 'photo-grid6') return photoPages < 2;
    return true;
  }).slice(0, limit).map(g => ({ id: g.id, label: library.find(t => t.id === g.id)?.label ?? '', hint: g.hint }));
}

/* ── Écran Magazine : ce que HAKO a mis dedans ── */

export type HighlightKey = 'photos' | 'story' | 'quotes' | 'awards' | 'crew' | 'route' | 'budget';
export interface MagazineHighlight { key: HighlightKey; label: string }

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Le contenu du numéro, en une ligne par chose (« 42 photos », « 4 phrases cultes »…). */
export function magazineHighlights(src: MagazineSource, pages: readonly MagazinePage[], usedPhotos: number): MagazineHighlight[] {
  const out: MagazineHighlight[] = [];
  const has = (kind: MagazinePage['kind']) => pages.some(p => p.kind === kind);
  if (usedPhotos > 0) out.push({ key: 'photos', label: `${plural(usedPhotos, 'photo', 'photos')} mises en page` });
  const chapters = pages.filter(p => p.kind === 'opening').length;
  if (chapters > 0) out.push({ key: 'story', label: plural(chapters, 'chapitre raconté', 'chapitres racontés') });
  const quotes = pages.reduce((n, p) => n + (p.kind === 'quotes' ? p.quotes.length : 0), 0);
  if (quotes > 0) out.push({ key: 'quotes', label: plural(quotes, 'phrase culte', 'phrases cultes') });
  if (has('awards') && src.awards.length > 0) out.push({ key: 'awards', label: plural(Math.min(src.awards.length, 5), 'trophée du groupe', 'trophées du groupe') });
  if (has('crew')) out.push({ key: 'crew', label: 'La bande au complet' });
  const km = tripKm(src.stops);
  if ((has('map') || has('stats')) && km !== null) out.push({ key: 'route', label: `Le trajet · ${km} km` });
  if (has('budget')) out.push({ key: 'budget', label: 'Combien ça a coûté' });
  return out;
}
