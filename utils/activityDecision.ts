// HAKO — Comparer les activités d'une étape (fonctions pures)
// Contrairement aux logements, on peut faire plusieurs activités : chacun dit
// s'il est partant ou non pour chacune, et la majorité valide (même règle que
// les envies). Les validées d'abord, puis les plus partantes.
// Aucun import local : testable avec node --test.

export type ActivityVote = 'up' | 'down';

export interface ActivityCandidate {
  id: string;
  status: string;
  booked_at: string | null;
  created_at: string;
  wish_votes: readonly { user_id: string; vote: string }[] | null;
}

export interface ActivityBoard<T extends ActivityCandidate> {
  options: T[];
  going: Record<string, string[]>;     // activité → membres partants
  notGoing: Record<string, string[]>;  // activité → membres pas partants
  myVotes: Record<string, ActivityVote>;
  validated: number;
  toVote: number;                      // activités ouvertes où je n'ai pas encore voté
}

const isDone = (c: ActivityCandidate) => c.status === 'validated' || !!c.booked_at;

export function activityBoard<T extends ActivityCandidate>(candidates: readonly T[], me: string): ActivityBoard<T> {
  const going: Record<string, string[]> = {};
  const notGoing: Record<string, string[]> = {};
  const myVotes: Record<string, ActivityVote> = {};
  for (const c of candidates) {
    const votes = c.wish_votes ?? [];
    going[c.id] = votes.filter(v => v.vote === 'up').map(v => v.user_id);
    notGoing[c.id] = votes.filter(v => v.vote === 'down').map(v => v.user_id);
    const mine = votes.find(v => v.user_id === me)?.vote;
    if (mine === 'up' || mine === 'down') myVotes[c.id] = mine;
  }
  const options = [...candidates].sort((a, b) =>
    Number(isDone(b)) - Number(isDone(a))
    || (going[b.id]?.length ?? 0) - (going[a.id]?.length ?? 0)
    || (notGoing[a.id]?.length ?? 0) - (notGoing[b.id]?.length ?? 0)
    || a.created_at.localeCompare(b.created_at));
  return {
    options, going, notGoing, myVotes,
    validated: candidates.filter(isDone).length,
    toVote: candidates.filter(c => !isDone(c) && !myVotes[c.id]).length,
  };
}

/** Toucher « Partant » ou « Bof » : même bouton une 2e fois → on retire le vote. */
export function nextActivityVote(current: ActivityVote | null, pressed: ActivityVote): ActivityVote | null {
  return current === pressed ? null : pressed;
}
