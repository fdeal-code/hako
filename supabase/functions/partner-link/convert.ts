// HAKO — Lien partenaire Travelpayouts (fonctions pures, testables avec node --test)
// Doc : https://support.travelpayouts.com/hc/en-us/articles/25289759198226
//   POST https://api.travelpayouts.com/links/v1/create, en-tête X-Access-Token,
//   corps { trs, marker, shorten, links: [{ url, sub_id }] } (10 liens max).

export const TP_API = "https://api.travelpayouts.com/links/v1/create";
export const MAX_URL_LENGTH = 2000;

/** Seuls les liens http(s) complets sont convertis (pas de liens raccourcis). */
export function isConvertible(raw: unknown): raw is string {
  if (typeof raw !== "string" || raw.length > MAX_URL_LENGTH) return false;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/** « lodging_board » → sous-identifiant des statistiques Travelpayouts (lettres, chiffres, _). */
export function subId(placement: unknown): string {
  const clean = typeof placement === "string" ? placement.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 30) : "";
  return clean ? `hako_${clean}` : "hako";
}

export function requestBody(url: string, placement: unknown, marker: string, trs: string): Record<string, unknown> {
  return { trs: Number(trs), marker: Number(marker), shorten: false, links: [{ url, sub_id: subId(placement) }] };
}

/** Le lien partenaire de la réponse, ou null (marque non souscrite, non prise en charge…). */
export function partnerUrlFrom(json: unknown): { url: string | null; reason: string | null } {
  const link = (json as { result?: { links?: { code?: string; partner_url?: string; message?: string }[] } } | null)?.result?.links?.[0];
  if (link?.code === "success" && typeof link.partner_url === "string" && link.partner_url.startsWith("http")) {
    return { url: link.partner_url, reason: null };
  }
  return { url: null, reason: link?.message ?? (json as { error?: string } | null)?.error ?? "unknown" };
}
