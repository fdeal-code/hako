// HAKO — Règle de validation des envies (fonction pure)
// Spec docs/FEATURES.md → « Envies, votes… » :
//  - Validée  : la majorité des membres est partante
//  - Écartée  : la majorité des membres n'est pas partante (status 'archived')
//  - En débat : des votes, mais pas encore de majorité
//  - À voter  : aucun vote
// Avant : un seul « pour » sans « contre » suffisait à valider.

export type WishVoteValue = 'up' | 'down';
export type ComputedWishStatus = 'pending' | 'debate' | 'validated' | 'archived';

/** Nombre de voix nécessaires pour une majorité (4 membres → 3, 3 → 2, 1 → 1). */
export function majorityThreshold(memberCount: number): number {
  return Math.floor(Math.max(1, memberCount) / 2) + 1;
}

export function computeWishStatus(
  votes: readonly { vote: WishVoteValue }[],
  memberCount: number,
): ComputedWishStatus {
  const ups = votes.filter(v => v.vote === 'up').length;
  const downs = votes.filter(v => v.vote === 'down').length;
  const threshold = majorityThreshold(memberCount);
  if (ups >= threshold) return 'validated';
  if (downs >= threshold) return 'archived';
  if (ups === 0 && downs === 0) return 'pending';
  return 'debate';
}

/**
 * Ce qui attend le vote de `userId` :
 *  - chaque envie encore ouverte (À voter, En débat) où il n'a pas voté ;
 *  - pour les logements (un seul par étape), chaque étape sans logement
 *    choisi ni réservé où il n'a pas encore désigné son préféré.
 */
export function countUnvoted(
  wishes: readonly {
    status: string;
    wish_votes: readonly { user_id: string }[] | null;
    category?: string | null;
    stop_id?: string | null;
    booked_at?: string | null;
  }[],
  userId: string,
): number {
  const voted = (w: { wish_votes: readonly { user_id: string }[] | null }) => (w.wish_votes ?? []).some(v => v.user_id === userId);
  const open = (w: { status: string }) => w.status === 'pending' || w.status === 'debate';

  const others = wishes.filter(w => w.category !== 'hotel' && open(w) && !voted(w)).length;

  const byStop = new Map<string, typeof wishes[number][]>();
  for (const w of wishes) {
    if (w.category !== 'hotel' || w.status === 'archived') continue;
    const key = w.stop_id ?? 'none';
    byStop.set(key, [...(byStop.get(key) ?? []), w]);
  }
  let stops = 0;
  for (const list of byStop.values()) {
    const decided = list.some(w => w.status === 'validated' || !!w.booked_at);
    if (!decided && !list.some(voted)) stops += 1;
  }
  return others + stops;
}
