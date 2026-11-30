import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alcaldia, escala, grupsDelPle, majoria, seients, tram, trams } from './municipis-vista.ts';

// Persones i municipis sintètics, amb la forma de dades/ajuntaments.json i eleccions-municipals.json.
const persona = (carrec: string | null, partit: string | null = 'A') => ({ nom: 'X', carrec, partit });
const municipi = (regidors: number[], habitants: number | null) => ({
  candidatures: regidors.map((r, i) => ({ sigles: `C${i}`, vots: 1, percentatge: 1, regidors: r })),
  valors: { f171: habitants } as never,
});

test("l'alcaldia és el càrrec que comença per «alcald», escrit com sigui", () => {
  for (const carrec of ['Alcalde President', 'Alcaldessa', 'ALCALDE', 'Alcalde i regidor de Salut']) {
    assert.equal(alcaldia([persona('Regidor'), persona(carrec)])?.carrec, carrec);
  }
});

test("un tinent d'alcalde no té l'alcaldia", () => {
  assert.equal(alcaldia([persona("1r Tinent d'Alcalde"), persona('Regidora'), persona(null)]), null);
});

test("dues alcaldies al mateix ple aturen la construcció", () => {
  assert.throws(() => alcaldia([persona('Alcalde'), persona('Alcaldessa')]), /2 persones/);
});

test('els grups van de més a menys regidors, i els empats per ordre alfabètic', () => {
  const ple = ['C', null, 'Ò', 'B', 'C', 'B', 'A'].map((p) => persona('Regidor', p));
  assert.deepEqual(grupsDelPle(ple), [
    { partit: 'B', regidors: 2 },
    { partit: 'C', regidors: 2 },
    { partit: 'A', regidors: 1 },
    { partit: 'Ò', regidors: 1 },
    { partit: null, regidors: 1 },
  ]);
});

test("el grup de l'alcaldia no passa davant d'un altre amb els mateixos regidors", () => {
  const ple = [persona('Alcalde', 'Z'), persona('Regidor', 'A'), persona('Regidor', 'Z'), persona('Regidor', 'A')];
  assert.deepEqual(
    grupsDelPle(ple).map((g) => g.partit),
    ['A', 'Z'],
  );
});

test('la majoria és més de la meitat del ple', () => {
  assert.equal(majoria(41), 21);
  assert.equal(majoria(4), 3);
  assert.equal(majoria(1), 1);
});

test('hi ha un seient per regidor, d’esquerra a dreta i sense que se solapin', () => {
  for (const n of [1, 3, 5, 7, 13, 25, 41]) {
    const { seients: s, radi } = seients(n);
    assert.equal(s.length, n);
    for (let i = 1; i < n; i++) assert.ok(Math.atan2(s[i]!.y, s[i]!.x) <= Math.atan2(s[i - 1]!.y, s[i - 1]!.x) + 1e-9);
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++)
        assert.ok(Math.hypot(s[i]!.x - s[j]!.x, s[i]!.y - s[j]!.y) >= 2 * radi, `${n} seients se solapen`);
  }
  assert.throws(() => seients(0));
});

test("l'escala compta els municipis per regidors i dona els habitants del del mig", () => {
  const e = escala([municipi([3, 2], 200), municipi([5], 100), municipi([4, 3], 900), municipi([1, 4], null)]);
  assert.deepEqual(e, [
    { regidors: 5, municipis: 3, mediana: 150, senseHabitants: 1 },
    { regidors: 7, municipis: 1, mediana: 900, senseHabitants: 0 },
  ]);
});

test('els noms dels trams del mapa surten dels regidors que hi ha', () => {
  const e = [1, 3, 5, 7, 9, 11, 13, 17, 21, 25, 41].map((regidors) => ({
    regidors,
    municipis: 1,
    mediana: 1,
    senseHabitants: 0,
  }));
  assert.deepEqual(
    trams(e).map((t) => t.nom),
    ["D'1 a 5", 'De 7 a 9', "D'11 a 13", 'De 17 a 21', 'De 25 a 41'],
  );
  assert.equal(tram(5), 0);
  assert.equal(tram(7), 1);
  assert.throws(() => trams(e.filter((x) => x.regidors !== 7 && x.regidors !== 9)), /tram 1/);
});
