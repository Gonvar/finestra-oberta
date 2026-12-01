import { test } from 'node:test';
import assert from 'node:assert/strict';
import { perAssumpte, recompteEnText } from './votacions-vista.ts';

const nombre = (n: number) => String(n);

test('el recompte en text només diu el que diu el Diari', () => {
  assert.equal(
    recompteEnText({ a_favor: 70, en_contra: 0, abstencions: 1 }, nombre),
    '70 a favor · 0 en contra · 1 abstenció',
  );
  assert.equal(
    recompteEnText({ a_favor: 74, en_contra: 35, abstencions: null }, nombre),
    '74 a favor · 35 en contra',
  );
  assert.equal(recompteEnText({ a_favor: null, en_contra: null, abstencions: null }, nombre), null);
});

test('les votacions seguides del mateix expedient van juntes, i un tros separat és un altre grup', () => {
  const grups = perAssumpte([
    { expedient: 'a' },
    { expedient: 'a' },
    { expedient: 'b' },
    { expedient: 'a' },
  ]);
  assert.deepEqual(
    grups.map((g) => [g.expedient, g.votacions.length]),
    [
      ['a', 2],
      ['b', 1],
      ['a', 1],
    ],
  );
});
