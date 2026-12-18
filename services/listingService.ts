// HAKO — Service Annonces (logements, activités) : lecture du lien ou d'une capture
// (fonction serveur parse-listing). Rien n'est écrit en base.
// Pattern service : ServiceResult<T> (voir tripService.ts).

import { FunctionsHttpError } from '@supabase/supabase-js';
import { File } from 'expo-file-system';

import { supabase } from '@/services/supabase';
import { serviceError, ServiceResult } from '@/services/tripService';
import { findLodgingByName } from '@/services/wishService';
import { FoundPlace } from '@/types/wishDraft';
import {
  cityFromAddress, isShortLodgingLink, LodgingSite, lodgingNameFromShareText, lodgingNameFromUrl, lodgingSite,
} from '@/utils/lodgingLinks';

const FN_PARSE_LISTING = 'parse-listing';

export interface ListingPreview {
  name: string | null;
  photos: string[];
  address: string | null;
  rating: number | null;
  priceTotal: number | null;
  /** Prix par personne lu sur une capture d'activité */
  pricePerPerson?: number | null;
  currency: string | null;
}

export interface ListingRead {
  /** La plateforme bloque la lecture automatique (ex. Booking) */
  blocked: boolean;
  /** Site non pris en charge (pas une plateforme de logement connue) */
  unsupported: boolean;
  listing: ListingPreview | null;
  /** Adresse après redirections (lien court Booking / Airbnb), même si la page est bloquée */
  finalUrl: string | null;
}

async function functionError(error: unknown): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = (await error.context.json()) as { message?: string; error?: string };
      return body.message ?? body.error ?? error.message;
    } catch { return error.message; }
  }
  return error instanceof Error ? error.message : 'Lecture impossible.';
}

interface ListingResponse { blocked?: boolean; unsupported?: boolean; listing?: ListingPreview | null; final_url?: string | null }

/** Lit une annonce. tripId null : partage reçu avant le choix du voyage (il suffit d'être connecté). */
export async function readListingUrl(tripId: string | null, url: string): Promise<ServiceResult<ListingRead>> {
  const body = tripId ? { trip_id: tripId, url } : { url };
  const { data, error } = await supabase.functions.invoke<ListingResponse>(FN_PARSE_LISTING, { body });
  if (error) return serviceError(await functionError(error));
  return {
    data: { blocked: !!data?.blocked, unsupported: !!data?.unsupported, listing: data?.listing ?? null, finalUrl: data?.final_url ?? null },
    error: null,
  };
}

/** Logement partagé depuis Booking / Airbnb / Hostelworld, tel qu'on le montre avant le choix du voyage. */
export interface SharedLodging {
  site: LodgingSite;
  /** Lien à proposer : l'annonce complète quand le lien court a pu être suivi */
  link: string;
  name: string | null;
  city: string | null;
  photo: string | null;
  place: FoundPlace | null;
}

/**
 * Lit le lien partagé (redirections suivies) puis retrouve le logement sur
 * Google, sans se limiter à une ville. Nom cherché dans l'ordre : annonce →
 * adresse de l'annonce → texte partagé → titre du partage.
 */
export async function resolveSharedLodging(url: string, text: string | null, title: string | null): Promise<SharedLodging> {
  const { data } = await readListingUrl(null, url);
  const finalUrl = data?.finalUrl ?? url;
  const listing = data?.listing ?? null;
  const name = listing?.name
    ?? lodgingNameFromUrl(finalUrl)
    ?? lodgingNameFromUrl(url)
    ?? lodgingNameFromShareText(text, url)
    ?? lodgingNameFromShareText(title, url);
  const found = name ? await findLodgingByName(name, '', null) : null;
  const usable = lodgingSite(finalUrl) !== 'other' && !isShortLodgingLink(finalUrl);
  return {
    site: lodgingSite(usable ? finalUrl : url),
    link: usable ? finalUrl : url,
    name: name ?? found?.place.name ?? null,
    city: cityFromAddress(found?.place.address ?? listing?.address),
    photo: found?.photos[0] ?? found?.place.photoUrl ?? listing?.photos[0] ?? null,
    place: found?.place ?? null,
  };
}

export async function readListingScreenshot(
  tripId: string, uri: string, mimeType: string, nights: number, kind: 'lodging' | 'activity' = 'lodging',
): Promise<ServiceResult<ListingPreview | null>> {
  let base64: string;
  try { base64 = await new File(uri).base64(); } catch { return serviceError('Impossible de lire cette image.'); }
  const { data, error } = await supabase.functions.invoke<ListingRead>(FN_PARSE_LISTING, {
    body: { trip_id: tripId, image: { base64, media_type: mimeType }, nights, kind },
  });
  if (error) return serviceError(await functionError(error));
  return { data: data?.listing ?? null, error: null };
}
