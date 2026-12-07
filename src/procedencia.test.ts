// Fonts i dades sintètiques: dues URL inventades i un JSON que en depèn.
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock, test } from 'node:test';
import { getJson, getText, SourceError, TEMPS_LIMIT_MS, type Fetch } from './comun.ts';
import {
  DesquadreError,
  genera,
  reprodueix,
  verifica,
  type Construeix,
  type Procedencia,
} from './procedencia.ts';

const A = 'https://font.example/a.json';
const B = 'https://font.example/b.html';

const B_FINAL = 'https://www.font.example/b.html';

/** B redirigeix: la resposta ve d'una altra adreça. */
const font: Fetch = async (input) => {
  if (String(input) === A) return Response.json({ valor: 7 });
  const resposta = new Response('<p>Hola</p>');
  Object.defineProperty(resposta, 'url', { value: B_FINAL });
  return resposta;
};

const construeix: Construeix = async (fetchImpl, data) => ({
  'resultat.json': {
    valor: (await getJson<{ valor: number }>(fetchImpl, A)).valor,
    text: await getText(fetchImpl, B),
    data,
  },
});
const fonts = { font: construeix };

async function carpetaGenerada() {
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  await genera(carpeta, font, '2026-11-22', fonts, 0);
  return carpeta;
}

const llegeixProcedencia = async (carpeta: string) =>
  JSON.parse(await readFile(join(carpeta, 'procedencia.json'), 'utf8')) as Procedencia;

test('genera desa cada resposta amb la seva empremta, i les dades es poden reproduir', async () => {
  const carpeta = await carpetaGenerada();
  const procedencia = await llegeixProcedencia(carpeta);
  assert.equal(procedencia.grups.font!.data_consulta, '2026-11-22');
  assert.equal(procedencia.grups.font!.captures[1]!.url_resposta, B_FINAL);
  assert.deepEqual(
    procedencia.grups.font!.captures.map((c) => c.url),
    [A, B],
  );
  assert.equal(
    await readFile(join(carpeta, 'captures', procedencia.grups.font!.captures[1]!.sha256), 'utf8'),
    '<p>Hola</p>',
  );
  assert.deepEqual(await verifica(carpeta, fonts), {
    procedencia,
    fitxers: ['resultat.json'],
  });
  await rm(carpeta, { recursive: true });
});

test('una font amb neteja desa la resposta netejada, i les dades se’n reprodueixen', async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  const ambNom: Fetch = async (input, init) =>
    String(input) === A ? Response.json({ valor: 7, nom: 'Persona Inventada' }) : font(input, init);
  const sensNom = (url: string, cos: Uint8Array) => {
    assert.equal(url, A);
    const { valor } = JSON.parse(new TextDecoder().decode(cos)) as { valor: number };
    return new TextEncoder().encode(JSON.stringify({ valor }));
  };
  const rebut: string[] = [];
  const llegeixA: Construeix = async (fetchImpl) => {
    rebut.push(await (await fetchImpl(A)).text());
    return { 'a.json': { a: true } };
  };
  await genera(carpeta, ambNom, '2026-11-22', { font: construeix, a: llegeixA }, 0, {
    a: sensNom,
  });
  const procedencia = await llegeixProcedencia(carpeta);
  const [captura] = procedencia.grups.a!.captures;
  assert.equal(captura!.netejada, true);
  assert.equal(await readFile(join(carpeta, 'captures', captura!.sha256), 'utf8'), '{"valor":7}');
  assert.deepEqual(rebut, ['{"valor":7}']);
  // La neteja només és de la seva font: l'altra desa la resposta sencera.
  assert.equal(procedencia.grups.font!.captures[0]!.netejada, undefined);
  assert.match(
    await readFile(join(carpeta, 'captures', procedencia.grups.font!.captures[0]!.sha256), 'utf8'),
    /Persona Inventada/,
  );
  await verifica(carpeta, { font: construeix, a: llegeixA }, { a: sensNom });
  // La marca ha de dir el que fa el codi: ni sobra ni falta.
  await assert.rejects(
    verifica(carpeta, { font: construeix, a: llegeixA }),
    (error) => error instanceof DesquadreError && /diu que està netejada/.test(error.message),
  );
  await assert.rejects(
    verifica(carpeta, { font: construeix, a: llegeixA }, { a: sensNom, font: sensNom }),
    (error) => error instanceof DesquadreError && /no està netejada/.test(error.message),
  );
  await rm(carpeta, { recursive: true });
});

