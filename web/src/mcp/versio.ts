// Una versió de les dades tal com es publica a R2 (vegeu docs/dades-publicades.md): els fitxers de la
// branca `dades` byte a byte, i els trossos que en llegeix /mcp, amb els camins amb què la web els
// serveix. El workflow de dades els comprimeix i els puja a versions/<id>/:
//   node web/src/mcp/versio.ts <còpia de la branca dades> <adreça de la versió> <carpeta de sortida>
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { cataleg, signats, trossos, type Procedencia, type Valor } from './dades.ts';

/** Falla si algun fitxer que signa procedencia.json no té l'empremta que en diu. */
export function comprovaEmpremtes(
  procedencia: Procedencia,
  contingut: (fitxer: string) => string | Buffer,
) {
  for (const { fitxer, sha256 } of signats(procedencia)) {
    const empremta = createHash('sha256').update(contingut(fitxer)).digest('hex');
    if (empremta !== sha256)
      throw new Error(`${fitxer} té l'empremta ${empremta}, i procedencia.json diu ${sha256}.`);
  }
}

/**
 * Cada fitxer de la versió pel seu camí. `base` és l'adreça de la versió, on enllaça la verificació
 * dels trossos: no es mou, a diferència de la branca.
 */
export function versio(llegeix: (fitxer: string) => Buffer, base: string) {
  const procedencia = JSON.parse(llegeix('procedencia.json').toString('utf8')) as Procedencia;
  comprovaEmpremtes(procedencia, llegeix);
  const fitxers = new Map<string, Buffer | string>(
    ['procedencia.json', 'resums.json'].map((fitxer) => [fitxer, llegeix(fitxer)]),
  );
  const conjunts = new Map<string, Valor>();
  for (const { fitxer, sha256, data_consulta } of signats(procedencia)) {
    const bytes = llegeix(fitxer);
    fitxers.set(fitxer, bytes);
    const dades = JSON.parse(bytes.toString('utf8')) as Valor;
    conjunts.set(fitxer, dades);
    const nom = fitxer.replace(/\.json$/, '');
    for (const [cami, tros] of Object.entries(trossos(nom, sha256, dades, data_consulta, base)))
      fitxers.set(`conjunts/${cami}`, JSON.stringify(tros));
  }
  fitxers.set(
    'conjunts.json',
    JSON.stringify(cataleg(procedencia, (fitxer) => conjunts.get(fitxer)!, base)),
  );
  return fitxers;
}

if (import.meta.main) {
  const [branca, base, sortida] = process.argv.slice(2);
  if (!branca || !base || !sortida)
    throw new Error('Ús: node web/src/mcp/versio.ts <branca> <adreça de la versió> <sortida>');
  for (const [cami, contingut] of versio((fitxer) => readFileSync(join(branca, fitxer)), base)) {
    mkdirSync(dirname(join(sortida, cami)), { recursive: true });
    writeFileSync(join(sortida, cami), contingut);
  }
}
