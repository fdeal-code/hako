import { test } from 'node:test';
import assert from 'node:assert/strict';

import { assembleMagazine, buildChapters, dateRange, longDay, magazineTotal, tableOfContents, tripKm } from '../utils/magazine.ts';
import type { MagazineSource } from '../types/magazine.ts';

const photo = (id: string, day: string | null, likes = 0, pinned = false) => ({ id, url: `https://x/${id}.jpg`, dayDate: day, takenAt: null, pinned, likes, author: 'Léa' });

function source(over: Partial<MagazineSource> = {}): MagazineSource {
  return {
    issue: 1,
    trip: { name: 'Italie', destination: 'Italie', startDate: '2027-06-02', endDate: '2027-06-09', coverUrl: null },
    members: ['Fel', 'Max'],
    stops: [],
    planning: [],
    photos: [],
    quotes: [],
    awards: [],
    stats: { days: 8, places: 0, photos: 0, total: 0, perPerson: 0 },
    ...over,
  };
}

test('dates en français', () => {
  assert.equal(longDay('2027-06-02'), 'Mercredi 2 juin');
  assert.equal(dateRange('2027-06-02', '2027-06-09'), '02 → 09 juin 2027');
  assert.equal(dateRange('2027-05-30', '2027-06-02'), '30 mai → 02 juin 2027');
});

test('magazine minimal : 8 pages, couverture d\'abord, quatrième en dernier', () => {
  const pages = assembleMagazine(source());
  assert.equal(pages.length, 8);
  assert.equal(pages[0]!.kind, 'cover');
  assert.equal(pages[1]!.kind, 'toc');
  assert.equal(pages[pages.length - 1]!.kind, 'back');
  assert.ok(!pages.some(p => p.kind === 'quotes' || p.kind === 'awards' || p.kind === 'bestof'));
});

test('toujours un multiple de 4 pages', () => {
  for (let n = 0; n < 40; n += 3) {
    const photos = Array.from({ length: n }, (_, i) => photo(`p${i}`, '2027-06-0' + ((i % 7) + 2), i % 5));
    const pages = assembleMagazine(source({ photos, quotes: n > 6 ? [{ text: 'Je connais un raccourci.', speaker: 'Sarah', dayNumber: 4, place: 'Rome', votes: 3 }] : [] }));
    assert.equal(pages.length % 4, 0, `photos=${n} → ${pages.length} pages`);
    assert.equal(pages[pages.length - 1]!.kind, 'back');
  }
});

test('road trip : un chapitre par étape', () => {
  const stops = [
    { name: 'Milan', startDate: '2027-06-02', endDate: '2027-06-03', lat: 45.46, lng: 9.19 },
    { name: 'Florence', startDate: '2027-06-03', endDate: '2027-06-05', lat: 43.77, lng: 11.25 },
    { name: 'Rome', startDate: '2027-06-05', endDate: '2027-06-09', lat: 41.9, lng: 12.5 },
  ];
  const ch = buildChapters(source({ stops }));
  assert.deepEqual(ch.map(c => c.title), ['Milan.', 'Florence.', 'Rome.']);
  assert.equal(ch[1]!.subtitle, 'Milan → Florence · 2 nuits');
  const km = tripKm(stops);
  assert.ok(km !== null && km > 400 && km < 600);
});

test('séjour sur place : les journées les plus riches (3 max)', () => {
  const photos = [photo('a', '2027-06-04'), photo('b', '2027-06-04'), photo('c', '2027-06-06'), photo('d', '2027-06-03'), photo('e', '2027-06-08')];
  const planning = [{ day: '2027-06-08', time: '10:00', title: 'Kayak' }];
  const ch = buildChapters(source({ photos, planning, stops: [{ name: 'Rome', startDate: '2027-06-02', endDate: '2027-06-09', lat: null, lng: null }] }));
  assert.equal(ch.length, 3);
  // 08 : 1 photo + 1 créneau (3 pts), 04 : 2 photos, puis 03 et 06 à égalité → le plus tôt
  assert.deepEqual(ch.map(c => c.firstDay), ['2027-06-03', '2027-06-04', '2027-06-08']);
});

test('pages Groupe et Données seulement si les données existent', () => {
  const photos = Array.from({ length: 8 }, (_, i) => photo(`p${i}`, '2027-06-03', i));
  const pages = assembleMagazine(source({
    photos,
    quotes: [{ text: 'Un dernier gelato et on rentre.', speaker: 'Hugo', dayNumber: 2, place: 'Rome', votes: 3 }],
    awards: [{ title: 'Le photographe', winner: 'Léa', detail: '52 photos' }],
  }));
  const kinds = pages.map(p => p.kind);
  assert.ok(kinds.includes('quotes'));
  assert.ok(kinds.includes('awards'));
  assert.ok(kinds.includes('bestof'));
  const toc = tableOfContents(pages);
  assert.ok(toc.some(t => t.title === 'Phrases cultes'));
});

test('magazineTotal : −10 % dès 4 exemplaires', () => {
  assert.deepEqual(magazineTotal(15, 3), { subtotal: 45, discount: 0, total: 45 });
  assert.deepEqual(magazineTotal(15, 4), { subtotal: 60, discount: 6, total: 54 });
  assert.deepEqual(magazineTotal(15, 0), { subtotal: 0, discount: 0, total: 0 });
});
