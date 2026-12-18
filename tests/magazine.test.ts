import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  assembleMagazine, buildChapters, dateRange, defaultSpecs, longDay, magazineTotal, materialize, parseSpecs, specsForTemplate, tableOfContents,
  templateLibrary, tripKm, guideSuggestions, starterSpecs, storyLeg, programmeSummary, magazineHighlights, PHOTO_COUNT,
} from '../utils/magazine.ts';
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
    lodgings: [],
    budget: [],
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

test('materialize : le plan retouché est respecté, couverture en premier', () => {
  const photos = Array.from({ length: 10 }, (_, i) => photo(`p${i}`, '2027-06-03', i));
  const src = source({ photos });
  const specs = defaultSpecs(src);
  const edited = [specs[0]!, { t: 'photo' as const, layout: 'grid9' as const }, ...specs.slice(1).filter(s => s.t !== 'toc')];
  const placed = materialize(src, edited);
  assert.equal(placed[0]!.page.kind, 'cover');
  assert.equal(placed[1]!.page.kind, 'photo');
  assert.ok(!placed.some(p => p.page.kind === 'toc'));
  assert.equal(placed.length % 4, 0);
  assert.equal(placed[placed.length - 1]!.page.kind, 'back');
  assert.equal(placed[placed.length - 1]!.spec, null);
});

test('templateLibrary : modèles grisés sans données', () => {
  const lib = templateLibrary(source(), []);
  const reason = (id: string) => lib.find(t => t.id === id)!.disabledReason;
  assert.equal(reason('stop'), '1 seule ville');
  assert.equal(reason('photo-grid6'), '6 photos minimum');
  assert.equal(reason('text'), null);
  assert.equal(reason('budget'), 'Aucune dépense');
  assert.equal(reason('lodging'), 'Aucun logement réservé');
});

test('specsForTemplate : une étape pas encore racontée', () => {
  const stops = [
    { name: 'Milan', startDate: '2027-06-02', endDate: '2027-06-03', lat: 45.46, lng: 9.19 },
    { name: 'Rome', startDate: '2027-06-03', endDate: '2027-06-09', lat: 41.9, lng: 12.5 },
  ];
  const src = source({ stops });
  const added = specsForTemplate(src, [{ t: 'chapter', key: 'stop:0' }], 'stop');
  assert.deepEqual(added, [{ t: 'chapter', key: 'stop:1' }, { t: 'story', key: 'stop:1' }]);
});

test('parseSpecs : refuse un plan illisible', () => {
  assert.deepEqual(parseSpecs([{ t: 'toc' }]), [{ t: 'toc' }]);
  assert.equal(parseSpecs([{ t: 'pirate' }]), null);
  assert.equal(parseSpecs('x'), null);
});

test('partir de zéro : couverture + sommaire, puis les pages conseillées dans l’ordre', () => {
  const src = source({
    photos: Array.from({ length: 10 }, (_, i) => photo(`p${i}`, '2027-06-03')),
    quotes: [{ text: 'Je connais un raccourci.', speaker: 'Max', dayNumber: 2, place: null, votes: 1 }],
    stats: { days: 8, places: 3, photos: 10, total: 0, perPerson: 0 },
  });
  const start = starterSpecs();
  assert.deepEqual(start.map(s => s.t), ['cover', 'toc']);
  assert.deepEqual(starterSpecs('typo')[0], { t: 'cover', style: 'typo' });
  assert.equal(guideSuggestions(src, start, 4).length, 4);
  const first = guideSuggestions(src, start);
  assert.equal(first.length, 3);
  assert.equal(first[0]!.id, 'photo-full');
  assert.ok(first.every(s => s.hint.length > 0));
  // Une page photo déjà là : on ne la reconseille pas ; le trombinoscope ajouté disparaît des conseils
  const next = guideSuggestions(src, [...start, { t: 'photo', layout: 'full' }, { t: 'crew' }]);
  assert.ok(!next.some(s => s.id === 'photo-full' || s.id === 'crew'));
  // Jamais de modèle grisé (pas de dépense → pas de budget)
  assert.ok(!guideSuggestions(src, [...start, { t: 'photo', layout: 'full' }, { t: 'photo', layout: 'grid6' }, { t: 'crew' }, { t: 'quotes' }, { t: 'stats' }])
    .some(s => s.id === 'budget'));
});

