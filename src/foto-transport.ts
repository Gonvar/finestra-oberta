// Fa una foto del transport públic i posa al dia el resum del dia i el resum general:
//   node src/foto-transport.ts <carpeta>
// A <carpeta>/entrada hi ha d'haver el que ja s'ha publicat: dies/<dia>.json d'avui, resum.json,
// rodalies.csv i fgc.csv, si n'hi ha. Escriu a <carpeta>/sortida el que s'ha de publicar, amb la còpia
// comprimida de cada resposta. Si una font falla, surt amb un error i no escriu res, tret que sigui
// FGC que no respon: llavors la foto es fa sense FGC i ho diu.
// Per refer el resum i els CSV, a <carpeta>/entrada/dies hi ha d'haver tots els dies publicats, i ni
// el resum ni els CSV: es tornen a fer de zero a partir dels dies.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { FontNoRespon, SourceError } from './comun.ts';
import {
  actualitzaPublicat,
  afegeixFoto,
  baixaAmbReintents,
  construeixFoto,
  decodifica,
  empremta,
  FONTS,
  FONTS_FGC,
  type Captura,
  type DiaDesat,
  type Font,
  type Foto,
  type Resum,
} from './historic.ts';
import { clauTmb } from './operadors.ts';

const carpeta = process.argv[2];
if (!carpeta) {
  console.error('Indica la carpeta: node src/foto-transport.ts <carpeta>');
  process.exit(1);
}

/** Un fitxer que pot no existir encara: el primer dia, o la primera foto del dia. */
async function llegeixSiHiEs(fitxer: string): Promise<string | null> {
  try {
    return await readFile(fitxer, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

/** Els dies que hi ha a l'entrada: només el d'avui, o tots quan es refà el resum. */
async function llegeixDies(carpeta: string): Promise<DiaDesat[]> {
  let noms: string[];
  try {
    noms = await readdir(carpeta);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
  return Promise.all(
    noms.map(async (n) => JSON.parse(await readFile(join(carpeta, n), 'utf8')) as DiaDesat),
  );
}

const escriu = async (fitxer: string, contingut: string | Uint8Array) => {
  await mkdir(join(fitxer, '..'), { recursive: true });
  await writeFile(fitxer, contingut);
};

try {
  const tmb = clauTmb();
  const totes = Object.keys(FONTS) as Font[];
  const baixaFont = (f: Font) => baixaAmbReintents(fetch, FONTS[f], f.startsWith('tmb') ? tmb : {});
  const esFgc = (f: Font) => (FONTS_FGC as readonly Font[]).includes(f);
  const [altres, deFgc] = await Promise.all([
    Promise.all(totes.filter((f) => !esFgc(f)).map(async (f) => [f, await baixaFont(f)] as const)),
    // Només es perdona que FGC no respongui o digui que ara no pot (429 o 5xx). Un altre estat, com
    // un 404 per una adreça canviada, o una resposta que no s'entén, continua aturant la foto.
    Promise.all(FONTS_FGC.map(async (f) => [f, await baixaFont(f)] as const)).catch(
      (error: unknown) => {
        if (!(error instanceof FontNoRespon)) throw error;
        return error.message;
      },
    ),
  ]);
  // L'hora de la foto és la de quan han arribat totes les respostes: amb els reintents, pot passar
  // més d'un minut des que es demana la primera.
  const consultat = new Date().toISOString();
  const fgcNoHaRespost = typeof deFgc === 'string' ? deFgc : null;
  if (fgcNoHaRespost !== null) console.log(`::warning::La foto es fa sense FGC: ${fgcNoHaRespost}`);
  const cossos = Object.fromEntries([
    ...altres,
    ...(typeof deFgc === 'string' ? [] : deFgc),
  ]) as Partial<Record<Font, Uint8Array>>;
  const fonts = totes.filter((f) => cossos[f] !== undefined);
  const cos = (f: Font) => cossos[f] as Uint8Array;
  const respostes = Object.fromEntries(fonts.map((f) => [f, decodifica(cos(f), f)]));
  const sense = construeixFoto(respostes, consultat, fgcNoHaRespost);
  const { dia, hora, instant } = sense;
  const prefix = `${dia}/${instant}`;
  const captures: Captura[] = fonts.map((font) => ({
    font,
    url: FONTS[font],
    sha256: empremta(cos(font)),
    fitxer: `captures/${prefix}-${font}.json.gz`,
  }));
  const foto: Foto = { ...sense, captures };

  const entrada = join(carpeta, 'entrada');
  const desats = await llegeixDies(join(entrada, 'dies'));
  const diaNou = afegeixFoto(desats.find((d) => d.dia === dia) ?? null, foto);
  const resumDesat = await llegeixSiHiEs(join(entrada, 'resum.json'));
  // Normalment a l'entrada només hi ha el dia d'avui. Quan es refà, hi són tots, sense resum ni CSV.
  const altresDies = desats.filter((d) => d.dia !== dia);
  const { resum, csv } = actualitzaPublicat(
    {
      resum: resumDesat === null ? null : (JSON.parse(resumDesat) as Resum),
      csv: {
        rodalies: await llegeixSiHiEs(join(entrada, 'rodalies.csv')),
        fgc: await llegeixSiHiEs(join(entrada, 'fgc.csv')),
      },
    },
    [diaNou, ...altresDies],
    foto,
  );

  const sortida = join(carpeta, 'sortida');
  for (const c of captures) await escriu(join(sortida, c.fitxer), gzipSync(cos(c.font)));
  await escriu(join(sortida, 'fotos', `${prefix}.json`), JSON.stringify(foto));
  await escriu(join(sortida, 'dies', `${dia}.json`), JSON.stringify(diaNou));
  await escriu(join(sortida, 'resum.json'), JSON.stringify(resum));
  await escriu(join(sortida, 'rodalies.csv'), csv.rodalies);
  await escriu(join(sortida, 'fgc.csv'), csv.fgc);
  const linies = Object.values(foto.rodalies.linies);
  console.log(
    `Foto del ${dia} a les ${hora}: ${linies.reduce((n, l) => n + Object.keys(l.retards).length, 0)} trens de Rodalies, ` +
      ('linies' in foto.fgc
        ? `${Object.values(foto.fgc.linies).reduce((n, l) => n + Object.keys(l).length, 0)} d'FGC i `
        : "cap d'FGC, que no ha respost, i ") +
      `${foto.avisos_rodalies.avisos.length} avisos de Rodalies i ${foto.tmb.metro.length + foto.tmb.bus.length} de TMB. El dia en porta ${diaNou.fotos.length}.` +
      (resumDesat === null && altresDies.length > 0
        ? ` El resum i els CSV s'han refet amb ${altresDies.length + 1} dies.`
        : ''),
  );
} catch (error) {
  if (!(error instanceof SourceError)) throw error;
  console.error(`No s'ha fet la foto: ${error.message}`);
  process.exitCode = 1;
}
