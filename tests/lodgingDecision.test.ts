import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { perPersonPerNight, pickChanges, stayTotal, stopLodging } from '../utils/lodgingDecision.ts';

const c = (id: string, ups: string[], extra: Partial<{ booked_at: string | null; created_at: string }> = {}) => ({
  id, stop_id: 'kyoto', status: 'pending', booked_at: null, created_at: `2026-10-0${id.length}`,
  wish_votes: ups.map(u => ({ user_id: u, vote: 'up' })), ...extra,
});

describe('stopLodging', () => {
  test('aucune option', () => {
    assert.equal(stopLodging([], 'me', 4).status, 'none');
  });
  test('en débat : trié par choix, mon choix repéré', () => {
    const s = stopLodging([c('a', ['x']), c('bb', ['me', 'y'])], 'me', 4);
    assert.equal(s.status, 'debate');
    assert.deepEqual(s.candidates.map(x => x.id), ['bb', 'a']);
    assert.equal(s.myPickId, 'bb');
    assert.equal(s.chosenId, null);
  });
  test('majorité (3 sur 4) → choisi', () => {
    const s = stopLodging([c('a', ['x', 'y', 'me']), c('bb', ['z'])], 'me', 4);
    assert.equal(s.status, 'chosen');
    assert.equal(s.chosenId, 'a');
  });
  test('réservé l’emporte', () => {
    const s = stopLodging([c('a', ['x', 'y', 'z']), c('bb', [], { booked_at: '2026-10-10' })], 'me', 4);
    assert.equal(s.status, 'booked');
    assert.equal(s.chosenId, 'bb');
    assert.equal(s.candidates[0]?.id, 'bb');
  });
});

describe('pickChanges', () => {
  test('changer de choix', () => {
    assert.deepEqual(pickChanges(['a', 'b', 'c'], 'a', 'b'), { remove: ['a'], add: 'b' });
  });
  test('premier choix', () => {
    assert.deepEqual(pickChanges(['a', 'b'], null, 'b'), { remove: [], add: 'b' });
  });
  test('retirer son choix', () => {
    assert.deepEqual(pickChanges(['a', 'b'], 'b', 'b'), { remove: ['b'], add: null });
  });
});

describe('perPersonPerNight', () => {
  test('calcul et cas vides', () => {
    assert.equal(perPersonPerNight(300, 3), 100);
    assert.equal(perPersonPerNight(null, 3), null);
    assert.equal(perPersonPerNight(300, 0), null);
  });
});

test('stayTotal : prix complet pour le groupe', () => {
  assert.equal(stayTotal(310, 4), 1240);
  assert.equal(stayTotal(33.34, 3), 100);
  assert.equal(stayTotal(null, 4), null);
  assert.equal(stayTotal(100, 0), null);
});
