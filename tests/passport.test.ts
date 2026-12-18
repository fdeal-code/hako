import { test } from 'node:test';
import assert from 'node:assert/strict';

import { countryStamps, monthYearLabel, passportKm, passportNumber, sortPassportTrips, thousands, tripBadge } from '../utils/passport.ts';
import type { PassportTrip } from '../types/profile.ts';

const trip = (id: string, start: string, end: string, stops: [string | null, number | null, number | null][] = []): PassportTrip => ({
  id, name: id, destination: id, startDate: start, endDate: end, coverUrl: null,
  stops: stops.map(([countryCode, lat, lng], position) => ({ countryCode, lat, lng, position })),
});
const TODAY = '2026-12-18';
const italy = trip('Italie', '2025-06-02', '2025-06-09', [['IT', 45.46, 9.19], ['IT', 41.9, 12.5]]);
const iberia = trip('Ibérie', '2025-09-01', '2025-09-10', [['PT', 38.72, -9.14], ['es', 40.42, -3.7]]);
const future = trip('Maroc', '2027-01-10', '2027-01-15', [['MA', 31.63, -8.0]]);

test('tampons : un par pays, du plus récent au plus ancien, abréviation française ; voyages à venir exclus', () => {
  const stamps = countryStamps([italy, iberia, future], TODAY);
  assert.deepEqual(stamps.map(s => `${s.code} ${s.year}`), ['POR 2025', 'ESP 2025', 'ITA 2025']);
  assert.equal(countryStamps([trip('X', '2025-01-01', '2025-01-02', [['ZZ', null, null]])], TODAY)[0]!.code, 'ZZ');
});

test('kilomètres : d’étape en étape, voyages commencés seulement', () => {
  const km = passportKm([italy, future], TODAY);
  assert.ok(km > 470 && km < 490, String(km)); // Milan → Rome ≈ 477 km
  assert.equal(passportKm([future], TODAY), 0);
});

test('ordre des cartes et badges', () => {
  const ongoing = trip('Ici', '2026-12-15', '2026-12-20');
  const sorted = sortPassportTrips([italy, future, iberia, ongoing], TODAY).map(t => t.id);
  assert.deepEqual(sorted, ['Ici', 'Maroc', 'Ibérie', 'Italie']);
  assert.equal(tripBadge(future, TODAY), 'J-23');
  assert.equal(tripBadge(ongoing, TODAY), 'En cours');
  assert.equal(tripBadge(trip('D', '2026-12-19', '2026-12-22'), TODAY), 'Demain');
  assert.equal(tripBadge(italy, TODAY), null);
});

test('libellés', () => {
  assert.equal(monthYearLabel('2026-06-02'), 'Juin 2026');
  assert.equal(thousands(2140), '2\u202F140');
  assert.equal(passportNumber(42), 'N° 0042');
});