test('una resposta que no és 2xx no passa per la neteja', async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  const noTrobat: Fetch = async () => new Response('No hi és', { status: 404 });
  const tolera404: Construeix = async (fetchImpl) => ({
    'a.json': { estat: (await fetchImpl(A)).status },
  });
  const neteja = () => assert.fail('No s’havia de netejar.');
  await genera(carpeta, noTrobat, '2026-11-22', { a: tolera404 }, 0, { a: neteja });
  const [captura] = (await llegeixProcedencia(carpeta)).grups.a!.captures;
  assert.equal(captura!.netejada, undefined);
  assert.equal(await readFile(join(carpeta, 'captures', captura!.sha256), 'utf8'), 'No hi és');
  await rm(carpeta, { recursive: true });
});

test('genera esborra les còpies d’una actualització anterior', async () => {
  const carpeta = await carpetaGenerada();
  await writeFile(join(carpeta, 'captures', 'antiga'), 'x');
  await genera(carpeta, font, '2026-11-23', fonts, 0);
  await assert.rejects(readFile(join(carpeta, 'captures', 'antiga')), { code: 'ENOENT' });
  await rm(carpeta, { recursive: true });
});

test('la verificació falla si algú retoca un JSON publicat', async () => {
  const carpeta = await carpetaGenerada();
  const fitxer = join(carpeta, 'resultat.json');
  await writeFile(fitxer, (await readFile(fitxer, 'utf8')).replace('7', '8'));
  await assert.rejects(
    verifica(carpeta, fonts),
    new DesquadreError('resultat.json no és el que surt de les còpies de les fonts.'),
  );
  await rm(carpeta, { recursive: true });
});

