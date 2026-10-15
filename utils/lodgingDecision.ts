// HAKO — Choisir un logement par étape (fonctions pures)
// Pour une étape, on ne garde qu'un logement : chacun désigne SON préféré
// (« Mon choix », un seul par personne et par étape). Le logement choisi par
// une majorité des membres (ou déjà réservé) est le choix du groupe.
// Aucun import local : testable avec node --test.

export interface LodgingCandidate {
  id: string;
  stop_id: string | null;
  status: string;
  booked_at: string | null;
  created_at: string;
  wish_votes: readonly { user_id: string; vote: string }[] | null;
}

export type StopLodgingStatus = 'none' | 'debate' | 'chosen' | 'booked';

export interface StopLodging<T extends LodgingCandidate> {
  candidates: T[];              // les plus choisis d'abord
  picks: Record<string, string[]>; // logement → membres qui l'ont choisi
  myPickId: string | null;
  chosenId: string | null;
  status: StopLodgingStatus;
}

function majority(memberCount: number): number {
  return Math.floor(Math.max(1, memberCount) / 2) + 1;
}

export function stopLodging<T extends LodgingCandidate>(candidates: readonly T[], me: string, memberCount: number): StopLodging<T> {
  const picks: Record<string, string[]> = {};
  for (const c of candidates) picks[c.id] = (c.wish_votes ?? []).filter(v => v.vote === 'up').map(v => v.user_id);
  const sorted = [...candidates].sort((a, b) =>
    Number(!!b.booked_at) - Number(!!a.booked_at)
    || (picks[b.id]?.length ?? 0) - (picks[a.id]?.length ?? 0)
    || a.created_at.localeCompare(b.created_at));
  const booked = sorted.find(c => c.booked_at) ?? null;
  const chosen = booked ?? sorted.find(c => (picks[c.id]?.length ?? 0) >= majority(memberCount)) ?? null;
  const myPick = sorted.find(c => picks[c.id]?.includes(me)) ?? null;
  const status: StopLodgingStatus = booked ? 'booked' : chosen ? 'chosen' : candidates.length > 0 ? 'debate' : 'none';
  return { candidates: sorted, picks, myPickId: myPick?.id ?? null, chosenId: chosen?.id ?? null, status };
}

/**
 * Changer « Mon choix » : on retire mon vote des autres logements de l'étape
 * et on ajoute (ou retire, si c'était déjà lui) celui-ci.
 */
export function pickChanges(stopCandidateIds: readonly string[], currentPickId: string | null, targetId: string): { remove: string[]; add: string | null } {
  if (currentPickId === targetId) return { remove: [targetId], add: null };
  return { remove: stopCandidateIds.filter(id => id !== targetId && id === currentPickId), add: targetId };
}

/** Prix par personne et par nuit, à partir du prix par personne du séjour. */
export function perPersonPerNight(pricePerPerson: number | null, nights: number): number | null {
  if (pricePerPerson === null || nights <= 0) return null;
  return Math.round(pricePerPerson / nights);
}

/**
 * Prix complet du séjour pour tout le groupe. Le prix est enregistré par
 * personne (total ÷ voyageurs à l'ajout) : on le remultiplie par le nombre
 * de membres.
 */
export function stayTotal(pricePerPerson: number | null, members: number): number | null {
  if (pricePerPerson === null || members <= 0) return null;
  return Math.round(pricePerPerson * members);
}
