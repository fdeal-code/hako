// HAKO — Service Magazine : le programme des journées (créneaux du planning)
// Les autres données (photos, anecdotes, trophées) viennent des services de
// l'après-voyage et des anecdotes.
// Pattern service : ServiceResult<T> (voir tripService.ts).

import { supabase } from '@/services/supabase';
import { serviceError, ServiceResult } from '@/services/tripService';

export interface MagazinePlanningRow { day: string; time: string | null; title: string }

export async function getMagazinePlanning(tripId: string): Promise<ServiceResult<MagazinePlanningRow[]>> {
  const { data, error } = await supabase.from('planning_items').select('day_date, start_time, title')
    .eq('trip_id', tripId).order('day_date', { ascending: true }).order('start_time', { ascending: true });
  if (error) return serviceError(error.message);
  return {
    data: ((data ?? []) as { day_date: string | null; start_time: string | null; title: string }[])
      .filter((r): r is { day_date: string; start_time: string | null; title: string } => !!r.day_date)
      .map(r => ({ day: r.day_date, time: r.start_time, title: r.title })),
    error: null,
  };
}
