// Executa foto-transport.ts sencer amb un fetch fals: respostes sintètiques amb la forma de les reals.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { GTFS_RENFE } from './colors-linies.ts';
import { apuntaBuit, buitsLlargs, diaHora, FONTS, type Buit, type Font } from './historic.ts';
import { verificaFoto } from './verifica-foto.ts';

type Resposta = { estat?: number; cos?: string; talla?: boolean };

const BONES: Record<Font, Resposta> = {
  rodalies: { cos: '{"header":{"timestamp":"1795420800"}}' },
  'rodalies-avisos': { cos: '{"header":{"timestamp":"1795420790"},"entity":[]}' },
  fgc: { cos: '[{"id":"a","lin":"S1","en_hora":"True"}]' },
  'fgc-metadades': {
    cos: '{"metas":{"default":{"data_processed":"2026-11-23T07:56:02+00:00"}}}',
  },
  'tmb-metro': { cos: '{"status":"success","data":{"alerts":[]}}' },
  'tmb-bus': { cos: '{"status":"success","data":{"alerts":[]}}' },
};

const faMinuts = (minuts: number) => new Date(Date.now() - minuts * 60_000).toISOString();

/** `talla` dona la capçalera i esgota el temps a mig cos. Les pauses dels reintents no esperen. */
function executa(
  canvis: Partial<Record<Font, Resposta>>,
  {
    buits,
    horari = true,
    clau = true,
    csv,
    diaHorari,
  }: { buits?: Buit[]; horari?: boolean; clau?: boolean; csv?: string; diaHorari?: string } = {},
) {
  const carpeta = mkdtempSync(join(tmpdir(), 'foto-transport-'));
  mkdirSync(join(carpeta, 'entrada/horaris'), { recursive: true });
  if (buits) writeFileSync(join(carpeta, 'entrada/buits.json'), JSON.stringify(buits));
  if (csv) writeFileSync(join(carpeta, 'entrada/rodalies.csv'), csv);
  if (horari) {
    // Els dos dies, per si la prova passa la mitjanit.
    for (const minuts of [0, -5]) {
      const { dia } = diaHora(new Date(faMinuts(minuts)));
      writeFileSync(
        join(carpeta, `entrada/horaris/${dia}.json`),
        JSON.stringify({
          dia: diaHorari ?? dia,
          consultat: '',
          url: GTFS_RENFE,
          sha256: '',
          fitxer: '',
          sortides: {},
        }),
      );
    }
  }
  const respostes = Object.fromEntries([
    ...(Object.keys(FONTS) as Font[]).map((f) => [FONTS[f], canvis[f] ?? BONES[f]]),
    [GTFS_RENFE, { talla: true }],
  ]);
  const preparacio = `
    const respostes = ${JSON.stringify(respostes)};
    const espera = globalThis.setTimeout;
    globalThis.setTimeout = (f) => espera(f, 0);
    globalThis.fetch = async (adreca) => {
      const url = Object.keys(respostes).find((u) => adreca === u || adreca.startsWith(u + '?app_id='));
      const { estat = 200, cos = '', talla } = respostes[url];
      console.log('GET ' + url);
      if (!talla) return new Response(cos, { status: estat });
      return new Response(new ReadableStream({
        pull(c) { c.error(new DOMException('The operation was aborted due to timeout', 'TimeoutError')); },
      }));
    };`;
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [
      '--import',
      `data:text/javascript,${encodeURIComponent(preparacio)}`,
      join(import.meta.dirname, 'foto-transport.ts'),
      carpeta,
    ],
    {
      encoding: 'utf8',
      env: {
        PATH: process.env.PATH,
        ...(clau && { TMB_APP_ID: 'id-de-prova', TMB_APP_KEY: 'clau-de-prova' }),
      },
    },
  );
  const llegeix = (f: string) => JSON.parse(readFileSync(join(carpeta, f), 'utf8'));
  const sortida = join(carpeta, 'sortida');
  return {
    status,
    stdout,
    stderr,
    sortida,
    fitxers: existsSync(sortida) ? readdirSync(sortida).sort() : [],
    estat: () => llegeix('estat.json') as { feta: boolean; estat: string },
    buits: () => llegeix('sortida/buits.json') as Buit[],
    foto: () => {
      const [dia] = readdirSync(join(sortida, 'fotos'));
      const [nom] = readdirSync(join(sortida, 'fotos', dia!));
      return `fotos/${dia}/${nom}`;
    },
  };
}

