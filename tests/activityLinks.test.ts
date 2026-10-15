import { test } from 'node:test';
import assert from 'node:assert/strict';

import { activityNameFromUrl, activitySite, isActivityLink, withActivityAffiliate, withActivityDates } from '../utils/activityLinks.ts';

test('activitySite : reconnaît les plateformes', () => {
  assert.equal(activitySite('https://www.getyourguide.fr/lisbonne-l42/sintra-t25017/'), 'getyourguide');
  assert.equal(activitySite('https://www.getyourguide.com/s/?q=Lisbon'), 'getyourguide');
  assert.equal(activitySite('https://www.viator.com/tours/Lisbon/Sintra-Day-Trip/d538-5466SINTRA'), 'viator');
  assert.equal(activitySite('https://www.civitatis.com/fr/lisbonne/excursion-sintra/'), 'civitatis');
  assert.equal(activitySite('https://www.tiqets.com/fr/billets-oceanario-p974052/'), 'tiqets');
  assert.equal(activitySite('https://www.klook.com/fr/activity/1234-sintra-tour/'), 'klook');
  assert.equal(activitySite('https://www.airbnb.fr/experiences/12345'), 'airbnb');
  assert.equal(activitySite('https://www.airbnb.fr/rooms/12345'), 'other');
  assert.equal(activitySite('pas un lien'), 'other');
});

test('isActivityLink : plateformes connues seulement', () => {
  assert.equal(isActivityLink('https://www.musement.com/fr/lisbonne/'), true);
  assert.equal(isActivityLink('https://www.booking.com/hotel/pt/x.html'), false);
  assert.equal(isActivityLink('https://vm.tiktok.com/abc'), false);
});

test('activityNameFromUrl : devine le nom', () => {
  assert.equal(activityNameFromUrl('https://www.getyourguide.com/lisbon-l42/lisbon-sintra-cascais-full-day-tour-t25017/'), 'Lisbon sintra cascais full day tour');
  assert.equal(activityNameFromUrl('https://www.viator.com/tours/Lisbon/Sintra-and-Cascais-Day-Trip/d538-5466SINTRA'), 'Sintra and Cascais Day Trip');
  assert.equal(activityNameFromUrl('https://www.civitatis.com/fr/lisbonne/excursion-sintra-cascais/'), 'Excursion sintra cascais');
  assert.equal(activityNameFromUrl('https://www.tiqets.com/fr/attractions-lisbonne-c71/billets-oceanario-p974052/'), 'Billets oceanario');
  assert.equal(activityNameFromUrl('https://www.klook.com/fr/activity/1234-sintra-tour/'), 'Sintra tour');
  assert.equal(activityNameFromUrl('https://www.getyourguide.com/s/?q=Lisbon'), null);
});

test('withActivityDates : dates sur GetYourGuide uniquement', () => {
  const gyg = new URL(withActivityDates('https://www.getyourguide.com/lisbon-l42/sintra-t25017/', { from: '2026-05-12', to: '2026-05-15' }));
  assert.equal(gyg.searchParams.get('date_from'), '2026-05-12');
  assert.equal(gyg.searchParams.get('date_to'), '2026-05-15');
  const viator = 'https://www.viator.com/tours/Lisbon/X/d538-1';
  assert.equal(withActivityDates(viator, { from: '2026-05-12', to: '2026-05-15' }), viator);
});

test('withActivityAffiliate : identifiant du bon partenaire', () => {
  const ids = { getyourguide: 'GYG1', viator: 'V1' };
  assert.equal(new URL(withActivityAffiliate('https://www.getyourguide.com/x-t1/', ids)).searchParams.get('partner_id'), 'GYG1');
  assert.equal(new URL(withActivityAffiliate('https://www.viator.com/tours/a/b/c', ids)).searchParams.get('pid'), 'V1');
  assert.equal(withActivityAffiliate('https://www.civitatis.com/fr/x/', ids), 'https://www.civitatis.com/fr/x/');
  assert.equal(withActivityAffiliate('https://www.getyourguide.com/x-t1/', {}), 'https://www.getyourguide.com/x-t1/');
});
