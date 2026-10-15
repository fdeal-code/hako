import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { countUnvoted } from '../utils/wishVotes.ts';

describe('countUnvoted', () => {
  const wishes = [
    { status: 'pending', wish_votes: [] },
    { status: 'debate', wish_votes: [{ user_id: 'me' }, { user_id: 'ami' }] },
    { status: 'debate', wish_votes: [{ user_id: 'ami' }] },
    { status: 'validated', wish_votes: [] },
    { status: 'archived', wish_votes: null },
  ];
  test('seulement les envies ouvertes où je n’ai pas voté', () => {
    assert.equal(countUnvoted(wishes, 'me'), 2);
    assert.equal(countUnvoted(wishes, 'ami'), 1);
  });
  test('tout voté → 0', () => {
    assert.equal(countUnvoted([{ status: 'pending', wish_votes: [{ user_id: 'me' }] }], 'me'), 0);
  });
});

describe('countUnvoted : logements', () => {
  const hotel = (stop: string, voters: string[], status = 'pending', booked: string | null = null) =>
    ({ status, category: 'hotel', stop_id: stop, booked_at: booked, wish_votes: voters.map(user_id => ({ user_id })) });
  test('une étape compte une fois, tant que je n’ai pas choisi', () => {
    assert.equal(countUnvoted([hotel('kyoto', []), hotel('kyoto', ['ami'])], 'me'), 1);
    assert.equal(countUnvoted([hotel('kyoto', ['me']), hotel('kyoto', [])], 'me'), 0);
  });
  test('étape déjà choisie ou réservée : rien à voter', () => {
    assert.equal(countUnvoted([hotel('kyoto', [], 'validated'), hotel('kyoto', [])], 'me'), 0);
    assert.equal(countUnvoted([hotel('osaka', [], 'pending', '2026-10-10')], 'me'), 0);
  });
  test('logements et envies s’additionnent', () => {
    assert.equal(countUnvoted([hotel('kyoto', []), { status: 'pending', wish_votes: [] }], 'me'), 2);
  });
});
