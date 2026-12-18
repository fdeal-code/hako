// HAKO — Hook Import de réservations (app/trip/[id]/import.tsx)
// source (texte collé, PDF, capture) → lecture par parse-booking →
// vérification (on corrige, on choisit planning / dépense) → c'est rangé.
// Ou : les vols du calendrier du téléphone (« Ajouter à Calendrier » sous
// l'e-mail de réservation) → même vérification → c'est rangé.
// Ou : à la main (fiche vide : type, jour, heure, trajet) → c'est rangé.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import { useAuth } from '@/contexts/AuthContext';
import { useTripOverview } from '@/hooks/useTripOverview';
import { useTripStops } from '@/hooks/useTripStops';
import { getBudget } from '@/services/budgetService';
import { getImportedReferences, importBookings, parseBookings } from '@/services/bookingImportService';
import { calendarAccess, findTripFlights } from '@/services/calendarService';
import { track } from '@/services/telemetryService';
import { BookingDraft, BookingKind, ImportResult, ImportSource, ParsedBooking } from '@/types/bookingImport';
import { bookingSummary, bookingWarnings, BookingWarning, defaultTitle, isDuplicate } from '@/utils/bookingImport';
import { tripEvents } from '@/utils/events';

export type ImportStep = 'source' | 'reading' | 'review' | 'saving' | 'done';
type PickedFile = Extract<ImportSource, { type: 'file' }>;

const IMAGE_QUALITY = 0.85;
const PDF_MIME = 'application/pdf';

// Fichier ou texte reçu par le menu Partager (app/share.tsx) avant d'ouvrir l'import
let pendingSource: ImportSource | null = null;
export function setPendingImport(source: ImportSource) { pendingSource = source; }
function takePendingImport(): ImportSource | null {
  const s = pendingSource;
  pendingSource = null;
  return s;
}

/** Sans confirmation à lire : vols du calendrier ou saisie à la main. */
export type DraftOrigin = 'calendar' | 'manual';

function blankBooking(kind: BookingKind, day: string | null): ParsedBooking {
  return {
    kind, title: '', provider: null, reference: null, start_date: day, start_time: null, end_date: null, end_time: null,
    from_place: null, to_place: null, address: null, city: null, travelers: [], total_price: null, currency: null, notes: null,
  };
}

function toDraft(b: ParsedBooking, i: number): BookingDraft {
  return { ...b, key: `${i}-${b.title}`, include: true, addPlanning: !!(b.start_date ?? b.end_date), addExpense: b.total_price !== null };
}

