// Respostes sintètiques amb la forma de les de Renfe, FGC i TMB del 23/11/2026, i un GTFS sintètic
// amb la forma del de Renfe del 6/12/2026.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { deflateRawSync, gzipSync } from 'node:zlib';
import { GTFS_RENFE } from './colors-linies.ts';
import { FontNoRespon, SourceError, type Fetch } from './comun.ts';
import {
  actualitzaCsv,
  actualitzaPublicat,
  actualitzaResum,
  afegeixFoto,
  baixa,
  baixaAmbReintents,
  construeixFoto,
  decodifica,
  diaHora,
  empremta,
  FONTS,
  horariRodalies,
  INTENTS,
  resumDia,
  resumFoto,
  sortidesRodalies,
  type Dia,
  type Font,
  type Foto,
  type Horari,
} from './historic.ts';
import { verificaFoto, verificaHorari } from './verifica-foto.ts';

const viatge = (tripId: string, delay?: number, scheduleRelationship = 'SCHEDULED') => ({
  id: tripId,
  tripUpdate: { trip: { tripId, scheduleRelationship }, ...(delay !== undefined && { delay }) },
});

function respostes(
  rodalies: object[],
  fgc: object[],
  metro: object[] = [],
  bus: object[] = [],
  avisosRodalies: object[] = [],
): Record<Font, string> {
  return {
    rodalies: JSON.stringify({ header: { timestamp: '1795420800' }, entity: rodalies }),
    'rodalies-avisos': JSON.stringify({
      header: { timestamp: '1795420790' },
      entity: avisosRodalies,
    }),
    fgc: JSON.stringify(fgc),
    'fgc-metadades': JSON.stringify({
      metas: { default: { data_processed: '2026-11-23T07:56:02+00:00' } },
    }),
    'tmb-metro': JSON.stringify({ status: 'success', data: { alerts: metro } }),
    'tmb-bus': JSON.stringify({ status: 'success', data: { alerts: bus } }),
  };
}

/** L'horari del dia de la consulta, amb la sortida dels viatges que es donen. */
const horari = (consultat: string, sortides: Record<string, string> = {}): Horari => {
  const { dia } = diaHora(new Date(consultat));
  return {
    dia,
    consultat: `${dia}T00:07:00Z`,
    url: GTFS_RENFE,
    sha256: '0'.repeat(64),
    fitxer: `captures/${dia}/010700-rodalies-horari.zip`,
    sortides,
  };
};

const construeix = (
  r: Partial<Record<Font, string>>,
  consultat: string,
  fgcNoHaRespost: string | null = null,
  sortides: Record<string, string> = {},
) => construeixFoto(r, horari(consultat, sortides), consultat, fgcNoHaRespost);

/** Una foto per a les proves que no en llegeixen les còpies. */
const senseCopies = (f: ReturnType<typeof construeixFoto>): Foto => ({
  ...f,
  captures: [],
  horari_rodalies: { fitxer: `horaris/${f.dia}.json`, sha256: '0'.repeat(64) },
});

const foto = (r: Record<Font, string>, consultat: string, sortides: Record<string, string> = {}) =>
  senseCopies(construeix(r, consultat, null, sortides));

/** Desa l'horari com el workflow i en torna el fitxer i l'empremta que en diu la foto. */
async function desaHorari(carpeta: string, h: Horari) {
  const bytes = Buffer.from(JSON.stringify(h));
  const fitxer = `horaris/${h.dia}.json`;
  await mkdir(join(carpeta, 'horaris'), { recursive: true });
  await writeFile(join(carpeta, fitxer), bytes);
  return { fitxer, sha256: empremta(bytes) };
}

