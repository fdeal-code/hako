import { test } from 'node:test';
import assert from 'node:assert/strict';

import { bookingSummary, dayInputValue, defaultTitle, parseDayInput, parseTimeInput } from '../utils/bookingImport.ts';

test('dates écrites à la française', () => {
  assert.equal(parseDayInput('31/12', 2026), '2026-12-31');
  assert.equal(parseDayInput('4/1/2027', 2026), '2027-01-04');
  assert.equal(parseDayInput('04.01.27', 2026), '2027-01-04');
  assert.equal(parseDayInput('2026-12-31', 2020), '2026-12-31');
  assert.equal(parseDayInput('31/02', 2026), null);
  assert.equal(parseDayInput('demain', 2026), null);
  assert.equal(dayInputValue('2026-12-31'), '31/12/2026');
  assert.equal(dayInputValue(null), '');
});

test('heures écrites comme on veut', () => {
  assert.equal(parseTimeInput('6h'), '06:00');
  assert.equal(parseTimeInput('06h05'), '06:05');
  assert.equal(parseTimeInput('18:30'), '18:30');
  assert.equal(parseTimeInput('18.30'), '18:30');
  assert.equal(parseTimeInput('0605'), '06:05');
  assert.equal(parseTimeInput('25h'), null);
  assert.equal(parseTimeInput('midi'), null);
});

test('titre par défaut et texte gardé comme document', () => {
  assert.equal(defaultTitle({ kind: 'flight', from_place: 'Paris', to_place: 'Lisbonne' }), 'Vol Paris → Lisbonne');
  assert.equal(defaultTitle({ kind: 'hotel', from_place: null, to_place: null, city: 'Porto' }), 'Logement · Porto');
  assert.equal(defaultTitle({ kind: 'train', from_place: null, to_place: null }), 'Train');
  const text = bookingSummary([{
    kind: 'hotel', title: 'Casa Azul', provider: null, reference: 'H42', start_date: '2027-01-01', start_time: null,
    end_date: '2027-01-04', end_time: null, from_place: null, to_place: null, travelers: [], total_price: 320, currency: 'EUR',
  }], 'manual');
  assert.match(text, /Arrivée : 01\/01\/2027/);
  assert.match(text, /Départ : 04\/01\/2027/);
  assert.match(text, /Montant : 320 EUR/);
  assert.match(text, /Saisi à la main/);
});

test('modifier une dépense : son jour reste proposé, montant à la française', async () => {
  const { amountInput, withExpenseDay } = await import('../utils/expenseForm.ts');
  assert.deepEqual(withExpenseDay(['2027-05-03', '2027-05-02'], '2027-05-02'), ['2027-05-03', '2027-05-02']);
  assert.deepEqual(withExpenseDay(['2027-05-03', '2027-05-02'], '2027-04-20'), ['2027-05-03', '2027-05-02', '2027-04-20']);
  assert.deepEqual(withExpenseDay(['2027-05-03'], '2027-05-09'), ['2027-05-09', '2027-05-03']);
  assert.deepEqual(withExpenseDay(['2027-05-03'], null), ['2027-05-03']);
  assert.equal(amountInput(12.5), '12,5');
  assert.equal(amountInput(42), '42');
  assert.equal(amountInput(19.999), '20');
});
