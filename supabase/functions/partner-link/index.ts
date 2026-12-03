// ═════════════════════════════════════════════════════════════
// HAKO — Edge Function : partner-link
//
// POST { url, placement } → { url, converted, reason }
//   Transforme un lien de marque (Booking, GetYourGuide, Omio, Rentalcars,
//   eSIM, assurance…) en lien partenaire Travelpayouts, pour que HAKO touche
//   sa commission. Le jeton reste ici (secret Supabase), jamais dans l'app.
//   En cas d'échec (marque non souscrite, Kiwi.com non pris en charge par
//   l'API, réseau…), on renvoie le lien d'origine : l'utilisateur n'est
//   jamais bloqué.
// Secrets : TRAVELPAYOUTS_TOKEN, TRAVELPAYOUTS_MARKER, TRAVELPAYOUTS_TRS.
// Réservé aux utilisateurs connectés (quota Travelpayouts : 100 / min).
// ═════════════════════════════════════════════════════════════

import { createClient } from "npm:@supabase/supabase-js@2";

import { isConvertible, partnerUrlFrom, requestBody, TP_API } from "./convert.ts";

const TIMEOUT_MS = 4000;
const CACHE_MS = 6 * 60 * 60 * 1000; // un même lien n'est converti qu'une fois toutes les 6 h
const CACHE_MAX = 500;
const cache = new Map<string, { url: string; at: number }>();

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
} as const;

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } });
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS_HEADERS });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });

  // Utilisateur connecté
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const authHeader = req.headers.get("Authorization");
  if (!supabaseUrl || !anonKey || !authHeader) return json(401, { error: "unauthorized" });
  const { data: userData } = await createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } }).auth.getUser();
  if (!userData?.user) return json(401, { error: "unauthorized" });

  let body: { url?: unknown; placement?: unknown };
  try { body = await req.json(); } catch { return json(400, { error: "invalid_body" }); }
  if (!isConvertible(body.url)) return json(400, { error: "invalid_url" });
  const url = body.url;

  const token = Deno.env.get("TRAVELPAYOUTS_TOKEN");
  const marker = Deno.env.get("TRAVELPAYOUTS_MARKER");
  const trs = Deno.env.get("TRAVELPAYOUTS_TRS");
  if (!token || !marker || !trs) return json(200, { url, converted: false, reason: "not_configured" });

  const key = `${url}|${String(body.placement ?? "")}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return json(200, { url: hit.url, converted: true, reason: null });

  try {
    const res = await fetch(TP_API, {
      method: "POST",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "Content-Type": "application/json", "X-Access-Token": token },
      body: JSON.stringify(requestBody(url, body.placement, marker, trs)),
    });
    if (!res.ok) return json(200, { url, converted: false, reason: `http_${res.status}` });
    const { url: partner, reason } = partnerUrlFrom(await res.json());
    if (!partner) return json(200, { url, converted: false, reason });
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
    cache.set(key, { url: partner, at: Date.now() });
    return json(200, { url: partner, converted: true, reason: null });
  } catch {
    return json(200, { url, converted: false, reason: "network" });
  }
});