/** Un ZIP mínim amb uns quants fitxers comprimits amb deflate. */
function zip(fitxers: Record<string, string>) {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let posicio = 0;
  for (const [nom, text] of Object.entries(fitxers)) {
    const dades = deflateRawSync(Buffer.from(text));
    const n = Buffer.from(nom);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(dades.length, 18);
    local.writeUInt16LE(n.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(dades.length, 20);
    central.writeUInt16LE(n.length, 28);
    central.writeUInt32LE(posicio, 42);
    locals.push(local, n, dades);
    centrals.push(central, n);
    posicio += 30 + n.length + dades.length;
  }
  const mida = centrals.reduce((t, b) => t + b.length, 0);
  const fi = Buffer.alloc(22);
  fi.writeUInt32LE(0x06054b50, 0);
  fi.writeUInt16LE(Object.keys(fitxers).length, 10);
  fi.writeUInt32LE(mida, 12);
  fi.writeUInt32LE(posicio, 16);
  return new Uint8Array(Buffer.concat([...locals, ...centrals, fi]));
}

const avisRenfe = (id: string, entitats: object[], text: string, start?: string) => ({
  id,
  alert: {
    ...(start && { activePeriod: [{ start }] }),
    informedEntity: entitats,
    descriptionText: { translation: [{ text, language: 'es' }] },
  },
});

const metro = (id: number, linia: string, text: string) => ({
  id,
  disruption_dates: [{ begin_date: 1795000000000, end_date: null }],
  entities: [{ line_name: linia, station_name: null }],
  publications: [{ headerCa: 'Avís', textCa: text }],
});

test('agrupa les fotos pel dia a Catalunya, no pel dia en UTC', () => {
  assert.deepEqual(diaHora(new Date('2026-11-23T23:20:00Z')), {
    dia: '2026-11-24',
    hora: '00:20',
    instant: '002000',
  });
  assert.deepEqual(diaHora(new Date('2026-07-01T21:59:00Z')), {
    dia: '2026-07-01',
    hora: '23:59',
    instant: '235900',
  });
});

test('compta cada tren un sol cop al dia, amb el retard més gran que se n’ha vist', () => {
  const f1 = foto(
    respostes(
      [viatge('5126L1R2N', 120), viatge('5126L2R2N', 600), viatge('1026L9C1', 900)],
      [
        { id: 'a', lin: 'S1', en_hora: 'True' },
        { id: 'b', lin: 'S1', en_hora: 'True' },
      ],
      [metro(1, 'L1', 'Ascensor fora de servei.')],
    ),
    '2026-11-23T08:00:00Z',
  );
  const f2 = foto(
    respostes(
      [
        viatge('5126L1R2N', 420),
        viatge('5126L2R2N', 60),
        viatge('5126L3R2N', undefined, 'CANCELED'),
      ],
      [
        { id: 'a', lin: 'S1', en_hora: 'False' },
        { id: 'b', lin: 'S1', en_hora: 'True' },
        { id: 'c', lin: 'S2', en_hora: null },
      ],
      [metro(1, 'L1', 'Ascensor fora de servei.'), metro(2, 'L3', 'Obres.')],
    ),
    '2026-11-23T08:30:00Z',
  );
  const dia = afegeixFoto(afegeixFoto(null, f1), f2);
  // La mateixa foto dues vegades no compta doble.
  assert.deepEqual(afegeixFoto(dia, f2), dia);
  const r = resumDia(dia);
  assert.equal(r.fotos, 2);
  assert.deepEqual(r.rodalies, {
    R2N: {
      trens: 2,
      amb_retard_de_5_min_o_mes: 2,
      amb_retard_de_15_min_o_mes: 0,
      amb_retard_de_30_min_o_mes: 0,
      sense_retard_publicat: 0,
      cancellats: 1,
    },
  });
  assert.deepEqual(r.fgc, {
    S1: { trens: 2, fora_d_hora: 1, sense_dada: 0 },
    S2: { trens: 0, fora_d_hora: 0, sense_dada: 1 },
  });
  assert.deepEqual(r.tmb, { metro: { L1: 1, L3: 1 }, bus: {} });
  assert.equal(dia.tmb['metro-1']!.primer, '2026-11-23T08:00:00Z');
  assert.equal(dia.tmb['metro-1']!.darrer, '2026-11-23T08:30:00Z');
});

test('un tren que acaba cancel·lat compta com a cancel·lat, i no també com a circulant', () => {
  const abans = foto(respostes([viatge('5126L1R2N', 600)], []), '2026-11-23T08:00:00Z');
  const despres = foto(
    respostes([viatge('5126L1R2N', undefined, 'CANCELED')], []),
    '2026-11-23T08:30:00Z',
  );
  const r = resumDia(afegeixFoto(afegeixFoto(null, abans), despres));
  assert.deepEqual(r.rodalies.R2N, {
    trens: 0,
    amb_retard_de_5_min_o_mes: 0,
    amb_retard_de_15_min_o_mes: 0,
    amb_retard_de_30_min_o_mes: 0,
    sense_retard_publicat: 0,
    cancellats: 1,
  });
});

test('un tren sense dada no compta al total, perquè no faci semblar la línia més puntual', () => {
  const f = foto(
    respostes(
      [viatge('5126L1R1', 600), viatge('5126L2R1'), viatge('5126L3R1'), viatge('5126L4R1', 0)],
      [],
    ),
    '2026-11-23T08:00:00Z',
  );
  assert.deepEqual(resumDia(afegeixFoto(null, f)).rodalies.R1, {
    trens: 2,
    amb_retard_de_5_min_o_mes: 1,
    amb_retard_de_15_min_o_mes: 0,
    amb_retard_de_30_min_o_mes: 0,
    sense_retard_publicat: 2,
    cancellats: 0,
  });
});

test("no barreja una foto amb el resum d'un altre dia", () => {
  const f = foto(respostes([], []), '2026-11-23T08:00:00Z');
  const altre = { ...afegeixFoto(null, f), dia: '2026-11-22' };
  assert.throws(() => afegeixFoto(altre, f), /no és el del dia de la foto/);
});

test('el resum general substitueix el dia d’avui i deixa els altres, del més recent al més antic', () => {
  const ahir = afegeixFoto(null, foto(respostes([], []), '2026-11-22T08:00:00Z'));
  const fa = foto(respostes([viatge('5126L1R1', 0)], []), '2026-11-23T08:00:00Z');
  const fb = foto(respostes([viatge('5126L1R1', 0)], []), '2026-11-23T08:30:00Z');
  let resum = actualitzaResum(null, ahir, foto(respostes([], []), '2026-11-22T08:00:00Z'));
  resum = actualitzaResum(resum, afegeixFoto(null, fa), fa);
  resum = actualitzaResum(resum, afegeixFoto(afegeixFoto(null, fa), fb), fb);
  assert.deepEqual(
    resum.dies.map((d) => [d.dia, d.fotos]),
    [
      ['2026-11-23', 2],
      ['2026-11-22', 1],
    ],
  );
  assert.equal(resum.actualitzat, '2026-11-23T08:30:00Z');
});

test('el resum només guarda els últims 30 dies', () => {
  let resum = null;
  for (let i = 1; i <= 35; i++) {
    const f = foto(respostes([], []), new Date(Date.UTC(2026, 9, i, 10)).toISOString());
    resum = actualitzaResum(resum, afegeixFoto(null, f), f);
  }
  assert.equal(resum!.dies.length, 30);
  assert.equal(resum!.dies[0]!.dia, '2026-11-04');
});

test('una foto es pot tornar a fer amb les còpies, i una còpia tocada es detecta', async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'foto-'));
  // Un avís de bus sense causa: el camp no es desa al JSON, i la foto ha de quadrar igualment.
  const bus = [
    {
      id: 7,
      begin: 1795000000000,
      end: null,
      typeName: 'Desviament',
      linesAffected: [{ commercialLineId: 'H12' }],
      channelInfoTO: { textCa: 'Desviament.' },
    },
  ];
  const r = respostes(
    [viatge('5126L1R2N', 120), viatge('5126L2R2N', 0)],
    [{ id: 'a', lin: 'S1', en_hora: 'True' }],
    [],
    bus,
    [avisRenfe('AVISO_1', [{ routeId: '51T0030R7' }], 'Obras.', '1795000000')],
  );
  const h = horari('2026-11-23T08:00:00Z', { '5126L2R2N': '2026-11-23T08:40:00.000Z' });
  const fonts = Object.keys(FONTS) as Font[];
  const captures = fonts.map((font) => ({
    font,
    url: FONTS[font],
    sha256: empremta(Buffer.from(r[font])),
    fitxer: `captures/${font}.json.gz`,
  }));
  await mkdir(join(carpeta, 'captures'));
  for (const c of captures)
    await writeFile(join(carpeta, c.fitxer), gzipSync(Buffer.from(r[c.font])));
  const f: Foto = {
    ...construeixFoto(r, h, '2026-11-23T08:00:00Z', null),
    captures,
    horari_rodalies: await desaHorari(carpeta, h),
  };
  assert.deepEqual(f.rodalies.per_sortir, ['5126L2R2N']);
  await writeFile(join(carpeta, 'foto.json'), JSON.stringify(f));
  await verificaFoto(carpeta, 'foto.json');

  // Una foto d'abans de l'horari es comprova amb el codi d'aquell moment, i ho diu.
  const { horari_rodalies: _, ...antiga } = f;
  await writeFile(join(carpeta, 'antiga.json'), JSON.stringify(antiga));
  await assert.rejects(verificaFoto(carpeta, 'antiga.json'), /amb el commit 43d09d6/);

  // Amb un altre horari, la foto no té l'empremta; si se'n canvia també l'empremta, no surt igual.
  const altreHorari = { ...h, sortides: {} };
  await writeFile(join(carpeta, 'altre.json'), JSON.stringify(altreHorari));
  const ambAltre = { ...f, horari_rodalies: { ...f.horari_rodalies, fitxer: 'altre.json' } };
  await writeFile(join(carpeta, 'amb-altre.json'), JSON.stringify(ambAltre));
  await assert.rejects(verificaFoto(carpeta, 'amb-altre.json'), /no té l'empremta/);
  ambAltre.horari_rodalies.sha256 = empremta(Buffer.from(JSON.stringify(altreHorari)));
  await writeFile(join(carpeta, 'amb-altre.json'), JSON.stringify(ambAltre));
  await assert.rejects(verificaFoto(carpeta, 'amb-altre.json'), /no surt de les seves còpies/);

  const retocada = structuredClone(f);
  retocada.rodalies.linies.R2N!.retards['5126L1R2N'] = 0;
  await writeFile(join(carpeta, 'retocada.json'), JSON.stringify(retocada));
  await assert.rejects(verificaFoto(carpeta, 'retocada.json'), /no surt de les seves còpies/);

  const senseAvis = structuredClone(f);
  senseAvis.avisos_rodalies.avisos = [];
  await writeFile(join(carpeta, 'sense-avis.json'), JSON.stringify(senseAvis));
  await assert.rejects(verificaFoto(carpeta, 'sense-avis.json'), /no surt de les seves còpies/);

  await writeFile(join(carpeta, 'captures/fgc.json.gz'), gzipSync('[]'));
  await assert.rejects(verificaFoto(carpeta, 'foto.json'), /no té l'empremta/);
});

