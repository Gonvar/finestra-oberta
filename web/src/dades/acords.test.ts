import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acordsEnText, nomDocument, totalAcords } from './acords.ts';

test('el document es diu pel lloc on és: el DOGC o el PDF de l’acord', () => {
  assert.equal(nomDocument('https://dogc.gencat.cat/ca/document-del-dogc/?documentId=1'), 'DOGC');
  assert.equal(
    nomDocument('https://documents.dadesobertes.gencat.cat/acordsgovern/docs/SIG26XXX0001.pdf'),
    'PDF',
  );
});

test('un document en un lloc desconegut atura el build', () => {
  assert.throws(() => nomDocument('https://exemple.cat/acord.pdf'), /lloc desconegut/);
  assert.throws(
    () => nomDocument('https://documents.dadesobertes.gencat.cat/acordsgovern/docs/'),
    /lloc desconegut/,
  );
});

test('compta els acords de totes les sessions', () => {
  assert.equal(totalAcords([{ acords: [1, 2] }, { acords: [] }, { acords: [3] }]), 3);
  assert.equal(totalAcords([]), 0);
});

test('acord o acords, segons quants', () => {
  const nombre = (n: number) => new Intl.NumberFormat('ca').format(n);
  assert.equal(acordsEnText(1, nombre), '1 acord');
  assert.equal(acordsEnText(1234, nombre), '1.234 acords');
});
