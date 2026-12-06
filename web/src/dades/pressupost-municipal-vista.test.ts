import { test } from 'node:test';
import assert from 'node:assert/strict';
import { despesaMunicipal } from './pressupost-municipal-vista.ts';

const politica = (codi: string, pressupost: number, gastat: number) => ({
  codi,
  politica: `Política ${codi}`,
  credits_definitius: pressupost,
  obligacions_reconegudes: gastat,
  pagaments: gastat / 2,
});

test('compara el pressupost amb el gastat i reparteix de cada 100 € gastats', () => {
  const d = despesaMunicipal({
    codi: '080193',
    ens: 'Ajuntament A',
    exercici: 2025,
    politiques: [
      politica('16', 400, 200),
      politica('32', 500, 299),
      politica('01', 100, 0),
      politica('92', 0, 1),
    ],
  });
  assert.equal(d.pressupost, 1000);
  assert.equal(d.gastat, 500);
  assert.equal(d.pagat, 250);
  assert.equal(d.partGastada, 0.5);
  // De més a menys gastat; la que no va gastar res no hi surt, i els euros sumen 100.
  assert.deepEqual(
    d.politiques.map((p) => [p.clau, p.quadres]),
    [
      ['32', 60],
      ['16', 40],
      ['92', 0],
    ],
  );
});

test('no reparteix res si el pressupost o el gastat no passen de zero', () => {
  const liquidacio = (pressupost: number, gastat: number) => ({
    codi: '080193',
    ens: 'Ajuntament A',
    exercici: 2025,
    politiques: [politica('16', pressupost, gastat)],
  });
  assert.equal(despesaMunicipal(liquidacio(0, 10)), null);
  assert.equal(despesaMunicipal(liquidacio(10, 0)), null);
});