test('una resposta que no és UTF-8 és un error, no un caràcter canviat', () => {
  assert.equal(decodifica(Buffer.from('{"a":"è"}'), 'fgc'), '{"a":"è"}');
  assert.throws(() => decodifica(new Uint8Array([0x7b, 0xff, 0x7d]), 'fgc'), /no és UTF-8/);
});

test('de nit, sense cap tren de Rodalies, el feed arriba sense entity i la foto es fa igual', () => {
  const r = respostes([], []);
  r.rodalies = JSON.stringify({ header: { timestamp: '1795420800' } });
  assert.deepEqual(construeix(r, '2026-11-29T00:07:00Z').rodalies.linies, {});
});

test('si FGC no ha respost, la foto es fa igual, ho diu i es pot tornar a fer', async () => {
  const totes = respostes([viatge('5126L1R2N', 600)], [{ id: 'a', lin: 'S1', en_hora: 'False' }]);
  const { fgc, 'fgc-metadades': _, ...sense } = totes;
  const r: Partial<Record<Font, string>> = sense;
  const error = `${FONTS.fgc} no respon.`;
  const f = construeix(r, '2026-11-26T01:07:00Z', error);
  assert.deepEqual(f.fgc, { no_ha_respost: error });
  assert.equal(f.rodalies.linies.R2N!.retards['5126L1R2N'], 600);

  // El dia no perd els trens d'FGC de les fotos d'abans, i el resum diu que ara FGC no respon.
  const abans = afegeixFoto(null, foto(totes, '2026-11-26T00:37:00Z'));
  const ara = senseCopies(f);
  const dia = afegeixFoto(abans, ara);
  assert.deepEqual(dia.fgc, abans.fgc);
  assert.deepEqual(actualitzaResum(null, dia, ara).ara.fgc, { no_ha_respost: error });

  assert.throws(
    () => construeix({ ...r, fgc }, '2026-11-26T01:07:00Z', error),
    /en té la resposta/,
  );

  const carpeta = await mkdtemp(join(tmpdir(), 'foto-sense-fgc-'));
  await mkdir(join(carpeta, 'captures'));
  const fonts = Object.keys(r) as Font[];
  const captures = fonts.map((font) => ({
    font,
    url: FONTS[font],
    sha256: empremta(Buffer.from(r[font]!)),
    fitxer: `captures/${font}.json.gz`,
  }));
  for (const c of captures)
    await writeFile(join(carpeta, c.fitxer), gzipSync(Buffer.from(r[c.font]!)));
  const horari_rodalies = await desaHorari(carpeta, horari('2026-11-26T01:07:00Z'));
  await writeFile(join(carpeta, 'foto.json'), JSON.stringify({ ...f, captures, horari_rodalies }));
  await verificaFoto(carpeta, 'foto.json');
});

