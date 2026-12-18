// HAKO — Mise en page du magazine en HTML (format A4, 595 × 842)
// Une seule source pour l'aperçu dans l'app (WebView) et le PDF imprimé
// (expo-print). Styles repris des modèles Figma « Magazine · Modèles » :
// Bricolage Grotesque, palette encre / crème / sable / braise.
// Aucun import local : testable avec node --test.

import type { MagazinePage, MagazinePhoto, MagazineQuote, MagazineSource, PageTextKey, PhotoLayout } from '../types/magazine';

export const PAGE_W = 595;
export const PAGE_H = 842;

const C = {
  encre: '#1A1815', creme: '#FBF8F2', sable: '#EDE7DD', sableClair: '#F4EFE7',
  brun: '#6B6155', gres: '#B8AD9F', braise: '#E4572E',
  mer: '#E4DCCF', // la mer de la carte du trajet (sable foncé)
};

const FONT_URL = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,600;12..96,700;12..96,800&display=swap';
const NUMBERS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'];
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** Contours du monde (utils/worldOutline.ts) pour la carte du trajet ; sans eux, la carte n'a que la mer et le trajet. */
export interface WorldOutline { land: readonly string[]; borders: readonly string[]; unit: number }
export interface MagazineAssets { sceau: string; tampon: string; world?: WorldOutline }

/** Calculé par utils/magazine.ts (sommaire, kilomètres) */
export interface MagazineMeta { toc: { page: number; title: string; sub: string }[]; km: number | null }

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
const e = escapeHtml;

function word(n: number): string { return NUMBERS[n] ?? String(n); }
function cap(s: string): string { return s.charAt(0).toUpperCase() + s.slice(1); }
function pad(n: number): string { return String(n).padStart(2, '0'); }
function year(day: string): string { return day.slice(0, 4); }
function monthYear(day: string): string {
  const m = MONTHS[Number(day.slice(5, 7)) - 1] ?? '';
  return `${cap(m)} ${year(day)}`;
}
function range(start: string, end: string): string {
  const [a, b] = [start.slice(0, 10), end.slice(0, 10)];
  const mA = MONTHS[Number(a.slice(5, 7)) - 1] ?? ''; const mB = MONTHS[Number(b.slice(5, 7)) - 1] ?? '';
  return a.slice(0, 7) === b.slice(0, 7) ? `${a.slice(8)} → ${b.slice(8)} ${mB} ${year(b)}` : `${a.slice(8)} ${mA} → ${b.slice(8)} ${mB} ${year(b)}`;
}

// Une vraie balise <img> (pas une image de fond) : le PDF attend qu'elle soit
// chargée avant d'imprimer la page. `slot` : son emplacement, touchable dans
// l'éditeur de page.
function img(photo: MagazinePhoto | null | undefined, cls = '', slot?: number): string {
  const edit = slot === undefined ? '' : ` data-edit="photo:${slot}"`;
  return photo
    ? `<div class="ph ${cls}"${edit}><img src="${e(photo.url)}" alt=""/></div>`
    : `<div class="ph empty ${cls}"${edit}></div>`;
}
function imgUrl(url: string | null, cls: string, slot: number): string {
  return url
    ? `<div class="ph ${cls}" data-edit="photo:${slot}"><img src="${e(url)}" alt=""/></div>`
    : `<div class="ph empty ${cls}" data-edit="photo:${slot}"></div>`;
}
const T = (key: PageTextKey) => ` data-edit="text:${key}"`;

// ─── Ce qu'on peut retoucher sur une page (éditeur de page) ─────────────────
const SLOTS: Record<PhotoLayout, number> = { full: 1, duo: 2, trio: 3, grid6: 6, grid9: 9 };

function coverFallback(src: MagazineSource): MagazinePhoto | null {
  return src.trip.coverUrl ? { id: 'cover', url: src.trip.coverUrl, dayDate: null, takenAt: null, pinned: false, likes: 0, author: null } : null;
}

/** Les emplacements photo d'une page, dans l'ordre (`url` : ce qui est affiché, même sans photo choisie). */
export function photoSlots(src: MagazineSource, page: MagazinePage): { photo: MagazinePhoto | null; url: string | null }[] {
  const one = (p: MagazinePhoto | null, fallback: string | null = null) => ({ photo: p, url: p?.url ?? fallback });
  const fixed = (list: readonly MagazinePhoto[], n: number) => Array.from({ length: n }, (_, i) => one(list[i] ?? null));
  switch (page.kind) {
    case 'cover': return page.style === 'grid' ? fixed(page.photos, 4) : page.style === 'photo' ? [one(page.photo, coverFallback(src)?.url ?? null)] : [];
    case 'toc': case 'opening': case 'stats': case 'awards': case 'text': case 'budget': return [one(page.photo)];
    case 'lodging': return [one(page.photo, page.lodging.photo)];
    case 'story': return fixed(page.photos, 3);
    case 'quotes': return fixed(page.photos, 2);
    case 'photo': return fixed(page.photos, SLOTS[page.layout]);
    case 'bestof': return fixed(page.photos, 9);
    default: return [];
  }
}

const COVER_QUOTE_MAX = 48;

