import { test } from 'node:test';
import assert from 'node:assert/strict';

import { assembleMagazine, tableOfContents, tripKm } from '../utils/magazine.ts';
import { escapeHtml, renderMagazineHtml } from '../utils/magazineHtml.ts';
import type { MagazineSource } from '../types/magazine.ts';

const src: MagazineSource = {
  issue: 1,
  trip: { name: 'Italie', destination: 'Italie', startDate: '2027-06-02', endDate: '2027-06-09', coverUrl: null },
  members: ['Fel', 'Max', 'Léa'],
  stops: [
    { name: 'Milan', startDate: '2027-06-02', endDate: '2027-06-03', lat: 45.46, lng: 9.19 },
    { name: 'Rome', startDate: '2027-06-03', endDate: '2027-06-09', lat: 41.9, lng: 12.5 },
  ],
  planning: [{ day: '2027-06-02', time: '08:12:00', title: 'TGV Lyon → Milan' }],
  photos: Array.from({ length: 7 }, (_, i) => ({ id: `p${i}`, url: `https://x/p${i}.jpg`, dayDate: '2027-06-0' + (i % 6 + 2), takenAt: null, pinned: false, likes: i, author: 'Léa' })),
  quotes: [{ text: 'Je connais un <raccourci>.', speaker: 'Sarah', dayNumber: 4, place: 'Rome', votes: 4 }],
  awards: [{ title: 'Le photographe', winner: 'Léa', detail: '7 photos' }],
  stats: { days: 8, places: 12, photos: 7, total: 900, perPerson: 300 },
  lodgings: [{ name: 'L’appart de Trastevere', photo: null, stopName: 'Rome', nights: 6 }],
  budget: [{ category: 'Logement', amount: 500 }, { category: 'Activités', amount: 400 }],
};

test('escapeHtml', () => {
  assert.equal(escapeHtml('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
});

test('renderMagazineHtml : une section par page, textes échappés', () => {
  const pages = assembleMagazine(src);
  const html = renderMagazineHtml(src, pages, { toc: tableOfContents(pages), km: tripKm(src.stops) }, { sceau: '<svg id="s"/>', tampon: '<svg id="t"/>' });
  assert.equal((html.match(/<section class="page/g) ?? []).length, pages.length);
  assert.ok(html.includes('Je connais un &lt;raccourci&gt;.'));
  assert.ok(!html.includes('<raccourci>'));
  // Couverture : la phrase culte la plus votée ; sans phrase culte, potes · villes · jours
  assert.ok(html.includes('« Je connais un &lt;raccourci&gt;. »'));
  const plain = { ...src, quotes: [] };
  const plainPages = assembleMagazine(plain);
  assert.ok(renderMagazineHtml(plain, plainPages, { toc: tableOfContents(plainPages), km: tripKm(src.stops) }, { sceau: '', tampon: '' }).includes('Trois potes, deux villes, huit jours.'));
  assert.ok(html.includes('N°02 : on part où ?'));
});

test('renderMagazineHtml : only ne garde que les pages demandées', () => {
  const pages = assembleMagazine(src);
  const html = renderMagazineHtml(src, pages, { toc: tableOfContents(pages), km: tripKm(src.stops) }, { sceau: '', tampon: '' }, { only: [0, 2], preview: true });
  assert.equal((html.match(/<section class="page/g) ?? []).length, 2);
});

test('renderMagazineHtml : les nouveaux modèles se mettent en page', async () => {
  const { materialize } = await import('../utils/magazine.ts');
  const placed = materialize(src, [
    { t: 'cover', style: 'typo' }, { t: 'crew' }, { t: 'map' }, { t: 'budget' }, { t: 'lodging', index: 0 },
    { t: 'text', title: 'Ce qu’on retiendra', body: 'Ligne 1\n\nLigne 2' }, { t: 'photo', layout: 'grid9' },
  ]);
  const pages = placed.map(p => p.page);
  const html = renderMagazineHtml(src, pages, { toc: [], km: 480 }, { sceau: '', tampon: '' });
  for (const text of ['Trois potes, un voyage.', 'Le trajet', 'Combien ça a coûté', 'L’appart de Trastevere', '<p>Ligne 2</p>']) {
    assert.ok(html.includes(text), text);
  }
});

test('renderMagazineHtml : PDF avec polices intégrées, sans lien externe', () => {
  const pages = assembleMagazine(src);
  const html = renderMagazineHtml(src, pages, { toc: tableOfContents(pages), km: tripKm(src.stops) }, { sceau: '', tampon: '' },
    { print: { fontCss: '@font-face{font-family:"Bricolage Grotesque";src:url(data:font/ttf;base64,AAAA)}', scale: 1 } });
  assert.ok(!html.includes('fonts.googleapis.com'));
  assert.ok(html.includes('@font-face'));
  assert.ok(html.includes('<img src="https://x/p'));
  assert.ok(html.includes('@page{size:A4;margin:0}'));
});

test('carte du trajet : un fond de carte quand les contours sont fournis, la mer et le trajet sinon', async () => {
  const { routeSvg } = await import('../utils/magazineHtml.ts');
  const { LAND, BORDERS, OUTLINE_UNIT } = await import('../utils/worldOutline.ts');
  const src = {
    issue: 1, trip: { name: 'Italie', destination: 'Italie', startDate: '2027-06-02', endDate: '2027-06-09', coverUrl: null }, members: [], planning: [], photos: [],
    quotes: [], awards: [], stats: { days: 8, places: 2, photos: 0, total: 0, perPerson: 0 }, lodgings: [], budget: [],
    stops: [
      { name: 'Milan', startDate: '2027-06-02', endDate: '2027-06-04', lat: 45.46, lng: 9.19 },
      { name: 'Rome', startDate: '2027-06-04', endDate: '2027-06-09', lat: 41.9, lng: 12.5 },
    ],
  };
  const withLand = routeSvg(src as never, 515, 590, { land: LAND, borders: BORDERS, unit: OUTLINE_UNIT });
  const bare = routeSvg(src as never, 515, 590);
  assert.ok(withLand.length > bare.length + 1000, 'les côtes sont dessinées');
  assert.match(bare, /Milan/);
  assert.match(bare, /Rome/);
  assert.equal(routeSvg({ ...src, stops: [] } as never, 515, 590), '');
});
