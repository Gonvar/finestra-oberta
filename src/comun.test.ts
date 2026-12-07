import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getJson, run, SourceError, type Fetch } from './comun.ts';

test('getJson no exposa el cos de la resposta quan la font no torna JSON', async () => {
  const fetchImpl: Fetch = async (input) =>
    new Response(`<html>Error en consultar ${String(input)}</html>`, {
      status: 200,
      headers: { 'Content-Type': 'text/html' },
    });
  const resultat = await run('Font de prova', () =>
    getJson(fetchImpl, 'https://api.tmb.cat/v1/alerts?app_id=id-secret&app_key=clau-secreta'),
  );
  assert.equal(resultat.isError, true);
  const missatge = resultat.content[0]!.text;
  assert.equal(missatge, 'La font no ha tornat JSON.');
  assert.doesNotMatch(missatge, /id-secret|clau-secreta|app_id|app_key/);
});

test('getJson distingeix un error XML (com els WFS) sense incloure el cos', async () => {
  const wfs: Fetch = async () =>
    new Response(
      '<?xml version="1.0" encoding="UTF-8"?><ows:ExceptionReport><ows:ExceptionText>secret-intern</ows:ExceptionText></ows:ExceptionReport>',
      { status: 200, headers: { 'Content-Type': 'application/xml' } },
    );
  await assert.rejects(getJson(wfs, 'https://geoserveis.icgc.cat/wfs'), (error: unknown) => {
    assert.ok(error instanceof SourceError);
    assert.equal(error.message, 'La font no ha tornat JSON, sinó un error en XML.');
    assert.doesNotMatch(error.message, /secret-intern/);
    return true;
  });
});