/** fromCalendar : ouvrir directement sur les vols du calendrier (bande du tableau de bord). */
export function useBookingImport(tripId: string, opts: { fromCalendar?: boolean } = {}) {
  const { session } = useAuth();
  const me = session?.user?.id ?? '';
  const { overview } = useTripOverview(tripId);
  const { stops } = useTripStops(tripId);

  const [initial] = useState(takePendingImport);
  const [step, setStep] = useState<ImportStep>('source');
  const [text, setText] = useState(initial?.type === 'text' ? initial.text : '');
  const [file, setFile] = useState<PickedFile | null>(initial?.type === 'file' ? initial : null);
  const [origin, setOrigin] = useState<DraftOrigin | null>(null);
  const [drafts, setDrafts] = useState<BookingDraft[]>([]);
  const [existing, setExisting] = useState<{ reference: string | null; day: string | null }[]>([]);
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tripId) return;
    void getBudget(tripId).then(({ data }) => setMemberIds((data?.members ?? []).map(m => m.id)));
    void getImportedReferences(tripId).then(({ data }) => setExisting(data ?? []));
  }, [tripId]);

  const source = useMemo<ImportSource | null>(
    () => file ?? (text.trim() ? { type: 'text', text: text.trim() } : null),
    [file, text],
  );

  const paste = useCallback(async () => {
    const value = await Clipboard.getStringAsync();
    if (value.trim()) { setText(value); setFile(null); }
  }, []);

  const pickPdf = useCallback(async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: PDF_MIME, copyToCacheDirectory: true });
    const asset = res.canceled ? null : res.assets[0];
    if (asset) setFile({ type: 'file', uri: asset.uri, name: asset.name, mimeType: asset.mimeType ?? PDF_MIME });
  }, []);

  const pickImage = useCallback(async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: IMAGE_QUALITY });
    const asset = res.canceled ? null : res.assets[0];
    if (asset) {
      setFile({ type: 'file', uri: asset.uri, name: asset.fileName ?? 'capture.jpg', mimeType: asset.mimeType ?? 'image/jpeg' });
    }
  }, []);

  const analyze = useCallback(async () => {
    if (!source) return;
    setError(null);
    setStep('reading');
    const { data, error: err } = await parseBookings(tripId, source);
    if (err !== null) { setError(err); setStep('source'); return; }
    if (data.length === 0) {
      setError('Aucune réservation trouvée. Vérifie que c’est bien la confirmation (avec les dates et la référence).');
      setStep('source');
      return;
    }
    setDrafts(data.map(toDraft));
    setStep('review');
  }, [source, tripId]);

  const tripStart = overview?.start_date ?? null;
  const tripEnd = overview?.end_date ?? null;
  const fromCalendar = useCallback(async () => {
    if (!tripStart || !tripEnd) return;
    const access = await calendarAccess(true);
    if (access !== 'granted') {
      setError('Hako n’a pas accès à ton calendrier. Autorise-le dans les Réglages de l’iPhone › Hako (ou Expo Go) › Calendriers.');
      return;
    }
    setError(null);
    setStep('reading');
    const [{ data, error: err }, refs] = await Promise.all([findTripFlights(tripStart, tripEnd), getImportedReferences(tripId)]);
    if (err !== null) { setError(err); setStep('source'); return; }
    if (data.length === 0) {
      setError('Aucun vol trouvé dans ton calendrier pendant ce voyage. Sous l’e-mail de réservation, touche « Ajouter à Calendrier », puis réessaie.');
      setStep('source');
      return;
    }
    const known = refs.data ?? [];
    const bookings = data.map(f => f.booking);
    track('booking_import_parsed', { count: bookings.length, source: 'calendar' }, tripId);
    setExisting(known);
    setOrigin('calendar');
    setDrafts(bookings.map((b, i) => ({ ...toDraft(b, i), include: !isDuplicate(b, known) })));
    setStep('review');
  }, [tripStart, tripEnd, tripId]);

  // Ouvert depuis la bande « Vol trouvé dans ton calendrier » : on lit tout de suite
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!opts.fromCalendar || autoStarted.current || !tripStart || !tripEnd) return;
    autoStarted.current = true;
    void fromCalendar();
  }, [opts.fromCalendar, tripStart, tripEnd, fromCalendar]);

  // Saisie à la main : une fiche vide (un vol par défaut, au premier jour du voyage)
  const manualKey = useRef(0);
  const blankDraft = useCallback((): BookingDraft => {
    manualKey.current += 1;
    return { ...toDraft(blankBooking('flight', tripStart), 0), key: `manual-${manualKey.current}`, addPlanning: true };
  }, [tripStart]);
  const manual = useCallback(() => {
    setError(null);
    setOrigin('manual');
    setDrafts([blankDraft()]);
    setStep('review');
  }, [blankDraft]);
  const addManual = useCallback(() => setDrafts(prev => [...prev, blankDraft()]), [blankDraft]);

  const update = useCallback((key: string, patch: Partial<BookingDraft>) => {
    setDrafts(prev => prev.map(d => (d.key === key ? { ...d, ...patch } : d)));
  }, []);

  const warningsOf = useCallback((d: BookingDraft): (BookingWarning | 'duplicate')[] => [
    ...(isDuplicate(d, existing) ? ['duplicate' as const] : []),
    // Sans confirmation, pas de montant à retrouver : on ne le signale pas
    ...bookingWarnings(d, overview?.start_date ?? null, overview?.end_date ?? null).filter(w => !(origin && w === 'no_price')),
  ], [existing, overview?.start_date, overview?.end_date, origin]);

  const chosen = useMemo(() => drafts.filter(d => d.include), [drafts]);

  const confirm = useCallback(async () => {
    if (!me || chosen.length === 0) return;
    if (origin === 'manual' && chosen.some(d => !d.start_date && !d.end_date)) {
      setError('Indique au moins le jour de chaque réservation.');
      return;
    }
    // Un titre pour chacune, puis le texte gardé comme document s'il n'y a pas de confirmation
    const ready = drafts.map(d => (d.title.trim() ? d : { ...d, title: defaultTitle(d) }));
    const src: ImportSource | null = origin
      ? { type: 'text', text: bookingSummary(ready.filter(d => d.include), origin) }
      : source;
    if (!src) return;
    setError(null);
    setStep('saving');
    const { data, error: err } = await importBookings({ tripId, userId: me, source: src, drafts: ready, memberIds, stops });
    if (err !== null) { setError(err); setStep('review'); return; }
    tripEvents.emit();
    setResult(data);
    setStep('done');
  }, [source, me, chosen, origin, tripId, drafts, memberIds, stops]);

  const restart = useCallback(() => {
    setText(''); setFile(null); setOrigin(null); setDrafts([]); setResult(null); setError(null); setStep('source');
  }, []);

  return {
    step, text, setText, file, clearFile: () => setFile(null), paste, pickPdf, pickImage,
    canAnalyze: !!source, analyze, fromCalendar, manual, addManual, origin, drafts, update, warningsOf, chosen, confirm, result, error, restart,
    memberCount: memberIds.length,
  };
}