test('només és «no respon» una connexió que falla o un 429 o 5xx, no una adreça que ja no hi és', async () => {
  const amb = (f: () => Promise<Response>) => f as unknown as Fetch;
  const caiguda = amb(() => Promise.reject(new TypeError('fetch failed')));
  await assert.rejects(baixa(caiguda, FONTS.fgc), FontNoRespon);
  await assert.rejects(
    baixa(
      amb(async () => new Response('', { status: 503 })),
      FONTS.fgc,
    ),
    FontNoRespon,
  );
  await assert.rejects(
    baixa(
      amb(async () => new Response('', { status: 404 })),
      FONTS.fgc,
    ),
    (e) => e instanceof SourceError && !(e instanceof FontNoRespon),
  );
});

test('desa els avisos de Rodalies de cada foto, ajuntats per id, i deixa fora els d’altres nuclis', () => {
  const r = respostes(
    [],
    [],
    [],
    [],
    [
      avisRenfe('AVISO_1', [{ routeId: '51T0030R7' }], 'Sin servicio.', '1795000000'),
      avisRenfe('AVISO_1', [{ routeId: '51T0029R7' }, { routeId: '51T0025R2' }], 'Sin servicio.'),
      avisRenfe('AVISO_2', [{ routeId: '10T0075C10' }], 'Madrid.'),
      // Sense la llista d'estacions, un avís que només diu l'estació no se sap de quin nucli és.
      avisRenfe('INFO_3', [{ stopId: '71801' }], 'Ascensor fuera de servicio.'),
    ],
  );
  assert.deepEqual(construeix(r, '2026-11-30T08:07:00Z').avisos_rodalies, {
    dades_de: '2026-11-23T07:59:50.000Z',
    avisos: [
      {
        id: 'AVISO_1',
        inici: '2026-11-18T11:06:40.000Z',
        fi: undefined,
        linies: ['R2', 'R7'],
        textos: ['Sin servicio.'],
      },
    ],
  });
});

