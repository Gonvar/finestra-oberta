import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ambArticle,
  companys,
  delPresident,
  elPresident,
  esLaSeccio,
  forquilla,
  inicials,
  organigrama,
  perPressupost,
  percentatgeFi,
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

test('els departaments van de més a menys pressupost, una fila per departament', () => {
  const persones = [
    { nom: 'A', departament: 'Departament de Cultura' },
    { nom: 'B', departament: 'Departament de Salut' },
    { nom: 'C', departament: 'Departament de Salut' },
    { nom: 'D', departament: 'Departament d’Esports' },
    { nom: 'E', departament: 'Departament de Justícia' },
  ];
  const files = perPressupost(persones, [
    seccio('CU', 'Cultura', 50),
    seccio('SA', 'Salut', 200),
    seccio('JU', 'Justícia', 50),
  ]);
  assert.deepEqual(
    files.map((f) => [f.persona.nom, f.partDelMaxim]),
    // Cultura i Justícia empaten i queden en l'ordre de la font; Esports no té secció i va al final.
    [
      ['B', 1],
      ['A', 0.25],
      ['E', 0.25],
      ['D', 0],
    ],
  );
  assert.equal(files.at(-1)!.pressupost, undefined);
});

test('una part petita no s’arrodoneix a zero', () => {
  assert.equal(percentatgeFi(0.0016), '0,2\u00a0%');
  assert.equal(percentatgeFi(0.26), '26\u00a0%');
  assert.equal(percentatgeFi(0.0004), 'menys del 0,1\u00a0%');
});

test('l’article del percentatge segueix com es llegeix el número', () => {
  assert.equal(ambArticle('80 %'), 'el 80 %');
  assert.equal(ambArticle('10 %'), 'el 10 %');
  assert.equal(ambArticle('1 %'), "l'1 %");
  assert.equal(ambArticle('11 %'), "l'11 %");
  assert.equal(ambArticle('1,6 %'), "l'1,6 %");
  assert.equal(ambArticle('111 %'), 'el 111 %');
  assert.equal(ambArticle('menys del 0,1 %'), 'menys del 0,1 %');
});

test('amb les dades publicades, el gràfic té tots els departaments i la suma no passa del total', () => {
  assert.equal(organigrama.perPressupost.length, organigrama.departaments);
  assert.ok(organigrama.pressupost.departaments <= organigrama.pressupost.total);
});
