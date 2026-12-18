// HAKO — Liens d'annonces de logement (fonctions pures)
// Reconnaît Booking, Hostelworld et Airbnb, devine le nom du logement à
// partir de l'adresse, et ajoute l'identifiant affilié de Hako au lien
// (le groupe réserve via Hako → commission, sans rien changer pour lui).
// Aucun import local : testable avec node --test.

export type LodgingSite = 'booking' | 'hostelworld' | 'airbnb' | 'other';

export const LODGING_SITE_LABEL: Record<LodgingSite, string> = {
  booking: 'Booking.com', hostelworld: 'Hostelworld', airbnb: 'Airbnb', other: 'Lien',
};

function parse(url: string): URL | null {
  try { return new URL(url.trim()); } catch { return null; }
}

export function lodgingSite(url: string): LodgingSite {
  const host = parse(url)?.hostname.toLowerCase() ?? '';
  if (host === 'booking.com' || host.endsWith('.booking.com')) return 'booking';
  if (host === 'hostelworld.com' || host.endsWith('.hostelworld.com')) return 'hostelworld';
  if (host.includes('airbnb.') || host === 'abnb.me' || host.endsWith('.abnb.me')) return 'airbnb';
  return 'other';
}

/**
 * Lien court de partage (« booking.com/Share-AbC123 », « abnb.me/xYz ») :
 * l'adresse ne dit rien du logement, il faut suivre la redirection.
 */
export function isShortLodgingLink(url: string): boolean {
  const u = parse(url);
  if (!u) return false;
  const host = u.hostname.toLowerCase();
  if (host === 'abnb.me' || host.endsWith('.abnb.me')) return true;
  return lodgingSite(url) === 'booking' && /^\/share-/i.test(u.pathname);
}

// Phrases toutes faites des applis (« Regarde cet établissement que j'ai
// trouvé sur Booking.com ! », « Check out this listing on Airbnb: »…)
const PLATFORM = String.raw`(?:booking(?:\.com)?|airbnb|hostelworld)`;
const GENERIC_SUBJECT = /^(?:this|that|cet|cette|ce)\b|\b(?:property|listing|place|stay|établissement|etablissement|logement|annonce|endroit)\b/i;
const SHARE_LEAD = new RegExp(String.raw`^(?:check out|look at|have a look at|regarde(?:z)?|découvre(?:z)?|decouvre(?:z)?|jette un (?:œil|oeil) à|voici)\s+(.+?)\s+(?:(?:que |that )?(?:j['’]ai trouvée?s? |i found |i've found )?)?(?:on|sur|chez|at|via)\s+${PLATFORM}\b`, 'i');

