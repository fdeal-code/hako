// HAKO — Hook Magazine : rassemble les données du voyage, assemble le numéro
// (utils/magazine.ts) et le met en page en HTML (utils/magazineHtml.ts) pour
// l'aperçu et le PDF. Gère aussi la commande : format, exemplaires, prix.

import { useEffect, useMemo, useState } from 'react';

import { useAnecdotes } from '@/hooks/useAnecdotes';
import { usePastTrip } from '@/hooks/usePastTrip';
import { getMagazinePlanning, MagazinePlanningRow } from '@/services/magazineService';
import { MagazineSource } from '@/types/magazine';
import { assembleMagazine, magazineTotal, MAGAZINE_FORMATS, MagazineFormatId, tableOfContents, tripKm } from '@/utils/magazine';
import { renderMagazineHtml } from '@/utils/magazineHtml';
import { LOGO_SCEAU, LOGO_TAMPON_CREME } from '@/utils/magazineLogo';

const ASSETS = { sceau: LOGO_SCEAU, tampon: LOGO_TAMPON_CREME };

export function useMagazine(tripId: string) {
  const p = usePastTrip(tripId);
  const { forMagazine, top, member, dayNumber } = useAnecdotes(tripId);
  const [planning, setPlanning] = useState<MagazinePlanningRow[]>([]);
  const [format, setFormat] = useState<MagazineFormatId>('magazine');
  const [unselected, setUnselected] = useState<string[]>([]); // membres sans exemplaire
  const [extra, setExtra] = useState(0);                       // exemplaires en plus

  useEffect(() => {
    if (!tripId) return;
    void getMagazinePlanning(tripId).then(({ data }) => { if (data) setPlanning(data); });
  }, [tripId]);

  const source = useMemo((): MagazineSource | null => {
    const d = p.data;
    if (!d || !p.stats) return null;
    const nick = (id: string | null) => d.members.find(m => m.userId === id)?.nickname ?? null;
    const quotes = forMagazine.length > 0 ? forMagazine : top.slice(0, 4);
    return {
      issue: 1,
      trip: { name: d.trip.name, destination: d.trip.destination, startDate: d.trip.startDate, endDate: d.trip.endDate, coverUrl: d.trip.coverUrl },
      members: d.members.map(m => m.nickname),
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
    };
  }, [p.data, p.stats, p.stops, p.badges, planning, forMagazine, top, member, dayNumber]);

  const pages = useMemo(() => (source ? assembleMagazine(source) : []), [source]);
  const meta = useMemo(() => ({ toc: tableOfContents(pages), km: source ? tripKm(source.stops) : null }), [pages, source]);
  /** Aperçu d'une ou plusieurs pages (WebView) */
  const previewHtml = (only?: number[]) => (source ? renderMagazineHtml(source, pages, meta, ASSETS, { only, preview: true }) : '');
  /** Document complet à imprimer (PDF) */
  const printHtml = useMemo(() => (source ? renderMagazineHtml(source, pages, meta, ASSETS) : ''), [source, pages, meta]);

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

  return {
    loading: !source, error: p.error, me: p.userId, tripName: p.data?.trip.name ?? '',
    source, pages, previewHtml, printHtml,
    members, recipients, copies, more, less, toggleRecipient,
    format, setFormat, unit, price,
  };
}
