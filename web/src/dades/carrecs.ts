// Els alts càrrecs, el personal directiu del sector públic i els llocs de personal eventual de la
// Generalitat, tal com src/carrecs.ts els desa a dades/, preparats per a /govern/carrecs/. Les files
// no es treuen ni s'afegeixen: només s'agrupen per departament.
import alts from '../../../dades/alts-carrecs.json' with { type: 'json' };
import directius from '../../../dades/directius.json' with { type: 'json' };
import eventuals from '../../../dades/personal-eventual.json' with { type: 'json' };

export { alts, directius, eventuals };

/**
 * Les files de cada departament, amb els departaments per ordre alfabètic i les files de cada un en
 * l'ordre de la font.
 */
export function perDepartament<T extends { departament: string }>(files: readonly T[]) {
  const grups = new Map<string, T[]>();
  for (const f of files) {
    const grup = grups.get(f.departament);
    if (grup === undefined) grups.set(f.departament, [f]);
    else grup.push(f);
  }
  return [...grups]
    .map(([departament, files]) => ({ departament, files }))
    .sort((a, b) => a.departament.localeCompare(b.departament, 'ca'));
}

/** Quantes files té cada departament, de més a menys i, si empaten, per ordre alfabètic. */
export const quantsPerDepartament = <T extends { departament: string }>(files: readonly T[]) =>
  perDepartament(files)
    .map((g) => ({ departament: g.departament, n: g.files.length }))
    .sort((a, b) => b.n - a.n || a.departament.localeCompare(b.departament, 'ca'));

/** La font escriu «N/A» al nom d'un lloc que no diu qui ocupa. */
export const nomDeLaFont = (nom: string) => (nom === 'N/A' ? null : nom);
