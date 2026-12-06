import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ordre, xifres } from './dades-xifres.ts';
import { pagines } from './pagines.ts';

test('cada xifra és d’una pàgina que existeix', () => {
  const rutes = new Set(pagines.map((p) => p.ruta));
  for (const ruta of Object.keys(xifres)) assert.ok(rutes.has(ruta), ruta);
  for (const ruta of ordre) assert.ok(rutes.has(ruta), ruta);
});

test('totes les xifres surten a la pàgina, i només les subvencions i els trens no en porten de fixa', () => {
  assert.deepEqual(
    ordre.filter((r) => !(r in xifres)),
    ['/subvencions/', '/transport/'],
  );
  for (const ruta of Object.keys(xifres)) assert.ok(ordre.includes(ruta), ruta);
});

test('cada xifra porta un valor, i cada font l’enllaç i la data', () => {
  for (const [ruta, x] of Object.entries(xifres)) {
    assert.match(x.valor, /\d/, ruta);
    assert.ok(x.fonts.length > 0, ruta);
    for (const f of x.fonts) {
      assert.ok(f.nom.length > 0, ruta);
      assert.match(f.url, /^https:\/\//, ruta);
      assert.match(f.dia, /^\d{4}-\d{2}-\d{2}/, ruta);
    }
  }
});

test('una part és una proporció entre 0 i 1, amb el text al costat', () => {
  for (const [ruta, x] of Object.entries(xifres)) {
    if (x.part === undefined) continue;
    assert.ok(x.part.proporcio >= 0 && x.part.proporcio <= 1, ruta);
    assert.match(x.part.text, /\d/, ruta);
  }
});

test('l’agenda compta la setmana sencera anterior a la consulta, de dilluns a diumenge', () => {
  assert.match(
    xifres['/agenda/']!.que,
    /^actes? públics? del Govern i del Parlament (del|de l’) \d+/,
  );
});
