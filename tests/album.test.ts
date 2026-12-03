import { test } from 'node:test';
import assert from 'node:assert/strict';

import { bestOfPhotos, clockLabel, groupPhotosByDay, likersLabel, parseExifDate } from '../utils/album.ts';

const ph = (id: string, day: string | null, opts: { likes?: number; pinned?: boolean; at?: string; created?: string } = {}) => ({
  id, dayDate: day, takenAt: opts.at ?? null, createdAt: opts.created ?? '2027-07-01T10:00:00Z',
  pinned: opts.pinned ?? false, likes: Array.from({ length: opts.likes ?? 0 }, (_, i) => `u${i}`),
});

test('parseExifDate', () => {
  assert.equal(parseExifDate('2027:06:04 21:12:33'), '2027-06-04T21:12:33');
  assert.equal(parseExifDate('2027-06-04T21:12'), '2027-06-04T21:12:00');
  assert.equal(parseExifDate('0000:00:00 00:00:00'), null);
  assert.equal(parseExifDate(undefined), null);
  assert.equal(parseExifDate(42), null);
});

test('clockLabel', () => {
  assert.equal(clockLabel('2027-06-04T21:12:33'), '21 h 12');
  assert.equal(clockLabel('2027-06-04T08:05:00'), '8 h 05');
  assert.equal(clockLabel(null), null);
});

test('groupPhotosByDay : jour le plus récent d\'abord, sans date à la fin', () => {
  const g = groupPhotosByDay([
    ph('a', '2027-06-02', { at: '2027-06-02T10:00:00' }), ph('b', null), ph('c', '2027-06-04', { at: '2027-06-04T21:00:00' }),
    ph('d', '2027-06-04', { at: '2027-06-04T09:00:00' }),
  ]);
  assert.deepEqual(g.map(x => x.day), ['2027-06-04', '2027-06-02', null]);
  assert.deepEqual(g[0]!.photos.map(p => p.id), ['d', 'c']);
});

test('bestOfPhotos : épinglées, puis plus likées', () => {
  const list = [ph('a', null, { likes: 5 }), ph('b', null, { likes: 1, pinned: true }), ph('c', null, { likes: 7 }), ph('d', null)];
  assert.deepEqual(bestOfPhotos(list).map(p => p.id), ['b', 'c', 'a', 'd']);
  assert.deepEqual(bestOfPhotos(list, 2).map(p => p.id), ['b', 'c']);
});

test('likersLabel', () => {
  assert.equal(likersLabel(['Hugo', 'Sarah'], true), 'Hugo, Sarah et toi aimez');
  assert.equal(likersLabel([], true), 'Tu aimes');
  assert.equal(likersLabel(['Hugo'], false), 'Hugo aime');
  assert.equal(likersLabel(['Hugo', 'Sarah', 'Léa'], false), 'Hugo, Sarah et Léa aiment');
  assert.equal(likersLabel([], false), null);
});
