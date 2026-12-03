// HAKO — Anecdotes (fonctions pures) : tri par votes, filtres, jour du voyage
// Aucun import local : testable avec node --test (tests/anecdotes.test.ts).

export const ANECDOTE_MAX_LENGTH = 140;
/** Les N plus votées vont dans le magazine */
export const MAGAZINE_QUOTES = 4;

export interface AnecdoteLike {
  id: string;
  created_at: string;
  day_date: string | null;
  votes: readonly string[]; // membres qui ont voté
}

const DAY_MS = 86_400_000;

function utc(day: string): number {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

/** Numéro du jour dans le voyage (1 = premier jour), null avant le départ. */
export function tripDayNumber(tripStart: string, day: string): number | null {
  const n = Math.round((utc(day) - utc(tripStart)) / DAY_MS) + 1;
  return n >= 1 ? n : null;
}

/** Jour proposé par défaut : aujourd'hui pendant le voyage, sinon le premier ou le dernier jour. */
export function defaultAnecdoteDay(tripStart: string, tripEnd: string, today: string): string {
  if (today < tripStart) return tripStart.slice(0, 10);
  if (today > tripEnd) return tripEnd.slice(0, 10);
  return today;
}

/** Les plus votées d'abord ; à égalité, la plus ancienne (premier arrivé). */
export function sortByVotes<T extends AnecdoteLike>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => b.votes.length - a.votes.length || a.created_at.localeCompare(b.created_at));
}

/** Les plus récentes d'abord. */
export function sortByDate<T extends AnecdoteLike>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** Les phrases retenues pour le magazine : les plus votées, au moins un vote. */
export function magazineQuotes<T extends AnecdoteLike>(list: readonly T[], count = MAGAZINE_QUOTES): T[] {
  return sortByVotes(list.filter(a => a.votes.length > 0)).slice(0, count);
}

export type AnecdoteFilter = { kind: 'all' } | { kind: 'top' } | { kind: 'day'; day: string };

export function filterAnecdotes<T extends AnecdoteLike>(list: readonly T[], filter: AnecdoteFilter): T[] {
  if (filter.kind === 'top') return sortByVotes(list);
  if (filter.kind === 'day') return sortByDate(list.filter(a => a.day_date === filter.day));
  return sortByDate(list);
}

/** Jours qui ont au moins une anecdote, dans l'ordre du voyage (pastilles « Jour 4 »). */
export function anecdoteDays<T extends AnecdoteLike>(list: readonly T[]): string[] {
  return [...new Set(list.map(a => a.day_date).filter((d): d is string => !!d))].sort();
}

/** « Sarah · Jour 4 · Rome » */
export function anecdoteCaption(speaker: string, dayNumber: number | null, place: string | null): string {
  return [speaker, dayNumber !== null ? `Jour ${dayNumber}` : null, place].filter(Boolean).join(' · ');
}
