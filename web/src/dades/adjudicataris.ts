// La cerca d'adjudicataris de /contractes/. adjudicataris.json fa uns 30 MB i no cap a Cloudflare
// (vegeu publicades.ts), i ningú no el necessita sencer per buscar un nom. Per això el build en
// publica una versió compacta a /contractes/adjudicataris.json, que el navegador només baixa quan
// algú hi busca. Aquest mòdul no importa cap fitxer de dades: també el fa servir el navegador.

/** Una fila d'adjudicataris.json: un adjudicatari en un organisme, amb les sumes de la font. */
export type FilaAdjudicatari = {
  ambit: string;
  organisme_codi: string;
  organisme: string;
  adjudicatari: string | null;
  inscripcions: number;
  import: number;
};

/**
 * Les mateixes files, sense repetir els textos: cada nom i cada organisme surten una vegada i les
 * files hi apunten. Els noms van per ordre alfabètic i les files, per nom i després en l'ordre de la
 * font, perquè els resultats d'una cerca surtin en aquest ordre sense haver-los d'ordenar.
 */
export type Compactes = {
  /** Els noms tal com els escriu la font, sense ajuntar-ne cap. `null` és una fila sense adjudicatari. */
  noms: (string | null)[];
  /** [nom de l'organisme, àmbit]. */
  organismes: [string, string][];
  /** [índex del nom, índex de l'organisme, inscripcions, import]. */
  files: [number, number, number, number][];
};

const ordreNoms = (a: string | null, b: string | null) =>
  a === null ? (b === null ? 0 : 1) : b === null ? -1 : a.localeCompare(b, 'ca');

export function compacta(files: readonly FilaAdjudicatari[]): Compactes {
  const noms = [...new Set(files.map((f) => f.adjudicatari))].sort(ordreNoms);
  const indexNom = new Map(noms.map((n, i) => [n, i]));
  const organismes: [string, string][] = [];
  const indexOrganisme = new Map<string, number>();
  const compactes = files.map((f): [number, number, number, number] => {
    // Un organisme és el codi, el nom i l'àmbit: si la font li canvia el nom, en són dos.
    const clau = JSON.stringify([f.organisme_codi, f.organisme, f.ambit]);
    let o = indexOrganisme.get(clau);
    if (o === undefined) {
      o = organismes.push([f.organisme, f.ambit]) - 1;
      indexOrganisme.set(clau, o);
    }
    return [indexNom.get(f.adjudicatari)!, o, f.inscripcions, f.import];
  });
  // sort és estable: dins de cada nom, les files queden en l'ordre de la font.
  compactes.sort((a, b) => a[0] - b[0]);
  return { noms, organismes, files: compactes };
}

/** Sense accents ni majúscules, perquè «construccions» trobi «CONSTRUCCIONS». */
export const pla = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('ca');

/** Les paraules d'una cerca. Amb menys de 3 lletres en total, no se'n fa cap. */
export function paraules(text: string): string[] | null {
  const llista = pla(text).split(/\s+/).filter(Boolean);
  return llista.join('').length < 3 ? null : llista;
}

/**
 * Les files d'un adjudicatari el nom del qual conté totes les paraules, per ordre alfabètic del nom.
 * `plans` són els noms ja passats per `pla`, per no fer-ho a cada cerca.
 */
export function cerca(c: Compactes, plans: readonly string[], llista: readonly string[]) {
  const coincideix = plans.map((nom) => llista.every((p) => nom.includes(p)));
  return c.files.filter(([nom]) => coincideix[nom]);
}
