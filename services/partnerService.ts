// HAKO — Service partenaires : ouvrir un lien affilié et le compter
// Chaque lien de marque passe par la fonction serveur partner-link, qui le
// transforme en lien partenaire Travelpayouts (commission HAKO). Si la
// conversion échoue ou tarde, le lien d'origine s'ouvre : on ne bloque
// jamais l'utilisateur. Ouverture dans le navigateur intégré (le cookie de
// suivi de la marque reste dans la session).
// Placement = où le lien a été proposé (dashboard, planning, envie…), pour
// savoir quels emplacements servent vraiment (sub_id Travelpayouts + mesure).

import * as WebBrowser from 'expo-web-browser';

import { supabase } from '@/services/supabase';
import { track } from '@/services/telemetryService';
import { activitySite, ActivityDates, withActivityDates } from '@/utils/activityLinks';
import { lodgingSite, Stay, withStayDates } from '@/utils/lodgingLinks';

export type PartnerPlacement = 'help_page' | 'dashboard_tile' | 'planning_day' | 'wish_tickets' | 'wish_lodging' | 'lodging_board' | 'preparation' | 'esim_reminder' | 'activity_board' | 'wish_activity' | 'getting_there';

const FN_PARTNER_LINK = 'partner-link';
const CONVERT_TIMEOUT_MS = 3500;
const converted = new Map<string, string>(); // lien d'origine + emplacement → lien partenaire

/** Lien partenaire Travelpayouts (ou le lien d'origine si la conversion échoue). */
async function partnerUrl(url: string, placement: PartnerPlacement): Promise<{ url: string; converted: boolean }> {
  const key = `${url}|${placement}`;
  const hit = converted.get(key);
  if (hit) return { url: hit, converted: true };
  const timeout = new Promise<null>(resolve => setTimeout(() => resolve(null), CONVERT_TIMEOUT_MS));
  const call = supabase.functions
    .invoke<{ url?: string; converted?: boolean }>(FN_PARTNER_LINK, { body: { url, placement } })
    .then(({ data, error }) => (error || !data?.url ? null : data))
    .catch(() => null);
  const res = await Promise.race([call, timeout]);
  if (res?.converted && res.url) {
    converted.set(key, res.url);
    return { url: res.url, converted: true };
  }
  return { url, converted: false };
}

export function openPartner(url: string, partner: string, placement: PartnerPlacement, tripId?: string | null): void {
  void (async () => {
    const target = await partnerUrl(url, placement);
    track('partner_opened', { partner, placement, converted: target.converted }, tripId ?? null);
    await WebBrowser.openBrowserAsync(target.url);
  })();
}

/** Ouvre une annonce de logement aux dates de l'étape (le prix affiché est le bon). */
export function openLodgingListing(url: string, tripId: string, placement: PartnerPlacement = 'wish_lodging', stay: Stay | null = null): void {
  openPartner(stay ? withStayDates(url, stay) : url, lodgingSite(url), placement, tripId);
}

/** Ouvre une activité (GetYourGuide, Viator…) aux dates de l'étape quand la plateforme le permet. */
export function openActivityListing(url: string, tripId: string, placement: PartnerPlacement = 'wish_activity', dates: ActivityDates | null = null): void {
  openPartner(dates ? withActivityDates(url, dates) : url, activitySite(url), placement, tripId);
}
