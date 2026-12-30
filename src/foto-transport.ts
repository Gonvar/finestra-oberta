// Fa una foto del transport públic i posa al dia el resum del dia i el resum general:
//   node src/foto-transport.ts <carpeta>
// A <carpeta>/entrada hi ha d'haver el que ja s'ha publicat: dies/<dia>.json d'avui, horaris/<dia>.json,
// resum.json, rodalies.csv i fgc.csv, si n'hi ha. Escriu a <carpeta>/sortida el que s'ha de publicar,
// amb la còpia comprimida de cada resposta, i l'horari de Rodalies del dia, amb la còpia del GTFS si
// l'ha baixat ara. Si FGC falla, la foto es fa sense FGC i ho diu. Si falla una altra font, no hi ha
// foto. En tots dos casos el buit s'apunta a sortida/buits.json, a partir del d'entrada, i l'execució
// acaba bé. <carpeta>/estat.json diu al workflow si hi ha foto i què n'ha de saber l'avís (avisa.yml):
// «failure» si algú ho ha de mirar, «buit» si no hi ha foto però encara pot tornar sola, i «success».
// Per refer el resum i els CSV, a <carpeta>/entrada/dies hi ha d'haver tots els dies publicats, i ni
// el resum ni els CSV: es tornen a fer de zero a partir dels dies.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { GTFS_RENFE } from './colors-linies.ts';
import { FontNoRespon, SourceError } from './comun.ts';
import {
  actualitzaPublicat,
  afegeixFoto,
  apuntaBuit,
  baixaAmbReintents,
  buitsLlargs,
  construeixFoto,
  decodifica,
  diaHora,
  empremta,
  FONTS,
  FONTS_FGC,
  horariRodalies,
  llegeixFgc,
  type Buit,
  type Captura,
  type DiaDesat,
  type Font,
  type Foto,
  type Horari,
  type Resum,
} from './historic.ts';
import { clauTmb } from './operadors.ts';

const carpeta = process.argv[2];
if (!carpeta) {
  console.error('Indica la carpeta: node src/foto-transport.ts <carpeta>');
  process.exit(1);
}

