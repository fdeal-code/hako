// HAKO — Service partenaires : ouvrir un lien affilié et le compter
// Placement = où le lien a été proposé (dashboard, planning, envie…), pour
// savoir quels emplacements servent vraiment.

import * as WebBrowser from 'expo-web-browser';

import { track } from '@/services/telemetryService';
import { activitySite, ActivityDates, withActivityAffiliate, withActivityDates } from '@/utils/activityLinks';
import { lodgingSite, Stay, withLodgingAffiliate, withStayDates } from '@/utils/lodgingLinks';

export type PartnerPlacement = 'help_page' | 'dashboard_tile' | 'planning_day' | 'wish_tickets' | 'wish_lodging' | 'lodging_board' | 'preparation' | 'esim_reminder' | 'activity_board' | 'wish_activity';

export function openPartner(url: string, partner: string, placement: PartnerPlacement, tripId?: string | null): void {
  track('partner_opened', { partner, placement }, tripId ?? null);
  void WebBrowser.openBrowserAsync(url);
}

/**
 * Ouvre une annonce de logement aux dates de l'étape (le prix affiché est le
 * bon) et avec l'identifiant affilié de Hako (Booking, Hostelworld).
 */
export function openLodgingListing(url: string, tripId: string, placement: PartnerPlacement = 'wish_lodging', stay: Stay | null = null): void {
  const withAid = withLodgingAffiliate(stay ? withStayDates(url, stay) : url, {
    bookingAid: process.env.EXPO_PUBLIC_BOOKING_AID ?? null,
    hostelworld: process.env.EXPO_PUBLIC_HOSTELWORLD_AFFILIATE ?? null,
  });
  openPartner(withAid, lodgingSite(url), placement, tripId);
}

/**
 * Ouvre une activité (GetYourGuide, Viator…) aux dates de l'étape quand la
 * plateforme le permet, avec l'identifiant affilié de Hako.
 */
export function openActivityListing(url: string, tripId: string, placement: PartnerPlacement = 'wish_activity', dates: ActivityDates | null = null): void {
  const withAid = withActivityAffiliate(dates ? withActivityDates(url, dates) : url, {
    getyourguide: process.env.EXPO_PUBLIC_GETYOURGUIDE_PARTNER_ID ?? null,
    viator: process.env.EXPO_PUBLIC_VIATOR_PID ?? null,
  });
  openPartner(withAid, activitySite(url), placement, tripId);
}