function cleanName(raw: string): string | null {
  const name = raw
    .replace(new RegExp(String.raw`\b(?:on|sur|chez|at|via)\s+${PLATFORM}\b`, 'gi'), '')
    .replace(new RegExp(String.raw`\b${PLATFORM}\b`, 'gi'), '')
    .replace(/^[\s\-–—:!.,·|"«»“”]+|[\s\-–—:!.,·|"«»“”]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return name.length >= 3 && name.length <= 80 ? name : null;
}

/**
 * Nom du logement lu dans le texte qui accompagne un partage
 * (« Check out Generator Paris on Hostelworld https://… » → « Generator Paris »).
 * null si le texte n'est qu'une phrase toute faite ou le lien seul.
 */
export function lodgingNameFromShareText(text: string | null | undefined, url: string): string | null {
  if (!text) return null;
  const withoutLinks = text.split(url).join(' ').replace(/https?:\/\/\S+/gi, ' ');
  const lines = withoutLinks.split(/\n+/).map(l => l.trim()).filter(Boolean);
  for (const line of lines) {
    const lead = line.match(SHARE_LEAD);
    if (lead?.[1] && !GENERIC_SUBJECT.test(lead[1])) return cleanName(lead[1]);
    // « …sur Booking.com ! Hôtel Gracery » : ce qui suit la phrase toute faite
    const after = line.split(new RegExp(String.raw`${PLATFORM}\s*[!:.\-–—]+`, 'i'));
    const tail = after.length > 1 ? after.slice(1).join(' ') : null;
    if (tail && cleanName(tail)) return cleanName(tail);
    if (lead) continue; // phrase toute faite seule
    if (/^(?:check out|look at|regarde|découvre|decouvre|voici)\b/i.test(line)) continue;
    const name = cleanName(line.split(/\s+[·|]\s+/)[0] ?? line);
    if (name) return name;
  }
  return null;
}

/** Ville d'une adresse Google (« 12 Rue de Rivoli, 75004 Paris, France » → « Paris »). */
export function cityFromAddress(address: string | null | undefined): string | null {
  const parts = (address ?? '').split(',').map(p => p.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  const city = parts[parts.length - 2]!
    .replace(/\b[A-Z]{1,3}\b(?=\s*$)/, '') // code de province (« Roma RM »)
    .replace(/[0-9]+(?:-[0-9]+)*/g, '') // codes postaux
    .replace(/\s+/g, ' ')
    .trim();
  return city.length >= 2 ? city : null;
}

function titleCase(slug: string): string {
  return slug
    .split(/[-_+]+/)
    .filter(Boolean)
    .map(w => (w.length <= 2 && w !== w.toUpperCase() ? w : w[0]!.toUpperCase() + w.slice(1)))
    .join(' ')
    .replace(/^\w/, c => c.toUpperCase());
}

/** « booking.com/hotel/jp/gracery-shinjuku.fr.html » → « Gracery Shinjuku ». null si on ne peut pas deviner. */
export function lodgingNameFromUrl(url: string): string | null {
  const u = parse(url);
  if (!u) return null;
  const parts = u.pathname.split('/').filter(Boolean).map(p => decodeURIComponent(p));
  const site = lodgingSite(url);
  if (site === 'booking') {
    const i = parts.indexOf('hotel');
    const file = i >= 0 ? parts[i + 2] : undefined;
    const slug = file?.replace(/\.html?$/, '').replace(/\.[a-z]{2}(-[a-z]{2})?$/i, '');
    return slug ? titleCase(slug) : null;
  }
  if (site === 'hostelworld') {
    const legacy = parts.indexOf('hosteldetails.php');
    if (legacy >= 0 && parts[legacy + 1]) return titleCase(parts[legacy + 1]!);
    const p = parts.indexOf('p');
    if (parts[0] === 'hostels' && p >= 0 && parts[p + 2]) return titleCase(parts[p + 2]!);
    return null;
  }
  return null;
}

export interface Stay { checkin: string; checkout: string; guests: number }

/**
 * Ajoute les dates et le nombre de voyageurs à une annonce, pour qu'elle
 * s'ouvre directement au bon prix (Booking, Hostelworld, Airbnb).
 */
export function withStayDates(url: string, stay: Stay): string {
  const u = parse(url);
  if (!u) return url;
  const guests = String(Math.max(1, Math.round(stay.guests)));
  const site = lodgingSite(url);
  if (site === 'booking') {
    u.searchParams.set('checkin', stay.checkin);
    u.searchParams.set('checkout', stay.checkout);
    u.searchParams.set('group_adults', guests);
    if (!u.searchParams.has('no_rooms')) u.searchParams.set('no_rooms', '1');
  } else if (site === 'hostelworld') {
    u.searchParams.set('from', stay.checkin);
    u.searchParams.set('to', stay.checkout);
    u.searchParams.set('guests', guests);
  } else if (site === 'airbnb') {
    u.searchParams.set('check_in', stay.checkin);
    u.searchParams.set('check_out', stay.checkout);
    u.searchParams.set('adults', guests);
  } else {
    return url;
  }
  return u.toString();
}

/** Lien d'une plateforme de logement connue (pour router un lien collé). */
export function isLodgingLink(url: string): boolean {
  if (lodgingSite(url) !== 'other') return true;
  const host = parse(url)?.hostname.toLowerCase() ?? '';
  return ['hotels.com', 'expedia.', 'agoda.com', 'vrbo.com', 'abritel.fr', 'gites-de-france'].some(h => host.includes(h));
}

export type PastedLinkKind = 'lodging' | 'video' | 'place' | 'other';

/**
 * Ce qu'est un lien collé sur « Nouvelle envie » : une annonce de logement
 * (page logement), une vidéo TikTok / Reel / YouTube, un lieu Google Maps,
 * ou autre chose (aperçu simple).
 */
export function pastedLinkKind(url: string): PastedLinkKind {
  if (isLodgingLink(url)) return 'lodging';
  const lower = url.toLowerCase();
  if (/(^|[/.])(tiktok\.com|instagram\.com|youtube\.com|youtu\.be)/.test(lower)) return 'video';
  if (/maps\.app\.goo\.gl|goo\.gl\/maps|google\.[a-z.]+\/maps|maps\.google\.|maps\.apple\.com/.test(lower)) return 'place';
  return 'other';
}