test('la verificació falla si algú retoca una còpia d’una font', async () => {
  const carpeta = await carpetaGenerada();
  const { captures } = (await llegeixProcedencia(carpeta)).grups.font!;
  await writeFile(join(carpeta, 'captures', captures[0]!.sha256), '{"valor":8}');
  await assert.rejects(verifica(carpeta, fonts), DesquadreError);
  await assert.rejects(verifica(carpeta, fonts), /no té l'empremta/);
  await rm(carpeta, { recursive: true });
});

test('la verificació falla si les còpies no són les que demanen les dades', async () => {
  const carpeta = await carpetaGenerada();
  const procedencia = await llegeixProcedencia(carpeta);
  procedencia.grups.font!.captures.reverse();
  await writeFile(join(carpeta, 'procedencia.json'), JSON.stringify(procedencia));
  await assert.rejects(verifica(carpeta, fonts), /demanen https:\/\/font\.example\/a\.json/);
  await rm(carpeta, { recursive: true });
});

test('la verificació falla si sobra una còpia', async () => {
  const carpeta = await carpetaGenerada();
  const procedencia = await llegeixProcedencia(carpeta);
  procedencia.grups.font!.captures.push(procedencia.grups.font!.captures[0]!);
  await writeFile(join(carpeta, 'procedencia.json'), JSON.stringify(procedencia));
  await assert.rejects(verifica(carpeta, fonts), /només en fan servir 2/);
  await rm(carpeta, { recursive: true });
});

test('la verificació falla si els JSON no són els de procedencia.json', async () => {
  // Un JSON i les seves còpies d'una altra execució, barrejats amb el procedencia.json d'aquesta.
  const altra = await mkdtemp(join(tmpdir(), 'procedencia-'));
  await genera(altra, font, '2026-11-23', fonts, 0);
  const carpeta = await carpetaGenerada();
  await writeFile(join(carpeta, 'resultat.json'), await readFile(join(altra, 'resultat.json')));
  await assert.rejects(verifica(carpeta, fonts), DesquadreError);
  await rm(carpeta, { recursive: true });
  await rm(altra, { recursive: true });
});

test('genera esborra els JSON que ja no es generen', async () => {
  const carpeta = await carpetaGenerada();
  await writeFile(join(carpeta, 'antic.json'), '{}');
  await genera(carpeta, font, '2026-11-23', fonts, 0);
  await assert.rejects(readFile(join(carpeta, 'antic.json')), { code: 'ENOENT' });
  await rm(carpeta, { recursive: true });
});

test('genera no toca una carpeta que no és de dades', async () => {
  const carpeta = await carpetaGenerada();
  await writeFile(join(carpeta, 'tsconfig.json'), '{}');
  await writeFile(join(carpeta, 'README.md'), 'no és una dada');
  await assert.rejects(genera(carpeta, font, '2026-11-23', fonts, 0), /no és una carpeta de dades/);
  assert.equal(await readFile(join(carpeta, 'tsconfig.json'), 'utf8'), '{}');
  await rm(carpeta, { recursive: true });
});

test('la verificació falla, sense petar, si procedencia.json no és JSON', async () => {
  const carpeta = await carpetaGenerada();
  await writeFile(join(carpeta, 'procedencia.json'), 'null');
  await assert.rejects(verifica(carpeta, fonts), DesquadreError);
  await writeFile(join(carpeta, 'procedencia.json'), '{');
  await assert.rejects(verifica(carpeta, fonts), DesquadreError);
  await rm(carpeta, { recursive: true });
});

test('la verificació falla si una còpia diu que la font no va respondre bé', async () => {
  const carpeta = await carpetaGenerada();
  const procedencia = await llegeixProcedencia(carpeta);
  procedencia.grups.font!.captures[0]!.estat = 999;
  await writeFile(join(carpeta, 'procedencia.json'), JSON.stringify(procedencia));
  await assert.rejects(verifica(carpeta, fonts), /no té la forma esperada/);
  await rm(carpeta, { recursive: true });
});

test('la verificació falla si falta una còpia', async () => {
  const carpeta = await carpetaGenerada();
  const { captures } = (await llegeixProcedencia(carpeta)).grups.font!;
  await rm(join(carpeta, 'captures', captures[0]!.sha256));
  await assert.rejects(verifica(carpeta, fonts), DesquadreError);
  await rm(carpeta, { recursive: true });
});

test('genera torna a provar una font que talla la connexió, i només desa la resposta', async () => {
  let talls = 1;
  const fontQueTalla: Fetch = async (input, init) => {
    if (String(input) === B && talls-- > 0) throw new TypeError('fetch failed');
    return font(input, init);
  };
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  await genera(carpeta, fontQueTalla, '2026-11-22', fonts, 0);
  assert.deepEqual(
    (await llegeixProcedencia(carpeta)).grups.font!.captures.map((c) => c.url),
    [A, B],
  );
  await verifica(carpeta, fonts);
  await rm(carpeta, { recursive: true });
});

test('genera falla si la font no respon després de tres intents', async () => {
  const fontCaiguda: Fetch = async () => {
    throw new TypeError('fetch failed');
  };
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  await assert.rejects(genera(carpeta, fontCaiguda, '2026-11-22', fonts, 0), SourceError);
  await rm(carpeta, { recursive: true });
});

test('quan una font no respon, el registre en diu el motiu', async (t) => {
  const errors = t.mock.method(console, 'error', () => {});
  const causa = Object.assign(new Error('Connect Timeout Error'), {
    code: 'UND_ERR_CONNECT_TIMEOUT',
  });
  const fontCaiguda: Fetch = async () => {
    throw new TypeError('fetch failed', { cause: causa });
  };
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  await assert.rejects(genera(carpeta, fontCaiguda, '2026-11-22', fonts, 0), SourceError);
  assert.match(
    String(errors.mock.calls[0]!.arguments[0]),
    /no ha respost \(intent 1 de 3\): fetch failed: UND_ERR_CONNECT_TIMEOUT Connect Timeout Error/,
  );
  await rm(carpeta, { recursive: true });
});

test('un cos que tarda més que el temps límit de la resposta en baixar no es talla', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    let envia = () => {};
    let demanada = () => {};
    const haDemanatA = new Promise<void>((resol) => (demanada = resol));
    const fontLenta: Fetch = async (input, init) => {
      if (String(input) !== A) return font(input, init);
      demanada();
      return new Response(
        new ReadableStream({
          start: (control) => {
            // Com fetch, el cos s'atura quan s'avorta el senyal.
            init!.signal!.addEventListener('abort', () => control.error(init!.signal!.reason));
            envia = () => {
              control.enqueue(new TextEncoder().encode('{"valor":7}'));
              control.close();
            };
          },
        }),
      );
    };
    const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
    const generacio = genera(carpeta, fontLenta, '2026-11-22', fonts, 0);
    await haDemanatA;
    await new Promise((resol) => setImmediate(resol));
    mock.timers.tick(TEMPS_LIMIT_MS * 2);
    envia();
    await generacio;
    await verifica(carpeta, fonts);
    await rm(carpeta, { recursive: true });
  } finally {
    mock.timers.reset();
  }
});

