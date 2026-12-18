// HAKO — Partage depuis TikTok / Instagram / Safari vers Hako
// Fonctions pures : lien partagé, ordre des voyages proposés.
// Testées dans tests/shareIntake.test.ts.

const URL_PATTERN = /https?:\/\/[^\s<>"']+/i;

/** Premier lien http(s) d'un texte (même règle que extractUrl dans wishLinks.ts). */
function extractUrl(text: string): string | null {
  const match = text.match(URL_PATTERN);
  return match ? match[0].replace(/[).,;!?]+$/, '') : null;
}

export interface SharedContent { webUrl?: string | null; text?: string | null }

export interface ShareTrip { id: string; name: string; start_date: string; end_date: string }

/** Le lien partagé : l'URL détectée, sinon la première URL du texte (« Regarde ! https://… »). */
export function sharedLink(content: SharedContent): string | null {
  return content.webUrl?.trim() || (content.text ? extractUrl(content.text) : null);
}

export type TripMoment = 'now' | 'soon' | 'past';

export function tripMoment(trip: ShareTrip, today: string): TripMoment {
  if (trip.start_date <= today && today <= trip.end_date) return 'now';
  return trip.end_date < today ? 'past' : 'soon';
}

/** Voyages proposés : en cours, puis à venir (le plus proche d'abord), puis passés (le plus récent d'abord). */
export function tripsForShare<T extends ShareTrip>(trips: readonly T[], today: string): T[] {
  const rank = { now: 0, soon: 1, past: 2 } as const;
  return [...trips].sort((a, b) => {
    const ma = tripMoment(a, today);
    const mb = tripMoment(b, today);
    if (ma !== mb) return rank[ma] - rank[mb];
    return ma === 'past' ? b.start_date.localeCompare(a.start_date) : a.start_date.localeCompare(b.start_date);
  });
}

// ─── Que faire de ce qui est partagé ? ───────────────────────────────────────
// Un PDF ou une capture → import de réservation ; un long texte (e-mail de
// confirmation copié) → import de réservation ; une annonce Booking /
// Airbnb / Hostelworld → proposition de logement ; un autre lien (TikTok,
// Reel, site) → nouvelle envie.

export const BOOKING_TEXT_MIN = 300;
// Formats lus par parse-booking (les photos HEIC ne le sont pas ; les captures sont en PNG)
export const BOOKING_FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export interface SharedFile { path: string; mimeType: string; fileName: string }

export type ShareMode = 'booking-file' | 'booking-text' | 'lodging' | 'wish' | 'none';

/** Plateforme d'un lien (lodgingSite de utils/lodgingLinks.ts, passé en paramètre : fichier sans import). */
export type SiteOf = (url: string) => string;
const LODGING_SITES = ['booking', 'hostelworld', 'airbnb'];

export function shareMode(
  content: SharedContent,
  files: readonly SharedFile[] | null | undefined,
  siteOf: SiteOf = () => 'other',
): ShareMode {
  if ((files ?? []).some(f => BOOKING_FILE_TYPES.includes(f.mimeType.toLowerCase()))) return 'booking-file';
  const text = content.text?.trim() ?? '';
  if (text.length >= BOOKING_TEXT_MIN) return 'booking-text';
  const link = sharedLink(content);
  if (!link) return 'none';
  return LODGING_SITES.includes(siteOf(link)) ? 'lodging' : 'wish';
}

/** Chemin d'un fichier partagé utilisable par expo-file-system (file://…). */
export function fileUri(path: string): string {
  return /^(file|content):\/\//.test(path) ? path : `file://${path}`;
}
