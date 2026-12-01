// El filtre de les llistes de serveis. Cada fila té, per a cada faceta, els valors que hi té (índexs de
// la llista d'opcions de la faceta). Una fila en pot tenir més d'un: una convocatòria pot ser per a
// persones i per a entitats alhora.

/** L'opció triada de cada faceta, o null si se'n volen totes. */
export type Seleccio = (number | null)[];

export type Resultat<F> = {
  visibles: F[];
  /** Per a cada faceta i opció, quantes files quedarien si es triés aquella opció. */
  comptes: number[][];
  /** Per a cada faceta, quantes files quedarien si se'n triessin totes. */
  totals: number[];
};

/**
 * Aplica la cerca i les facetes. El recompte d'una opció es fa amb la resta de facetes aplicades, i no
 * amb la seva, perquè el número de cada botó digui quantes en sortirien si es premés.
 */
export function filtra<F>(
  files: readonly F[],
  facetes: readonly ((fila: F) => readonly number[])[],
  opcions: readonly number[],
  seleccio: Seleccio,
  passa: (fila: F) => boolean,
): Resultat<F> {
  if (facetes.length !== opcions.length || facetes.length !== seleccio.length)
    throw new Error('Cada faceta ha de tenir el nombre d’opcions i la selecció.');
  const comptes = opcions.map((n) => new Array<number>(n).fill(0));
  const totals = facetes.map(() => 0);
  const visibles: F[] = [];
  for (const fila of files) {
    if (!passa(fila)) continue;
    const valors = facetes.map((f) => f(fila));
    const fallen = seleccio.flatMap((triada, k) =>
      triada === null || valors[k]!.includes(triada) ? [] : [k],
    );
    if (fallen.length > 1) continue;
    for (let k = 0; k < facetes.length; k++) {
      if (fallen.length === 1 && fallen[0] !== k) continue;
      totals[k]!++;
      for (const v of valors[k]!) comptes[k]![v]!++;
    }
    if (fallen.length === 0) visibles.push(fila);
  }
  return { visibles, comptes, totals };
}

export type Opcio = { valor: string | null; n: number };

/**
 * Les opcions d'una faceta, amb quantes files en tenen cadascuna. L'ordre el decideix «ordena»; si no
 * n'hi ha, és de més a menys files i, si empaten, alfabètic.
 */
export function opcionsDe<F>(
  files: readonly F[],
  valorsDe: (fila: F) => readonly (string | null)[],
  ordena: (a: Opcio, b: Opcio) => number = (a, b) =>
    b.n - a.n || String(a.valor).localeCompare(String(b.valor), 'ca'),
): Opcio[] {
  const comptes = new Map<string | null, number>();
  for (const fila of files)
    for (const valor of new Set(valorsDe(fila))) comptes.set(valor, (comptes.get(valor) ?? 0) + 1);
  return [...comptes].map(([valor, n]) => ({ valor, n })).sort(ordena);
}

/** L'índex de cada valor dins de les opcions, per desar les files amb números. */
export function indexador(opcions: readonly Opcio[]) {
  const index = new Map(opcions.map((o, i) => [o.valor, i]));
  return (valor: string | null) => {
    const i = index.get(valor);
    if (i === undefined) throw new Error(`«${valor}» no és cap de les opcions.`);
    return i;
  };
}

/** Una llista de textos sense repetir, per desar-los un cop i fer-hi referència amb un número. */
export function diccionari() {
  const valors: string[] = [];
  const index = new Map<string, number>();
  return {
    valors,
    de(valor: string) {
      const i = index.get(valor);
      if (i !== undefined) return i;
      index.set(valor, valors.length);
      return valors.push(valor) - 1;
    },
  };
}
