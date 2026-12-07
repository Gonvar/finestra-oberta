// Un dades.finestraoberta.cat fals, amb dades sintètiques, no captures reals.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { baixa, esCompleta } from './baixa.ts';

const ADRECA = 'https://exemple.cat';
const VERSIO = '2026-11-30T08:27:51.345Z';
const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

function bucket({ govern = '{"font":"Govern"}\n', resums = '{"sessions":[]}\n' } = {}) {
  const procedencia = JSON.stringify({
    grups: {
      govern: {
        data_consulta: '2026-11-30',
        fitxers: { 'govern.json': sha256('{"font":"Govern"}\n') },
        captures: [{ consultat: VERSIO }, { consultat: '2026-11-30T08:00:00.000Z' }],
      },
    },
  });
  const objectes: Record<string, string> = {
    'actual.json': JSON.stringify({
      versio: VERSIO,
      consultat: VERSIO,
      procedencia_sha256: sha256(procedencia),
      resums_sha256: sha256('{"sessions":[]}\n'),
      execucio: 'https://github.com/Gonvar/finestra-oberta/actions/runs/1',
    }),
    [`versions/${VERSIO}/procedencia.json`]: procedencia,
    [`versions/${VERSIO}/resums.json`]: resums,
    [`versions/${VERSIO}/govern.json`]: govern,
  };
  return (async (input: string | URL | Request) => {
    const cami = String(input).slice(ADRECA.length + 1);
    return cami in objectes ? new Response(objectes[cami]) : new Response('', { status: 404 });
  }) as typeof fetch;
}

test('baixa la versió del punter, amb els fitxers tal com són', async () => {
  const fitxers = await baixa(bucket(), ADRECA);
  assert.deepEqual([...fitxers.keys()].sort(), ['govern.json', 'procedencia.json', 'resums.json']);
  assert.equal(fitxers.get('govern.json')!.toString(), '{"font":"Govern"}\n');
});

test("falla si un fitxer no té l'empremta de procedencia.json", async () => {
  await assert.rejects(baixa(bucket({ govern: '{"font":"Una altra"}\n' }), ADRECA), /govern\.json/);
});

test("falla si resums.json no té l'empremta del punter", async () => {
  await assert.rejects(baixa(bucket({ resums: '{}\n' }), ADRECA), /resums\.json/);
});

test('esCompleta només accepta una carpeta amb resums.json i tots els fitxers signats íntegres', async (t) => {
  const carpeta = mkdtempSync(join(tmpdir(), 'finestra-oberta-dades-'));
  t.after(() => rmSync(carpeta, { recursive: true, force: true }));

  assert.equal(esCompleta(join(carpeta, 'no-existeix')), false);
  assert.equal(esCompleta(carpeta), false);

  const fitxers = await baixa(bucket(), ADRECA);
  for (const [fitxer, bytes] of fitxers) writeFileSync(join(carpeta, fitxer), bytes);
  assert.equal(esCompleta(carpeta), true);

  // Un fitxer alterat deixa la carpeta incompleta.
  writeFileSync(join(carpeta, 'govern.json'), '{"font":"Canviat"}\n');
  assert.equal(esCompleta(carpeta), false);

  // Sense resums.json tampoc no és completa.
  writeFileSync(join(carpeta, 'govern.json'), fitxers.get('govern.json')!);
  unlinkSync(join(carpeta, 'resums.json'));
  assert.equal(esCompleta(carpeta), false);
});
