import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  companys,
  delPresident,
  elPresident,
  esLaSeccio,
  forquilla,
  inicials,
  organigrama,
  pressupostDe,
  veins,
} from './govern-organigrama.ts';
import { govern } from './institucions.ts';

const seccio = (seccio_codi: string, seccio: string, definitiu = 100, gastat = 25) => ({
  seccio_codi,
  seccio,
  pressupost_definitiu: definitiu,
  obligacions_reconegudes: gastat,
});

test('troba la secció encara que la font n’escurci el nom', () => {
  assert.ok(
    esLaSeccio(
      'Agricultura, Ramad., Pesca i Alim.',
      "Departament d'Agricultura, Ramaderia, Pesca i Alimentació",
    ),
  );
  assert.ok(esLaSeccio('Presidència', 'Departament de la Presidència'));
});

test('no confon departaments que comparteixen el començament', () => {
  assert.ok(!esLaSeccio('Salut', 'Departament de Salut Pública'));
  assert.ok(!esLaSeccio('Salut Mental', 'Departament de Salut'));
  assert.ok(!esLaSeccio('Ramad.', 'Departament de Pesca'));
});

test('el pressupost d’un departament és el de la seva secció', () => {
  const p = pressupostDe('Departament de Salut', [
    seccio('DT', 'Deute'),
    seccio('SA', 'Salut', 200, 50),
  ]);
  assert.deepEqual(p, { codi: 'SA', definitiu: 200, gastat: 50, partGastada: 0.25 });
});

test('un departament sense secció no té pressupost, i amb dues atura el build', () => {
  assert.equal(pressupostDe('Departament d’Esports', [seccio('SA', 'Salut')]), undefined);
  assert.throws(() =>
    pressupostDe('Departament de Salut', [seccio('SA', 'Salut'), seccio('S2', 'Salut')]),
  );
});

test('amb pressupost zero no es diu quina part se n’ha gastat', () => {
  const p = pressupostDe('Departament de Salut', [seccio('SA', 'Salut', 0, 0)]);
  assert.equal(p!.partGastada, undefined);
});

test('la forquilla de sous diu el més baix i el més alt', () => {
  assert.deepEqual(forquilla([{ retribucio_anual: 3 }, { retribucio_anual: 1 }]), {
    min: 1,
    max: 3,
  });
  assert.throws(() => forquilla([]));
});

test('els companys són qui porta el mateix departament, sense la persona mateixa', () => {
  const a = { nom: 'A', departament: 'X' };
  const b = { nom: 'B', departament: 'X' };
  const c = { nom: 'C', departament: 'Y' };
  assert.deepEqual(companys(a, [a, b, c]), [b]);
});

test('el primer no té anterior i l’últim no té següent', () => {
  assert.deepEqual(veins([1, 2, 3], 0), { anterior: undefined, seguent: 2 });
  assert.deepEqual(veins([1, 2, 3], 2), { anterior: 2, seguent: undefined });
});

test('les inicials surten del nom i del primer cognom', () => {
  assert.equal(inicials('Salvador Illa Roca'), 'SI');
  assert.equal(inicials('Òscar Ordeig i Molist'), 'ÒO');
});

test('l’article del càrrec segueix el que diu la font', () => {
  assert.equal(elPresident('President de la Generalitat'), 'el president');
  assert.equal(elPresident('Presidenta de la Generalitat'), 'la presidenta');
  assert.equal(delPresident('President de la Generalitat'), 'del president');
  assert.equal(delPresident('Presidenta de la Generalitat'), 'de la presidenta');
});

test('amb les dades publicades, cada departament té la seva secció del pressupost', () => {
  assert.equal(organigrama.consellers.length, govern.consellers.length);
  for (const c of organigrama.consellers) assert.ok(c.pressupost, c.membre.departament);
});