test('récit d’étape : trajet, nuits et légende du programme', () => {
  const src = source({
    stops: [
      { name: 'Milan', startDate: '2027-06-02', endDate: '2027-06-04', lat: 45.46, lng: 9.19 },
      { name: 'Rome', startDate: '2027-06-04', endDate: '2027-06-08', lat: 41.9, lng: 12.5 },
    ],
    planning: [{ day: '2027-06-05', time: '10:00', title: 'Colisée' }, { day: '2027-06-05', time: null, title: 'Pizza' }],
  });
  const leg = storyLeg(src, 'stop:1');
  assert.equal(leg?.title, 'Milan → Rome');
  assert.match(leg?.detail ?? '', /km · 4 nuits/);
  assert.equal(storyLeg(src, 'day:2027-06-05'), null);
  assert.equal(programmeSummary(src, ['2027-06-05']), 'Au programme : Colisée, Pizza.');
  assert.equal(programmeSummary(src, ['2027-06-02']), '');
});

test('écran Magazine : ce que HAKO a mis dedans', () => {
  const src = source({
    photos: Array.from({ length: 12 }, (_, i) => photo(`p${i}`, '2027-06-03')),
    quotes: [{ text: 'Je connais un raccourci.', speaker: 'Max', dayNumber: 2, place: null, votes: 3 }],
    stats: { days: 8, places: 3, photos: 12, total: 0, perPerson: 0 },
  });
  const pages = assembleMagazine(src);
  const list = magazineHighlights(src, pages, 12);
  assert.equal(list[0]?.label, '12 photos mises en page');
  assert.ok(list.some(h => h.key === 'quotes' && h.label === '1 phrase culte'));
  assert.ok(!list.some(h => h.key === 'budget'));
  assert.deepEqual(magazineHighlights(source(), [], 0), []);
});

test('numéro automatique complet : pages photo du chapitre, logement, bande, budget, texte de fin', () => {
  const stops = [
    { name: 'Milan', startDate: '2027-06-02', endDate: '2027-06-04', lat: 45.46, lng: 9.19 },
    { name: 'Rome', startDate: '2027-06-04', endDate: '2027-06-09', lat: 41.9, lng: 12.5 },
  ];
  const photos = [
    ...Array.from({ length: 7 }, (_, i) => photo(`m${i}`, '2027-06-02', i)),   // Milan : 4 pour le chapitre + 3 → trio
    ...Array.from({ length: 5 }, (_, i) => photo(`r${i}`, '2027-06-06', i)),   // Rome : 4 + 1 → pleine page
    ...Array.from({ length: 6 }, (_, i) => photo(`x${i}`, null, i)),           // sans date → une planche
  ];
  const src = source({
    stops, photos, members: ['Fel', 'Max', 'Léa'],
    lodgings: [{ name: 'L’appart', photo: null, stopName: 'Rome', nights: 5 }],
    stats: { days: 8, places: 4, photos: photos.length, total: 900, perPerson: 300 },
  });
  const specs = defaultSpecs(src);
  assert.deepEqual(specs.filter(s => s.t === 'photo'), [
    { t: 'photo', layout: 'trio', key: 'stop:0' }, { t: 'photo', layout: 'full', key: 'stop:1' }, { t: 'photo', layout: 'grid6' },
  ]);
  const kinds = specs.map(s => s.t);
  for (const k of ['lodging', 'crew', 'map', 'stats', 'budget', 'bestof'] as const) assert.ok(kinds.includes(k), k);
  // La page de fin ne force jamais de pages blanches en plus
  const withoutEnd = materialize(src, specs.filter(s => s.t !== 'text')).length;
  assert.equal(kinds.includes('text'), withoutEnd % 4 !== 0);
  // La page photo d'un chapitre prend les photos de ce chapitre
  const pages = materialize(src, specs).map(p => p.page);
  const milan = pages.filter(p => p.kind === 'photo')[0];
  assert.ok(milan && milan.kind === 'photo' && milan.photos.length > 0 && milan.photos.every(p => p.id.startsWith('m')));
  assert.equal(milan.kind === 'photo' ? milan.photos.length : 0, milan.kind === 'photo' ? PHOTO_COUNT[milan.layout] : -1);
  assert.equal(pages.length % 4, 0);
});
