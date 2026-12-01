// La bústia de la portada, amb Turnstile, el límit i GitHub sintètics.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cosIssue, rebSuggeriment, titolIssue, type EnvSuggeriments } from './suggeriments.ts';

const peticio = (cos: unknown, ip: string | null = '192.0.2.1') =>
  new Request('https://finestraoberta.cat/suggeriments', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(ip === null ? {} : { 'CF-Connecting-IP': ip }),
    },
    body: JSON.stringify(cos),
  });

function prepara({ huma = true, dinsDelLimit = true } = {}) {
  const crides: { url: string; init: RequestInit }[] = [];
  const claus: string[] = [];
  const env: EnvSuggeriments = {
    GITHUB_TOKEN_SUGGERIMENTS: 'token-de-prova',
    TURNSTILE_SECRET: 'secret-de-prova',
    LIMIT_SUGGERIMENTS: {
      limit: async ({ key }) => {
        claus.push(key);
        return { success: dinsDelLimit };
      },
    },
  };
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    crides.push({ url: String(url), init: init as RequestInit });
    if (String(url).startsWith('https://challenges.cloudflare.com/'))
      return Response.json({ success: huma, action: 'bustia', hostname: 'finestraoberta.cat' });
    return Response.json(
      { html_url: 'https://github.com/Gonvar/finestra-oberta/issues/1' },
      { status: 201 },
    );
  }) as typeof fetch;
  return { env, fetchImpl, crides, claus };
}

const TEXT = 'Voldria veure també les dades de les diputacions.';

test('un suggeriment vàlid obre una issue amb l’etiqueta i retorna l’enllaç', async () => {
  const { env, fetchImpl, crides, claus } = prepara();
  const resposta = await rebSuggeriment(
    peticio({ text: `  ${TEXT}  `, token: 't' }),
    env,
    fetchImpl,
  );
  assert.equal(resposta.status, 201);
  assert.deepEqual(await resposta.json(), {
    url: 'https://github.com/Gonvar/finestra-oberta/issues/1',
  });
  assert.deepEqual(claus, ['192.0.2.1']);
  const [turnstile, github] = crides;
  assert.equal(String(turnstile.init.body), 'secret=secret-de-prova&response=t');
  assert.equal(github.url, 'https://api.github.com/repos/Gonvar/finestra-oberta/issues');
  assert.equal(new Headers(github.init.headers).get('Authorization'), 'Bearer token-de-prova');
  const issue = JSON.parse(String(github.init.body));
  assert.deepEqual(issue.labels, ['suggeriment']);
  assert.equal(issue.title, `Suggeriment: ${TEXT}`);
  assert.ok(issue.body.includes(`\`\`\`text\n${TEXT}\n\`\`\``));
});

test('sense passar Turnstile no s’obre cap issue', async () => {
  const { env, fetchImpl, crides } = prepara({ huma: false });
  const resposta = await rebSuggeriment(peticio({ text: TEXT, token: 't' }), env, fetchImpl);
  assert.equal(resposta.status, 403);
  assert.equal(crides.length, 1);
});

test('un token d’una altra acció o d’un altre lloc no val', async () => {
  for (const resposta of [
    { success: true, action: 'altra', hostname: 'finestraoberta.cat' },
    { success: true, action: 'bustia', hostname: 'exemple.com' },
    { success: true, action: 'bustia', hostname: 'finestraoberta.cat.exemple.com' },
  ]) {
    const { env, crides } = prepara();
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      crides.push({ url: String(url), init: init as RequestInit });
      return Response.json(resposta);
    }) as typeof fetch;
    const r = await rebSuggeriment(peticio({ text: TEXT, token: 't' }), env, fetchImpl);
    assert.equal(r.status, 403);
    assert.equal(crides.length, 1);
  }
});

test('per sobre del límit no es consulta ni Turnstile ni GitHub', async () => {
  const { env, fetchImpl, crides } = prepara({ dinsDelLimit: false });
  const resposta = await rebSuggeriment(peticio({ text: TEXT, token: 't' }), env, fetchImpl);
  assert.equal(resposta.status, 429);
  assert.equal(crides.length, 0);
});

test('un text massa curt, massa llarg o sense token no passa', async () => {
  for (const cos of [
    { text: 'curt', token: 't' },
    { text: 'a'.repeat(2001), token: 't' },
    { text: TEXT },
    { text: TEXT, token: '' },
  ]) {
    const { env, fetchImpl, crides } = prepara();
    assert.equal((await rebSuggeriment(peticio(cos), env, fetchImpl)).status, 400);
    assert.equal(crides.length, 0);
  }
});

test('només accepta POST', async () => {
  const { env, fetchImpl } = prepara();
  const resposta = await rebSuggeriment(
    new Request('https://finestraoberta.cat/suggeriments'),
    env,
    fetchImpl,
  );
  assert.equal(resposta.status, 405);
});

test('si GitHub no crea la issue, és un error', async () => {
  const { env } = prepara();
  const falla = (async (url: string | URL | Request) =>
    String(url).startsWith('https://challenges.cloudflare.com/')
      ? Response.json({ success: true, action: 'bustia', hostname: 'finestraoberta.cat' })
      : new Response('Bad credentials', { status: 401 })) as typeof fetch;
  await assert.rejects(rebSuggeriment(peticio({ text: TEXT, token: 't' }), env, falla), /401/);
});

test('el text no es pot escapar del bloc de codi', () => {
  const cos = cosIssue('hola @algu\n```\n![x](y)\n````');
  assert.ok(cos.includes('`````text\nhola @algu\n```\n![x](y)\n````\n`````\n'));
});

test('el títol és la primera línia, escurçada', () => {
  assert.equal(titolIssue('Primera\nsegona'), 'Suggeriment: Primera');
  assert.equal(titolIssue('a'.repeat(100)), `Suggeriment: ${'a'.repeat(69)}…`);
});