test('amb totes les fonts, hi ha foto i cap buit, i es tanca el que hi havia', () => {
  const vell: Buit = {
    que: 'foto',
    des_de: faMinuts(30),
    fins: null,
    execucions: 3,
    motiu: 'x',
  };
  const e = executa({}, { buits: [vell] });
  assert.equal(e.status, 0, e.stderr);
  assert.deepEqual(e.estat(), { feta: true, estat: 'success' });
  const [buit, ...resta] = e.buits();
  assert.deepEqual(resta, []);
  assert.equal(buit!.execucions, 3);
  assert.notEqual(buit!.fins, null);
});

for (const [nom, resposta, motiu] of [
  ['un 400', { estat: 400 }, /ha respost 400/],
  ['una cosa que no és JSON', { cos: '<html>' }, /no és JSON/],
  ['mitja resposta', { talla: true }, /no respon/],
  ['un error en JSON', { cos: '{"error_code":"x"}' }, /no és una llista/],
  ['un valor desconegut', { cos: '[{"id":"a","lin":"S1","en_hora":"Sí"}]' }, /inesperat a en_hora/],
  ['trens sense línia', { cos: '[{"id":"a","en_hora":"True"}]' }, /no té els camps/],
] as const)
  test(`si FGC dona ${nom}, la foto es fa sense FGC i el buit s'apunta sense avisar`, async () => {
    const e = executa({ fgc: resposta });
    assert.equal(e.status, 0, e.stderr);
    assert.deepEqual(e.estat(), { feta: true, estat: 'success' });
    const foto = await verificaFoto(e.sortida, e.foto());
    assert.ok('no_ha_respost' in foto.fgc);
    assert.match(foto.fgc.no_ha_respost, motiu);
    assert.deepEqual(
      foto.captures.map((c) => c.font),
      ['rodalies', 'rodalies-avisos', 'tmb-metro', 'tmb-bus'],
    );
    const [buit] = e.buits();
    assert.equal(buit!.que, 'fgc');
    assert.equal(buit!.fins, null);
    assert.match(buit!.motiu, motiu);
  });

for (const data of ['{}', '{"data_processed":""}'])
  test(`si les metadades d'FGC no diuen de quan són les dades (${data}), el buit no es tanca`, () => {
    const buits: Buit[] = [
      { que: 'fgc', des_de: faMinuts(30), fins: null, execucions: 3, motiu: 'x' },
    ];
    const e = executa({ 'fgc-metadades': { cos: `{"metas":{"default":${data}}}` } }, { buits });
    assert.equal(e.status, 0, e.stderr);
    assert.equal(e.buits()[0]!.fins, null);
    assert.equal(e.buits()[0]!.execucions, 4);
  });