test('genera torna a provar un 503 i una resposta tallada a mig cos, i només desa la bona', async () => {
  const errors: Response[] = [
    new Response('Ocupat', { status: 503 }),
    new Response(
      new ReadableStream({
        start: (control) => control.error(new TypeError('terminated')),
      }),
    ),
  ];
  const fontInestable: Fetch = async (input, init) =>
    String(input) === A && errors.length > 0 ? errors.shift()! : font(input, init);
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  await genera(carpeta, fontInestable, '2026-11-22', fonts, 0);
  const procedencia = await llegeixProcedencia(carpeta);
  assert.deepEqual(
    procedencia.grups.font!.captures.map((c) => [c.url, c.estat]),
    [
      [A, 200],
      [B, 200],
    ],
  );
  await verifica(carpeta, fonts);
  await rm(carpeta, { recursive: true });
});

test('genera no torna a provar un 404', async () => {
  let consultes = 0;
  const fontSenseA: Fetch = async (input, init) => {
    if (String(input) !== A) return font(input, init);
    consultes++;
    return new Response('No hi és', { status: 404 });
  };
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  await assert.rejects(genera(carpeta, fontSenseA, '2026-11-22', fonts, 0), /404/);
  assert.equal(consultes, 1);
  await rm(carpeta, { recursive: true });
});

test('reprodueix genera les dades amb el codi nou a partir de les còpies, sense cap font', async () => {
  const publicada = await carpetaGenerada();
  const desti = await mkdtemp(join(tmpdir(), 'reproduides-'));
  const nou: Construeix = async (fetchImpl, data) => ({
    'resultat.json': { doble: (await getJson<{ valor: number }>(fetchImpl, A)).valor * 2 },
    'text.json': { text: await getText(fetchImpl, B), data },
  });
  await reprodueix(publicada, desti, { font: nou });
  assert.deepEqual((await readdir(desti)).sort(), [
    'procedencia.json',
    'resultat.json',
    'text.json',
  ]);
  // La web hi llegeix el dia de cada font i l'empremta de cada fitxer nou.
  const { grups } = await llegeixProcedencia(desti);
  assert.equal(grups.font!.data_consulta, '2026-11-22');
  assert.deepEqual(Object.keys(grups.font!.fitxers), ['resultat.json', 'text.json']);
  assert.equal(
    grups.font!.fitxers['resultat.json'],
    createHash('sha256')
      .update(await readFile(join(desti, 'resultat.json')))
      .digest('hex'),
  );
  assert.deepEqual(JSON.parse(await readFile(join(desti, 'resultat.json'), 'utf8')), { doble: 14 });
  assert.deepEqual(JSON.parse(await readFile(join(desti, 'text.json'), 'utf8')), {
    text: '<p>Hola</p>',
    data: '2026-11-22',
  });
  await rm(publicada, { recursive: true });
  await rm(desti, { recursive: true });
});

