import assert from 'node:assert/strict';
import { test } from 'node:test';
import { quanEsVanConsultar } from './consulta.ts';
import { dia } from './institucions.ts';

test('si totes les fonts es van llegir el mateix dia, la frase en diu un', () => {
  assert.equal(
    quanEsVanConsultar(['2026-12-02', '2026-12-02']),
    `Dades llegides de les fonts oficials el ${dia('2026-12-02')}.`,
  );
});

test('si una font no va respondre, la frase diu el dia més antic i el més nou', () => {
  assert.equal(
    quanEsVanConsultar(['2026-12-02', '2026-11-28', '2026-12-01']),
    `Dades llegides de les fonts oficials entre el ${dia('2026-11-28')} i el ${dia('2026-12-02')}.`,
  );
});

test('sense cap data, és un error', () => {
  assert.throws(() => quanEsVanConsultar([]));
});
