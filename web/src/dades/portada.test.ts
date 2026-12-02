import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dia, nombre, parlament } from './institucions.ts';
import { ajuntaments, municipis } from './municipis.ts';
import {
  departaments,
  exempleIA,
  peces,
  preguntes,
  pressupostGeneralitat,
  nomCurt,
  nomsDeLesFonts,
  quanFont,
  regidors,
  respostes,
} from './portada.ts';
import { milions } from './pressupost.ts';

test('un departament que porten dues persones compta una vegada', () => {
  // Persones sintètiques: el president i un conseller poden portar el mateix departament.
  const persones = [
    { departament: 'Departament A' },
    { departament: 'Departament A' },
    { departament: 'Departament B' },
  ];
  assert.equal(departaments(persones), 2);
});

test('els regidors són totes les persones de tots els plens', () => {
  assert.equal(regidors([{ ple: [1, 2, 3] }, { ple: [4] }, { ple: [] }]), 4);
});

test('la data de la font diu si és de quan la font les va actualitzar o del dia que es van llegir', () => {
  const font = { nom: 'Font', url: 'https://exemple.cat' };
  assert.equal(
    quanFont({ ...font, tipus: 'dades', dia: '2026-09-29' }),
    `actualitzades el ${dia('2026-09-29')}`,
  );
  assert.equal(
    quanFont({ ...font, tipus: 'consulta', dia: '2026-11-30' }),
    `consultades el ${dia('2026-11-30')}`,
  );
});

test('els regidors del mapa diuen que són els que hi ha avui als plens', () => {
  const mun = peces.find((p) => p.id === 'mun');
  if (mun === undefined) throw new Error('No hi ha la peça dels municipis.');
  assert.ok(
    mun.context.includes(`als plens, hi ha ${nombre(regidors(ajuntaments.municipis))} regidors`),
  );
});

test('la conversa d’exemple per a la IA és una de les respostes del cercador', () => {
  assert.ok(respostes.includes(exempleIA));
});

test('les xifres del mapa surten dels fitxers de dades', () => {
  const peca = (id: string) => {
    const trobada = peces.find((p) => p.id === id);
    if (trobada === undefined) throw new Error(`No hi ha la peça ${id}.`);
    return trobada;
  };
  assert.equal(peca('par').xifra.valor, nombre(parlament.escons));
  assert.equal(peca('mun').xifra.valor, nombre(municipis.length));
});

test('cada peça i cada pregunta porten a una pàgina de la web, i cada font és https', () => {
  for (const p of peces) {
    assert.match(p.href, /^\/[a-z-/]*\/$/);
    assert.match(p.font.url, /^https:\/\//);
  }
  for (const p of preguntes) assert.match(p.href, /^\/[a-z-/]*\/$/);
});

test('el pressupost del mapa és el mateix que diu la resta de la web, en milions d’euros', () => {
  const diners = peces.find((p) => p.id === 'din');
  if (diners === undefined) throw new Error('No hi ha la peça dels diners.');
  assert.equal(
    `${diners.xifra.valor} ${diners.xifra.unitat}`,
    `${milions(pressupostGeneralitat.total)} d’euros`,
  );
});

test('a la targeta, la font es diu pel nom de qui la publica', () => {
  // Noms sintètics amb la forma dels que publiquen les fonts.
  assert.equal(
    nomCurt('Dades obertes de Catalunya: Relació de càrrecs (Secretaria)'),
    'Dades obertes de Catalunya',
  );
  assert.equal(nomCurt('Parlament de Catalunya: distribució d’escons'), 'Parlament de Catalunya');
  assert.equal(nomCurt('CIDO, Cercador d’informació (Diputació de Barcelona)'), 'CIDO');
  assert.equal(nomCurt('Idescat'), 'Idescat');
});

test('dues fonts del mateix organisme a la mateixa targeta porten el nom sencer', () => {
  const a = 'Dades obertes de Catalunya: Actes del Govern';
  const b = 'Dades obertes de Catalunya: Agenda parlamentària';
  assert.deepEqual(nomsDeLesFonts([a, b]), [a, b]);
  assert.deepEqual(nomsDeLesFonts([a, 'Parlament de Catalunya: escons']), [
    'Dades obertes de Catalunya',
    'Parlament de Catalunya',
  ]);
});

test('un nom de font sense organisme al davant és un error', () => {
  assert.throws(() => nomCurt('(sense organisme)'));
});