test('reprodueix falla si el codi nou demana una URL que no és a les còpies', async () => {
  const publicada = await carpetaGenerada();
  const desti = await mkdtemp(join(tmpdir(), 'reproduides-'));
  const nou: Construeix = async (fetchImpl) => ({
    'resultat.json': await getJson(fetchImpl, 'https://font.example/c.json'),
  });
  await assert.rejects(
    reprodueix(publicada, desti, { font: nou }),
    (error) =>
      error instanceof DesquadreError &&
      /demanen https:\/\/font\.example\/c\.json/.test(error.message),
  );
  await rm(publicada, { recursive: true });
  await rm(desti, { recursive: true });
});

test('reprodueix no toca la carpeta nova si el codi nou fa servir menys còpies', async () => {
  const publicada = await carpetaGenerada();
  const desti = await mkdtemp(join(tmpdir(), 'reproduides-'));
  await writeFile(join(desti, 'anterior.json'), '{}\n');
  const nou: Construeix = async (fetchImpl) => ({
    'resultat.json': await getJson(fetchImpl, A),
  });
  await assert.rejects(reprodueix(publicada, desti, { font: nou }), DesquadreError);
  assert.deepEqual(await readdir(desti), ['anterior.json']);
  await rm(publicada, { recursive: true });
  await rm(desti, { recursive: true });
});

test('reprodueix no serveix una còpia a una petició que no és un GET', async () => {
  const publicada = await carpetaGenerada();
  const desti = await mkdtemp(join(tmpdir(), 'reproduides-'));
  const nou: Construeix = async (fetchImpl) => {
    const resposta = await fetchImpl(A, { method: 'POST', body: '{}' });
    return { 'resultat.json': await resposta.json(), 'text.json': await getText(fetchImpl, B) };
  };
  await assert.rejects(
    reprodueix(publicada, desti, { font: nou }),
    (error) => error instanceof DesquadreError && /la còpia és de null/.test(error.message),
  );
  await rm(publicada, { recursive: true });
  await rm(desti, { recursive: true });
});

// Un cercador que només respon a un POST, com el de publicacions del Parlament.
const P = 'https://font.example/cerca';
const ambPost: Fetch = async (input, init) =>
  String(input) === P
    ? Response.json({ cos: String(init!.body), metode: init!.method })
    : font(input, init);
const cerca =
  (cos: string): Construeix =>
  async (fetchImpl) => ({
    'resultat.json': await getJson<object>(fetchImpl, A).then(async (a) => ({
      a,
      cerca: await (
        await fetchImpl(P, { method: 'POST', body: new URLSearchParams({ q: cos }) })
      ).json(),
    })),
  });

test('genera desa el mètode i el cos dels POST, i la reproducció demana el mateix', async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  await genera(carpeta, ambPost, '2026-11-22', { font: cerca('vots') }, 0);
  const procedencia = await llegeixProcedencia(carpeta);
  assert.equal(procedencia.grups.font!.captures[0]!.peticio, undefined);
  assert.deepEqual(procedencia.grups.font!.captures[1]!.peticio, { metode: 'POST', cos: 'q=vots' });
  await verifica(carpeta, { font: cerca('vots') });
  await assert.rejects(
    verifica(carpeta, { font: cerca('altres') }),
    (error) => error instanceof DesquadreError && /q=altres/.test(error.message),
  );
  await rm(carpeta, { recursive: true });
});

// Dues fonts: la segona es pot fer caure.
const C = 'https://altra.example/c.json';
let caiguda = false;
const dues: Fetch = async (input, init) => {
  if (String(input) === C)
    return caiguda ? new Response('Ocupat', { status: 503 }) : Response.json({ altra: 1 });
  return font(input, init);
};
const altra: Construeix = async (fetchImpl, data) => ({
  'altra.json': { ...(await getJson<object>(fetchImpl, C)), data },
});
const duesFonts = { font: construeix, altra };

