import { test } from 'node:test';
import assert from 'node:assert/strict';
import { concessionsEnText, NO_PUBLICABLE, resum } from './subvencions-vista.ts';

const fila = (
  administracio: string,
  organisme: string,
  beneficiari: string | null,
  concessions: number,
  import_: number,
) => ({
  administracio,
  organisme_codi: organisme,
  organisme,
  beneficiari,
  concessions,
  import: import_,
});

const files = [
  fila('Local', 'Ajuntament A', 'Entitat X', 2, 30),
  fila('Local', 'Ajuntament A', NO_PUBLICABLE, 10, 20),
  fila('Generalitat', 'Departament B', 'Entitat X', 1, 40),
  fila('Generalitat', 'Departament B', 'Empresa Y', 1, 60),
  fila('Generalitat', 'Departament B', null, 1, 5),
];

test('suma per administració i per organisme, de més a menys diners', () => {
  const r = resum(files);
  assert.deepEqual(r.total, { concessions: 15, import: 155 });
  assert.deepEqual(
    r.administracions.map((a) => [a.nom, a.concessions, a.import]),
    [
      ['Generalitat', 3, 105],
      ['Local', 12, 50],
    ],
  );
  assert.deepEqual(
    r.organismes.map((o) => [o.nom, o.detall, o.import]),
    [
      ['Departament B', 'Generalitat', 105],
      ['Ajuntament A', 'Local', 50],
    ],
  );
});

test('un beneficiari suma el que rep de tots els organismes', () => {
  assert.deepEqual(
    resum(files).beneficiaris.map((b) => [b.nom, b.concessions, b.import]),
    [
      ['Entitat X', 3, 70],
      ['Empresa Y', 1, 60],
    ],
  );
});

test('les persones que la font no publica i les files sense beneficiari es compten a part', () => {
  const r = resum(files);
  assert.deepEqual(r.noPublicables, { concessions: 10, import: 20 });
  assert.deepEqual(r.senseBeneficiari, { concessions: 1, import: 5 });
  assert.ok(!r.beneficiaris.some((b) => b.nom === NO_PUBLICABLE));
});

test('un «no publicable» escrit d’una altra manera atura el build', () => {
  assert.throws(() => resum([fila('L', 'O', 'BENEF. NO PUBLICABLE', 1, 10)]), /no es pot distingir/);
});

test('si empaten, van per ordre alfabètic', () => {
  const r = resum([fila('L', 'O', 'Bé', 1, 10), fila('L', 'O', 'Àlia', 1, 10)]);
  assert.deepEqual(
    r.beneficiaris.map((b) => b.nom),
    ['Àlia', 'Bé'],
  );
});

test('una concessió en singular', () => {
  const n = (x: number) => String(x);
  assert.equal(concessionsEnText(1, n), '1 concessió');
  assert.equal(concessionsEnText(2, n), '2 concessions');
});
