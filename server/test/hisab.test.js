// Unit tests for the family hisab calculation (no database needed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeHisab } from '../src/utils/hisab.js';

const N = 'નારણભાઈ';
const P = 'વલ્લભભાઈ';
const J = 'જયદીપ';
const PEOPLE = [N, P, J];
const due = (from, to, amount) => ({ kind: 'due', from, to, amount });
const paid = (from, to, amount) => ({ kind: 'payment', from, to, amount });
const sorted = (list) => [...list].sort((a, b) => (a.from + a.to).localeCompare(b.from + b.to));

test('the family example: loop of 200 is cancelled', () => {
  // N takes 300 from J, J takes 400 from P, P takes 200 from N.
  const { settlements, balances } = computeHisab(PEOPLE, [due(N, J, 300), due(J, P, 400), due(P, N, 200)]);
  assert.deepEqual(sorted(settlements), sorted([
    { from: N, to: J, amount: 100 }, // N takes 100 from J
    { from: J, to: P, amount: 200 }, // J takes 200 from P
  ]));
  assert.deepEqual(balances, [
    { person: N, amount: 100 },
    { person: P, amount: -200 },
    { person: J, amount: 100 },
  ]);
});

test('same pair in both directions is netted', () => {
  const { settlements } = computeHisab(PEOPLE, [due(N, J, 300), due(J, N, 120)]);
  assert.deepEqual(settlements, [{ from: N, to: J, amount: 180 }]);
});

test('payments reduce what is owed and can settle fully', () => {
  const entries = [due(N, J, 300), paid(N, J, 100)];
  assert.deepEqual(computeHisab(PEOPLE, entries).settlements, [{ from: N, to: J, amount: 200 }]);
  const settled = computeHisab(PEOPLE, [...entries, paid(N, J, 200)]);
  assert.deepEqual(settled.settlements, []);
  assert.ok(settled.balances.every((b) => b.amount === 0));
});

test('over-payment flips the direction', () => {
  const { settlements } = computeHisab(PEOPLE, [due(N, J, 100), paid(N, J, 150)]);
  assert.deepEqual(settlements, [{ from: J, to: N, amount: 50 }]);
});

test('decimals are kept to paise and nothing is empty', () => {
  const { settlements } = computeHisab(PEOPLE, [due(P, J, 10.1), due(P, J, 20.2), paid(P, J, 30.3)]);
  assert.deepEqual(settlements, []);
  assert.deepEqual(computeHisab(PEOPLE, []).settlements, []);
});
