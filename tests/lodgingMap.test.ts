import { test } from 'node:test';
import assert from 'node:assert/strict';

import { lodgingQuery, mergeLodgings, stopIdForDay } from '../utils/tripMap.ts';
import { ticketDetailsFor } from '../utils/bookingImport.ts';
import type { MapPlace } from '../types/tripMap.ts';

const place = (p: Partial<MapPlace> & { id: string; title: string }): MapPlace => ({
  category: 'hotel', status: 'validated', address: null, latitude: 41.15, longitude: -8.61, stopId: 's1', imageUrl: null,
  booked: true, lodging: true, documentId: null, plannedDay: null, plannedTime: null, ...p,
});

test('adresse cherchée pour situer le logement', () => {
  assert.equal(lodgingQuery('Casa Azul', 'Rua das Flores 12', 'Porto'), 'Rua das Flores 12, Porto');
  assert.equal(lodgingQuery('Casa Azul', 'Rua das Flores 12, Porto', 'Porto'), 'Rua das Flores 12, Porto');
  assert.equal(lodgingQuery('Hôtel Casa Azul', null, 'Porto'), 'Casa Azul, Porto');
  assert.equal(lodgingQuery('Logement · Porto', null, 'Porto'), null);
  assert.equal(lodgingQuery('Logement', null, 'Porto'), null);
});

test('étape du jour du check-in', () => {
  const stops = [{ id: 'a', start_date: '2027-01-01', end_date: '2027-01-03' }, { id: 'b', start_date: '2027-01-03', end_date: '2027-01-06' }];
  assert.equal(stopIdForDay(stops, '2027-01-02'), 'a');
  assert.equal(stopIdForDay(stops, '2027-01-03'), 'b');
  assert.equal(stopIdForDay(stops, '2027-02-01'), null);
  assert.equal(stopIdForDay(stops, null), null);
});

test('un logement des documents déjà présent dans les envies n’est pas doublé', () => {
  const wish = place({ id: 'w1', title: 'Casa Azul' });
  const sameSpot = place({ id: 'doc-1', title: 'Réservation Booking', latitude: 41.1505, longitude: -8.6105, documentId: '1' });
  const sameName = place({ id: 'doc-2', title: 'casa azul', latitude: 41.2, longitude: -8.7, documentId: '2' });
  const other = place({ id: 'doc-3', title: 'Hostel Lisboa', latitude: 38.71, longitude: -9.14, stopId: 's2', documentId: '3' });
  assert.deepEqual(mergeLodgings([wish], [sameSpot, sameName, other]).map(p => p.id), ['w1', 'doc-3']);
});

test('l’adresse du logement est gardée dans le document', () => {
  const details = ticketDetailsFor({
    kind: 'hotel', title: 'Casa Azul', provider: null, reference: 'H42', start_date: '2027-01-01', start_time: null, end_date: null,
    end_time: null, from_place: null, to_place: null, travelers: [], total_price: null, currency: null, address: 'Rua das Flores 12',
  });
  assert.equal(details.address, 'Rua das Flores 12');
});