/** Un fitxer que pot no existir encara: el primer dia, o la primera foto del dia. */
async function bytesSiHiEs(fitxer: string) {
  try {
    return await readFile(fitxer);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

async function llegeixSiHiEs(fitxer: string) {
  const bytes = await bytesSiHiEs(fitxer);
  return bytes === null ? null : bytes.toString('utf8');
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

const entrada = join(carpeta, 'entrada');
const sortida = join(carpeta, 'sortida');
// Un secret que falta no és cap buit d'una font: atura l'execució.
const tmb = clauTmb();
const buitsDesats = JSON.parse(
  (await llegeixSiHiEs(join(entrada, 'buits.json'))) ?? '[]',
) as Buit[];

/** Desa els buits i l'estat. `greu` és un error que no es resoldrà sol: avisa sense esperar el límit. */
async function acaba(buits: Buit[], consultat: string, feta: boolean, greu: boolean) {
  await escriu(join(sortida, 'buits.json'), JSON.stringify(buits));
  const llargs = buitsLlargs(buits, consultat);
  for (const b of llargs) console.log(`::warning::Des del ${b.des_de} no hi ha ${b.que}.`);
  const estat = greu || llargs.length > 0 ? 'failure' : feta ? 'success' : 'buit';
  await escriu(join(carpeta!, 'estat.json'), JSON.stringify({ feta, estat }));
}

// En una sola línia: Actions llegeix com una ordre cada línia que comença per «::».
const enUnaLinia = (text: string) => text.replace(/\s+/g, ' ');

/**
 * La foto, a partir de les fonts. Els errors de font d'aquí són un buit. Els de després, en afegir la
 * foto al que ja hi ha publicat, són nostres i fan fallar l'execució.
 */
async function fesFoto() {
  const totes = Object.keys(FONTS) as Font[];
  const baixaFont = (f: Font) => baixaAmbReintents(fetch, FONTS[f], f.startsWith('tmb') ? tmb : {});
  const esFgc = (f: Font) => (FONTS_FGC as readonly Font[]).includes(f);
  const [altres, deFgc] = await Promise.all([
    Promise.all(totes.filter((f) => !esFgc(f)).map(async (f) => [f, await baixaFont(f)] as const)),
    // Moltes nits, FGC respon un 400 en lloc dels trens, i algun cop, una cosa que no és JSON. Si no
    // torna, com quan canvia una adreça o el format, el buit s'allarga i acaba avisant.
    Promise.all(FONTS_FGC.map(baixaFont))
      .then(([trens, metadades]) => {
        llegeixFgc(decodifica(trens!, 'fgc'), decodifica(metadades!, 'fgc-metadades'));
        return [
          ['fgc', trens!],
          ['fgc-metadades', metadades!],
        ] as [Font, Uint8Array][];
      })
      .catch((error: unknown) => {
        if (!(error instanceof SourceError)) throw error;
        return error.message;
      }),
  ]);
  // L'hora de la foto és la de quan han arribat totes les respostes: amb els reintents, pot passar
  // més d'un minut des que es demana la primera.
  const consultat = new Date().toISOString();
  const { dia, hora, instant } = diaHora(new Date(consultat));
  const prefix = `${dia}/${instant}`;
  const fitxerHorari = `horaris/${dia}.json`;
  const fitxerGtfs = `captures/${prefix}-rodalies-horari.zip`;
  // L'horari es fa a la primera foto del dia. Les altres el llegeixen del bucket i no tornen a baixar
  // el GTFS, que fa uns 16 MB. Es busca pel dia de la foto, que només se sap quan han arribat les
  // respostes: si mentrestant ha passat mitjanit, el desat és del dia d'abans i es baixa el del dia nou.
  const horariDesat = await bytesSiHiEs(join(entrada, fitxerHorari));
  // Sense l'horari no hi ha foto, com quan Rodalies no respon: la següent ho torna a provar.
  const gtfs = horariDesat === null ? await baixaAmbReintents(fetch, GTFS_RENFE) : null;
  const bytesHorari =
    horariDesat ?? Buffer.from(JSON.stringify(horariRodalies(gtfs!, consultat, fitxerGtfs)));
  const fgcNoHaRespost = typeof deFgc === 'string' ? deFgc : null;
  if (fgcNoHaRespost !== null)
    console.log(`::warning::La foto es fa sense FGC: ${enUnaLinia(fgcNoHaRespost)}`);
  const cossos = Object.fromEntries([
    ...altres,
    ...(typeof deFgc === 'string' ? [] : deFgc),
  ]) as Partial<Record<Font, Uint8Array>>;
  const fonts = totes.filter((f) => cossos[f] !== undefined);
  const cos = (f: Font) => cossos[f] as Uint8Array;
  const respostes = Object.fromEntries(fonts.map((f) => [f, decodifica(cos(f), f)]));
  const horari = JSON.parse(decodifica(bytesHorari, fitxerHorari)) as Horari;
  // No és un SourceError: l'horari desat és nostre, i Renfe no hi té res a veure.
  if (horari.dia !== dia) throw new Error(`${fitxerHorari} és l'horari del ${horari.dia}.`);
  const sense = construeixFoto(respostes, horari, consultat, fgcNoHaRespost);
  const captures: Captura[] = fonts.map((font) => ({
    font,
    url: FONTS[font],
    sha256: empremta(cos(font)),
    fitxer: `captures/${prefix}-${font}.json.gz`,
  }));
  const foto: Foto = {
    ...sense,
    captures,
    horari_rodalies: { fitxer: fitxerHorari, sha256: empremta(bytesHorari) },
  };
  const copies = captures.map((c) => [c.fitxer, gzipSync(cos(c.font))] as [string, Uint8Array]);
  // El ZIP ja va comprimit.
  if (gtfs !== null) copies.push([fitxerGtfs, gtfs]);
  // L'horari es torna a escriure cada cop, tal com és al bucket, perquè la sortida tingui tot el que cal
  // per comprovar la foto.
  copies.push([fitxerHorari, bytesHorari]);
  return { foto, copies, prefix, hora, horariNou: gtfs !== null, fgcNoHaRespost };
}

async function publica({
  foto,
  copies,
  prefix,
  hora,
  horariNou,
  fgcNoHaRespost,
}: Awaited<ReturnType<typeof fesFoto>>) {
  const { dia, consultat } = foto;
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

  for (const [fitxer, bytes] of copies) await escriu(join(sortida, fitxer), bytes);
  await escriu(join(sortida, 'fotos', `${prefix}.json`), JSON.stringify(foto));
  await escriu(join(sortida, 'dies', `${dia}.json`), JSON.stringify(diaNou));
  await escriu(join(sortida, 'resum.json'), JSON.stringify(resum));
  await escriu(join(sortida, 'rodalies.csv'), csv.rodalies);
  await escriu(join(sortida, 'fgc.csv'), csv.fgc);
  const buits = apuntaBuit(buitsDesats, 'foto', consultat, null);
  await acaba(apuntaBuit(buits, 'fgc', consultat, fgcNoHaRespost), consultat, true, false);
  const linies = Object.values(foto.rodalies.linies);
  console.log(
    `Foto del ${dia} a les ${hora}: ${linies.reduce((n, l) => n + Object.keys(l.retards).length, 0)} trens de Rodalies ` +
      `(${foto.rodalies.per_sortir.length} més per sortir, segons l'horari ${horariNou ? 'baixat ara' : 'desat'}), ` +
      ('linies' in foto.fgc
        ? `${Object.values(foto.fgc.linies).reduce((n, l) => n + Object.keys(l).length, 0)} d'FGC i `
        : "cap d'FGC, que no ha respost, i ") +
      `${foto.avisos_rodalies.avisos.length} avisos de Rodalies i ${foto.tmb.metro.length + foto.tmb.bus.length} de TMB. El dia en porta ${diaNou.fotos.length}.` +
      (resumDesat === null && altresDies.length > 0
        ? ` El resum i els CSV s'han refet amb ${altresDies.length + 1} dies.`
        : ''),
  );
}

let feta: Awaited<ReturnType<typeof fesFoto>> | null = null;
try {
  feta = await fesFoto();
} catch (error) {
  if (!(error instanceof SourceError)) throw error;
  console.log(`::warning::No s'ha fet la foto: ${enUnaLinia(error.message)}`);
  // Una font que no respon sol tornar sola. Un altre error, com una adreça o un format que han
  // canviat, algú l'ha de mirar.
  const consultat = new Date().toISOString();
  const buits = apuntaBuit(buitsDesats, 'foto', consultat, error.message);
  await acaba(buits, consultat, false, !(error instanceof FontNoRespon));
}
if (feta !== null) await publica(feta);