/** La phrase de couverture : la phrase culte la plus votée (si courte), sinon jours · potes · villes. */
function coverHeadline(src: MagazineSource): string {
  const quote = [...src.quotes].sort((a, b) => b.votes - a.votes).find(q => q.text.trim().length <= COVER_QUOTE_MAX);
  if (quote) return `« ${quote.text.trim()} »`;
  const days = Math.max(1, src.stats.days);
  const people = src.members.length;
  if (people <= 1) return `${cap(word(days))} jours en solo.`;
  if (src.stops.length >= 2) return `${cap(word(people))} potes, ${word(src.stops.length)} villes, ${word(days)} jours.`;
  return `${cap(word(days))} jours, ${word(people)} potes.`;
}

/** Les textes de HAKO pour une page (avant retouche). */
function defaultTexts(src: MagazineSource, page: MagazinePage): { title?: string; subtitle?: string; body?: string } {
  switch (page.kind) {
    case 'cover': return { title: src.trip.name, subtitle: coverHeadline(src) };
    case 'toc': return { title: 'Ce qu’on en garde.' };
    case 'opening': return { title: page.title, subtitle: page.subtitle, body: page.body };
    case 'story': return { title: page.headline, subtitle: page.subtitle, body: page.caption };
    case 'photo': return { subtitle: (page.photos[0] ? dayLabel(src, page.photos[0]) : null) ?? '' };
    case 'quotes': return { title: 'Phrases cultes' };
    case 'stats': return { title: 'Le voyage, version tableur.' };
    case 'awards': return { title: 'Les awards du groupe' };
    case 'bestof': return { title: 'Le best-of' };
    case 'lodging': return { title: page.lodging.name };
    case 'crew': return { title: `${cap(word(src.members.length))} ${src.members.length > 1 ? 'potes' : 'voyageur'}, un voyage.` };
    case 'map': return { title: 'Le trajet' };
    case 'budget': return { title: 'Combien ça a coûté' };
    default: return {};
  }
}

/** Le texte affiché : celui du groupe, sinon celui de HAKO. */
function text(src: MagazineSource, page: MagazinePage, key: 'title' | 'subtitle' | 'body'): string {
  return page.custom?.[key]?.trim() || defaultTexts(src, page)[key] || '';
}

export interface PageTextField { key: PageTextKey; label: string; value: string; multiline: boolean; max: number }

/** Les textes qu'on peut réécrire sur une page, avec ce qui est affiché aujourd'hui. */
export function pageTextFields(src: MagazineSource, page: MagazinePage): PageTextField[] {
  if (page.kind === 'text') {
    return [
      { key: 'title', label: 'Titre', value: page.title, multiline: false, max: 60 },
      { key: 'body', label: 'Texte', value: page.body, multiline: true, max: 2000 },
    ];
  }
  const d = defaultTexts(src, page);
  const fields: PageTextField[] = [];
  if (d.title !== undefined) {
    fields.push({ key: 'title', label: 'Titre', value: text(src, page, 'title'), multiline: false, max: page.kind === 'cover' ? 30 : 60 });
  }
  if (d.subtitle !== undefined) {
    const label = page.kind === 'cover' ? 'Phrase de couverture' : page.kind === 'photo' ? 'Légende' : 'Sous-titre';
    fields.push({ key: 'subtitle', label, value: text(src, page, 'subtitle'), multiline: page.kind === 'cover', max: 90 });
  }
  if (d.body !== undefined) {
    fields.push({ key: 'body', label: page.kind === 'story' ? 'Légende' : 'Texte', value: text(src, page, 'body'), multiline: true, max: 280 });
  }
  return fields;
}

function folio(src: MagazineSource, page: number, rubric?: string, light = false): string {
  const label = rubric ?? `${src.trip.name} ${year(src.trip.startDate)} · N°${pad(src.issue)}`;
  return `<div class="folio${light ? ' light' : ''}"><span>${e(label)}</span><span>${pad(page)}</span></div>`;
}

function quoteCard(q: MagazineQuote): string {
  const by = [q.speaker, q.dayNumber !== null ? `jour ${q.dayNumber}` : null, q.place].filter(Boolean).join(', ');
  return `<div class="quote"><div class="mark">“</div><div class="qt">${e(q.text)}</div><div class="qa">— ${e(by)}</div></div>`;
}

function dayLabel(src: MagazineSource, photo: MagazinePhoto): string | null {
  if (!photo.dayDate) return null;
  const n = Math.round((Date.parse(photo.dayDate) - Date.parse(src.trip.startDate.slice(0, 10))) / 86_400_000) + 1;
  const stop = src.stops.find(s => s.startDate.slice(0, 10) <= photo.dayDate! && photo.dayDate! <= s.endDate.slice(0, 10));
  const time = photo.takenAt ? /T(\d{2}):(\d{2})/.exec(photo.takenAt) : null;
  return [`Jour ${n}`, stop?.name ?? null, time ? `${Number(time[1])} h ${time[2]}` : null].filter(Boolean).join(' · ');
}

/* ── La carte du trajet : un vrai fond de carte (Natural Earth) ── */

