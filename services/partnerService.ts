// HAKO — Service partenaires : ouvrir un lien affilié et le compter
// Placement = où le lien a été proposé (dashboard, planning, envie…), pour
// savoir quels emplacements servent vraiment.

import * as WebBrowser from 'expo-web-browser';

import { track } from '@/services/telemetryService';
import { lodgingSite, withLodgingAffiliate } from '@/utils/lodgingLinks';

export type PartnerPlacement = 'help_page' | 'dashboard_tile' | 'planning_day' | 'wish_tickets' | 'wish_lodging' | 'lodging_board' | 'preparation' | 'esim_reminder';

export function openPartner(url: string, partner: string, placement: PartnerPlacement, tripId?: string | null): void {
  track('partner_opened', { partner, placement }, tripId ?? null);
  void WebBrowser.openBrowserAsync(url);
}

/** Ouvre une annonce de logement avec l'identifiant affilié de Hako (Booking, Hostelworld). */
export function openLodgingListing(url: string, tripId: string, placement: PartnerPlacement = 'wish_lodging'): void {
  const withAid = withLodgingAffiliate(url, {
    bookingAid: process.env.EXPO_PUBLIC_BOOKING_AID ?? null,
    hostelworld: process.env.EXPO_PUBLIC_HOSTELWORLD_AFFILIATE ?? null,
  });
  openPartner(withAid, lodgingSite(url), placement, tripId);
}
