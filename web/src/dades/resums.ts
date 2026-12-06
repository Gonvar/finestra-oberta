// Els resums de les sessions del Ple escrits per un model d'IA (vegeu docs/resums.md i NEUTRALITAT.md §5).
import publicats from '../../../dades/resums.json' with { type: 'json' };
import type { construirResumsIlp, construirResumsNormes, Resums } from '../../../src/resums.ts';
import type { Sessio } from './activitat.ts';

export const resums = publicats as Resums;

/**
 * Els resums de les iniciatives legislatives populars. La web es pot construir amb una versió de les
 * dades publicada abans que n'hi hagués: aleshores no n'hi ha cap.
 */
export const resumsIlp = (publicats as Resums & { ilp?: ReturnType<typeof construirResumsIlp> }).ilp;

export const resumIlp = (expedient: string) =>
  resumsIlp?.resums.find((r) => r.expedient === expedient);

/** Les descripcions de les lleis i els decrets llei. Com les de les ILP, poden no ser a unes dades més antigues. */
export const resumsNormes = (
  publicats as Resums & { normes?: ReturnType<typeof construirResumsNormes> }
).normes;

export const resumNorma = (url: string) => resumsNormes?.resums.find((r) => r.url === url);

/**
 * El nom que es mostra del model demanat. NEUTRALITAT.md §5 demana dir quin model ha escrit el resum: un model
 * nou atura el build, perquè no surti a la web amb l'identificador de l'API.
 */
const NOMS: Record<string, string> = {
  'claude-sonnet-5-5': 'Claude Sonnet 5.5',
  // La web també es construeix amb les dades publicades, i els resums publicats fins ara els va escriure Haiku.
  'claude-haiku-5-5': 'Claude Haiku 5.5',
};

export function nomDelModel(model: string) {
  const nom = NOMS[model];
  if (nom === undefined) throw new Error(`resums.json té un model sense nom a la web: ${model}.`);
  return nom;
}

// La data evita posar un resum vell sobre uns punts nous quan la CI genera activitat.json amb el codi d'una PR.
export const resumDe = (sessio: Sessio) =>
  resums.resums.find((r) => r.sessio === sessio.numero && r.data === sessio.data);
