// HAKO — Hook Magazine : rassemble les données du voyage, suit le plan du
// numéro (retouché par le groupe, sinon celui de HAKO), le remplit
// (utils/magazine.ts) et le met en page en HTML (utils/magazineHtml.ts) pour
// l'aperçu et le PDF. Gère aussi la commande : format, exemplaires, prix.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAnecdotes } from '@/hooks/useAnecdotes';
import { usePastTrip } from '@/hooks/usePastTrip';
import { getMagazineLayout, getMagazinePlanning, MagazinePlanningRow, resetMagazineLayout, saveMagazineLayout } from '@/services/magazineService';
import { createMagazinePdf, embeddedFontCss, PRINT_SCALE, shareMagazinePdf } from '@/services/magazinePdfService';
import { track } from '@/services/telemetryService';
import { categoryMeta } from '@/types/budget';
import { MagazineSource, PageSpec } from '@/types/magazine';
import { defaultSpecs, magazineHighlights, magazineTotal, MAGAZINE_FORMATS, MagazineFormatId, materialize, parseSpecs, tableOfContents, tripKm } from '@/utils/magazine';
import { nightsBetween } from '@/utils/tripStops';
import { photoSlots, renderMagazineHtml } from '@/utils/magazineHtml';
import { LOGO_SCEAU, LOGO_TAMPON_CREME } from '@/utils/magazineLogo';
import { BORDERS, LAND, OUTLINE_UNIT } from '@/utils/worldOutline';

const ASSETS = { sceau: LOGO_SCEAU, tampon: LOGO_TAMPON_CREME, world: { land: LAND, borders: BORDERS, unit: OUTLINE_UNIT } };

