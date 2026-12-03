// HAKO — Album (fonctions pures) : date de prise de vue, jours, best-of, likes
// Aucun import local : testable avec node --test (tests/album.test.ts).

export interface AlbumPhotoLike {
  id: string;
  dayDate: string | null;
  takenAt: string | null;  // "YYYY-MM-DDTHH:MM:SS", heure locale de la photo
  createdAt: string;
  pinned: boolean;
  likes: readonly string[];
}

/** « 2027:06:04 21:12:33 » (EXIF) → « 2027-06-04T21:12:33 ». null si illisible. */
export function parseExifDate(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const m = /^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(raw.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m;
  if (Number(mo) < 1 || Number(mo) > 12 || Number(d) < 1 || Number(d) > 31) return null;
  return `${y}-${mo}-${d}T${h}:${mi}:${s ?? '00'}`;
}

/** « 21:12 » → « 21 h 12 » */
export function clockLabel(takenAt: string | null): string | null {
  const m = takenAt ? /T(\d{2}):(\d{2})/.exec(takenAt) : null;
  return m ? `${Number(m[1])} h ${m[2]}` : null;
}

export interface PhotoDayGroup<T> { day: string | null; photos: T[] }

/** Photos regroupées par jour, le plus récent d'abord ; les photos sans date à la fin. */
export function groupPhotosByDay<T extends AlbumPhotoLike>(photos: readonly T[]): PhotoDayGroup<T>[] {
  const map = new Map<string | null, T[]>();
  for (const p of photos) map.set(p.dayDate, [...(map.get(p.dayDate) ?? []), p]);
  const byTime = (a: T, b: T) => (a.takenAt ?? a.createdAt).localeCompare(b.takenAt ?? b.createdAt);
  return [...map.entries()]
    .sort(([a], [b]) => (a === null ? 1 : b === null ? -1 : b.localeCompare(a)))
    .map(([day, list]) => ({ day, photos: [...list].sort(byTime) }));
}

/** Best-of : les épinglées d'abord, puis les plus likées (à égalité, les plus anciennes). */
export function bestOfPhotos<T extends AlbumPhotoLike>(photos: readonly T[], count?: number): T[] {
  const sorted = [...photos].sort((a, b) =>
    Number(b.pinned) - Number(a.pinned)
    || b.likes.length - a.likes.length
    || a.createdAt.localeCompare(b.createdAt));
  return count === undefined ? sorted : sorted.slice(0, count);
}

/** « Hugo, Sarah et toi aimez » · « Tu aimes » · « Hugo aime » · null si personne. */
export function likersLabel(names: readonly string[], meIncluded: boolean): string | null {
  const others = [...names];
  if (others.length === 0) return meIncluded ? 'Tu aimes' : null;
  if (meIncluded) return `${others.join(', ')} et toi aimez`;
  if (others.length === 1) return `${others[0]} aime`;
  return `${others.slice(0, -1).join(', ')} et ${others[others.length - 1]} aiment`;
}
