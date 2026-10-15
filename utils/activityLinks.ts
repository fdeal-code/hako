// HAKO — Liens d'activités (fonctions pures)
// Reconnaît GetYourGuide, Viator, Civitatis, Tiqets, Klook et les
// expériences Airbnb, devine le nom de l'activité à partir de l'adresse,
// ajoute les dates de l'étape et l'identifiant affilié de Hako au lien.
// Aucun import local : testable avec node --test.

export type ActivitySite = 'getyourguide' | 'viator' | 'civitatis' | 'tiqets' | 'klook' | 'airbnb' | 'other';

export const ACTIVITY_SITE_LABEL: Record<ActivitySite, string> = {
  getyourguide: 'GetYourGuide', viator: 'Viator', civitatis: 'Civitatis', tiqets: 'Tiqets', klook: 'Klook', airbnb: 'Airbnb', other: 'Lien',
};

const OTHER_ACTIVITY_HOSTS = ['musement.com', 'headout.com', 'freetour.com', 'guruwalk.com', 'tripadvisor.'];

function parse(url: string): URL | null {
  try { return new URL(url.trim()); } catch { return null; }
}

function hostIs(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

export function activitySite(url: string): ActivitySite {
  const u = parse(url);
  const host = u?.hostname.toLowerCase() ?? '';
  if (/(^|\.)getyourguide\.[a-z.]+$/.test(host)) return 'getyourguide';
  if (hostIs(host, 'viator.com')) return 'viator';
  if (hostIs(host, 'civitatis.com')) return 'civitatis';
  if (hostIs(host, 'tiqets.com')) return 'tiqets';
  if (hostIs(host, 'klook.com')) return 'klook';
  if (host.includes('airbnb.') && /\/experiences\//.test(u?.pathname ?? '')) return 'airbnb';
  return 'other';
}

/** Lien d'une plateforme d'activités connue (pour router un lien collé). */
export function isActivityLink(url: string): boolean {
  if (activitySite(url) !== 'other') return true;
  const host = parse(url)?.hostname.toLowerCase() ?? '';
  return OTHER_ACTIVITY_HOSTS.some(h => host.includes(h));
}

function titleCase(slug: string): string {
  const text = slug.split(/[-_+]+/).filter(Boolean).join(' ').trim();
  return text ? text[0]!.toUpperCase() + text.slice(1) : '';
}

/**
 * « getyourguide.com/lisbon-l42/sintra-day-trip-t25017/ » → « Sintra day trip ».
 * null si on ne peut pas deviner.
 */
export function activityNameFromUrl(url: string): string | null {
  const u = parse(url);
  if (!u) return null;
  const parts = u.pathname.split('/').filter(Boolean).map(p => decodeURIComponent(p));
  const site = activitySite(url);
  let slug: string | undefined;
  if (site === 'getyourguide') slug = parts.find(p => /-t\d+$/.test(p))?.replace(/-t\d+$/, '');
  else if (site === 'viator') { const i = parts.indexOf('tours'); slug = i >= 0 ? parts[i + 2] : undefined; }
  else if (site === 'civitatis') slug = parts[parts.length - 1];
  else if (site === 'tiqets') slug = parts[parts.length - 1]?.replace(/-p\d+$/, '');
  else if (site === 'klook') { const i = parts.indexOf('activity'); slug = i >= 0 ? parts[i + 1]?.replace(/^\d+-/, '') : undefined; }
  const name = slug ? titleCase(slug) : '';
  return name.length > 2 ? name.slice(0, 80) : null;
}

export interface ActivityDates { from: string; to: string }

/** Ajoute les dates de l'étape au lien (GetYourGuide : disponibilités et prix à ces dates). */
export function withActivityDates(url: string, dates: ActivityDates): string {
  const u = parse(url);
  if (!u || activitySite(url) !== 'getyourguide') return url;
  u.searchParams.set('date_from', dates.from);
  u.searchParams.set('date_to', dates.to);
  return u.toString();
}

/** Ajoute l'identifiant affilié de Hako (GetYourGuide, Viator). */
export function withActivityAffiliate(url: string, ids: { getyourguide?: string | null; viator?: string | null }): string {
  const u = parse(url);
  if (!u) return url;
  const site = activitySite(url);
  if (site === 'getyourguide' && ids.getyourguide) u.searchParams.set('partner_id', ids.getyourguide);
  else if (site === 'viator' && ids.viator) u.searchParams.set('pid', ids.viator);
  else return url;
  return u.toString();
}
