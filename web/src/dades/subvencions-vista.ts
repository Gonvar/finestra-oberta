// Les sumes de /subvencions/ per administració, per organisme i per beneficiari, sobre les files de
// concessions.json, sense treure'n ni afegir-ne cap.
import type { construirConcessions } from '../../../src/concessions.ts';

export type Concessions = Awaited<ReturnType<typeof construirConcessions>>;
type Fila = Concessions['files'][number];

/** Com escriu la font les persones que no publica, totes juntes en una sola fila per organisme. */
export const NO_PUBLICABLE = 'Benef. no publicable';

export type Grup = { nom: string; detall: string; concessions: number; import: number };

function agrupa(files: Fila[], clau: (f: Fila) => [string, string] | null): Grup[] {
  const grups = new Map<string, Grup>();
  for (const f of files) {
    const c = clau(f);
    if (c === null) continue;
    const [nom, detall] = c;
    const k = `${nom}\u0000${detall}`;
    let g = grups.get(k);
    if (g === undefined) {
      g = { nom, detall, concessions: 0, import: 0 };
      grups.set(k, g);
    }
    g.concessions += f.concessions;
    g.import += f.import;
  }
  // La mateixa regla per a tothom: de més a menys diners, i per nom si empaten.
  return [...grups.values()].sort(
    (a, b) => b.import - a.import || a.nom.localeCompare(b.nom, 'ca'),
  );
}

/**
 * Els totals, què ha donat cada administració i cada organisme, i qui n'ha rebut més. Les persones
 * que la font no publica no són cap beneficiari: es compten a part. Un beneficiari és el nom tal com
 * l'escriu la font: una entitat escrita de dues maneres surt dues vegades.
 */
export function resum(files: Fila[]) {
  const total = { concessions: 0, import: 0 };
  const noPublicables = { concessions: 0, import: 0 };
  const senseBeneficiari = { concessions: 0, import: 0 };
  for (const f of files) {
    // Escrit d'una altra manera, aquest grup de persones entraria a la llista com si fos un beneficiari.
    if (f.beneficiari !== null && f.beneficiari !== NO_PUBLICABLE && /no publicable/i.test(f.beneficiari))
      throw new Error(`concessions.json té un beneficiari que no es pot distingir: ${f.beneficiari}.`);
    total.concessions += f.concessions;
    total.import += f.import;
    const apart =
      f.beneficiari === null
        ? senseBeneficiari
        : f.beneficiari === NO_PUBLICABLE
          ? noPublicables
          : null;
    if (apart !== null) {
      apart.concessions += f.concessions;
      apart.import += f.import;
    }
  }
  if (total.concessions > 0 && total.import <= 0)
    throw new Error('concessions.json té concessions però cap import: les parts no tindrien sentit.');
  return {
    total,
    noPublicables,
    senseBeneficiari,
    administracions: agrupa(files, (f) => [f.administracio, '']),
    // Un organisme és el nom de la font dins de la seva administració: si canvia de nom durant
    // l'any, surt amb cada nom.
    organismes: agrupa(files, (f) => [f.organisme, f.administracio]),
    beneficiaris: agrupa(files, (f) =>
      f.beneficiari === null || f.beneficiari === NO_PUBLICABLE ? null : [f.beneficiari, ''],
    ),
  };
}

export const concessionsEnText = (n: number, nombre: (n: number) => string) =>
  `${nombre(n)} ${n === 1 ? 'concessió' : 'concessions'}`;
