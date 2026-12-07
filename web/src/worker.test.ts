// Una crida MCP de veritat al Worker, amb uns fitxers sintètics en lloc dels de la web.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BRANCA, cataleg, DADES, trossos } from './mcp/dades.ts';
import worker, { creaMcp, llancaWorkflow, WORKFLOWS } from './worker.ts';

const procedencia = { data_consulta: '2026-11-23', fitxers: { 'govern.json': 'a'.repeat(64) } };
const govern = {
  font: 'Relació d’alts càrrecs',
  url: 'https://analisi.transparenciacatalunya.cat/d/x9au-abcn',
  data_dades: '2026-09-29',
  consellers: [{ nom: 'Persona U' }],
};
// Els fitxers que genera el build de la web.
const COMPILADA = '2026-11-23T05:10:00.000Z';
const fitxers: Record<string, unknown> = {
  'versio.json': { versio: COMPILADA },
  'dades/govern.json': govern,
  'conjunts.json': cataleg(procedencia, () => govern, BRANCA),
  ...Object.fromEntries(
    Object.entries(trossos('govern', 'a'.repeat(64), govern, '2026-11-23', BRANCA)).map(
      ([cami, tros]) => [`conjunts/${cami}`, tros],
    ),
  ),
};
const demanats: string[] = [];
let falla = false;
const env = {
  GITHUB_TOKEN: 'token-de-prova',
  GITHUB_TOKEN_SUGGERIMENTS: 'token-de-prova',
  TURNSTILE_SECRET: 'secret-de-prova',
  LIMIT_SUGGERIMENTS: { limit: async () => ({ success: true }) },
  ASSETS: {
    fetch: async (request: Request) => {
      const { pathname } = new URL(request.url);
      if (falla && pathname !== '/versio.json') return new Response('', { status: 500 });
      demanats.push(pathname);
      const fitxer = pathname.slice(1);
      return fitxer in fitxers ? Response.json(fitxers[fitxer]) : new Response('', { status: 404 });
    },
  },
};

// dades.finestraoberta.cat, amb el punter a la versió compilada o a una de més nova.
const NOVA = '2026-11-24T05:10:00.000Z';
const governNou = { ...govern, consellers: [{ nom: 'Persona Dos' }] };
const r2: Record<string, unknown> = {
  'conjunts.json': cataleg(procedencia, () => governNou, `${DADES}/versions/${NOVA}`),
  ...Object.fromEntries(
    Object.entries(
      trossos('govern', 'b'.repeat(64), governNou, '2026-11-24', `${DADES}/versions/${NOVA}`),
    ).map(([cami, tros]) => [`conjunts/${cami}`, tros]),
  ),
};
const punter = (versio: string) => ({
  versio,
  consultat: versio,
  procedencia_sha256: 'c'.repeat(64),
  resums_sha256: 'd'.repeat(64),
  execucio: 'https://github.com/Gonvar/finestra-oberta/actions/runs/1',
});
let vigent = COMPILADA;
let r2Caigut = false;
const demanatsR2: string[] = [];
let rellotge = 0;
const mcp = creaMcp(
  async (input) => {
    const url = String(input);
    demanatsR2.push(url.slice(DADES.length));
    if (r2Caigut) return new Response('', { status: 503 });
    if (url === `${DADES}/actual.json`) return Response.json(punter(vigent));
    const fitxer = url.slice(`${DADES}/versions/${NOVA}/`.length);
    return fitxer in r2 ? Response.json(r2[fitxer]) : new Response('', { status: 404 });
  },
  () => rellotge,
);

const crida = (body: object) =>
  mcp(
    new Request('https://finestraoberta.cat/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'MCP-Protocol-Version': '2025-06-18',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, ...body }),
    }),
    env,
  );

/** El missatge JSON-RPC d'una resposta, en JSON o en un esdeveniment SSE. */
async function missatge(resposta: Response) {
  const text = await resposta.text();
  const dades = text.split('\n').find((l) => l.startsWith('data:'));
  return JSON.parse(dades === undefined ? text : dades.slice(5));
}

// Va primer: la lectura que falla no es desa, i les proves següents llegeixen els fitxers bé.
test('un error intern no arriba a l’assistent amb els seus detalls', async () => {
  falla = true;
  const { result } = await missatge(
    await crida({ method: 'tools/call', params: { name: 'llistar_conjunts', arguments: {} } }),
  );
  falla = false;
  assert.equal(result.isError, true);
  assert.equal(result.content[0].text, 'Error intern en consultar la font.');
});