test("si una font no respon, se'n manté l'última versió i les altres s'actualitzen", async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  caiguda = false;
  await genera(carpeta, dues, '2026-11-22', duesFonts, 0);
  const altraAhir = await readFile(join(carpeta, 'altra.json'), 'utf8');

  caiguda = true;
  const { fitxers, fallades } = await genera(carpeta, dues, '2026-11-23', duesFonts, 0);
  assert.deepEqual(Object.keys(fallades), ['altra']);
  assert.match(fallades.altra!, /503/);
  assert.deepEqual(fitxers['altra.json'], { altra: 1, data: '2026-11-22' });
  assert.equal(await readFile(join(carpeta, 'altra.json'), 'utf8'), altraAhir);
  const { grups } = await llegeixProcedencia(carpeta);
  assert.equal(grups.font!.data_consulta, '2026-11-23');
  assert.equal(grups.font!.fallada, null);
  assert.equal(grups.altra!.data_consulta, '2026-11-22');
  assert.deepEqual(grups.altra!.fallada, { data: '2026-11-23', missatge: fallades.altra });
  // Les dues fonts es poden reproduir, cadascuna amb les seves còpies i el seu dia.
  await verifica(carpeta, duesFonts);

  // Si continua caiguda, la fallada diu des de quan.
  await genera(carpeta, dues, '2026-11-24', duesFonts, 0);
  assert.equal((await llegeixProcedencia(carpeta)).grups.altra!.fallada!.data, '2026-11-23');
  await verifica(carpeta, duesFonts);

  // Quan torna a respondre, la fallada desapareix.
  caiguda = false;
  await genera(carpeta, dues, '2026-11-25', duesFonts, 0);
  const tornada = (await llegeixProcedencia(carpeta)).grups.altra!;
  assert.deepEqual([tornada.data_consulta, tornada.fallada], ['2026-11-25', null]);
  await rm(carpeta, { recursive: true });
});

test("un error del codi, que no és de la font, atura l'actualització sense tocar la carpeta", async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  caiguda = false;
  await genera(carpeta, dues, '2026-11-22', duesFonts, 0);
  const abans = await readFile(join(carpeta, 'procedencia.json'), 'utf8');
  const trencada: Construeix = async () => {
    throw new TypeError('x is not iterable');
  };
  await assert.rejects(
    genera(carpeta, dues, '2026-11-23', { font: construeix, altra: trencada }, 0),
    TypeError,
  );
  assert.equal(await readFile(join(carpeta, 'procedencia.json'), 'utf8'), abans);
  await rm(carpeta, { recursive: true });
});

test("una font que no respon i no té res publicat atura l'actualització, sense tocar la carpeta", async () => {
  const carpeta = await carpetaGenerada();
  const abans = await readFile(join(carpeta, 'procedencia.json'), 'utf8');
  caiguda = true;
  await assert.rejects(genera(carpeta, dues, '2026-11-23', duesFonts, 0), /503/);
  assert.equal(await readFile(join(carpeta, 'procedencia.json'), 'utf8'), abans);
  await rm(carpeta, { recursive: true });
});

test('si no respon cap font, no es publica res', async () => {
  const carpeta = await carpetaGenerada();
  const abans = await readFile(join(carpeta, 'procedencia.json'), 'utf8');
  const res: Fetch = async () => new Response('Ocupat', { status: 503 });
  await assert.rejects(
    genera(carpeta, res, '2026-11-23', fonts, 0),
    /No s'ha pogut actualitzar cap font/,
  );
  assert.equal(await readFile(join(carpeta, 'procedencia.json'), 'utf8'), abans);
  await rm(carpeta, { recursive: true });
});

test("no es manté una font si el que se'n va publicar no surt de les seves còpies", async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  caiguda = false;
  await genera(carpeta, dues, '2026-11-22', duesFonts, 0);
  await writeFile(join(carpeta, 'altra.json'), '{"altra": 2}\n');
  caiguda = true;
  await assert.rejects(
    genera(carpeta, dues, '2026-11-23', duesFonts, 0),
    /no es pot mantenir: altra\.json no és el que surt/,
  );
  await rm(carpeta, { recursive: true });
});