test('un avís de Rodalies amb una ruta que no s’entén atura la foto, no desapareix', () => {
  const r = respostes(
    [],
    [],
    [],
    [],
    [avisRenfe('AVISO_9', [{ routeId: '51T0025R2-BIS' }], 'Obras.')],
  );
  assert.throws(() => construeix(r, '2026-11-30T08:07:00Z'), /51T0025R2-BIS/);
});

test('sense la resposta dels avisos de Renfe no hi ha foto', () => {
  const { 'rodalies-avisos': _, ...r } = respostes([], []);
  assert.throws(() => construeix(r, '2026-11-30T08:07:00Z'), /rodalies-avisos/);
});

test('de nit, el feed d’avisos de Renfe pot arribar sense entity i la foto es fa igual', () => {
  const r = respostes([], []);
  r['rodalies-avisos'] = JSON.stringify({ header: { timestamp: '1795420800' } });
  assert.deepEqual(construeix(r, '2026-11-30T00:07:00Z').avisos_rodalies.avisos, []);
});

test('el dia guarda cada avís de Rodalies amb la primera i l’última foto on surt', () => {
  const avis = avisRenfe('AVISO_1', [{ routeId: '51T0030R7' }], 'Obras.');
  const f1 = foto(respostes([], [], [], [], [avis]), '2026-11-30T08:07:00Z');
  const f2 = foto(respostes([], [], [], [], []), '2026-11-30T08:37:00Z');
  const f3 = foto(respostes([], [], [], [], [avis]), '2026-11-30T09:07:00Z');
  const dia = afegeixFoto(afegeixFoto(afegeixFoto(null, f1), f2), f3);
  assert.deepEqual(dia.avisos_rodalies, {
    AVISO_1: {
      inici: undefined,
      fi: undefined,
      linies: ['R7'],
      textos: ['Obras.'],
      primer: '2026-11-30T08:07:00Z',
      darrer: '2026-11-30T09:07:00Z',
    },
  });
});

