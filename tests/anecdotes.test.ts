import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  anecdoteCaption, anecdoteDays, defaultAnecdoteDay, filterAnecdotes, magazineQuotes, sortByVotes, tripDayNumber,
} from '../utils/anecdotes.ts';

const a = (id: string, votes: number, created: string, day: string | null = null) => ({
  id, created_at: created, day_date: day, votes: Array.from({ length: votes }, (_, i) => `u${i}`),
});

test('tripDayNumber : jour 1 = départ', () => {
  assert.equal(tripDayNumber('2027-06-02', '2027-06-02'), 1);
  assert.equal(tripDayNumber('2027-06-02', '2027-06-05'), 4);
  assert.equal(tripDayNumber('2027-06-02', '2027-06-01'), null);
  assert.equal(tripDayNumber('2027-03-30', '2027-04-01'), 3); // changement d'heure
});

test('defaultAnecdoteDay : aujourd\'hui pendant le voyage, sinon les bornes', () => {
  assert.equal(defaultAnecdoteDay('2027-06-02', '2027-06-09', '2027-06-05'), '2027-06-05');
  assert.equal(defaultAnecdoteDay('2027-06-02', '2027-06-09', '2027-05-01'), '2027-06-02');
  assert.equal(defaultAnecdoteDay('2027-06-02', '2027-06-09', '2027-07-01'), '2027-06-09');
});

test('sortByVotes : plus votées, puis plus anciennes', () => {
  const list = [a('x', 1, '2027-06-03'), a('y', 3, '2027-06-04'), a('z', 3, '2027-06-02')];
  assert.deepEqual(sortByVotes(list).map(e => e.id), ['z', 'y', 'x']);
});

test('magazineQuotes : 4 max, au moins un vote', () => {
  const list = [a('a', 0, '1'), a('b', 2, '2'), a('c', 5, '3'), a('d', 1, '4'), a('e', 1, '5'), a('f', 3, '6')];
  assert.deepEqual(magazineQuotes(list).map(e => e.id), ['c', 'f', 'b', 'd']);
  assert.deepEqual(magazineQuotes([a('a', 0, '1')]), []);
});

test('filterAnecdotes et anecdoteDays', () => {
  const list = [a('a', 0, '2027-06-02T10', '2027-06-02'), a('b', 2, '2027-06-05T10', '2027-06-05'), a('c', 1, '2027-06-05T12', '2027-06-05')];
  assert.deepEqual(filterAnecdotes(list, { kind: 'all' }).map(e => e.id), ['c', 'b', 'a']);
  assert.deepEqual(filterAnecdotes(list, { kind: 'top' }).map(e => e.id), ['b', 'c', 'a']);
  assert.deepEqual(filterAnecdotes(list, { kind: 'day', day: '2027-06-05' }).map(e => e.id), ['c', 'b']);
  assert.deepEqual(anecdoteDays(list), ['2027-06-02', '2027-06-05']);
});

test('anecdoteCaption', () => {
  assert.equal(anecdoteCaption('Sarah', 4, 'Rome'), 'Sarah · Jour 4 · Rome');
  assert.equal(anecdoteCaption('Hugo', null, null), 'Hugo');
});