test('un error del codi no es tracta com una font caiguda', async () => {
  const carpeta = await carpetaGenerada();
  const trencat: Construeix = async () => {
    throw new TypeError('error del codi');
  };
  await assert.rejects(
    genera(carpeta, font, '2026-11-23', { font: trencat }, 0),
    new TypeError('error del codi'),
  );
  await rm(carpeta, { recursive: true });
});

test('la verificació falla si procedencia.json no té les fonts del codi', async () => {
  const carpeta = await carpetaGenerada();
  await assert.rejects(verifica(carpeta, duesFonts), /té les fonts font, i el codi, font, altra/);
  await rm(carpeta, { recursive: true });
});

test("una font que respon amb una forma inesperada manté l'última versió i es diu com a incoherència", async () => {
  for (const resposta of [
    () => new Response('<html>'),
    () => new Response('No hi és', { status: 404 }),
  ]) {
    const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
    caiguda = false;
    await genera(carpeta, dues, '2026-11-22', duesFonts, 0);
    const altraAhir = await readFile(join(carpeta, 'altra.json'), 'utf8');
    const canviada: Fetch = async (input, init) =>
      String(input) === C ? resposta() : font(input, init);
    const { fallades, incoherencies } = await genera(carpeta, canviada, '2026-11-23', duesFonts, 0);
    assert.deepEqual(Object.keys(incoherencies), ['altra']);
    assert.deepEqual(fallades, incoherencies);
    assert.equal(await readFile(join(carpeta, 'altra.json'), 'utf8'), altraAhir);
    const { grups } = await llegeixProcedencia(carpeta);
    assert.equal(grups.font!.data_consulta, '2026-11-23');
    assert.deepEqual(grups.altra!.fallada, { data: '2026-11-23', missatge: incoherencies.altra });
    await verifica(carpeta, duesFonts);
    await rm(carpeta, { recursive: true });
  }
});

test('una font que no respon no és una incoherència', async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  caiguda = false;
  await genera(carpeta, dues, '2026-11-22', duesFonts, 0);
  caiguda = true;
  const { fallades, incoherencies } = await genera(carpeta, dues, '2026-11-23', duesFonts, 0);
  caiguda = false;
  assert.deepEqual(Object.keys(fallades), ['altra']);
  assert.deepEqual(incoherencies, {});
  await rm(carpeta, { recursive: true });
});

test('una font dividida en dues es reparteix les còpies publicades del grup antic', async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  caiguda = false;
  const unida: Construeix = async (fetchImpl, data, pausa) => ({
    ...(await construeix(fetchImpl, data, pausa)),
    ...(await altra(fetchImpl, data, pausa)),
  });
  await genera(carpeta, dues, '2026-11-22', { antiga: unida }, 0);
  const altraAhir = await readFile(join(carpeta, 'altra.json'), 'utf8');

  // Les còpies publicades serveixen per reproduir les fonts noves sense consultar-les.
  const desti = await mkdtemp(join(tmpdir(), 'procedencia-'));
  await reprodueix(carpeta, desti, duesFonts);
  assert.equal(await readFile(join(desti, 'altra.json'), 'utf8'), altraAhir);

  // La font nova que no respon just després de dividir-se manté la versió repartida.
  caiguda = true;
  const { fallades } = await genera(carpeta, dues, '2026-11-23', duesFonts, 0);
  caiguda = false;
  assert.deepEqual(Object.keys(fallades), ['altra']);
  assert.equal(await readFile(join(carpeta, 'altra.json'), 'utf8'), altraAhir);
  const { grups } = await llegeixProcedencia(carpeta);
  assert.deepEqual(Object.keys(grups), ['font', 'altra']);
  assert.deepEqual(
    grups.altra!.captures.map((c) => c.url),
    [C],
  );
  await verifica(carpeta, duesFonts);
  await rm(carpeta, { recursive: true });
  await rm(desti, { recursive: true });
});