test('sense la versió de la compilació no tria d’on llegir', async () => {
  const llegits: string[] = [];
  const nou = creaMcp(
    async (input) => {
      llegits.push(String(input));
      return Response.json(punter(NOVA));
    },
    () => 0,
  );
  const senseVersio = {
    ...env,
    ASSETS: { fetch: async () => new Response('', { status: 500 }) },
  };
  await assert.rejects(
    nou(new Request('https://finestraoberta.cat/mcp', { method: 'POST' }), senseVersio),
    /versio\.json ha respost 500/,
  );
  assert.deepEqual(llegits, [`${DADES}/actual.json`]);
});

test('les eines són només de lectura', async () => {
  const { result } = await missatge(await crida({ method: 'tools/list' }));
  assert.deepEqual(
    result.tools.map((t: { name: string }) => t.name),
    ['llistar_conjunts', 'veure_estructura', 'consultar'],
  );
  for (const eina of result.tools) assert.equal(eina.annotations.readOnlyHint, true);
});

test('una consulta llegeix els fitxers publicats i porta la font i la verificació', async () => {
  const { result } = await missatge(
    await crida({
      method: 'tools/call',
      params: { name: 'consultar', arguments: { conjunt: 'govern', cami: 'consellers.0' } },
    }),
  );
  assert.equal(result.isError, undefined);
  const resposta = JSON.parse(result.content[0].text);
  assert.deepEqual(resposta.resultat, { nom: 'Persona U' });
  assert.equal(resposta.fonts.data_dades, '2026-09-29');
  assert.equal(resposta.verificacio.sha256, 'a'.repeat(64));
  assert.deepEqual(demanats, [
    '/versio.json',
    '/conjunts.json',
    '/conjunts/govern.json',
    '/conjunts/govern/consellers.json',
  ]);
});

const consellers = async () =>
  JSON.parse(
    (
      await missatge(
        await crida({
          method: 'tools/call',
          params: { name: 'consultar', arguments: { conjunt: 'govern', cami: 'consellers.0' } },
        }),
      )
    ).result.content[0].text,
  );

test('si actual.json va per davant de la compilació, llegeix la versió nova a R2, i el punter un cop per minut', async () => {
  demanatsR2.length = 0;
  rellotge += 60_000;
  vigent = NOVA;
  const resposta = await consellers();
  assert.deepEqual(resposta.resultat, { nom: 'Persona Dos' });
  assert.equal(resposta.verificacio.fitxer, `${DADES}/versions/${NOVA}/govern.json`);
  await consellers();
  assert.deepEqual(demanatsR2, [
    '/actual.json',
    `/versions/${NOVA}/conjunts.json`,
    `/versions/${NOVA}/conjunts/govern.json`,
    `/versions/${NOVA}/conjunts/govern/consellers.json`,
  ]);
  // Quan la web es torna a compilar, el punter torna a ser la versió dels seus propis fitxers.
  rellotge += 60_000;
  vigent = COMPILADA;
  assert.deepEqual((await consellers()).resultat, { nom: 'Persona U' });
});

test('si R2 no respon, serveix les dades de la compilació', async () => {
  rellotge += 60_000;
  r2Caigut = true;
  const resposta = await consellers();
  r2Caigut = false;
  assert.deepEqual(resposta.resultat, { nom: 'Persona U' });
  assert.equal(resposta.verificacio.sha256, 'a'.repeat(64));
});

