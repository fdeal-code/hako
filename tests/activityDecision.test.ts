import { test } from 'node:test';
import assert from 'node:assert/strict';

import { activityBoard, nextActivityVote } from '../utils/activityDecision.ts';

const opt = (id: string, status: string, votes: [string, string][], created = '2026-01-01', booked: string | null = null) => ({
  id, status, booked_at: booked, created_at: created, wish_votes: votes.map(([user_id, vote]) => ({ user_id, vote })),
});

test('activityBoard : validées d’abord, puis les plus partantes', () => {
  const b = activityBoard([
    opt('a', 'debate', [['u1', 'up']]),
    opt('b', 'validated', [['u1', 'up'], ['u2', 'up'], ['u3', 'up']]),
    opt('c', 'debate', [['u1', 'up'], ['u2', 'up']]),
    opt('d', 'pending', []),
  ], 'me');
  assert.deepEqual(b.options.map(o => o.id), ['b', 'c', 'a', 'd']);
  assert.equal(b.validated, 1);
  assert.equal(b.toVote, 3);
});

test('activityBoard : mes votes et les compteurs', () => {
  const b = activityBoard([
    opt('a', 'debate', [['me', 'up'], ['u2', 'down']]),
    opt('b', 'debate', [['me', 'down']]),
    opt('c', 'pending', [], '2026-01-02', '2026-03-01'),
  ], 'me');
  assert.deepEqual(b.myVotes, { a: 'up', b: 'down' });
  assert.deepEqual(b.going.a, ['me']);
  assert.deepEqual(b.notGoing.a, ['u2']);
  assert.equal(b.options[0]!.id, 'c'); // réservée = faite
  assert.equal(b.toVote, 0);
});

test('nextActivityVote : bascule et retrait', () => {
  assert.equal(nextActivityVote(null, 'up'), 'up');
  assert.equal(nextActivityVote('up', 'up'), null);
  assert.equal(nextActivityVote('up', 'down'), 'down');
});
