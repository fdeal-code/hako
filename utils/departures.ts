// HAKO — Point de départ (fonctions pures, tests/departures.test.ts)
// Aucun import local (node --test).

import type { DepartureMode, TripDeparture } from '../types/departure';

/** Mon départ : le mien s'il existe, sinon celui du groupe. */
export function myDeparture(list: readonly TripDeparture[], userId: string): TripDeparture | null {
  return list.find(d => d.userId === userId) ?? list.find(d => d.userId === null) ?? null;
}

/** Ce que l'écran propose au départ : « juste moi » si j'ai déjà un départ perso. */
export function initialScope(list: readonly TripDeparture[], userId: string): 'group' | 'me' {
  return list.some(d => d.userId === userId) ? 'me' : 'group';
}

/** Un billet à ajouter a du sens pour ces transports (pas la voiture). */
export function canHaveTicket(mode: DepartureMode): boolean {
  return mode === 'flight' || mode === 'train' || mode === 'bus';
}