test('una paginació començada abans d’una publicació nova falla en lloc de barrejar versions', async () => {
  const governDos = { ...govern, consellers: [{ nom: 'Persona U' }, { nom: 'Persona Dos' }] };
  const fitxersDos: Record<string, unknown> = {
    'versio.json': { versio: COMPILADA },
    'conjunts.json': cataleg(procedencia, () => governDos, BRANCA),
    ...Object.fromEntries(
      Object.entries(trossos('govern', 'a'.repeat(64), governDos, '2026-11-23', BRANCA)).map(
        ([cami, tros]) => [`conjunts/${cami}`, tros],
      ),
    ),
  };
  const envDos = {
    ...env,
    ASSETS: {
      fetch: async (request: Request) => {
        const fitxer = new URL(request.url).pathname.slice(1);
        return fitxer in fitxersDos
          ? Response.json(fitxersDos[fitxer])
          : new Response('', { status: 404 });
      },
    },
  };
  let ara = 0;
  let actual = COMPILADA;
  const mcpPag = creaMcp(
    async (input) => {
      const url = String(input);
      if (url === `${DADES}/actual.json`) return Response.json(punter(actual));
      const fitxer = url.slice(`${DADES}/versions/${NOVA}/`.length);
      return fitxer in r2 ? Response.json(r2[fitxer]) : new Response('', { status: 404 });
    },
    () => ara,
  );
  const consulta = (args: object) =>
    mcpPag(
      new Request('https://finestraoberta.cat/mcp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          'MCP-Protocol-Version': '2025-06-18',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: { name: 'consultar', arguments: args },
        }),
      }),
      envDos,
    ).then(missatge);

  const p1 = await consulta({ conjunt: 'govern', cami: 'consellers', desde: 0, quants: 1 });
  assert.equal(p1.result.isError, undefined);
  const dades1 = JSON.parse(p1.result.content[0].text);
  assert.equal(dades1.seguent, 1);
  assert.equal(dades1.versio, COMPILADA);

  // Mentre la versió no canvia, la pàgina següent funciona.
  const p2 = await consulta({
    conjunt: 'govern',
    cami: 'consellers',
    desde: dades1.seguent,
    quants: 1,
    versio: dades1.versio,
  });
  assert.equal(p2.result.isError, undefined);
  assert.deepEqual(JSON.parse(p2.result.content[0].text).resultat, [
    { index: 1, valor: { nom: 'Persona Dos' } },
  ]);

  // En publicar-se una versió nova, continuar amb la versió anterior retorna un error clar.
  ara += 60_000;
  actual = NOVA;
  const caducada = await consulta({
    conjunt: 'govern',
    cami: 'consellers',
    desde: dades1.seguent,
    quants: 1,
    versio: dades1.versio,
  });
  assert.equal(caducada.result.isError, true);
  assert.match(caducada.result.content[0].text, /s'han actualitzat.*des del principi/);
});

test('una cerca només d’espais no passa la validació', async () => {
  const { result } = await missatge(
    await crida({
      method: 'tools/call',
      params: {
        name: 'consultar',
        arguments: { conjunt: 'govern', cami: 'consellers', cerca: '   ' },
      },
    }),
  );
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /cerca/);
});

test('la resta de la web no passa pel servidor MCP', async () => {
  const resposta = await worker.fetch(
    new Request('https://finestraoberta.cat/dades/govern.json'),
    env,
  );
  assert.equal((await resposta.json()).font, 'Relació d’alts càrrecs');
});

test('el cron llança el workflow a main, amb el token', async () => {
  const crides: { url: string; init: RequestInit }[] = [];
  await llancaWorkflow(
    async (url, init) => {
      crides.push({ url: String(url), init: init as RequestInit });
      return new Response(null, { status: 204 });
    },
    'token-de-prova',
    'transport.yml',
  );
  assert.equal(crides.length, 1);
  const [{ url, init }] = crides;
  assert.equal(
    url,
    'https://api.github.com/repos/Gonvar/finestra-oberta/actions/workflows/transport.yml/dispatches',
  );
  assert.equal(init.method, 'POST');
  assert.equal(new Headers(init.headers).get('Authorization'), 'Bearer token-de-prova');
  assert.deepEqual(JSON.parse(String(init.body)), { ref: 'main' });
});

test('cada cron de wrangler.jsonc llança un workflow que existeix', () => {
  const config = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  const crons = JSON.parse(/"crons": (\[[^\]]*\])/.exec(config)![1]!) as string[];
  assert.deepEqual(crons.sort(), Object.keys(WORKFLOWS).sort());
  for (const workflow of Object.values(WORKFLOWS))
    assert.ok(
      existsSync(new URL(`../../.github/workflows/${workflow}`, import.meta.url)),
      workflow,
    );
});

test('si GitHub no accepta la crida, el cron falla i no ho amaga', async () => {
  await assert.rejects(
    llancaWorkflow(
      async () => new Response('{"message":"Bad credentials"}', { status: 401 }),
      'token-dolent',
      'transport.yml',
    ),
    /401 .*Bad credentials/,
  );
});
