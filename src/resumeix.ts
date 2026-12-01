// Escriu <carpeta>/resums.json, els resums de les sessions del Ple (vegeu src/resums.ts):
//   node src/resumeix.ts <carpeta> <fonts/resums-ple.json>
// Publica els resums escrits que corresponen als punts de cada sessió i que passen les normes. No fa
// cap crida a la xarxa, i una sessió sense resum no atura la publicació de les dades oficials: surt
// a `sense_resum` i el registre de la tasca ho avisa.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { serialitza } from './procedencia.ts';
import { construirResums, type Escrits, type Sessio } from './resums.ts';

const [carpeta, escrits] = process.argv.slice(2);
if (carpeta === undefined || escrits === undefined) {
  console.error('Ús: node src/resumeix.ts <carpeta> <fonts/resums-ple.json>');
  process.exit(2);
}

const activitat = JSON.parse(await readFile(join(carpeta, 'activitat.json'), 'utf8')) as {
  sessions: Sessio[];
};
const fitxer = construirResums(
  activitat.sessions,
  JSON.parse(await readFile(escrits, 'utf8')) as Escrits,
);
await writeFile(join(carpeta, 'resums.json'), serialitza(fitxer));
for (const { sessio, motiu } of fitxer.sense_resum)
  // Una línia per avís: un salt de línia del motiu podria començar una ordre del workflow.
  console.log(`::warning::La sessió ${sessio} no té resum: ${motiu.replace(/\s+/g, ' ')}`);
console.log(`Resums: ${fitxer.resums.length} de ${activitat.sessions.length} sessions del Ple.`);