test('una font nova que no venia del grup antic no impedeix repartir-lo', async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  caiguda = false;
  const unida: Construeix = async (fetchImpl, data, pausa) => ({
    ...(await construeix(fetchImpl, data, pausa)),
    ...(await altra(fetchImpl, data, pausa)),
  });
  await genera(carpeta, dues, '2026-11-22', { antiga: unida }, 0);
  const altraAhir = await readFile(join(carpeta, 'altra.json'), 'utf8');
  const nova: Construeix = async (_fetchImpl, data) => ({ 'nova.json': { data } });
  caiguda = true;
  const { fallades } = await genera(carpeta, dues, '2026-11-23', { ...duesFonts, nova }, 0);
  caiguda = false;
  assert.deepEqual(Object.keys(fallades), ['altra']);
  assert.equal(await readFile(join(carpeta, 'altra.json'), 'utf8'), altraAhir);
  assert.deepEqual(Object.keys((await llegeixProcedencia(carpeta)).grups), [
    'font',
    'altra',
    'nova',
  ]);
  await rm(carpeta, { recursive: true });
});

test('no es reparteix un grup antic si les fonts noves no en surten iguals', async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  caiguda = false;
  const unida: Construeix = async (fetchImpl, data, pausa) => ({
    ...(await construeix(fetchImpl, data, pausa)),
    ...(await altra(fetchImpl, data, pausa)),
  });
  await genera(carpeta, dues, '2026-11-22', { antiga: unida }, 0);
  const canviada: Construeix = async (fetchImpl, data) => ({
    'altra.json': { ...(await getJson<object>(fetchImpl, C)), data, nou: true },
  });
  await assert.rejects(
    reprodueix(carpeta, carpeta + '-desti', { font: construeix, altra: canviada }),
    (error) =>
      error instanceof DesquadreError && /altra\.json no surt com el publicat/.test(error.message),
  );
  await rm(carpeta, { recursive: true });
});

test("una connexió tallada i un 429 també mantenen l'última versió", async () => {
  for (const falla of [
    async () => {
      throw new TypeError('fetch failed');
    },
    async () => new Response('Massa consultes', { status: 429 }),
  ]) {
    const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
    caiguda = false;
    await genera(carpeta, dues, '2026-11-22', duesFonts, 0);
    const altraAhir = await readFile(join(carpeta, 'altra.json'), 'utf8');
    const tallada: Fetch = async (input, init) =>
      String(input) === C ? falla() : font(input, init);
    const { fallades } = await genera(carpeta, tallada, '2026-11-23', duesFonts, 0);
    assert.deepEqual(Object.keys(fallades), ['altra']);
    assert.equal(await readFile(join(carpeta, 'altra.json'), 'utf8'), altraAhir);
    await rm(carpeta, { recursive: true });
  }
});

test('una URL mal formada és un error del codi, no una font caiguda', async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  caiguda = false;
  await genera(carpeta, dues, '2026-11-22', duesFonts, 0);
  const abans = await readFile(join(carpeta, 'procedencia.json'), 'utf8');
  const malFormada: Construeix = async (fetchImpl) => ({
    'altra.json': await getJson<object>(fetchImpl, 'no és una URL'),
  });
  await assert.rejects(
    genera(carpeta, dues, '2026-11-23', { font: construeix, altra: malFormada }, 0),
    TypeError,
  );
  assert.equal(await readFile(join(carpeta, 'procedencia.json'), 'utf8'), abans);
  await rm(carpeta, { recursive: true });
});

test('no es manté una font si el codi ja no accepta les seves còpies', async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'procedencia-'));
  caiguda = false;
  await genera(carpeta, dues, '2026-11-22', duesFonts, 0);
  const exigent: Construeix = async (fetchImpl, data) => {
    const dades = await getJson<object>(fetchImpl, C);
    if (!Object.hasOwn(dades, 'nou')) throw new SourceError('La font no té el camp nou.');
    return { 'altra.json': { ...dades, data } };
  };
  caiguda = true;
  await assert.rejects(
    genera(carpeta, dues, '2026-11-23', { font: construeix, altra: exigent }, 0),
    /no es pot mantenir: La font no té el camp nou/,
  );
  await rm(carpeta, { recursive: true });
});
