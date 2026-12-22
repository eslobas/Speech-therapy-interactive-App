const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rankPatients, periodStart } = require('../src/service/ranking.service');

const p = (name, completedMissions, avgScore) => ({ name, completedMissions, avgScore });

test('ordena por missões e desempata pela pontuação', () => {
  const ranked = rankPatients([p('A', 1, 99), p('B', 3, 70), p('C', 3, 90)], 'daily');
  assert.deepEqual(ranked.map((r) => [r.rank, r.name]), [[1, 'C'], [2, 'B'], [3, 'A']]);
});

test('a percentagem usa o objetivo do período e não passa de 100', () => {
  assert.equal(rankPatients([p('A', 9, 80)], 'daily')[0].completionRate, 100);
  const [weekly] = rankPatients([p('A', 9, 80)], 'weekly');
  assert.ok(Math.abs(weekly.completionRate - 42.857) < 0.01);
  assert.equal(weekly.stars, 2);
  assert.equal(rankPatients([p('A', 9, 80)], 'all')[0].completionRate, null);
});

test('a semana inclui hoje e os 6 dias anteriores', () => {
  const now = new Date(2026, 2, 3, 15, 30);
  assert.deepEqual(periodStart('daily', now), new Date(2026, 2, 3));
  assert.deepEqual(periodStart('weekly', now), new Date(2026, 1, 25));
});