test('si el que hi ha publicat no quadra, l’execució falla: no és cap buit d’una font', () => {
  const e = executa({}, { csv: 'dia,linia\n' });
  assert.equal(e.status, 1);
  assert.match(e.stderr, /rodalies\.csv no té les columnes/);
  assert.deepEqual(e.fitxers, []);

  const horari = executa({}, { diaHorari: '2026-01-01' });
  assert.equal(horari.status, 1);
  assert.match(horari.stderr, /és l'horari del 2026-01-01/);
  assert.deepEqual(horari.fitxers, []);
});

test('si FGC falta més hores que cap nit, avisa, i la foto es continua fent', () => {
  const buits: Buit[] = [
    { que: 'fgc', des_de: faMinuts(6 * 60 + 1), fins: null, execucions: 37, motiu: 'x' },
  ];
  const e = executa({ fgc: { estat: 400 } }, { buits });
  assert.equal(e.status, 0, e.stderr);
  assert.deepEqual(e.estat(), { feta: true, estat: 'failure' });
  assert.equal(e.buits().length, 1);
  assert.equal(e.buits()[0]!.execucions, 38);
});

test('si Renfe no respon, no hi ha foto, el buit s’apunta i només avisa quan fa una hora', () => {
  const e = executa({ rodalies: { estat: 503 } });
  assert.equal(e.status, 0, e.stderr);
  assert.deepEqual(e.estat(), { feta: false, estat: 'buit' });
  assert.deepEqual(e.fitxers, ['buits.json']);
  assert.match(e.buits()[0]!.motiu, /trip_updates\.json ha respost 503/);

  const buits: Buit[] = [
    { que: 'foto', des_de: faMinuts(61), fins: null, execucions: 6, motiu: 'x' },
  ];
  const llarg = executa({ rodalies: { estat: 503 } }, { buits });
  assert.equal(llarg.status, 0, llarg.stderr);
  assert.deepEqual(llarg.estat(), { feta: false, estat: 'failure' });
});

test('un error de Renfe o de TMB que no es resol sol avisa de seguida', () => {
  for (const canvi of [{ rodalies: { estat: 404 } }, { 'tmb-bus': { cos: '<html>' } }]) {
    const e = executa(canvi);
    assert.equal(e.status, 0, e.stderr);
    assert.deepEqual(e.estat(), { feta: false, estat: 'failure' });
  }
});

test('si la baixada del GTFS es talla, es torna a provar i, si no hi ha manera, és un buit', () => {
  const e = executa({}, { horari: false });
  assert.equal(e.status, 0, e.stderr);
  assert.equal(e.stdout.split(`GET ${GTFS_RENFE}`).length - 1, 3);
  assert.deepEqual(e.estat(), { feta: false, estat: 'buit' });
  assert.match(e.buits()[0]!.motiu, /fomento_transit\.zip no respon/);
});

test('sense la clau de TMB, l’execució falla: no és cap buit d’una font', () => {
  const e = executa({}, { clau: false });
  assert.equal(e.status, 1);
  assert.deepEqual(e.fitxers, []);
});

test('la clau de TMB no surt enlloc quan TMB la rebutja o la repeteix a la resposta', () => {
  for (const resposta of [
    { estat: 401, cos: 'app_key=clau-de-prova' },
    { cos: 'app_key=clau-de-prova' },
    { cos: '{"status":"app_id=id-de-prova&app_key=clau-de-prova"}' },
  ]) {
    const e = executa({ 'tmb-metro': resposta });
    assert.deepEqual(e.estat(), { feta: false, estat: 'failure' });
    const tot = e.stdout + e.stderr + JSON.stringify(e.buits());
    assert.doesNotMatch(tot, /clau-de-prova|id-de-prova/);
  }
});

test('els buits de cada cosa van a part, i un de tancat no es torna a obrir', () => {
  let b = apuntaBuit([], 'fgc', '2026-12-24T00:07:00Z', 'a');
  b = apuntaBuit(b, 'foto', '2026-12-24T00:17:00Z', 'b');
  b = apuntaBuit(b, 'fgc', '2026-12-24T00:27:00Z', 'c');
  b = apuntaBuit(b, 'fgc', '2026-12-24T02:17:00Z', null);
  b = apuntaBuit(b, 'fgc', '2026-12-25T00:07:00Z', 'd');
  assert.deepEqual(b, [
    {
      que: 'fgc',
      des_de: '2026-12-24T00:07:00Z',
      fins: '2026-12-24T02:17:00Z',
      execucions: 2,
      motiu: 'c',
    },
    { que: 'foto', des_de: '2026-12-24T00:17:00Z', fins: null, execucions: 1, motiu: 'b' },
    { que: 'fgc', des_de: '2026-12-25T00:07:00Z', fins: null, execucions: 1, motiu: 'd' },
  ]);
  assert.deepEqual(
    buitsLlargs(b, '2026-12-25T00:17:00Z').map((x) => x.que),
    ['foto'],
  );
});
