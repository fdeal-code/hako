import { test } from 'node:test';
import assert from 'node:assert/strict';

import { bookingSummary } from '../utils/bookingImport.ts';
import { AIRLINES, flightFromEvent, flightLine, flightsForTrip, inTripWindow, tripWindow } from '../utils/calendarFlights.ts';
import type { CalendarEventLite } from '../types/bookingImport.ts';

const ev = (p: Partial<CalendarEventLite> & { title: string }): CalendarEventLite => ({
  id: p.title, location: null, notes: null, startDay: '2026-12-31', startTime: '06:00', endDay: '2026-12-31', endTime: '09:10', allDay: false, ...p,
});

test('vol ajouté depuis Apple Mail : compagnie, numéro, aéroports, horaires', () => {
  const b = flightFromEvent(ev({ title: 'Vol pour Marrakech (U2 4477)', location: 'Aéroport Lyon-Saint Exupéry (LYS)' }));
  assert.ok(b);
  assert.equal(b.kind, 'flight');
  assert.equal(b.provider, 'easyJet');
  assert.equal(b.reference, 'U2 4477');
  assert.equal(b.from_place, 'LYS');
  assert.equal(b.to_place, 'Marrakech');
  assert.equal(b.title, 'Vol LYS → Marrakech');
  assert.deepEqual([b.start_date, b.start_time, b.end_date, b.end_time], ['2026-12-31', '06:00', null, '09:10']);
});

test('autres formes de titre', () => {
  const a = flightFromEvent(ev({ title: 'easyJet EZY4480 RAK → LYS' }));
  assert.equal(a?.title, 'Vol RAK → LYS');
  assert.equal(a?.provider, 'easyJet');
  assert.equal(a?.reference, 'EZY 4480');
  const b = flightFromEvent(ev({ title: 'Flight to Lisbon', location: 'Paris Orly Airport' }));
  assert.equal(b?.to_place, 'Lisbon');
  assert.equal(b?.reference, null);
  const c = flightFromEvent(ev({ title: 'AF 1234' }));
  assert.equal(c?.provider, 'Air France');
  const d = flightFromEvent(ev({ title: 'Vol de nuit', endDay: '2027-01-01', endTime: '07:30' }));
  assert.equal(d, null);
});

test('pas un vol : réunions, cours, trains', () => {
  for (const title of ['Réunion Delta', 'TP 3 de chimie', 'TGV 6201 Lyon → Paris', 'Vol libre parapente', 'Dîner chez Léa']) {
    assert.equal(flightFromEvent(ev({ title })), null, title);
  }
});

test('vols du voyage : un jour de marge, ordre, doublons retirés', () => {
  const events = [
    ev({ id: 'ret', title: 'easyJet 4480 (RAK) → (LYS)', startDay: '2027-01-04', startTime: '20:10', endDay: '2027-01-04', endTime: '23:10' }),
    ev({ id: 'out', title: 'Vol pour Marrakech (U2 4477)', location: 'Aéroport de Lyon (LYS)' }),
    ev({ id: 'out-copy', title: 'Vol pour Marrakech (U2 4477)', location: 'Aéroport de Lyon (LYS)' }),
    ev({ id: 'far', title: 'Vol pour Rome (AZ 333)', startDay: '2027-03-01' }),
  ];
  const found = flightsForTrip(events, '2027-01-01', '2027-01-04');
  assert.deepEqual(found.map(f => f.eventId), ['out', 'ret']);
  assert.equal(found[1]!.booking.from_place, 'RAK');
  assert.equal(found[1]!.booking.to_place, 'LYS');
  assert.ok(inTripWindow('2026-12-31', '2027-01-01', '2027-01-04'));
  assert.ok(!inTripWindow('2026-12-30', '2027-01-01', '2027-01-04'));
  assert.deepEqual(tripWindow('2027-01-01', '2027-01-04'), { from: '2026-12-31', to: '2027-01-05' });
});

test('libellés et texte gardé comme document', () => {
  const b = flightFromEvent(ev({ title: 'Vol pour Marrakech (U2 4477)', location: 'Aéroport Lyon-Saint Exupéry (LYS)' }))!;
  assert.equal(flightLine(b), 'easyJet U2 4477 · LYS → Marrakech · 31/12');
  const text = bookingSummary([b], 'calendar');
  assert.match(text, /Départ : 31\/12\/2026 à 06:00 — LYS/);
  assert.match(text, /Arrivée : 31\/12\/2026 à 09:10 — Marrakech/);
  assert.match(text, /calendrier du téléphone/);
});

test('codes des compagnies : uniques', () => {
  const codes = AIRLINES.flatMap(a => a.codes);
  assert.equal(new Set(codes).size, codes.length);
});