test('un dia desat abans que hi hagués avisos de Rodalies continua amb la foto següent', () => {
  const f1 = foto(respostes([viatge('5126L1R2N', 600)], []), '2026-11-30T05:01:00Z');
  // Tal com és a R2 el dia desat per la versió anterior: sense el camp.
  const { avisos_rodalies: _, ...desat } = JSON.parse(JSON.stringify(afegeixFoto(null, f1))) as Dia;
  const avis = avisRenfe('AVISO_1', [{ routeId: '51T0030R7' }], 'Obras.');
  const f2 = foto(respostes([], [], [], [], [avis]), '2026-11-30T08:07:00Z');
  const dia = afegeixFoto(desat, f2);
  assert.deepEqual(dia.fotos, ['2026-11-30T05:01:00Z', '2026-11-30T08:07:00Z']);
  assert.equal(dia.rodalies.R2N!.retards['5126L1R2N'], 600);
  assert.deepEqual(Object.keys(dia.avisos_rodalies), ['AVISO_1']);
});

test('cada tram de retard de Rodalies inclou els següents, i el límit hi entra', () => {
  const f = foto(
    respostes(
      [
        viatge('5126L1R1', 299),
        viatge('5126L2R1', 300),
        viatge('5126L3R1', 900),
        viatge('5126L4R1', 1799),
        viatge('5126L5R1', 2400),
      ],
      [],
    ),
    '2026-11-23T08:00:00Z',
  );
  assert.deepEqual(resumDia(afegeixFoto(null, f)).rodalies.R1, {
    trens: 5,
    amb_retard_de_5_min_o_mes: 4,
    amb_retard_de_15_min_o_mes: 3,
    amb_retard_de_30_min_o_mes: 1,
    sense_retard_publicat: 0,
    cancellats: 0,
  });
});

test('«ara» porta els avisos de Rodalies de l’última foto, amb la data de Renfe', () => {
  const f = foto(
    respostes(
      [],
      [],
      [],
      [],
      [avisRenfe('AVISO_1', [{ routeId: '51T0025R2' }], 'Sin servicio.', '1795000000')],
    ),
    '2026-11-30T08:07:00Z',
  );
  const { avisos_rodalies } = actualitzaResum(null, afegeixFoto(null, f), f).ara;
  assert.equal(avisos_rodalies.dades_de, '2026-11-23T07:59:50.000Z');
  assert.deepEqual(
    avisos_rodalies.avisos.map((a) => [a.id, a.linies]),
    [['AVISO_1', ['R2']]],
  );
});

test('una font que no respon es torna a provar, i una adreça que ja no hi és, no', async () => {
  const amb = (estats: number[]) => {
    let crides = 0;
    const fetchFals = (async () => {
      const estat = estats[crides++];
      if (estat === undefined) throw new TypeError('fetch failed');
      return new Response('ok', { status: estat });
    }) as unknown as Fetch;
    return { fetchFals, crides: () => crides };
  };
  // Un 503 abans de la resposta bona.
  const recupera = amb([503, 200]);
  assert.equal(
    new TextDecoder().decode(await baixaAmbReintents(recupera.fetchFals, FONTS.rodalies, {}, 0)),
    'ok',
  );
  assert.equal(recupera.crides(), 2);

  const caiguda = amb([]);
  await assert.rejects(baixaAmbReintents(caiguda.fetchFals, FONTS.rodalies, {}, 0), FontNoRespon);
  assert.equal(caiguda.crides(), INTENTS);

  const canviada = amb([404, 200]);
  await assert.rejects(
    baixaAmbReintents(canviada.fetchFals, FONTS.rodalies, {}, 0),
    (e) => e instanceof SourceError && !(e instanceof FontNoRespon),
  );
  assert.equal(canviada.crides(), 1);
});

test('el CSV de cada operador té una fila per dia i línia, i el dia d’avui se substitueix', () => {
  const a = foto(
    respostes([viatge('5126L1R1', 600)], [{ id: 'a', lin: 'S1', en_hora: 'True' }]),
    '2026-11-23T08:00:00Z',
  );
  const b = foto(
    respostes(
      [viatge('5126L1R1', 2400), viatge('5126L2R2', 0)],
      [{ id: 'b', lin: 'S1', en_hora: 'False' }],
    ),
    '2026-11-23T08:30:00Z',
  );
  const ahir = foto(respostes([viatge('5125L9R2', 60)], []), '2026-11-22T08:00:00Z');
  let rodalies = actualitzaCsv('rodalies', null, resumDia(afegeixFoto(null, a)));
  // El dia anterior arriba després (quan es refà, per exemple) i queda al davant.
  rodalies = actualitzaCsv('rodalies', rodalies, resumDia(afegeixFoto(null, ahir)));
  const dia = afegeixFoto(afegeixFoto(null, a), b);
  rodalies = actualitzaCsv('rodalies', rodalies, resumDia(dia));
  assert.equal(
    rodalies,
    'dia,fotos,linia,trens,amb_retard_de_5_min_o_mes,amb_retard_de_15_min_o_mes,amb_retard_de_30_min_o_mes,sense_retard_publicat,cancellats\n' +
      '2026-11-22,1,R2,1,0,0,0,0,0\n' +
      '2026-11-23,2,R1,1,1,1,1,0,0\n' +
      '2026-11-23,2,R2,1,0,0,0,0,0\n',
  );
  assert.equal(
    actualitzaCsv('fgc', null, resumDia(dia)),
    'dia,fotos,linia,trens,fora_d_hora,sense_dada\n2026-11-23,2,S1,2,1,0\n',
  );
  assert.throws(
    () => actualitzaCsv('fgc', 'dia,linia,trens\n', resumDia(dia)),
    /no té les columnes d'ara/,
  );
});

