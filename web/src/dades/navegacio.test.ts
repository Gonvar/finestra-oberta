import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { enllacActual, grups } from './navegacio.ts';

// Les pàgines .astro sense paràmetres, com a rutes: «agenda.astro» → «/agenda/».
function rutesEstatiques(): string[] {
  const dir = new URL('../pages/', import.meta.url);
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.astro') && !f.includes('['))
    .map((f) => `/${f.replace(/\.astro$/, '').replace(/(^|\/)index$/, '')}/`.replace(/\/+/g, '/'))
    .filter((ruta) => ruta !== '/');
}

test('cada pàgina del web és a la navegació, no només al peu', () => {
  const hrefs = new Set(grups.flatMap((g) => g.enllacos.map((e) => e.href)));
  const rutes = rutesEstatiques();
  assert.ok(rutes.length > 10);
  assert.deepEqual(
    rutes.filter((r) => !hrefs.has(r)),
    [],
  );
});

test('enllacActual: marca la secció de la pàgina, i la més concreta si n’hi ha dues', () => {
  assert.equal(enllacActual('/parlament/'), '/parlament/');
  assert.equal(enllacActual('/parlament/decisions/'), '/parlament/decisions/');
  assert.equal(enllacActual('/parlament/una-diputada/'), '/parlament/');
  assert.equal(enllacActual('/municipis/girona/'), '/municipis/');
  assert.equal(enllacActual('/'), undefined);
});
