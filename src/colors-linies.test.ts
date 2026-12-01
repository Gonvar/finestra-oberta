// Un GTFS sintètic amb la forma del de Renfe de l'1/12/2026: els camps omplerts amb espais i rutes
// de diversos nuclis. Les rutes i els colors d'FGC també són de prova.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { colorsRodalies, construirColorsLinies, fitxerZip, GTFS_RENFE } from './colors-linies.ts';
import { SourceError, type Fetch } from './comun.ts';

/** Un ZIP mínim amb un fitxer comprimit amb deflate. */
function zip(nom: string, text: string) {
  const dades = deflateRawSync(Buffer.from(text));
  const n = Buffer.from(nom);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(dades.length, 18);
  local.writeUInt16LE(n.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(dades.length, 20);
  central.writeUInt16LE(n.length, 28);
  central.writeUInt32LE(0, 42);
  const inici = 30 + n.length + dades.length;
  const fi = Buffer.alloc(22);
  fi.writeUInt32LE(0x06054b50, 0);
  fi.writeUInt16LE(1, 10);
  fi.writeUInt32LE(46 + n.length, 12);
  fi.writeUInt32LE(inici, 16);
  return new Uint8Array(Buffer.concat([local, n, dades, central, n, fi]));
}

const ROUTES = [
  'route_id,route_short_name,route_long_name,route_type,route_color,route_text_color   ',
  '51T0001R1  ,R1  ,Origen                 -Destí                 ,2,7DBCEC,FFFFFF   ',
  '51T0002R1  ,R1  ,Destí                  -Origen                ,2,7DBCEC,FFFFFF   ',
  '51T0003R2N ,R2N ,Origen                 -Destí                 ,2,d0df00,FFFFFF   ',
  '10T0001C1  ,C1  ,Origen                 -Destí                 ,2,123456,FFFFFF   ',
].join('\r\n');

test('colorsRodalies: una entrada per línia del nucli 51, amb el color en majúscules', () => {
  assert.deepEqual(colorsRodalies(ROUTES), { R1: '#7DBCEC', R2N: '#D0DF00' });
});

test('colorsRodalies: dos colors per a la mateixa línia són un error', () => {
  const amb = `${ROUTES}\n51T0004R1  ,R1  ,A-B,2,000000,FFFFFF`;
  assert.throws(() => colorsRodalies(amb), SourceError);
});

test('colorsRodalies: un color que no és hexadecimal és un error', () => {
  assert.throws(
    () => colorsRodalies(`${ROUTES}\n51T0005R3  ,R3  ,A-B,2,vermell,FFFFFF`),
    SourceError,
  );
});

test('colorsRodalies: una ruta amb el color buit no en dona cap a la línia', () => {
  assert.deepEqual(colorsRodalies(`${ROUTES}\n51T0006R7  ,R7  ,A-B,2,      ,FFFFFF`), {
    R1: '#7DBCEC',
    R2N: '#D0DF00',
  });
});

test('colorsRodalies: sense cap línia del nucli 51 és un error', () => {
  assert.throws(() => colorsRodalies(ROUTES.split('\r\n').slice(0, 1).join('\n')), SourceError);
});

test('fitxerZip: llegeix un fitxer comprimit i diu quan no hi és', () => {
  const z = zip('routes.txt', ROUTES);
  assert.equal(new TextDecoder().decode(fitxerZip(z, 'routes.txt')), ROUTES);
  assert.throws(() => fitxerZip(z, 'stops.txt'), SourceError);
  assert.throws(() => fitxerZip(new Uint8Array(40), 'routes.txt'), SourceError);
});

test('construirColorsLinies: Rodalies del GTFS de Renfe i FGC de gtfs_routes', async () => {
  const fetchFals: Fetch = async (input) => {
    const url = String(input);
    if (url === GTFS_RENFE) return new Response(zip('routes.txt', ROUTES));
    if (url.includes('/gtfs_routes/exports/json'))
      return Response.json([
        { route_short_name: 'S1', route_color: 'EF7900' },
        { route_short_name: 'S1', route_color: 'EF7900' },
        { route_short_name: 'BusX', route_color: null },
        { route_short_name: 'L9', route_color: '' },
      ]);
    throw new Error(`URL inesperada: ${url}`);
  };
  const colors = await construirColorsLinies(fetchFals);
  assert.deepEqual(colors.rodalies, { R1: '#7DBCEC', R2N: '#D0DF00' });
  assert.deepEqual(colors.fgc, { S1: '#EF7900' });
});

test('construirColorsLinies: dos colors d’FGC per a la mateixa línia són un error', async () => {
  const fetchFals: Fetch = async (input) =>
    String(input) === GTFS_RENFE
      ? new Response(zip('routes.txt', ROUTES))
      : Response.json([
          { route_short_name: 'S1', route_color: 'EF7900' },
          { route_short_name: 'S1', route_color: '000000' },
        ]);
  await assert.rejects(construirColorsLinies(fetchFals), SourceError);
});

test('construirColorsLinies: demana la font d’FGC quan ja té la de Renfe, perquè les còpies surtin en ordre', async () => {
  const demanades: string[] = [];
  let renfeRebuda = false;
  const fetchImpl: Fetch = async (input) => {
    const url = String(input);
    demanades.push(url);
    if (url === GTFS_RENFE) {
      // Renfe tarda més que FGC: amb les dues consultes alhora, FGC respondria primer.
      await new Promise((resolve) => setTimeout(resolve, 20));
      renfeRebuda = true;
      return new Response(zip('routes.txt', ROUTES));
    }
    assert.equal(renfeRebuda, true, 'FGC es demana abans que Renfe hagi respost');
    return Response.json([{ route_short_name: 'S1', route_color: '0BA0E0' }]);
  };
  await construirColorsLinies(fetchImpl);
  assert.equal(demanades[0], GTFS_RENFE);
  assert.equal(demanades.length, 2);
});