test('el resum i els CSV refets a partir dels dies surten igual que fets foto a foto', () => {
  const fotos = [
    foto(respostes([viatge('5125L1R1', 600)], []), '2026-11-22T08:00:00Z'),
    foto(
      respostes([viatge('5126L1R1', 0)], [{ id: 'a', lin: 'S1', en_hora: 'True' }]),
      '2026-11-23T08:00:00Z',
    ),
    foto(
      respostes([viatge('5126L1R1', 960)], [{ id: 'a', lin: 'S1', en_hora: 'False' }]),
      '2026-11-23T08:30:00Z',
    ),
  ] as const;
  const dies = [
    afegeixFoto(null, fotos[0]),
    afegeixFoto(null, fotos[1]),
    afegeixFoto(afegeixFoto(null, fotos[1]), fotos[2]),
  ] as const;
  const res = { resum: null, csv: { rodalies: null, fgc: null } };
  let pas = actualitzaPublicat(res, [dies[0]], fotos[0]);
  pas = actualitzaPublicat(pas, [dies[1]], fotos[1]);
  pas = actualitzaPublicat(pas, [dies[2]], fotos[2]);
  // Els dies arriben desordenats, com els dona el sistema de fitxers.
  assert.deepEqual(actualitzaPublicat(res, [dies[2], dies[0]], fotos[2]), pas);
  assert.deepEqual(
    pas.resum.dies.map((d) => d.dia),
    ['2026-11-23', '2026-11-22'],
  );
  assert.equal(pas.csv.rodalies.trimEnd().split('\n').length, 3);
});

// --- L'horari de Rodalies ---

// Els camps omplerts amb espais, com al GTFS de Renfe del 6/12/2026, que era diumenge.
const GTFS = {
  'calendar.txt': [
    'service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date',
    '5139D     ,0,0,0,0,0,0,1,20261206,20270104',
    '5140L     ,1,0,0,0,0,0,0,20261206,20270104',
    '1039D     ,0,0,0,0,0,0,1,20261206,20270104',
  ].join('\r\n'),
  'trips.txt': [
    'route_id,service_id,trip_id,trip_headsign,wheelchair_accessible,block_id,shape_id',
    '51T0001R1   ,5139D,5139D25601R1     ,Destí,1,,',
    '51T0003R2N  ,5139D,5139D28801R2N    ,Destí,1,,',
    // Un viatge sense parades, com n'hi havia un el 6/12/2026.
    '51T0001R1   ,5139D,5139D25999R1     ,Destí,1,,',
    '51T0001R1   ,5140L,5140L25601R1     ,Destí,1,,',
    '10T0001C1   ,1039D,1039D10001C1     ,Destí,1,,',
  ].join('\r\n'),
  'stop_times.txt': [
    'trip_id,arrival_time,departure_time,stop_id,stop_sequence',
    '5139D25601R1     , 6:10:00, 6:11:00,71802,2',
    '5139D25601R1     , 5:47:00, 5:48:00,71801,1',
    '5139D28801R2N    ,24:09:00,24:10:00,71801,1',
    '5139D28801R2N    ,25:02:00,25:02:00,71802,2',
    '5140L25601R1     , 5:47:00, 5:48:00,71801,1',
    '1039D10001C1     , 7:00:00, 7:00:00,10001,1',
  ].join('\r\n'),
};

test('treu del GTFS la sortida de l’origen de cada viatge de Rodalies del dia, també de després de mitjanit', () => {
  assert.deepEqual(sortidesRodalies(zip(GTFS), '2026-12-06'), {
    '5139D25601R1': '2026-12-06T04:48:00.000Z',
    '5139D28801R2N': '2026-12-06T23:10:00.000Z',
  });
});

