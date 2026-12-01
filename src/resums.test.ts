// Sessions sintètiques, amb la forma d'activitat.json. Els títols són inventats.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  construirResums,
  empremta,
  entrada,
  INSTRUCCIONS,
  MODEL,
  motiuPerNoPublicar,
  type Escrit,
  type Sessio,
} from './resums.ts';

const sessio = (numero: number, acord = "S'aprova la Moció."): Sessio => ({
  numero,
  caracter: 'ordinària',
  data: '2026-11-04',
  url: `https://www.parlament.cat/acords?p_sessio=${numero}`,
  punts: [
    { ordre: 1, titol: 'Moció subsegüent a la interpel·lació al Govern sobre els trens', acord },
    { ordre: 2, titol: 'Preguntes al Govern', acord: '' },
  ],
});

const escrit = (s: Sessio, text = 'El Ple va aprovar una moció sobre els trens.'): Escrit => ({
  sessio: s.numero,
  data: s.data,
  generat: '2026-12-01',
  empremta: empremta(s),
  text,
});

test("l'entrada només porta la sessió i els punts, amb l'acord tal com és", () => {
  assert.equal(
    entrada(sessio(7)),
    "Sessió 7 del Ple del Parlament de Catalunya, ordinària, del 04/11/2026.\n\nPunts de l'ordre del dia:\n" +
      "1. Moció subsegüent a la interpel·lació al Govern sobre els trens\n   Acord: S'aprova la Moció.\n" +
      '2. Preguntes al Govern\n   Acord: (sense acord)\n',
  );
});

test("l'empremta canvia si canvien els punts de la sessió", () => {
  assert.notEqual(empremta(sessio(7)), empremta(sessio(7, 'Es rebutja la Moció.')));
  assert.equal(empremta(sessio(7)), empremta(sessio(7)));
});

test('el resum escrit per a una sessió es publica amb el model, la font i les instruccions', () => {
  const s = sessio(7);
  const { resums, sense_resum, model, instruccions } = construirResums([s], {
    resums: [escrit(s)],
  });
  assert.deepEqual(sense_resum, []);
  assert.deepEqual(resums, [{ ...escrit(s), font: s.url, model: MODEL }]);
  assert.equal(model, MODEL);
  assert.equal(instruccions, INSTRUCCIONS);
});

test('una sessió sense resum escrit surt a sense_resum i no atura les altres', () => {
  const [a, b] = [sessio(2), sessio(1)];
  const { resums, sense_resum } = construirResums([a!, b!], { resums: [escrit(b!)] });
  assert.deepEqual(
    resums.map((r) => r.sessio),
    [1],
  );
  assert.deepEqual(sense_resum, [
    { sessio: 2, empremta: empremta(a!), motiu: 'Encara no té resum.' },
  ]);
});

test("un resum d'uns punts que han canviat no es publica", () => {
  const vella = sessio(7);
  const nova = sessio(7, 'Es rebutja la Moció.');
  const { resums, sense_resum } = construirResums([nova], { resums: [escrit(vella)] });
  assert.deepEqual(resums, []);
  assert.match(sense_resum[0]!.motiu, /ja no són els d’ara/);
});

test('no es publica un resum que no passa les normes', () => {
  const s = sessio(7);
  const casos: [string, RegExp][] = [
    ['', /buit/],
    ['Un paràgraf.\nUn altre.', /més d’un paràgraf/],
    ['paraula '.repeat(300).trim(), /300 paraules/],
    ['El Ple va aprovar una moción.', /castellà: «moción»|castellà/],
    ['Va ser una sessió històrica.', /històric/],
    ['Polèmica al Ple.', /polèmica/],
    ['També va aprovar-se després la comisión.', /castellà/],
  ];
  for (const [text, motiu] of casos) {
    const resultat = motiuPerNoPublicar(text, s);
    assert.ok(resultat !== null && motiu.test(resultat), `${text}: ${resultat}`);
    const { resums, sense_resum } = construirResums([s], { resums: [escrit(s, text)] });
    assert.deepEqual(resums, []);
    assert.equal(sense_resum.length, 1);
  }
});

test('299 paraules passen i 300 no', () => {
  const s = sessio(7);
  assert.equal(motiuPerNoPublicar('paraula '.repeat(299).trim(), s), null);
  assert.notEqual(motiuPerNoPublicar('paraula '.repeat(300).trim(), s), null);
});

test('no confon una paraula que conté una valoració amb la valoració', () => {
  assert.equal(
    motiuPerNoPublicar('Es va parlar de la prehistòria i de les històries dels museus.', sessio(7)),
    null,
  );
});

test('accepta una paraula de la llista si surt als punts oficials', () => {
  const s = sessio(7);
  s.punts[0]!.titol = 'Proposició de llei de memòria històrica';
  assert.equal(motiuPerNoPublicar('Es va parlar de la memòria històrica.', s), null);
  assert.match(motiuPerNoPublicar('Va ser una sessió històrica.', s)!, /històric/);
});

test('les instruccions demanen cometes per a les paraules copiades dels títols', () => {
  assert.match(INSTRUCCIONS, /entre cometes baixes/);
});

test('les instruccions demanen com a màxim 299 paraules i un sol paràgraf', () => {
  assert.match(INSTRUCCIONS, /com a màxim 299 paraules/);
  assert.match(INSTRUCCIONS, /un sol paràgraf/);
});

test("un resum d'una sessió que ja no és a l'activitat no es publica", () => {
  const [a, b] = [sessio(1), sessio(2)];
  const { resums, sense_resum } = construirResums([a!], { resums: [escrit(a!), escrit(b!)] });
  assert.deepEqual(
    resums.map((r) => r.sessio),
    [1],
  );
  assert.deepEqual(sense_resum, []);
});
