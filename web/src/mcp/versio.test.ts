// Dades sintètiques amb la forma dels fitxers de la branca dades, no captures reals.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { creaDades } from './dades.ts';
import { versio } from './versio.ts';

const BASE = 'https://exemple.cat/versions/2026-11-30T08:27:51.345Z';
// Amb el format de la branca, que no és el de JSON.stringify: s'ha de publicar tal com és.
const govern = Buffer.from(
  '{\n  "font": "Relació d’alts càrrecs",\n  "data_dades": "2026-09-29",\n  "consellers": [{ "nom": "Persona U" }]\n}\n',
);
const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
const procedencia = (empremta: string) =>
  Buffer.from(
    JSON.stringify({
      grups: { govern: { data_consulta: '2026-11-30', fitxers: { 'govern.json': empremta } } },
    }),
  );
const resums = Buffer.from('{"sessions":[]}\n');

function branca(fitxers: Record<string, Buffer>) {
  return (fitxer: string) => {
    const bytes = fitxers[fitxer];
    if (!bytes) throw new Error(`no hi és: ${fitxer}`);
    return bytes;
  };
}

test('publica els fitxers de la branca tal com són i els trossos que llegeix /mcp, verificats a la versió', async () => {
  const fitxers = versio(
    branca({
      'procedencia.json': procedencia(sha256(govern)),
      'resums.json': resums,
      'govern.json': govern,
    }),
    BASE,
  );
  assert.equal(fitxers.get('govern.json'), govern);
  assert.equal(fitxers.get('resums.json'), resums);
  assert.deepEqual(fitxers.get('procedencia.json'), procedencia(sha256(govern)));

  const dades = creaDades(async (cami) => {
    const text = fitxers.get(cami);
    if (text === undefined) throw new Error(`no hi és: ${cami}`);
    return text.toString();
  });
  const { conjunts } = await dades.llistar();
  assert.deepEqual(conjunts[0]!.verificacio, {
    fitxer: `${BASE}/govern.json`,
    sha256: sha256(govern),
    procedencia: `${BASE}/procedencia.json`,
    com_verificar:
      'https://github.com/Gonvar/finestra-oberta/blob/main/docs/institucions.md#com-comprovar-que-les-dades-s%C3%B3n-de-la-font',
  });
  const resposta = await dades.consulta('govern', {
    cami: 'consellers.0.nom',
    desde: 0,
    quants: 1,
  });
  assert.ok('resultat' in resposta);
  assert.equal(resposta.resultat, 'Persona U');
});

test("no publica res si un fitxer no té l'empremta que diu procedencia.json", () => {
  assert.throws(
    () =>
      versio(
        branca({
          'procedencia.json': procedencia('c'.repeat(64)),
          'resums.json': resums,
          'govern.json': govern,
        }),
        BASE,
      ),
    /govern\.json té l'empremta [0-9a-f]{64}, i procedencia\.json diu c{64}\./,
  );
});