test('un dia sense horari és un error, no un horari buit', () => {
  // calendar.txt comença el dia que Renfe publica el GTFS.
  assert.throws(
    () => sortidesRodalies(zip(GTFS), '2026-12-05'),
    /no té cap viatge de Rodalies el 2026-12-05/,
  );
  const r = respostes([viatge('5139D25601R1', 0)], []);
  assert.throws(
    () => construeixFoto(r, horari('2026-12-05T10:00:00Z'), '2026-12-06T04:37:00Z', null),
    /L'horari de Rodalies és del 2026-12-05, i la foto, del 2026-12-06/,
  );
  const senseColumnes = { ...GTFS, 'stop_times.txt': '5139D25601R1,5:47:00' };
  assert.throws(() => sortidesRodalies(zip(senseColumnes), '2026-12-06'), /columnes/);
});

test('l’horari es pot tornar a treure de la còpia del GTFS, i un horari tocat es detecta', async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'horari-'));
  const z = zip(GTFS);
  const h = horariRodalies(
    z,
    '2026-12-06T05:07:00Z',
    'captures/2026-12-06/060700-rodalies-horari.zip',
  );
  assert.equal(h.dia, '2026-12-06');
  assert.equal(h.sha256, empremta(z));
  await mkdir(join(carpeta, 'captures/2026-12-06'), { recursive: true });
  await writeFile(join(carpeta, h.fitxer), z);
  const { fitxer } = await desaHorari(carpeta, h);
  await verificaHorari(carpeta, fitxer);

  await writeFile(join(carpeta, fitxer), JSON.stringify({ ...h, sortides: {} }));
  await assert.rejects(verificaHorari(carpeta, fitxer), /no surt de la seva còpia del GTFS/);

  await writeFile(join(carpeta, h.fitxer), zip({ ...GTFS, 'calendar.txt': '' }));
  await assert.rejects(verificaHorari(carpeta, fitxer), /no té l'empremta/);
});

test('un tren que encara no ha sortit no compta, i quan ja circula, sí', () => {
  const sortides = {
    '5139D25601R1': '2026-12-06T04:48:00.000Z',
    '5139D26101R2N': '2026-12-06T05:20:00.000Z',
  };
  const trens = (retard: number) => [
    viatge('5139D25601R1', retard),
    // Un tren cancel·lat compta com a cancel·lat encara que no hagi de sortir fins més tard.
    viatge('5139D26101R2N', undefined, 'CANCELED'),
    // Els que no són a l'horari del dia compten com a trens en circulació.
    viatge('SPECIAL_51_91025R2', 600),
    viatge('5138S28801R1', 0),
  ];
  const abans = foto(respostes(trens(0), []), '2026-12-06T04:37:00Z', sortides);
  assert.deepEqual(abans.rodalies.per_sortir, ['5139D25601R1']);
  assert.deepEqual(resumFoto(abans).rodalies.linies, {
    R1: {
      trens: 1,
      amb_retard_de_5_min_o_mes: 0,
      amb_retard_de_15_min_o_mes: 0,
      amb_retard_de_30_min_o_mes: 0,
      sense_retard_publicat: 0,
      cancellats: 0,
    },
    R2: {
      trens: 1,
      amb_retard_de_5_min_o_mes: 1,
      amb_retard_de_15_min_o_mes: 0,
      amb_retard_de_30_min_o_mes: 0,
      sense_retard_publicat: 0,
      cancellats: 0,
    },
    R2N: {
      trens: 0,
      amb_retard_de_5_min_o_mes: 0,
      amb_retard_de_15_min_o_mes: 0,
      amb_retard_de_30_min_o_mes: 0,
      sense_retard_publicat: 0,
      cancellats: 1,
    },
  });
  const diaAbans = afegeixFoto(null, abans);
  assert.deepEqual(Object.keys(diaAbans.rodalies.R1!.retards), ['5138S28801R1']);

  const despres = foto(respostes(trens(420), []), '2026-12-06T05:07:00Z', sortides);
  assert.deepEqual(despres.rodalies.per_sortir, []);
  assert.deepEqual(resumDia(afegeixFoto(diaAbans, despres)).rodalies.R1, {
    trens: 2,
    amb_retard_de_5_min_o_mes: 1,
    amb_retard_de_15_min_o_mes: 0,
    amb_retard_de_30_min_o_mes: 0,
    sense_retard_publicat: 0,
    cancellats: 0,
  });
});
