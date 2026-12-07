import assert from 'node:assert/strict';
import { test } from 'node:test';
import { elementsAcords, elementsAjuts, elementsOposicions, SESSIONS_CANAL } from './canals.ts';
import { dataRss, rss } from './xml.ts';

const dia = (iso: string) => new Intl.DateTimeFormat('ca', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(iso));

test('el canal dels acords porta les últimes sessions senceres, amb el dia de la sessió', () => {
  const sessio = (data: string, n: number) => ({
    data,
    acords: Array.from({ length: n }, (_, i) => ({
      codi: `${data}-${i}`,
      titol: `Acord ${i}`,
      departament: 'Un departament',
      documents: [`https://doc/${data}/${i}`, 'https://doc/segon'],
    })),
  });
  const sessions = ['2026-11-24', '2026-11-17', '2026-11-10', '2026-11-03', '2026-10-27'].map((d) => sessio(d, 2));
  const elements = elementsAcords(sessions);
  assert.equal(elements.length, SESSIONS_CANAL * 2);
  assert.deepEqual(elements[0], {
    titol: 'Acord 0',
    enllac: 'https://doc/2026-11-24/0',
    guid: '2026-11-24-0',
    data: '2026-11-24',
    descripcio: 'Un departament',
  });
  assert.ok(!elements.some((e) => e.data === '2026-10-27'));
});

test('un ajut enllaça la seu electrònica, o les bases, o la pàgina dels ajuts', () => {
  const c = {
    codi_raisc: 'AJ1',
    titol: 'Un ajut',
    organisme: 'Un ajuntament',
    inici: '2026-11-01',
    fi: '2026-12-11',
    seu_electronica: 'https://seu.exemple.cat/tramit',
    bases_reguladores: 'https://bases.exemple.cat/bases.pdf',
  };
  const [amb, senseSeu, cap] = elementsAjuts(
    [c, { ...c, seu_electronica: null }, { ...c, seu_electronica: null, bases_reguladores: 'Al tauler', inici: null }],
    dia,
    'https://web/ajuts/',
  );
  assert.equal(amb!.enllac, 'https://seu.exemple.cat/tramit');
  assert.equal(senseSeu!.enllac, 'https://bases.exemple.cat/bases.pdf');
  assert.equal(cap!.enllac, 'https://web/ajuts/');
  assert.equal(amb!.descripcio, 'Un ajuntament. Es pot demanar fins a l’11 de desembre.');
  assert.equal(cap!.data, null);
});

test('una oposició sense data de final diu les observacions del termini, si n’hi ha', () => {
  const p = {
    id: '1',
    titol: 'Una plaça',
    institucio: 'Un consell comarcal',
    inici: null,
    fi: '2026-12-20',
    observacions_termini: null,
    url: 'https://cido/1',
  };
  const [ambFi, obert, res] = elementsOposicions(
    [p, { ...p, fi: null, observacions_termini: 'Obert permanentment' }, { ...p, fi: null }],
    dia,
  );
  assert.equal(ambFi!.descripcio, 'Un consell comarcal. Termini fins al 20 de desembre.');
  assert.equal(obert!.descripcio, 'Un consell comarcal. Obert permanentment');
  assert.equal(res!.descripcio, 'Un consell comarcal.');
});

test('el canal RSS escapa els textos i només posa data on la font en dona', () => {
  const xml = rss({
    titol: 'Canal & prova',
    enllac: 'https://web/',
    adreca: 'https://web/canal.xml',
    descripcio: 'Una <descripció>',
    data: '2026-12-01',
    elements: [
      { titol: 'A & B', enllac: 'https://x/?a=1&b=2', guid: 'g1', data: '2026-11-24', descripcio: 'd' },
      { titol: 'Sense data', enllac: 'https://x/', guid: 'g2', data: null, descripcio: 'd' },
    ],
  });
  assert.match(xml, /<title>Canal &amp; prova<\/title>/);
  assert.match(xml, /<link>https:\/\/x\/\?a=1&amp;b=2<\/link>/);
  assert.match(xml, /<lastBuildDate>Tue, 01 Dec 2026 00:00:00 GMT<\/lastBuildDate>/);
  assert.equal(xml.match(/<pubDate>/g)!.length, 1);
  assert.match(xml, /<guid isPermaLink="false">g2<\/guid>/);
});

test('una data que no és un dia atura el build', () => {
  assert.equal(dataRss('2026-11-24'), 'Tue, 24 Nov 2026 00:00:00 GMT');
  assert.throws(() => dataRss('2026-11-24T10:00:00Z'), /no és un dia/);
});
