// HAKO — Tests de la carte d'embarquement (invitation)
// Lancer : npm run test:utils

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  barcodeBars, boardingLine, budgetLabel, dateRange, dayLabel, durationLabel, placeCode, routeTo, ticketCode,
} from '../utils/boardingPass.ts';

describe('carte d’embarquement', () => {
  it('codes façon aéroport', () => {
    assert.equal(placeCode('Rome'), 'ROM');
    assert.equal(placeCode('Évora'), 'EVO');
    assert.equal(placeCode("L'Aquila"), 'LAQ');
    assert.equal(placeCode('東京'), '···');
  });

  it('dates, durée, budget', () => {
    assert.equal(dayLabel('2026-06-02'), '02 JUIN');
    assert.equal(dayLabel('2026-08-15'), '15 AOÛT');
    assert.equal(dayLabel(null), 'À définir');
    assert.equal(durationLabel('2026-06-02', '2026-06-09'), '8 jours');
    assert.equal(durationLabel('2026-06-02', '2026-06-02'), '1 jour');
    assert.equal(durationLabel('2026-03-28', '2026-04-02'), '6 jours'); // changement d'heure
    assert.equal(durationLabel(null, '2026-06-09'), 'À définir');
    assert.equal(budgetLabel(600), '≈ 600 €');
    assert.equal(budgetLabel(1200), '≈ 1\u202f200 €');
    assert.equal(budgetLabel(null), 'Libre');
  });

  it('arrivée : première étape et étapes en plus', () => {
    assert.deepEqual(routeTo({ destination: 'Italie', stops: ['Rome', 'Florence', 'Braies'] }), { code: 'ROM', label: 'Rome + 2 étapes' });
    assert.deepEqual(routeTo({ destination: 'Italie', stops: ['Rome', 'Florence'] }), { code: 'ROM', label: 'Rome + 1 étape' });
    assert.deepEqual(routeTo({ destination: 'Lisbonne, Portugal', stops: [] }), { code: 'LIS', label: 'Lisbonne' });
  });

  it('qui embarque déjà', () => {
    assert.equal(boardingLine(['Hugo', 'Léa', 'Alex'], 3), 'Hugo, Léa et Alex embarquent déjà');
    assert.equal(boardingLine(['Hugo', 'Léa', 'Alex'], 6), 'Hugo, Léa, Alex et 3 autres embarquent déjà');
    assert.equal(boardingLine(['Hugo', 'Léa', 'Alex'], 4), 'Hugo, Léa, Alex et 1 autre embarquent déjà');
    assert.equal(boardingLine(['Hugo'], 1), 'Hugo embarque déjà');
    assert.equal(boardingLine(['Hugo', 'Léa'], 2), 'Hugo et Léa embarquent déjà');
    assert.equal(boardingLine([], 0), 'Sois le premier à embarquer');
  });

  it('billet et code-barres stables', () => {
    assert.equal(ticketCode('k7xq2p9a', 'Italie'), 'HAKO-K7XQ · GROUPE ITALIE');
    assert.equal(ticketCode('k7xq2p9a', 'Lisbonne, Portugal'), 'HAKO-K7XQ · GROUPE LISBONNE');
    const bars = barcodeBars('k7xq2p9a');
    assert.equal(bars.length, 36);
    assert.ok(bars.every(w => w >= 1 && w <= 4));
    assert.deepEqual(barcodeBars('k7xq2p9a'), bars);
    assert.notDeepEqual(barcodeBars('autre-lien'), bars);
  });

  it('dates du partage', () => {
    assert.equal(dateRange('2026-06-02', '2026-06-09'), '2 → 9 juin');
    assert.equal(dateRange('2026-06-28', '2026-07-03'), '28 juin → 3 juil.');
    assert.equal(dateRange(null, null), null);
  });
});
