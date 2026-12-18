import { test } from 'node:test';
import assert from 'node:assert/strict';

import { adoptedSpec, materialize, specStyles, tableOfContents, withPhoto, withText } from '../utils/magazine.ts';
import { pageTextFields, photoSlots, renderMagazineHtml } from '../utils/magazineHtml.ts';
import type { MagazineSource, PageSpec } from '../types/magazine.ts';

const src: MagazineSource = {
  issue: 1,
  trip: { name: 'Italie', destination: 'Italie', startDate: '2027-06-02', endDate: '2027-06-09', coverUrl: null },
  members: ['Fel', 'Max'],
  stops: [],
  planning: [],
  photos: Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, url: `https://x/p${i}.jpg`, dayDate: null, takenAt: null, pinned: false, likes: 10 - i, author: null })),
  quotes: [],
  awards: [],
  stats: { days: 8, places: 3, photos: 8, total: 0, perPerson: 0 },
  lodgings: [],
  budget: [],
};
const ASSETS = { sceau: '', tampon: '' };
const specs: PageSpec[] = [{ t: 'cover', style: 'photo' }, { t: 'toc' }, { t: 'photo', layout: 'duo' }, { t: 'stats' }];

test('photo choisie : à sa place, et plus reprise par HAKO ailleurs', () => {
  const before = materialize(src, specs);
  const duo = before[2]!.page;
  const current = photoSlots(src, duo).map(s => s.photo?.id ?? null);
  const next = specs.map((s, i) => (i === 2 ? withPhoto(s, current, 1, 'p0') : s));
  const after = materialize(src, next);
  const page = after[2]!.page;
  assert.equal(page.kind, 'photo');
  if (page.kind !== 'photo') return;
  assert.deepEqual(page.photos.map(p => p.id), [current[0], 'p0']);
  // p0 était la couverture : la couverture prend une autre photo
  const cover = after[0]!.page;
  assert.ok(cover.kind === 'cover' && cover.photo?.id !== 'p0');
  const ids = after.flatMap(pl => photoSlots(src, pl.page).map(s => s.photo?.id)).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length); // aucune photo en double
});

test('texte réécrit : imprimé à la place de celui de HAKO ; vide = texte de HAKO', () => {
  const edited = specs.map((s, i) => (i === 3 ? withText(s, 'title', 'Nos chiffres fous') : s));
  const pages = materialize(src, edited).map(pl => pl.page);
  const html = renderMagazineHtml(src, pages, { toc: tableOfContents(pages), km: null }, ASSETS);
  assert.ok(html.includes('Nos chiffres fous'));
  assert.ok(!html.includes('Le voyage, version tableur.'));
  const stats = pages[3]!;
  assert.equal(pageTextFields(src, stats)[0]!.value, 'Nos chiffres fous');
  const cleared = edited.map((s, i) => (i === 3 ? withText(s, 'title', '  ') : s));
  assert.equal(cleared[3]!.edit?.title, undefined);
  const back = materialize(src, cleared).map(pl => pl.page);
  assert.equal(pageTextFields(src, back[3]!)[0]!.value, 'Le voyage, version tableur.');
});

test('couverture : titre et phrase réécrits ; texte libre modifié sur place', () => {
  const cover = withText(withText(specs[0]!, 'title', 'Roma'), 'subtitle', 'Huit jours, zéro regret.');
  const pages = materialize(src, [cover, ...specs.slice(1)]).map(pl => pl.page);
  const html = renderMagazineHtml(src, pages, { toc: [], km: null }, ASSETS);
  assert.ok(html.includes('>Roma<') && html.includes('Huit jours, zéro regret.'));
  const text = withText({ t: 'text', title: 'A', body: '' }, 'body', 'Bonjour');
  assert.deepEqual(text, { t: 'text', title: 'A', body: 'Bonjour' });
});

test('changer de modèle garde les photos choisies ; page ajoutée gardée', () => {
  const edited = withPhoto(specs[2]!, ['p3', 'p4'], 0, 'p5');
  const trio = specStyles(edited).find(o => o.label === 'Trio')!.spec;
  assert.deepEqual(trio.edit?.photos, ['p5', 'p4']);
  const placed = materialize(src, specs);
  const padding = placed.find(pl => pl.spec === null && pl.page.kind === 'photo');
  assert.ok(padding);
  const kept = adoptedSpec(padding.page);
  assert.ok(kept && kept.t === 'photo' && (kept.edit?.photos?.length ?? 0) > 0);
});

test('éditeur : éléments touchables dans la page, script seulement en mode édition', () => {
  const pages = materialize(src, specs).map(pl => pl.page);
  const meta = { toc: [], km: null };
  const edit = renderMagazineHtml(src, pages, meta, ASSETS, { only: [0], preview: true, edit: { selected: null } });
  assert.ok(edit.includes('data-edit="photo:0"') && edit.includes('data-edit="text:title"') && edit.includes('ReactNativeWebView'));
  const plain = renderMagazineHtml(src, pages, meta, ASSETS, { preview: true });
  assert.ok(!plain.includes('ReactNativeWebView'));
});

test('grilles photo : rangées bornées (une photo haute ne pousse pas la dernière rangée hors de la page)', () => {
  const pages = materialize(src, [{ t: 'cover', style: 'grid' }, { t: 'photo', layout: 'grid6' }]).map(pl => pl.page);
  const html = renderMagazineHtml(src, pages, { toc: [], km: null }, ASSETS);
  assert.ok(html.includes('.g6{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(3,minmax(0,1fr))}'));
  assert.ok(html.includes('.g9{grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(3,minmax(0,1fr))}'));
  assert.ok(!/grid-template-rows:repeat\(3,1fr\)/.test(html));
});
