// HAKO — Service Point de départ (table trip_departures)
// Pattern service : ServiceResult<T> (voir tripService.ts).

import { geocodeDestination, iataCityCode } from '@/services/placesService';
import { supabase } from '@/services/supabase';
import { serviceError, ServiceResult } from '@/services/tripService';
import { DepartureInput, DepartureMode, DepartureScope, TransportOffer, TripDeparture } from '@/types/departure';
import { TransportKind, transportLinks } from '@/utils/affiliateLinks';

interface DepartureRowDb {
  id: string; trip_id: string; user_id: string | null; place_name: string;
  lat: number | null; lng: number | null; mode: DepartureMode; booked: boolean;
}

const COLUMNS = 'id, trip_id, user_id, place_name, lat, lng, mode, booked';

function toDeparture(r: DepartureRowDb): TripDeparture {
  return { id: r.id, tripId: r.trip_id, userId: r.user_id, placeName: r.place_name, lat: r.lat, lng: r.lng, mode: r.mode, booked: r.booked };
}

/** Départs du voyage (celui du groupe et ceux de chacun). */
export async function getDepartures(tripId: string): Promise<ServiceResult<TripDeparture[]>> {
  const { data, error } = await supabase.from('trip_departures').select(COLUMNS).eq('trip_id', tripId);
  if (error) return serviceError(error.message);
  return { data: ((data ?? []) as DepartureRowDb[]).map(toDeparture), error: null };
}

/**
 * Enregistre le départ (groupe ou perso). Choisir « tout le groupe » efface
 * mon départ perso : le départ du groupe s'applique alors à moi aussi.
 */
export async function saveDeparture(userId: string, input: DepartureInput): Promise<ServiceResult<TripDeparture>> {
  const coords = await geocodeDestination(input.placeQuery);
  const row = {
    trip_id: input.tripId,
    user_id: input.scope === 'me' ? userId : null,
    place_name: input.placeName.trim(),
    lat: coords?.lat ?? null,
    lng: coords?.lng ?? null,
    mode: input.mode,
    booked: input.booked,
    updated_by: userId,
    updated_at: new Date().toISOString(),
  };

  const scoped = supabase.from('trip_departures').select('id').eq('trip_id', input.tripId);
  const { data: existing, error: findError } = input.scope === 'me'
    ? await scoped.eq('user_id', userId).maybeSingle()
    : await scoped.is('user_id', null).maybeSingle();
  if (findError) return serviceError(findError.message);

  const saved = existing
    ? await supabase.from('trip_departures').update(row).eq('id', (existing as { id: string }).id).select(COLUMNS).single()
    : await supabase.from('trip_departures').insert(row).select(COLUMNS).single();
  if (saved.error) return serviceError(saved.error.message);

  if (input.scope === 'group') {
    const { error } = await supabase.from('trip_departures').delete().eq('trip_id', input.tripId).eq('user_id', userId);
    if (error) return serviceError(error.message);
  }
  return { data: toDeparture(saved.data as DepartureRowDb), error: null };
}

/**
 * Billets à proposer quand rien n'est réservé : la recherche partenaire
 * (départ → 1re ville à la date d'arrivée, retour le dernier jour), pour
 * soi ou pour tout le groupe.
 */
export async function getTransportOffer(
  tripId: string, from: string, kind: TransportKind, scope: DepartureScope,
): Promise<ServiceResult<TransportOffer>> {
  const [trip, stops, members] = await Promise.all([
    supabase.from('trips').select('destination, start_date, end_date').eq('id', tripId).single(),
    supabase.from('trip_stops').select('place_name, position').eq('trip_id', tripId).order('position', { ascending: true }).limit(1),
    supabase.from('trip_members').select('user_id', { count: 'exact', head: true }).eq('trip_id', tripId),
  ]);
  if (trip.error) return serviceError(trip.error.message);
  const t = trip.data as { destination: string | null; start_date: string; end_date: string };
  const to = (stops.data?.[0] as { place_name: string } | undefined)?.place_name ?? t.destination ?? '';
  const passengers = scope === 'group' ? Math.max(1, members.count ?? 1) : 1;
  const [fromCode, toCode] = kind === 'flight' ? await Promise.all([iataCityCode(from), iataCityCode(to)]) : [null, null];
  return {
    data: {
      from, to, departDate: t.start_date, returnDate: t.end_date, passengers,
      links: transportLinks(kind, { fromCode, toCode, departDate: t.start_date, returnDate: t.end_date, passengers }),
    },
    error: null,
  };
}