interface Outline { pts: number[]; minX: number; maxX: number; minY: number; maxY: number }
const decoded = new WeakMap<WorldOutline, { land: Outline[]; borders: Outline[] }>();

function decodeOutlines(list: readonly string[], unit: number): Outline[] {
  return list.map(str => {
    const n = str.split(',').map(Number);
    const pts: number[] = [];
    let x = 0; let y = 0;
    let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i + 1 < n.length; i += 2) {
      x += n[i]!; y += n[i + 1]!;
      const lng = x * unit; const lat = y * unit;
      pts.push(lng, lat);
      minX = Math.min(minX, lng); maxX = Math.max(maxX, lng); minY = Math.min(minY, lat); maxY = Math.max(maxY, lat);
    }
    return { pts, minX, maxX, minY, maxY };
  });
}
function worldOutlines(world: WorldOutline | undefined): { land: Outline[]; borders: Outline[] } {
  if (!world) return { land: [], borders: [] };
  let out = decoded.get(world);
  if (!out) { out = { land: decodeOutlines(world.land, world.unit), borders: decodeOutlines(world.borders, world.unit) }; decoded.set(world, out); }
  return out;
}

const MAP_MIN_SPAN = 3;     // degrés : une seule ville ou deux villes proches
const MAP_PAD = 0.35;       // marge autour des villes (part de l'étendue)
const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (Math.max(-85, Math.min(85, lat)) * Math.PI) / 360));
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Le trajet d'étape en étape sur une vraie carte (mer, terres, frontières), en SVG. Vide sans ville située. */
export function routeSvg(src: MagazineSource, w: number, h: number, world?: WorldOutline): string {
  const pts = src.stops.filter(s => s.lat !== null && s.lng !== null) as (MagazineSource['stops'][number] & { lat: number; lng: number })[];
  if (pts.length === 0) return '';
  // Cadre : les villes + une marge, au moins MAP_MIN_SPAN degrés, au format du cadre (Mercator)
  const lats = pts.map(p => p.lat); const lngs = pts.map(p => p.lng);
  const spanLng = Math.max(MAP_MIN_SPAN, Math.max(...lngs) - Math.min(...lngs));
  const spanLat = Math.max(MAP_MIN_SPAN, Math.max(...lats) - Math.min(...lats));
  const cLng = (Math.max(...lngs) + Math.min(...lngs)) / 2; const cLat = (Math.max(...lats) + Math.min(...lats)) / 2;
  let x0 = toRad(cLng - (spanLng * (1 + 2 * MAP_PAD)) / 2); let x1 = toRad(cLng + (spanLng * (1 + 2 * MAP_PAD)) / 2);
  let y0 = mercY(cLat - (spanLat * (1 + 2 * MAP_PAD)) / 2); let y1 = mercY(cLat + (spanLat * (1 + 2 * MAP_PAD)) / 2);
  // On élargit le côté trop court pour remplir le cadre sans déformer
  if ((x1 - x0) / (y1 - y0) < w / h) { const half = ((y1 - y0) * (w / h)) / 2; const mid = (x0 + x1) / 2; x0 = mid - half; x1 = mid + half; }
  else { const half = ((x1 - x0) * (h / w)) / 2; const mid = (y0 + y1) / 2; y0 = mid - half; y1 = mid + half; }
  const sx = (lng: number) => ((toRad(lng) - x0) / (x1 - x0)) * w;
  const sy = (lat: number) => ((y1 - mercY(lat)) / (y1 - y0)) * h;
  const [vMinX, vMaxX] = [(x0 * 180) / Math.PI, (x1 * 180) / Math.PI];
  const latOf = (my: number) => (Math.atan(Math.sinh(my)) * 180) / Math.PI;
  const [vMinY, vMaxY] = [latOf(y0), latOf(y1)];
  const visible = (o: Outline) => o.maxX >= vMinX && o.minX <= vMaxX && o.maxY >= vMinY && o.minY <= vMaxY;
  const draw = (o: Outline, close: boolean) => {
    let d = '';
    for (let i = 0; i < o.pts.length; i += 2) d += `${i === 0 ? 'M' : 'L'}${sx(o.pts[i]!).toFixed(1)},${sy(o.pts[i + 1]!).toFixed(1)}`;
    return close ? `${d}Z` : d;
  };
  const { land, borders } = worldOutlines(world);
  const landPath = land.filter(visible).map(o => draw(o, true)).join('');
  const borderPath = borders.filter(visible).map(o => draw(o, false)).join('');

  // Courbe douce d'une ville à l'autre (comme la maquette « Carte »)
  const xy = pts.map(p => [sx(p.lng), sy(p.lat)] as const);
  const route = xy.map(([x, y], i) => {
    if (i === 0) return `M${x.toFixed(1)},${y.toFixed(1)}`;
    const [px, py] = xy[i - 1]!;
    const [mx, my] = [(px + x) / 2 + (y - py) * 0.18, (py + y) / 2 - (x - px) * 0.18];
    return `Q${mx.toFixed(1)},${my.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  const dots = xy.map(([x, y], i) => {
    const last = i === xy.length - 1 && xy.length > 1;
    const left = x > w - 90; // nom à gauche près du bord droit
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${last ? 7 : 5.5}" fill="${last ? C.braise : C.encre}" stroke="${C.creme}" stroke-width="2"/>`
      + `<text x="${(left ? x - 11 : x + 11).toFixed(1)}" y="${(y + 4).toFixed(1)}" class="city"${left ? ' text-anchor="end"' : ''}>${e(pts[i]!.name)}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="map-svg" preserveAspectRatio="xMidYMid slice"><rect width="${w}" height="${h}" fill="${C.mer}"/>`
    + `<path d="${landPath}" fill="${C.creme}" stroke="${C.gres}" stroke-width="0.8" stroke-linejoin="round"/>`
    + `<path d="${borderPath}" fill="none" stroke="${C.gres}" stroke-width="0.7" stroke-dasharray="3 3"/>`
    + (xy.length > 1 ? `<path d="${route}" fill="none" stroke="${C.braise}" stroke-width="2.5" stroke-dasharray="6 6" stroke-linecap="round"/>` : '')
    + `${dots}</svg>`;
}

function renderPage(src: MagazineSource, meta: MagazineMeta, page: MagazinePage, index: number, assets: MagazineAssets): string {
  const n = index + 1;
  switch (page.kind) {
    case 'cover': {
      const back = page.style === 'typo' ? ''
        : page.style === 'grid' ? `<div class="bg cv-grid">${[0, 1, 2, 3].map(i => img(page.photos[i], '', i)).join('')}</div><div class="scrim"></div>`
          : `${img(page.photo ?? coverFallback(src), 'bg', 0)}<div class="scrim"></div>`;
      return `<section class="page cover${page.style === 'typo' ? ' typo' : ''}">${back}
        <div class="cv-top"><div class="cv-title"${T('title')}>${e(text(src, page, 'title'))}</div><div class="cv-issue">N°${pad(src.issue)}<br/>${e(monthYear(src.trip.startDate))}</div></div>
        <div class="cv-kicker">Un magazine HAKO</div>
        <div class="cv-stamp">${assets.tampon}</div>
        <div class="grow"></div>
        <div class="cv-pill">${e(src.trip.destination)} · ${e(range(src.trip.startDate, src.trip.endDate))}</div>
        <div class="cv-head"${T('subtitle')}>${e(text(src, page, 'subtitle'))}</div>
        <div class="cv-names">${e(src.members.join(' · '))}</div></section>`;
    }
    case 'toc': {
      const entries = meta.toc.slice(0, 8).map(t => `<div class="toc-row"><span class="toc-n">${pad(t.page)}</span><span class="toc-t"><b>${e(t.title)}</b><i>${e(t.sub)}</i></span></div>`).join('');
      const initials = src.members.map(m => `<span class="av">${e(m.charAt(0).toUpperCase())}</span>`).join('');
      return `<section class="page pad">${folio(src, n)}<div class="eyebrow">Sommaire</div><div class="h1"${T('title')}>${e(text(src, page, 'title'))}</div>
        <div class="toc">${img(page.photo, 'toc-ph', 0)}<div class="toc-list">${entries}</div></div><div class="grow"></div>
        <div class="sign">${initials}<span>${e(listNames(src.members))}</span></div></section>`;
    }
    case 'opening': {
      const body = text(src, page, 'body');
      return `<section class="page">${img(page.photo, 'op-ph', 0)}<div class="op">
        <div class="eyebrow">${e(page.eyebrow)}</div>
        <div class="op-row"><div class="op-n">${pad(page.chapter)}</div><div><div class="op-t"${T('title')}>${e(text(src, page, 'title'))}</div><div class="op-s"${T('subtitle')}>${e(text(src, page, 'subtitle'))}</div></div></div>
        <div class="op-b"${T('body')}>${e(body)}</div>
        <div class="grow"></div>${folio(src, n, `Chapitre ${page.chapter}`)}</div></section>`;
    }
    case 'story': {
      // Figma « Étape » : rubrique, titre, trajet, une grande photo + deux, une légende
      const caption = text(src, page, 'body');
      return `<section class="page pad tight">${folio(src, n, page.rubric)}<div class="eyebrow">${e(page.eyebrow)}</div>
        <div class="h1 st-t"${T('title')}>${e(text(src, page, 'title'))}</div><div class="sub"${T('subtitle')}>${e(text(src, page, 'subtitle'))}</div>
        ${img(page.photos[0], 'r6 fill', 0)}<div class="duo st-duo">${img(page.photos[1], 'r6', 1)}${img(page.photos[2], 'r6', 2)}</div>
        <div class="cap"${T('body')}>${e(caption)}</div></section>`;
    }
    case 'photo': {
      if (page.layout === 'full') {
        const label = text(src, page, 'subtitle');
        return `<section class="page">${img(page.photos[0], 'bg', 0)}<div class="ph-cap"${T('subtitle')}>${e(label)}</div></section>`;
      }
      const cls = page.layout === 'grid9' ? 'g9' : page.layout === 'grid6' ? 'g6' : page.layout === 'trio' ? 'g3' : 'g2';
      const label = text(src, page, 'subtitle');
      return `<section class="page pad">${folio(src, n, 'Photos')}<div class="grid ${cls}">${page.photos.map((p, i) => img(p, 'r6', i)).join('')}</div>
        <div class="ph-cap2"${T('subtitle')}>${e(label)}</div></section>`;
    }
    case 'quotes': {
      const cards = page.quotes.slice(0, 3).map(quoteCard).join('');
      const slot = page.quotes[3] ? quoteCard(page.quotes[3]) : img(page.photos[0], 'r18', 0);
      const bottom = page.quotes[3] ? 0 : 1;
      return `<section class="page pad braise">${folio(src, n, undefined, true)}<div class="q-title"${T('title')}>${e(text(src, page, 'title'))}</div>
        <div class="q-grid">${cards}${slot}</div><div class="grow"></div>${img(page.photos[bottom], 'r18 q-ph', bottom)}</section>`;
    }
    case 'stats': {
      const km = meta.km;
      const figures = [
        km !== null ? [fmt(km), 'kilomètres parcourus'] : [String(src.stats.days), src.stats.days > 1 ? 'jours ensemble' : 'jour ensemble'],
        [String(src.stats.places), 'lieux visités'],
        [fmt(src.stats.photos), 'photos partagées'],
      ].map(([v, l]) => `<div class="fig"><b>${e(v ?? '')}</b><span>${e(l ?? '')}</span></div>`).join('');
      return `<section class="page pad">${folio(src, n, 'En chiffres')}<div class="h1"${T('title')}>${e(text(src, page, 'title'))}</div>
        <div class="figs">${figures}</div>${img(page.photo, 'r12 fill', 0)}</section>`;
    }
    case 'awards': {
      const list = src.awards.slice(0, 5).map((a, i) => `<div class="aw"><div class="medal">${pad(i + 1)}</div><div><i>${e(a.title)}</i><b>${e(a.winner)}</b><span>${e(a.detail)}</span></div></div>`).join('');
      return `<section class="page pad">${folio(src, n, 'Les awards')}<div class="h1 sm"${T('title')}>${e(text(src, page, 'title'))}</div>${img(page.photo, 'r12 aw-ph', 0)}<div class="aws">${list}</div></section>`;
    }
    case 'bestof': {
      const p = page.photos;
      return `<section class="page pad">${folio(src, n, 'Le best-of')}<div class="h1"${T('title')}>${e(text(src, page, 'title'))}</div>
        ${img(p[0], 'r6 b1', 0)}<div class="bo r3">${[1, 2, 3].map(i => img(p[i], 'r6', i)).join('')}</div>
        <div class="bo r2">${[4, 5].map(i => img(p[i], 'r6', i)).join('')}</div><div class="bo r3">${[6, 7, 8].map(i => img(p[i], 'r6', i)).join('')}</div></section>`;
    }
    case 'text': {
      const paragraphs = page.body.split(/\n{2,}/).map(par => `<p>${e(par).replace(/\n/g, '<br/>')}</p>`).join('');
      const lined = !page.body.trim();
      return `<section class="page pad">${folio(src, n, 'Carnet')}<div class="eyebrow">Le carnet</div><div class="h1"${T('title')}>${e(page.title)}</div>
        <div class="prose${lined ? ' short' : ''}" data-edit="text:body">${lined ? `<div class="lines">${'<div></div>'.repeat(6)}</div>` : paragraphs}</div>${img(page.photo, 'r6 fill', 0)}</section>`;
    }
    case 'lodging': {
      const l = page.lodging;
      const facts = [[String(l.nights), l.nights > 1 ? 'nuits' : 'nuit'], [String(src.members.length), 'voyageurs'], [l.stopName ?? src.trip.destination, 'notre point de chute']]
        .map(([v, k]) => `<div class="fig"><b>${e(v ?? '')}</b><span>${e(k ?? '')}</span></div>`).join('');
      return `<section class="page pad qg-page">${folio(src, n, 'Notre QG')}<div class="eyebrow">Notre QG</div>${imgUrl(page.photo?.url ?? l.photo, 'r6 fill', 0)}
        <div class="h1 qg-t"${T('title')}>${e(text(src, page, 'title'))}</div><div class="figs qg">${facts}</div></section>`;
    }
    case 'crew': {
      const awardOf = (name: string) => src.awards.find(a => a.winner === name)?.title ?? null;
      const face = (m: string, i: number) => {
        const url = src.avatars?.[i] ?? null;
        return url ? `<div class="mate-av"><img src="${e(url)}" alt=""/></div>` : `<div class="mate-av">${e(m.charAt(0).toUpperCase())}</div>`;
      };
      const people = src.members.map((m, i) => `<div class="mate">${face(m, i)}<b>${e(m)}</b>${awardOf(m) ? `<span>${e(awardOf(m) ?? '')}</span>` : ''}</div>`).join('');
      return `<section class="page pad">${folio(src, n, 'La bande')}<div class="eyebrow">La bande</div><div class="h1 sm"${T('title')}>${e(text(src, page, 'title'))}</div><div class="crew">${people}</div></section>`;
    }
    case 'map': {
      const chips = src.stops.map(s => `<span class="chip">${e(s.name)}</span>`).join('');
      return `<section class="page pad">${folio(src, n, 'Le trajet')}<div class="h1"${T('title')}>${e(text(src, page, 'title'))}</div>
        <div class="route big fill">${routeSvg(src, 515, 590, assets.world)}</div><div class="chips">${chips}${meta.km !== null ? `<span class="chip">≈ ${e(fmt(meta.km))} km</span>` : ''}</div></section>`;
    }
    case 'budget': {
      const max = Math.max(1, ...src.budget.map(b => b.amount));
      const bars = src.budget.slice(0, 5).map(b => `<div class="bar"><div class="bar-l"><span>${e(b.category)}</span><b>${e(fmt(b.amount))} €</b></div><div class="track"><div style="width:${Math.round((b.amount / max) * 100)}%"></div></div></div>`).join('');
      return `<section class="page pad bud">${folio(src, n, 'Le budget')}<div class="h1 sm"${T('title')}>${e(text(src, page, 'title'))}</div>
        <div class="total"><b>${e(fmt(src.stats.total))} €</b><span>soit ${e(fmt(src.stats.perPerson))} € chacun</span></div>
        <div class="bars">${bars}</div>${img(page.photo, 'r12 fill', 0)}</section>`;
    }
    case 'notes':
      return `<section class="page pad">${folio(src, n)}<div class="eyebrow">Texte libre</div><div class="h1">Nos notes</div><div class="lines">${'<div></div>'.repeat(18)}</div></section>`;
    case 'back':
      return `<section class="page encre center"><div class="grow"></div><div class="bk-title">${e(src.trip.name)}</div><div class="bk-logo">${assets.sceau}</div>
        <div class="cv-kicker">Fait avec HAKO</div><div class="coll"><span class="on">N°${pad(src.issue)}</span><span>N°${pad(src.issue + 1)}</span><span>N°${pad(src.issue + 2)}</span></div>
        <div class="bk-next">N°${pad(src.issue + 1)} : on part où ?</div><div class="grow"></div></section>`;
  }
}

function listNames(names: readonly string[]): string {
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}
function fmt(n: number): string { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
// Grilles : minmax(0, 1fr), sinon une photo haute agrandit sa rangée et la
// dernière rangée sort de la page (coupée).
const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
body{background:${C.sableClair};font-family:'Bricolage Grotesque',system-ui,sans-serif;font-optical-sizing:auto;color:${C.encre};-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{position:relative;width:${PAGE_W}px;height:${PAGE_H}px;overflow:hidden;background:${C.creme};display:flex;flex-direction:column;zoom:var(--z,1);page-break-after:always;break-after:page}
.preview .page{margin:0 auto 24px;box-shadow:0 10px 30px rgba(0,0,0,.15)}
.page:last-child{page-break-after:auto;break-after:auto}
@page{size:A4;margin:0}
.pad{padding:40px;gap:22px}.grow{flex:1}
.ph{background:${C.sable};overflow:hidden}.ph img{width:100%;height:100%;object-fit:cover;display:block}.ph.empty{background:${C.sable}}
.bg{position:absolute;inset:0}.scrim{position:absolute;inset:0;background:rgba(26,24,21,.32);pointer-events:none}
.r6{border-radius:6px}.r12{border-radius:12px}.r18{border-radius:18px}
.folio{display:flex;justify-content:space-between;font-weight:600;font-size:8px;letter-spacing:.96px;text-transform:uppercase}.folio.light{color:${C.creme}}
.eyebrow{font-weight:600;font-size:11px;letter-spacing:1.54px;text-transform:uppercase;color:${C.braise}}
.h1{font-weight:800;font-size:42px;line-height:1;letter-spacing:-.84px}.h1.sm{font-size:34px}
.h2{font-weight:800;font-size:26px;line-height:1.15;letter-spacing:-.4px}
.cover{padding:40px;gap:14px;color:${C.creme};background:${C.encre}}.cover>*:not(.bg):not(.scrim){position:relative}
.cv-top{display:flex;justify-content:space-between;align-items:flex-start}
.cv-title{font-weight:800;font-size:132px;line-height:.82;letter-spacing:-6.6px}
.cv-issue{font-weight:600;font-size:10px;letter-spacing:1.2px;text-transform:uppercase;text-align:right;line-height:1.5}
.cv-kicker{font-weight:500;font-size:11px;letter-spacing:1.76px;text-transform:uppercase}
.cv-stamp{position:absolute!important;right:50px;top:120px;width:96px;height:96px;transform:rotate(8deg)}.cv-stamp svg,.bk-logo svg{width:100%;height:100%}
.cv-pill{align-self:flex-start;background:${C.braise};border-radius:99px;padding:8px 14px;font-weight:600;font-size:11px;letter-spacing:.88px;text-transform:uppercase}
.cv-head{font-weight:800;font-size:50px;line-height:.98;letter-spacing:-1.25px}
.cv-names{font-weight:500;font-size:13px;letter-spacing:.52px}
.toc{display:flex;gap:32px;height:533px}.toc-ph{flex:1;border-radius:6px}
.toc-list{width:200px}.toc-row{display:flex;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid ${C.gres}}
.toc-n{font-weight:800;font-size:22px;letter-spacing:-.44px;color:${C.braise}}
.toc-t b{display:block;font-weight:600;font-size:13px}.toc-t i{display:block;font-style:normal;font-size:10px;color:${C.brun};margin-top:2px}
.sign{display:flex;align-items:center}.av{width:34px;height:34px;border-radius:17px;background:${C.sable};border:2px solid ${C.creme};margin-right:-8px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;color:${C.brun}}
.sign span:last-child{margin-left:18px;font-weight:500;font-size:11px;color:${C.brun}}
.op-ph{height:380px}.op{flex:1;display:flex;flex-direction:column;gap:6px;padding:40px}
.op-row{display:flex;gap:18px;align-items:flex-end}.op-n{font-weight:800;font-size:130px;line-height:.8;letter-spacing:-9px;color:${C.braise}}
.op-t{font-weight:800;font-size:40px;line-height:.95;letter-spacing:-.8px}.op-s{font-weight:500;font-size:12px;color:${C.brun};margin-top:6px;padding-bottom:6px}
.st-row{display:flex;gap:26px}.st-l{flex:1}.st-r{width:190px}
.box-t{font-weight:600;font-size:9px;letter-spacing:1px;text-transform:uppercase;color:${C.brun};margin-bottom:8px}
.pg{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid ${C.sable};font-size:12px}.pg span{width:34px;color:${C.braise};font-weight:600}.pg b{font-weight:500}
.quote{background:${C.creme};border-radius:18px;padding:22px;display:flex;flex-direction:column;gap:10px}.quote.sable{background:${C.sableClair}}
.quote .mark{font-weight:800;font-size:56px;line-height:.6;color:${C.braise}}.quote .qt{font-weight:600;font-size:17px;line-height:1.25}
.quote .qa{font-weight:500;font-size:9px;letter-spacing:.54px;text-transform:uppercase;color:${C.brun}}
.duo{display:flex;gap:12px;height:287px}.duo .ph{flex:1}
.ph-cap{position:absolute;left:40px;bottom:36px;font-weight:600;font-size:9px;letter-spacing:1.2px;text-transform:uppercase;color:${C.creme}}
.grid{flex:1;min-height:0;display:grid;gap:12px}.grid .ph,.cv-grid .ph{min-width:0;min-height:0}.g2{grid-template-columns:minmax(0,1fr);grid-template-rows:repeat(2,minmax(0,1fr))}.g3{grid-template-rows:minmax(0,1.4fr) minmax(0,1fr);grid-template-columns:repeat(2,minmax(0,1fr))}.g3 .ph:first-child{grid-column:1/3}
.g6{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(3,minmax(0,1fr))}
.braise{background:${C.braise}}.q-title{font-weight:800;font-size:54px;line-height:1;letter-spacing:-1.6px;color:${C.creme}}
.q-grid{display:grid;grid-template-columns:1fr 1fr;gap:15px}.q-grid .ph{min-height:151px}.q-ph{height:250px}
.figs{display:flex;gap:17px}.fig{flex:1;border-top:1.5px solid ${C.encre};padding-top:14px}.fig b{display:block;font-weight:800;font-size:48px;line-height:.95;letter-spacing:-1.44px}.fig span{font-weight:500;font-size:11px;color:${C.brun}}
.route{background:${C.sableClair};border-radius:12px;padding:16px 10px 10px;overflow:hidden}.route svg{display:block}.city{font-weight:700;font-size:12px;fill:${C.encre};paint-order:stroke;stroke:${C.creme};stroke-width:3px;stroke-linejoin:round}
.st-ph{height:250px}.aw-ph{height:189px}.aws{display:flex;flex-direction:column}
.aw{display:flex;gap:16px;align-items:center;padding:14px 0;border-bottom:1px solid ${C.gres}}.medal{width:52px;height:52px;border-radius:26px;background:${C.braise};color:${C.creme};font-weight:800;font-size:17px;display:flex;align-items:center;justify-content:center}
.aw i{display:block;font-style:normal;font-weight:500;font-size:9px;letter-spacing:.72px;text-transform:uppercase;color:${C.brun}}.aw b{display:block;font-weight:800;font-size:24px;line-height:1.05}.aw span{font-size:11px;color:${C.brun}}
.b1{height:172px}.bo{display:flex;gap:12px}.bo .ph{flex:1}.bo.r3{height:150px}.bo.r2{height:170px}
.lines div{height:32px;border-bottom:1px solid ${C.sable}}
.cover.typo{background:${C.encre}}.cv-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));gap:4px}
.g9{grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(3,minmax(0,1fr))}
.prose p{font-size:13px;line-height:1.65;margin-bottom:10px;color:${C.encre}}.prose{max-height:300px;overflow:hidden}.prose.short{height:120px}
.fill{flex:1;min-height:0}.tight{gap:14px}.st-t{font-size:44px;letter-spacing:-.88px}.sub{font-weight:500;font-size:12px;color:${C.brun}}
.st-duo{height:190px;flex:none}.cap{font-size:12px;line-height:1.55;color:${C.encre};min-height:18px}
.op-b{font-size:12px;line-height:1.55;margin-top:10px;max-width:470px}
.ph-cap2{font-weight:600;font-size:9px;letter-spacing:1.2px;text-transform:uppercase;color:${C.brun};min-height:11px}
.qg-page{gap:16px}.qg-t{font-size:34px;letter-spacing:-.68px}
.chips{display:flex;flex-wrap:wrap;gap:8px}.chip{border:1px solid ${C.encre};border-radius:99px;padding:6px 12px;font-weight:600;font-size:10px}
.bud{gap:18px}.total{display:flex;align-items:baseline;gap:14px}.total b{font-weight:800;font-size:88px;line-height:.9;letter-spacing:-3.5px}.total span{font-weight:500;font-size:14px;color:${C.brun}}
.figs.qg{margin-top:28px}.figs.qg .fig b{font-size:34px}
.crew{display:grid;grid-template-columns:repeat(3,1fr);gap:28px 16px;margin-top:16px}.mate{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center}
.mate-av{width:96px;height:96px;border-radius:48px;background:${C.sable};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:34px;color:${C.brun};overflow:hidden}.mate-av img{width:100%;height:100%;object-fit:cover}
.mate b{font-weight:700;font-size:15px}.mate span{font-size:10px;color:${C.braise};text-transform:uppercase;letter-spacing:.6px}
.route.big{padding:0;background:none;display:flex;border-radius:12px;border:1px solid ${C.gres};overflow:hidden}.route.big svg{display:block;width:100%;height:100%}.pg i{margin-left:auto;font-style:normal;color:${C.brun}}.km{font-weight:600;font-size:11px;color:${C.brun};letter-spacing:.6px;text-transform:uppercase}
.bars{display:flex;flex-direction:column;gap:14px}.bar{display:flex;flex-direction:column;gap:6px;font-weight:600;font-size:12px}.bar-l{display:flex;justify-content:space-between}.bar-l b{font-weight:600;color:${C.brun}}
.track{flex:none;height:10px;border-radius:5px;background:${C.sable};overflow:hidden}.track div{height:100%;background:${C.braise};border-radius:5px}
.encre{background:${C.encre};color:${C.creme}}.center{align-items:center;padding:48px;gap:18px}
.bk-title{font-weight:800;font-size:110px;line-height:.85;letter-spacing:-5.5px}.bk-logo{width:72px;height:72px}
.coll{display:flex;gap:14px;padding-top:36px}.coll span{width:68px;height:68px;border-radius:34px;border:1.5px dashed ${C.gres};color:${C.gres};font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center}
.ph.empty.fill{visibility:hidden}.editing .ph.empty.fill{visibility:visible}
.editing [data-edit]{outline:3px dashed rgba(228,87,46,.35);outline-offset:3px;cursor:pointer}
.editing .ph[data-edit]{outline-offset:-6px}.editing [data-edit].sel{outline:5px dashed ${C.braise}}
.editing .braise [data-edit]{outline-color:rgba(251,248,242,.45)}.editing .braise [data-edit].sel{outline-color:${C.creme}}
.coll span.on{background:${C.braise};border:none;color:${C.creme}}.bk-next{font-weight:500;font-size:13px;color:${C.gres}}
`;

/**
 * Le document HTML du magazine. `only` : n'afficher que ces pages (index) ;
 * `preview` : pages ombrées et mises à l'échelle de l'écran (WebView).
 */
export function renderMagazineHtml(
  src: MagazineSource,
  pages: readonly MagazinePage[],
  meta: MagazineMeta,
  assets: MagazineAssets,
  options: {
    only?: readonly number[];
    preview?: boolean;
    /** PDF : polices intégrées (@font-face) et échelle d'impression de la plateforme */
    print?: { fontCss: string; scale: number };
    /** Éditeur de page : photos et textes touchables (« photo:0 », « text:title » envoyés à l'app) */
    edit?: { selected: string | null };
  } = {},
): string {
  const body = pages
    .map((p, i) => (options.only && !options.only.includes(i) ? '' : renderPage(src, meta, p, i, assets)))
    .join('');
  const fit = options.preview
    ? `<script>function f(){document.documentElement.style.setProperty('--z',String(Math.min(1,(window.innerWidth-${options.only ? 0 : 32})/${PAGE_W})))}f();window.addEventListener('resize',f)</script>`
    : '';
  const editScript = options.edit
    ? `<script>(function(){function mark(k){document.querySelectorAll('.sel').forEach(function(x){x.classList.remove('sel')});if(!k)return;var el=document.querySelector('[data-edit="'+k+'"]');if(el)el.classList.add('sel')}
mark(${JSON.stringify(options.edit.selected ?? '')});document.addEventListener('click',function(ev){var el=ev.target.closest('[data-edit]');var k=el?el.getAttribute('data-edit'):'';mark(k);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(k||'none')})})()</script>`
    : '';
  const fonts = options.print
    ? `<style>${options.print.fontCss}:root{--z:${options.print.scale}}body{background:#fff}</style>`
    : `<link rel="stylesheet" href="${FONT_URL}"/>`;
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
${fonts}<style>${CSS}</style></head>
<body class="${options.preview ? 'preview' : ''}${options.edit ? ' editing' : ''}"${options.preview && !options.only ? ' style="padding:16px 16px 40px"' : ''}>${body}${fit}${editScript}</body></html>`;
}
