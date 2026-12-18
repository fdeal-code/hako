import { test } from 'node:test';
import assert from 'node:assert/strict';

import { canHaveTicket, initialScope, myDeparture } from '../utils/departures.ts';
import { legModeFor } from '../utils/tripMap.ts';
import type { TripDeparture } from '../types/departure.ts';

const dep = (userId: string | null, placeName: string): TripDeparture => ({
  id: placeName, tripId: 't', userId, placeName, lat: null, lng: null, mode: 'flight', booked: false,
});

test('mon départ : le mien, sinon celui du groupe', () => {
  const list = [dep(null, 'Lyon'), dep('a', 'Paris')];
  assert.equal(myDeparture(list, 'a')?.placeName, 'Paris');
  assert.equal(myDeparture(list, 'b')?.placeName, 'Lyon');
  assert.equal(myDeparture([], 'b'), null);
  assert.equal(initialScope(list, 'a'), 'me');
  assert.equal(initialScope(list, 'b'), 'group');
});

test('billet et transport sur la carte', () => {
  assert.ok(canHaveTicket('flight') && canHaveTicket('train') && canHaveTicket('bus'));
  assert.ok(!canHaveTicket('car') && !canHaveTicket('undecided'));
  assert.equal(legModeFor('train', 2000), 'train');
  assert.equal(legModeFor('undecided', 300), 'car');
  assert.equal(legModeFor('undecided', 1500), 'flight');
  assert.equal(legModeFor('undecided', null), 'flight');
});

test('carte : aller et retour depuis le point de départ', async () => {
  const { buildLegs } = await import('../utils/tripMap.ts');
  const stops = [
    { id: 'r', place_name: 'Rome', lat: 41.9, lng: 12.5, start_date: '2027-05-01', end_date: '2027-05-04' },
    { id: 'n', place_name: 'Naples', lat: 40.85, lng: 14.27, start_date: '2027-05-04', end_date: '2027-05-07' },
  ];
  const train = { id: 't1', title: 'Train Lyon → Rome', category: 'transport', event_date: '2027-05-01', details: {} } as const;
  const legs = buildLegs(stops, [train], { placeName: 'Lyon', lat: 45.76, lng: 4.84, mode: 'undecided' });
  assert.deepEqual(legs.map(l => [l.fromLabel, l.toLabel, l.mode, l.ticket?.id ?? null]), [
    ['Lyon', 'Rome', 'train', 't1'],
    ['Rome', 'Naples', 'car', null],
    ['Naples', 'Lyon', 'train', null], // le retour reprend le transport de l'aller
  ]);
  assert.deepEqual(legs[0]?.fromPoint, { latitude: 45.76, longitude: 4.84 });
  assert.deepEqual(legs[2]?.toPoint, { latitude: 45.76, longitude: 4.84 });
  // Sans point de départ : rien n'est inventé
  assert.equal(buildLegs(stops, [], null).length, 1);
});

test('billets proposés : recherche Aviasales déjà remplie, Omio en plus', async () => {
  const { aviasalesUrl, transportLinks } = await import('../utils/affiliateLinks.ts');
  const s = { fromCode: 'LYS', toCode: 'ROM', departDate: '2027-05-01', returnDate: '2027-05-07', passengers: 2 };
  assert.equal(aviasalesUrl(s), 'https://www.aviasales.com/search/LYS0105ROM07052');
  assert.equal(aviasalesUrl({ ...s, returnDate: null, passengers: 0 }), 'https://www.aviasales.com/search/LYS0105ROM1');
  assert.equal(aviasalesUrl({ ...s, passengers: 40 })?.endsWith('9'), true);
  assert.equal(aviasalesUrl({ ...s, fromCode: null }), null);
  assert.equal(aviasalesUrl({ ...s, toCode: 'LYS' }), null);   // même ville
  assert.equal(aviasalesUrl({ ...s, toCode: 'rom' }), null);   // code invalide
  assert.deepEqual(transportLinks('flight', s).map(l => l.id), ['aviasales', 'omio']);
  assert.deepEqual(transportLinks('flight', { ...s, toCode: null }).map(l => l.id), ['omio']);
  assert.deepEqual(transportLinks('train', s).map(l => l.id), ['omio']);
});
