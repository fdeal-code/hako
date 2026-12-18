// HAKO — Service Carte : billets de transport et lieux géolocalisés du groupe,
// dont les logements réservés (envies réservées + documents « Logement » :
// leur position est retrouvée une fois par l'adresse, puis gardée dans le document).
// Pattern service : ServiceResult<T> (voir tripService.ts).

import { supabase } from '@/services/supabase';
import { geocodeDestination } from '@/services/placesService';
import { serviceError, ServiceResult } from '@/services/tripService';
import { LodgingDetails } from '@/types/documents';
import { MapPlace, MapTicket } from '@/types/tripMap';
import { lodgingQuery, mergeLodgings, stopIdForDay } from '@/utils/tripMap';

interface WishRowDb {
  id: string;
  title: string;
  category: string | null;
  status: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  stop_id: string | null;
  image_url: string | null;
  booked_at: string | null;
}

interface PlannedRowDb { wish_id: string; day_date: string; start_time: string | null }
interface DocRowDb { id: string; title: string; category: string; event_date: string | null; details: LodgingDetails | null }
interface StopRowDb { id: string; place_name: string; country_code: string | null; start_date: string; end_date: string }

const TRAVEL = ['flight', 'transport'];
// Position déjà cherchée pendant cette session (null = introuvable)
const located = new Map<string, { lat: number; lng: number } | null>();

/** Position d'un logement réservé : gardée dans le document, sinon retrouvée par l'adresse (et gardée). */
async function locateLodging(doc: DocRowDb, stops: readonly StopRowDb[]): Promise<{ lat: number; lng: number } | null> {
  const d = doc.details;
  if (typeof d?.lat === 'number' && typeof d.lng === 'number') return { lat: d.lat, lng: d.lng };
  if (located.has(doc.id)) return located.get(doc.id) ?? null;
  const stop = stops.find(st => st.id === stopIdForDay(stops, doc.event_date?.slice(0, 10) ?? null)) ?? null;
  const query = lodgingQuery(doc.title, d?.address, stop?.place_name ?? null);
  const found = query ? await geocodeDestination(query, stop?.country_code) : null;
  const coords = found ? { lat: found.lat, lng: found.lng } : null;
  located.set(doc.id, coords);
  // Gardée pour la prochaine fois (et pour tout le groupe) ; sans droit d'écriture, tant pis
  if (coords) void supabase.from('documents').update({ details: { ...(d ?? {}), ...coords } }).eq('id', doc.id).then(() => undefined);
  return coords;
}

export async function getTripMap(tripId: string): Promise<ServiceResult<{ tickets: MapTicket[]; places: MapPlace[] }>> {
  const [docs, wishes, planned, stopRows] = await Promise.all([
    supabase.from('documents').select('id, title, category, event_date, details')
      .eq('trip_id', tripId).in('category', [...TRAVEL, 'hotel']),
    supabase.from('wishes')
      .select('id, title, category, status, address, latitude, longitude, stop_id, image_url, booked_at')
      .eq('trip_id', tripId).in('status', ['validated', 'pending', 'debate']).neq('type', 'orga'),
    supabase.from('planning_items').select('wish_id, day_date, start_time')
      .eq('trip_id', tripId).not('wish_id', 'is', null)
      .order('day_date', { ascending: true }).order('start_time', { ascending: true }),
    supabase.from('trip_stops').select('id, place_name, country_code, start_date, end_date').eq('trip_id', tripId),
  ]);
  const failed = [docs, wishes, planned, stopRows].find(r => r.error);
  if (failed?.error) return serviceError(failed.error.message);

  const firstSlot = new Map<string, PlannedRowDb>();
  for (const p of (planned.data ?? []) as PlannedRowDb[]) if (!firstSlot.has(p.wish_id)) firstSlot.set(p.wish_id, p);

  const places: MapPlace[] = ((wishes.data ?? []) as WishRowDb[])
    .filter((w): w is WishRowDb & { latitude: number; longitude: number } => w.latitude !== null && w.longitude !== null)
    .map(w => {
      const slot = firstSlot.get(w.id);
      return {
        id: w.id, title: w.title, category: w.category, status: w.status, address: w.address,
        latitude: w.latitude, longitude: w.longitude, stopId: w.stop_id, imageUrl: w.image_url,
        booked: w.booked_at !== null || w.category === 'hotel',
        lodging: w.category === 'hotel' && w.booked_at !== null,
        documentId: null,
        plannedDay: slot?.day_date ?? null, plannedTime: slot?.start_time?.slice(0, 5) ?? null,
      };
    });

  const allDocs = (docs.data ?? []) as DocRowDb[];
  const stops = (stopRows.data ?? []) as StopRowDb[];
  const hotelDocs = allDocs.filter(d => d.category === 'hotel');
  const coords = await Promise.all(hotelDocs.map(d => locateLodging(d, stops)));
  const fromDocs: MapPlace[] = hotelDocs.flatMap((d, i) => {
    const c = coords[i];
    if (!c) return [];
    const day = d.event_date?.slice(0, 10) ?? null;
    return [{
      id: `doc-${d.id}`, title: d.title, category: 'hotel', status: 'validated', address: d.details?.address ?? null,
      latitude: c.lat, longitude: c.lng, stopId: stopIdForDay(stops, day), imageUrl: null,
      booked: true, lodging: true, documentId: d.id, plannedDay: day, plannedTime: null,
    }];
  });

  return {
    data: { tickets: allDocs.filter(d => TRAVEL.includes(d.category)) as MapTicket[], places: mergeLodgings(places, fromDocs) },
    error: null,
  };
}
