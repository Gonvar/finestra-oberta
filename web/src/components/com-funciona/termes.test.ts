import assert from 'node:assert/strict';
import { test } from 'node:test';
import { terme, termes } from './termes.ts';

test('cada terme surt una sola vegada al glossari', () => {
  const ids = termes.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('el glossari va per ordre alfabètic del nom', () => {
  const noms = termes.map((t) => t.nom);
  assert.deepEqual(
    noms,
    [...noms].sort((a, b) => a.localeCompare(b, 'ca')),
  );
});

test('un terme que no és al glossari atura el build', () => {
  assert.throws(() => terme('no-existeix'), /no-existeix/);
});

test('el decret llei i la convalidació es diuen igual a tot el web', () => {
  assert.match(terme('decret-llei').definicio, /necessitat extraordinària i urgent/);
  assert.match(terme('decret-llei').definicio, /convalidar o deixa de valer/);
  assert.match(terme('convalidar').definicio, /decret llei/);
});

test('«gastat» diu com en diu la font', () => {
  assert.match(terme('gastat').definicio, /obligacions reconegudes/);
});

test('els termes que expliquen les altres seccions del web són al glossari', () => {
  const fora = [
    'acord-govern',
    'adjudicar',
    'adjudicatari',
    'alt-carrec',
    'bases-reguladores',
    'borsa-de-treball',
    'cap-de-llista',
    'capitol',
    'comissio',
    'concurrencia',
    'concurs',
    'convocatoria',
    'declaracio-activitats',
    'dogc',
    'funcionari',
    'galetes',
    'grup-interes',
    'grup-titulacio',
    'import-contracte',
    'ingressat',
    'interi',
    'lectura-unica',
    'lliure-designacio',
    'llistes-obertes',
    'municipi-del-mig',
    'oposicio',
    'persona-juridica',
    'personal-eventual',
    'personal-laboral',
    'ponencia',
    'pressupost-definitiu',
    'resolucio',
    'seccio',
    'sector-public',
    'sessio',
    'sessions-organs',
    'seu-electronica',
    'tinent-alcalde',
  ];
  for (const id of fora) assert.ok(terme(id).definicio.length > 0, id);
});
