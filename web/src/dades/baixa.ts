// Baixa la versió vigent de les dades de dades.finestraoberta.cat, per compilar-hi la web:
//   node src/dades/baixa.ts [--si-falten] ../dades
// procedencia.json ha de tenir l'empremta que diu actual.json, i cada fitxer, la que diu
// procedencia.json. Si no, no escriu res i el build falla: no torna a la branca.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DADES, llegeixPunter, signats, versioDe, type Procedencia } from '../mcp/dades.ts';
import { comprovaEmpremtes } from '../mcp/versio.ts';

const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

/** Si la carpeta ja té procedencia.json, resums.json i tots els fitxers signats amb l'empremta bona. */
export function esCompleta(carpeta: string) {
  try {
    const procedencia = JSON.parse(
      readFileSync(join(carpeta, 'procedencia.json'), 'utf8'),
    ) as Procedencia;
    JSON.parse(readFileSync(join(carpeta, 'resums.json'), 'utf8'));
    if (signats(procedencia).length === 0) return false;
    comprovaEmpremtes(procedencia, (fitxer) => readFileSync(join(carpeta, fitxer)));
    return true;
  } catch {
    return false;
  }
}

/** Cada fitxer de la versió vigent pel seu nom, ja comprovat. */
export async function baixa(fetchImpl: typeof fetch, adreca: string) {
  async function llegeix(url: string) {
    const resposta = await fetchImpl(url, { cache: 'no-store' });
    // cf-mitigated diu si ha estat la protecció de Cloudflare, i no R2, qui no l'ha deixat passar.
    if (!resposta.ok)
      throw new Error(
        `${url} ha respost ${resposta.status} (cf-mitigated: ${resposta.headers.get('cf-mitigated')}, cf-ray: ${resposta.headers.get('cf-ray')}).`,
      );
    return Buffer.from(await resposta.arrayBuffer());
  }
  const punter = llegeixPunter((await llegeix(`${adreca}/actual.json`)).toString('utf8'));
  const base = `${adreca}/versions/${punter.versio}`;
  const fitxers = new Map<string, Buffer>();
  const empremta = async (fitxer: string, esperada: string) => {
    const bytes = await llegeix(`${base}/${fitxer}`);
    if (sha256(bytes) !== esperada)
      throw new Error(`${fitxer} té l'empremta ${sha256(bytes)}, i actual.json diu ${esperada}.`);
    fitxers.set(fitxer, bytes);
  };
  await empremta('procedencia.json', punter.procedencia_sha256);
  await empremta('resums.json', punter.resums_sha256);
  const procedencia = JSON.parse(fitxers.get('procedencia.json')!.toString('utf8'));
  if (versioDe(procedencia) !== punter.versio)
    throw new Error(
      `procedencia.json és de la versió ${versioDe(procedencia)}, i no de ${punter.versio}.`,
    );
  const signat = signats(procedencia as Procedencia).map((s) => s.fitxer);
  await Promise.all(
    signat.map(async (fitxer) => fitxers.set(fitxer, await llegeix(`${base}/${fitxer}`))),
  );
  comprovaEmpremtes(procedencia as Procedencia, (fitxer) => fitxers.get(fitxer)!);
  return fitxers;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const siFalten = args[0] === '--si-falten';
  const carpeta = siFalten ? args[1] : args[0];
  if (!carpeta || args.length > (siFalten ? 2 : 1))
    throw new Error('Ús: node src/dades/baixa.ts [--si-falten] <carpeta>');
  if (siFalten && esCompleta(carpeta)) process.exit(0);
  const fitxers = await baixa(fetch, DADES);
  mkdirSync(carpeta, { recursive: true });
  for (const [fitxer, bytes] of fitxers) writeFileSync(join(carpeta, fitxer), bytes);
  console.log(
    `Dades de la versió ${versioDe(JSON.parse(fitxers.get('procedencia.json')!.toString('utf8')))}.`,
  );
}
