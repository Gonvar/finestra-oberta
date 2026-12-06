// Sessions sintètiques, amb la forma d'activitat.json. Els títols són inventats.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  construirResums,
  construirResumsIlp,
  construirResumsNormes,
  empremta,
  empremtaIlp,
  empremtaNorma,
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

const ilp = (expedient: string, pdf: string | null) => ({
  expedient,
  titol: 'Proposició de llei de memòria històrica d’exemple',
  text_oficial:
    pdf === null
      ? null
      : {
          url: `https://www.parlament.cat/document/bopc/${pdf}.pdf`,
          pagina: 3,
          sha256: pdf.repeat(64),
        },
});

test('publica el resum d’una ILP si és del mateix PDF i passa les normes', () => {
  const escrit = (expedient: string, pdf: string, text: string) => ({
    expedient,
    generat: '2026-12-02',
    empremta: empremtaIlp(pdf.repeat(64)),
    text,
  });
  const resultat = construirResumsIlp(
    [
      ilp('202-00001/15', 'a'),
      ilp('202-00002/15', 'b'),
      ilp('202-00003/15', null),
      ilp('202-00004/15', 'c'),
      ilp('202-00005/15', 'd'),
    ],
    {
      resums: [
        escrit('202-00001/15', 'a', 'La proposta canviaria la llei de memòria històrica.'),
        // Un resum d'un PDF que el Parlament ha canviat ja no correspon.
        escrit('202-00002/15', 'x', 'La proposta canviaria una llei.'),
        escrit('202-00004/15', 'c', 'Una proposta històrica.'),
      ],
    },
  );
  assert.deepEqual(
    resultat.resums.map((r) => [r.expedient, r.font]),
    [['202-00001/15', 'https://www.parlament.cat/document/bopc/a.pdf']],
  );
  assert.deepEqual(resultat.sense_resum, [
    {
      expedient: '202-00002/15',
      motiu: 'El resum és d’un text, unes instruccions o un model que ja no són els d’ara.',
    },
    { expedient: '202-00003/15', motiu: 'El Parlament no n’ha publicat el text.' },
    {
      expedient: '202-00004/15',
      motiu: 'El resum fa servir una paraula que jutja: «proposta històrica».',
    },
    { expedient: '202-00005/15', motiu: 'Encara no té resum.' },
  ]);
});

test('un resum d’una ILP de més de 120 paraules no es publica', () => {
  const resultat = construirResumsIlp([ilp('202-00001/15', 'a')], {
    resums: [
      {
        expedient: '202-00001/15',
        generat: '2026-12-02',
        empremta: empremtaIlp('a'.repeat(64)),
        text: 'paraula '.repeat(121).trim(),
      },
    ],
  });
  assert.deepEqual(resultat.sense_resum, [
    { expedient: '202-00001/15', motiu: 'El resum té 121 paraules, i el màxim és 120.' },
  ]);
});

test('unes dades d’iniciatives sense text_oficial no aturen els resums', () => {
  const { text_oficial: _, ...antiga } = ilp('202-00001/15', 'a');
  assert.deepEqual(construirResumsIlp([antiga], { resums: [] }).sense_resum, [
    {
      expedient: '202-00001/15',
      motiu: 'Les dades d’iniciatives són d’abans que diguessin on és el text.',
    },
  ]);
});

// Normes inventades, amb la forma de les d'activitat.json.
const norma = (n: number, titol = `Llei ${n}/2026, de 2 de març, de les biblioteques`) => ({
  titol,
  url: `https://portaljuridic.gencat.cat/eli/es-ct/l/2026/03/02/${n}`,
});

test('publica la descripció d’una norma si és de la mateixa norma i passa les normes', () => {
  const escrit = (n: ReturnType<typeof norma>, text: string, empremtaDe = n) => ({
    url: n.url,
    generat: '2026-12-06',
    empremta: empremtaNorma(empremtaDe),
    text,
  });
  const memoria = norma(1, 'Llei 1/2026, de 2 de març, de la memòria històrica');
  const resultat = construirResumsNormes([memoria, norma(2), norma(3), norma(4), norma(5)], {
    resums: [
      escrit(memoria, 'Crea un arxiu de memòria històrica.'),
      // Una descripció escrita per a un altre títol ja no correspon a la norma.
      escrit(norma(2), 'Regula les biblioteques.', norma(2, 'Llei 2/2026, dels museus')),
      escrit(norma(3), 'Una llei històrica.'),
      escrit(norma(5), 'paraula '.repeat(61).trim()),
    ],
  });
  assert.deepEqual(
    resultat.resums.map((r) => [r.url, r.font]),
    [[memoria.url, `${memoria.url}/dof/cat/xml`]],
  );
  assert.deepEqual(resultat.sense_resum, [
    {
      url: norma(2).url,
      motiu: 'La descripció és d’una norma, unes instruccions o un model que ja no són els d’ara.',
    },
    { url: norma(3).url, motiu: 'El resum fa servir una paraula que jutja: «llei històrica».' },
    { url: norma(4).url, motiu: 'Encara no té descripció.' },
    { url: norma(5).url, motiu: 'El resum té 61 paraules, i el màxim és 60.' },
  ]);
});