export function useMagazine(tripId: string) {
  const p = usePastTrip(tripId);
  const { forMagazine, top, member, dayNumber } = useAnecdotes(tripId);
  const [planning, setPlanning] = useState<MagazinePlanningRow[]>([]);
  const [saved, setSaved] = useState<PageSpec[] | null>(null); // plan retouché par le groupe
  const [exporting, setExporting] = useState(false);
  const [format, setFormat] = useState<MagazineFormatId>('magazine');
  const [unselected, setUnselected] = useState<string[]>([]); // membres sans exemplaire
  const [extra, setExtra] = useState(0);                       // exemplaires en plus

  useEffect(() => {
    if (!tripId) return;
    void getMagazinePlanning(tripId).then(({ data }) => { if (data) setPlanning(data); });
  }, [tripId]);

  const loadLayout = useCallback(() => {
    if (!tripId) return;
    void getMagazineLayout(tripId).then(({ data }) => setSaved(parseSpecs(data)));
  }, [tripId]);
  useFocusEffect(loadLayout);

  const source = useMemo((): MagazineSource | null => {
    const d = p.data;
    if (!d || !p.stats) return null;
    const nick = (id: string | null) => d.members.find(m => m.userId === id)?.nickname ?? null;
    const quotes = forMagazine.length > 0 ? forMagazine : top.slice(0, 4);
    return {
      issue: 1,
      trip: { name: d.trip.name, destination: d.trip.destination, startDate: d.trip.startDate, endDate: d.trip.endDate, coverUrl: d.trip.coverUrl },
      members: d.members.map(m => m.nickname),
      avatars: d.members.map(m => m.avatarUrl),
      stops: p.stops.map(s => ({ name: s.place_name, startDate: s.start_date, endDate: s.end_date, lat: s.lat, lng: s.lng })),
      planning,
      photos: d.photos.map(ph => ({
        id: ph.id, url: ph.photoUrl, dayDate: ph.dayDate, takenAt: ph.takenAt, pinned: ph.pinned, likes: ph.likes.length, author: nick(ph.uploadedBy),
      })),
      quotes: quotes.map(q => ({
        text: q.content, speaker: member(q.speaker_id)?.nickname ?? 'Quelqu’un', dayNumber: dayNumber(q.day_date), place: q.place, votes: q.votes.length,
      })),
      awards: p.badges.map(b => ({ title: b.title, winner: b.winner.nickname, detail: b.detail })),
      stats: { days: p.stats.days, places: p.stats.places, photos: p.stats.photos, total: p.stats.total, perPerson: p.stats.perPerson },
      // Logements réservés (ou choisis) : page « Notre QG »
      lodgings: d.wishes.filter(w => w.category === 'hotel').sort((a, b) => Number(!!b.booked_at) - Number(!!a.booked_at)).map(w => {
        const stop = p.stops.find(s => s.id === w.stop_id) ?? null;
        return { name: w.title, photo: w.image_url, stopName: stop?.place_name ?? null, nights: stop ? nightsBetween(stop.start_date, stop.end_date) : p.stats?.days ?? 0 };
      }),
      // Dépenses par catégorie : page « Budget »
      budget: Object.entries(d.expenses.reduce<Record<string, number>>((acc, ex) => {
        const label = categoryMeta(ex.category ?? 'other').label;
        acc[label] = (acc[label] ?? 0) + ex.amount;
        return acc;
      }, {})).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount),
    };
  }, [p.data, p.stats, p.stops, p.badges, planning, forMagazine, top, member, dayNumber]);

  const specs = useMemo(() => saved ?? (source ? defaultSpecs(source) : []), [saved, source]);
  const placed = useMemo(() => (source ? materialize(source, specs) : []), [source, specs]);
  const pages = useMemo(() => placed.map(pl => pl.page), [placed]);
  const meta = useMemo(() => ({ toc: tableOfContents(pages), km: source ? tripKm(source.stops) : null }), [pages, source]);
  /** Ce que HAKO a mis dedans (écran Magazine) */
  const highlights = useMemo(() => {
    if (!source) return [];
    const used = new Set(pages.flatMap(pg => photoSlots(source, pg).map(sl => sl.photo?.id ?? null)).filter((x): x is string => x !== null));
    return magazineHighlights(source, pages, used.size);
  }, [source, pages]);
  /** Aperçu d'une ou plusieurs pages (WebView) */
  const previewHtml = (only?: number[]) => (source ? renderMagazineHtml(source, pages, meta, ASSETS, { only, preview: true }) : '');
  /** Aperçu d'un autre plan (brouillon de l'éditeur) ; `only` + `edit` : une page touchable de l'éditeur de page */
  const previewOf = useCallback((draft: readonly PageSpec[], opts: { only?: number[]; edit?: { selected: string | null } } = {}) => {
    if (!source) return '';
    const draftPages = materialize(source, draft).map(pl => pl.page);
    return renderMagazineHtml(source, draftPages, { toc: tableOfContents(draftPages), km: tripKm(source.stops) }, ASSETS, { preview: true, ...opts });
  }, [source]);
  /** Fabrique le PDF A4 (polices intégrées) puis ouvre le partage. Renvoie une erreur, ou null. */
  const exportPdf = useCallback(async (): Promise<string | null> => {
    if (!source) return 'Le magazine n’est pas encore prêt.';
    setExporting(true);
    try {
      const fontCss = await embeddedFontCss();
      const html = renderMagazineHtml(source, pages, meta, ASSETS, { print: { fontCss, scale: PRINT_SCALE } });
      const { data: uri, error } = await createMagazinePdf(html, source.trip.name, source.issue);
      if (error !== null) return error;
      track('magazine_pdf_downloaded', { pages: pages.length }, tripId);
      return (await shareMagazinePdf(uri)).error;
    } catch (e) {
      return e instanceof Error ? e.message : 'Le PDF n’a pas pu être créé.';
    } finally {
      setExporting(false);
    }
  }, [source, pages, meta, tripId]);

  /* ── Commande ── */
  const members = useMemo(() => p.data?.members ?? [], [p.data]);
  const recipients = members.filter(m => !unselected.includes(m.userId));
  const copies = recipients.length + extra;
  const unit = MAGAZINE_FORMATS[format].price;
  const price = magazineTotal(unit, copies);

  const toggleRecipient = (userId: string) =>
    setUnselected(prev => (prev.includes(userId) ? prev.filter(u => u !== userId) : [...prev, userId]));
  const more = () => setExtra(x => x + 1);
  const less = () => {
    if (extra > 0) { setExtra(x => x - 1); return; }
    const last = recipients[recipients.length - 1];
    if (last && recipients.length > 1) toggleRecipient(last.userId);
  };

  /** Enregistre le plan retouché pour tout le groupe. Renvoie une erreur, ou null. */
  const saveSpecs = useCallback(async (next: PageSpec[]): Promise<string | null> => {
    if (!p.userId) return 'Connecte-toi pour modifier le magazine.';
    setSaved(next);
    const { error } = await saveMagazineLayout(tripId, p.userId, next);
    if (error !== null) loadLayout();
    return error;
  }, [p.userId, tripId, loadLayout]);

  /** Revient au numéro proposé par HAKO. */
  const resetSpecs = useCallback(async (): Promise<string | null> => {
    setSaved(null);
    const { error } = await resetMagazineLayout(tripId);
    if (error !== null) loadLayout();
    return error;
  }, [tripId, loadLayout]);

  return {
    loading: !source, error: p.error, me: p.userId, tripName: p.data?.trip.name ?? '',
    source, specs, placed, pages, highlights, previewHtml, previewOf, exportPdf, exporting, isCustom: saved !== null, saveSpecs, resetSpecs,
    members, recipients, copies, more, less, toggleRecipient,
    format, setFormat, unit, price,
  };
}
