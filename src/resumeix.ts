// Escriu <carpeta>/resums.json, els resums de les sessions del Ple i de les iniciatives legislatives
// populars, i les descripcions de les lleis i els decrets llei (vegeu src/resums.ts):
//   node src/resumeix.ts <carpeta> <fonts/resums-ple.json> <fonts/resums-ilp.json> <fonts/resums-normes.json>
// Publica els resums escrits que corresponen als punts de cada sessió i que passen les normes. No fa
// cap crida a la xarxa, i una sessió sense resum no atura la publicació de les dades oficials: surt
// a `sense_resum` i el registre de la tasca ho avisa.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { serialitza } from './procedencia.ts';
import {
  construirResums,
  construirResumsIlp,
  construirResumsNormes,
  type Escrits,
  type EscritsIlp,
  type EscritsNormes,
  type Ilp,
  type Norma,
  type Sessio,
} from './resums.ts';

const [carpeta, escrits, escritsIlp, escritsNormes] = process.argv.slice(2);
if (
  carpeta === undefined ||
  escrits === undefined ||
  escritsIlp === undefined ||
  escritsNormes === undefined
) {
  console.error(
    'Ús: node src/resumeix.ts <carpeta> <fonts/resums-ple.json> <fonts/resums-ilp.json> <fonts/resums-normes.json>',
  );
  process.exit(2);
}

const activitat = JSON.parse(await readFile(join(carpeta, 'activitat.json'), 'utf8')) as {
  sessions: Sessio[];
  normes: { normes: Norma[] };
};
const iniciatives = JSON.parse(await readFile(join(carpeta, 'iniciatives.json'), 'utf8')) as {
  iniciatives: (Ilp & { tipus: string })[];
};
const fitxer = {
  ...construirResums(activitat.sessions, JSON.parse(await readFile(escrits, 'utf8')) as Escrits),
  ilp: construirResumsIlp(
    iniciatives.iniciatives.filter((i) => i.tipus === 'ilp'),
    JSON.parse(await readFile(escritsIlp, 'utf8')) as EscritsIlp,
  ),
  normes: construirResumsNormes(
    activitat.normes.normes,
    JSON.parse(await readFile(escritsNormes, 'utf8')) as EscritsNormes,
  ),
};
await writeFile(join(carpeta, 'resums.json'), serialitza(fitxer));
for (const { sessio, motiu } of fitxer.sense_resum)
  // Una línia per avís: un salt de línia del motiu podria començar una ordre del workflow.
  console.log(`::warning::La sessió ${sessio} no té resum: ${motiu.replace(/\s+/g, ' ')}`);
for (const { expedient, motiu } of fitxer.ilp.sense_resum)
  console.log(`::warning::La ILP ${expedient} no té resum: ${motiu.replace(/\s+/g, ' ')}`);
for (const { url, motiu } of fitxer.normes.sense_resum)
  console.log(`::warning::La norma ${url} no té descripció: ${motiu.replace(/\s+/g, ' ')}`);
console.log(`Resums: ${fitxer.resums.length} de ${activitat.sessions.length} sessions del Ple.`);
console.log(
  `Resums: ${fitxer.ilp.resums.length} de ${fitxer.ilp.resums.length + fitxer.ilp.sense_resum.length} ILP.`,
);
console.log(
  `Descripcions: ${fitxer.normes.resums.length} de ${activitat.normes.normes.length} lleis i decrets llei.`,
);
