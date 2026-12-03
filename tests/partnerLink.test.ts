import { test } from 'node:test';
import assert from 'node:assert/strict';

import { isConvertible, partnerUrlFrom, requestBody, subId } from '../supabase/functions/partner-link/convert.ts';

test('isConvertible : liens http(s) complets seulement', () => {
  assert.equal(isConvertible('https://www.booking.com/hotel/fr/x.html'), true);
  assert.equal(isConvertible('javascript:alert(1)'), false);
  assert.equal(isConvertible('booking.com'), false);
  assert.equal(isConvertible(42), false);
  assert.equal(isConvertible('https://x.com/' + 'a'.repeat(2100)), false);
});

test('subId : emplacement nettoyé', () => {
  assert.equal(subId('lodging_board'), 'hako_lodging_board');
  assert.equal(subId('Wish Tickets!'), 'hako_wishtickets');
  assert.equal(subId(undefined), 'hako');
});

test('requestBody : format de l’API Travelpayouts', () => {
  assert.deepEqual(requestBody('https://booking.com/x', 'help_page', '339296', '197987'), {
    trs: 197987, marker: 339296, shorten: false, links: [{ url: 'https://booking.com/x', sub_id: 'hako_help_page' }],
  });
});

test('partnerUrlFrom : succès, marque non souscrite, erreur', () => {
  assert.deepEqual(partnerUrlFrom({ result: { links: [{ code: 'success', partner_url: 'https://yesim.tp.st/kn3' }] }, code: 'success' }), { url: 'https://yesim.tp.st/kn3', reason: null });
  assert.deepEqual(partnerUrlFrom({ result: { links: [{ code: 'failed', message: 'trs is not subscribed for brand', partner_url: '' }] } }), { url: null, reason: 'trs is not subscribed for brand' });
  assert.deepEqual(partnerUrlFrom({ code: 'incorrect_request_body', error: 'invalid traffic source', status: 400 }), { url: null, reason: 'invalid traffic source' });
  assert.deepEqual(partnerUrlFrom(null), { url: null, reason: 'unknown' });
});
