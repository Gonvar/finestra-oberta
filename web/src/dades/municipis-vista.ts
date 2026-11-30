// El que la secció de municipis calcula a partir de les dades: qui té l'alcaldia segons el registre,
// com es reparteix el ple, on va cada seient del semicercle i quants regidors té cada ajuntament.
// No canvia cap dada: agrupa, compta i ordena el que diuen ajuntaments.json i eleccions-municipals.json.
import { municipis, type Municipi } from './municipis.ts';

/** Una persona del ple tal com la pot publicar src/ajuntaments.ts, amb null on la font no diu res. */
export type Persona = { nom: string | null; carrec: string | null; partit: string | null };

// «Alcalde President», «Alcaldessa», «ALCALDE»…: el registre escriu el càrrec de moltes maneres. Els
// tinents d'alcalde el porten al mig («1r Tinent d'Alcalde»), i per això només compta si comença així.
const ES_ALCALDIA = /^alcald/i;

/**
 * La persona que el registre diu que té l'alcaldia, o null si cap càrrec del ple no ho diu. No es dedueix
 * de l'ordre ni del partit: si el registre no ho diu, la web ho diu igual per a tots els municipis.
 */
export function alcaldia<P extends Persona>(ple: P[]): P | null {
  const trobades = ple.filter((p) => p.carrec !== null && ES_ALCALDIA.test(p.carrec));
  if (trobades.length > 1)
    throw new Error(`El registre dona ${trobades.length} persones amb l'alcaldia d'un mateix ple.`);
  return trobades[0] ?? null;
}

export type Grup = { partit: string | null; regidors: number };

/**
 * Els regidors del ple agrupats pel partit que diu el registre, de més a menys regidors. Si dos
 * en tenen els mateixos, per ordre alfabètic, i els que el registre deixa sense partit, al final.
 */
export function grupsDelPle(ple: Persona[]): Grup[] {
  const grups: Grup[] = [];
  for (const p of ple) {
    const grup = grups.find((g) => g.partit === p.partit);
    if (grup === undefined) grups.push({ partit: p.partit, regidors: 1 });
    else grup.regidors += 1;
  }
  // L'ordre del registre no serveix per desempatar: hi va primer l'alcaldia, i el seu grup
  // quedaria davant dels que tenen els mateixos regidors.
  return grups.sort(
    (a, b) =>
      b.regidors - a.regidors ||
      (a.partit === null ? 1 : 0) - (b.partit === null ? 1 : 0) ||
      (a.partit ?? '').localeCompare(b.partit ?? '', 'ca'),
  );
}

/** Quants vots del ple calen per tenir-ne més de la meitat. */
export const majoria = (regidors: number) => Math.floor(regidors / 2) + 1;

/** Els regidors que van sortir escollits a les municipals: la suma dels de cada candidatura. */
export const regidorsEscollits = (m: Pick<Municipi, 'candidatures'>) =>
  m.candidatures.reduce((n, c) => n + c.regidors, 0);

export type Seient = { x: number; y: number };

// Quantes fileres té el semicercle, a quin radi va cadascuna i quants seients hi caben.
function fileres(n: number) {
  if (!Number.isInteger(n) || n < 1) throw new Error(`Un ple no pot tenir ${n} seients.`);
  const files = Math.max(1, Math.round(Math.sqrt(n / 3)));
  const interior = files === 1 ? 1 : 0.42;
  const radis = Array.from({ length: files }, (_, f) =>
    files === 1 ? 1 : interior + ((1 - interior) * f) / (files - 1),
  );
  // Cada fila té seients segons la seva llargada; el residu va a les files amb més decimals.
  const total = radis.reduce((s, r) => s + r, 0);
  const exactes = radis.map((r) => (n * r) / total);
  const perFila = exactes.map(Math.floor);
  const ordre = exactes.map((e, i) => [e - Math.floor(e), i] as const).sort((a, b) => b[0] - a[0]);
  const falten = n - perFila.reduce((s, x) => s + x, 0);
  for (let k = 0; k < falten; k++) perFila[ordre[k]![1]]! += 1;
  const separacio = files === 1 ? 1 : (1 - interior) / (files - 1);
  return { radis, perFila, separacio };
}

/**
 * On va cada seient d'un semicercle de radi 1, centrat a (0, 0) i amb y cap amunt, ordenats d'esquerra
 * a dreta per l'angle. Així els primers seients d'un ple sempre queden a l'esquerra i la meitat cau al
 * mig, com als semicercles dels parlaments.
 */
export function seients(n: number): { seients: Seient[]; radi: number } {
  const { radis, perFila, separacio } = fileres(n);
  const tots = radis.flatMap((r, f) => {
    const k = perFila[f]!;
    return Array.from({ length: k }, (_, j) => {
      const angle = k === 1 ? Math.PI / 2 : Math.PI - (Math.PI * j) / (k - 1);
      return { angle, r, x: r * Math.cos(angle), y: r * Math.sin(angle) };
    });
  });
  tots.sort((a, b) => b.angle - a.angle || a.r - b.r);

  // El seient més gran que hi cap: la meitat de la distància menor entre fileres i entre veïns.
  const arcMinim = Math.min(
    ...perFila.map((k, f) => (k > 1 ? (Math.PI * radis[f]!) / (k - 1) : 2)),
  );
  const radi = Math.min(separacio, arcMinim, 0.5) * 0.42;
  return { seients: tots.map(({ x, y }) => ({ x, y })), radi };
}

export type SeientDeGrup = Seient & { grup: number; ordre: number };
export type Etiqueta = Seient & { grup: number };

// L'espai entre dos grups veïns d'una mateixa filera, en seients: prou perquè la vora es vegi sense
// que el grup sembli més petit.
const ESPAI_ENTRE_GRUPS = 0.75;

/**
 * El semicercle d'un ple repartit per grups, amb un espai entre grup i grup perquè es distingeixin sense
 * cap color de partit. Cada grup ocupa una falca, d'esquerra a dreta en l'ordre de `mides`: els seients es
 * reparteixen entre les fileres un a un, sempre a la que va més endarrerida, i per això la vora entre dos
 * grups talla totes les fileres gairebé pel mateix angle. `ordre` és el número del seient en aquest
 * repartiment, que és l'ordre en què s'omple.
 *
 * Cada grup té també el lloc del seu número, fora de l'arc i a sobre de la seva falca. Si dos números
 * quedarien a menys de `separacioEtiquetes` (en radis del semicercle), s'aparten sense canviar d'ordre.
 */
export function semicercle(mides: number[], separacioEtiquetes: number) {
  if (mides.some((m) => !Number.isInteger(m) || m < 1))
    throw new Error(`Un grup del ple té ${mides} seients.`);
  const n = mides.reduce((s, m) => s + m, 0);
  const { radis, perFila, separacio } = fileres(n);
  const grupDe = mides.flatMap((m, g) => Array.from({ length: m }, () => g));

  const fets = perFila.map(() => 0);
  const perFilera: { grup: number; ordre: number }[][] = perFila.map(() => []);
  for (let c = 1; c <= n; c++) {
    let millor = -1;
    for (let f = 0; f < perFila.length; f++) {
      if (fets[f]! >= perFila[f]!) continue;
      const endarrerit = (perFila[f]! * c) / n - fets[f]!;
      if (millor === -1 || endarrerit > (perFila[millor]! * c) / n - fets[millor]!) millor = f;
    }
    perFilera[millor]!.push({ grup: grupDe[c - 1]!, ordre: c - 1 });
    fets[millor]! += 1;
  }

  let arcMinim = 2;
  const tots: SeientDeGrup[] = perFilera.flatMap((fila, f) => {
    const r = radis[f]!;
    // La posició de cada seient en «seients» des de l'esquerra, comptant els espais entre grups.
    const posicions: number[] = [];
    fila.forEach((s, j) => {
      const anterior = fila[j - 1];
      posicions.push(
        anterior === undefined
          ? 0
          : posicions[j - 1]! + 1 + (s.grup !== anterior.grup ? ESPAI_ENTRE_GRUPS : 0),
      );
    });
    const llargada = posicions[posicions.length - 1]!;
    if (fila.length > 1) arcMinim = Math.min(arcMinim, (Math.PI * r) / llargada);
    return fila.map((s, j) => {
      const angle = llargada === 0 ? Math.PI / 2 : Math.PI - (Math.PI * posicions[j]!) / llargada;
      return { x: r * Math.cos(angle), y: r * Math.sin(angle), grup: s.grup, ordre: s.ordre };
    });
  });
  tots.sort((a, b) => a.ordre - b.ordre);
  const radi = Math.min(separacio, arcMinim, 0.5) * 0.42;

  // El número de cada grup va a l'angle mitjà dels seus seients, i s'aparta del veí si no hi cap.
  const radiEtiquetes = 1 + radi + separacioEtiquetes * 0.5;
  const pas = 2 * Math.asin(separacioEtiquetes / (2 * radiEtiquetes));
  const marge = pas / 2;
  const angles = mides.map((_, g) => {
    const delGrup = tots.filter((s) => s.grup === g).map((s) => Math.atan2(s.y, s.x));
    return delGrup.reduce((s, a) => s + a, 0) / delGrup.length;
  });
  if ((angles.length - 1) * pas > Math.PI - 2 * marge)
    throw new Error(`Els números de ${angles.length} grups no hi caben al voltant del semicercle.`);
  // D'esquerra a dreta l'angle baixa: primer s'aparten cap a la dreta i després es tornen a encabir.
  for (let g = 0; g < angles.length; g++)
    angles[g] = Math.min(
      angles[g]!,
      Math.PI - marge - g * pas,
      g === 0 ? Infinity : angles[g - 1]! - pas,
    );
  for (let g = angles.length - 1; g >= 0; g--)
    angles[g] = Math.max(
      angles[g]!,
      marge + (angles.length - 1 - g) * pas,
      g === angles.length - 1 ? -Infinity : angles[g + 1]! + pas,
    );
  const etiquetes: Etiqueta[] = angles.map((a, grup) => ({
    grup,
    x: radiEtiquetes * Math.cos(a),
    y: radiEtiquetes * Math.sin(a),
  }));

  return { seients: tots, radi, etiquetes, radiEtiquetes };
}

/** Els municipis que van escollir un nombre de regidors, amb els habitants del municipi del mig. */
export type Esglao = {
  regidors: number;
  municipis: number;
  mediana: number;
  senseHabitants: number;
};

const mediana = (xs: number[]) => {
  const ordenats = [...xs].sort((a, b) => a - b);
  const mig = Math.floor(ordenats.length / 2);
  return ordenats.length % 2 === 1 ? ordenats[mig]! : (ordenats[mig - 1]! + ordenats[mig]!) / 2;
};

/**
 * Quants municipis van escollir cada nombre de regidors i quants habitants té el municipi del mig de
 * cada grup, segons l'Idescat. Si l'Idescat no dona els habitants d'algun, es compta a part.
 */
export function escala(llista: Pick<Municipi, 'candidatures' | 'valors'>[]): Esglao[] {
  const grups = new Map<number, (number | null)[]>();
  for (const m of llista) {
    const n = regidorsEscollits(m);
    grups.set(n, [...(grups.get(n) ?? []), m.valors.f171]);
  }
  return [...grups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([regidors, habitants]) => {
      const ambDada = habitants.filter((h) => h !== null);
      if (ambDada.length === 0)
        throw new Error(
          `L'Idescat no dona els habitants de cap municipi amb ${regidors} regidors.`,
        );
      return {
        regidors,
        municipis: habitants.length,
        mediana: Math.round(mediana(ambDada)),
        senseHabitants: habitants.length - ambDada.length,
      };
    });
}

// On es talla cada tram del mapa. És una manera de pintar-lo, no una dada: el primer tram és el
// de les llistes obertes, i els noms dels trams surten dels nombres de regidors que hi ha de debò.
const TALLS = [5, 9, 13, 21, Infinity];

/** El tram del mapa d'un municipi segons els regidors escollits, de 0 a 4. */
export function tram(regidors: number) {
  const i = TALLS.findIndex((t) => regidors <= t);
  if (i === -1) throw new Error(`Cap tram per a ${regidors} regidors.`);
  return i;
}

// «D'1 a 5», «D'11 a 13»: «de» s'apostrofa davant d'«un» i d'«onze», els únics que comencen per
// vocal fins al ple més gran.
const de = (n: number) => (n === 1 || n === 11 ? `D'${n}` : `De ${n}`);

/** El nom de cada tram, amb el mínim i el màxim de regidors que hi ha a l'escala. */
export function trams(esglaons: Esglao[]) {
  return TALLS.map((_, i) => {
    const dins = esglaons.filter((e) => tram(e.regidors) === i).map((e) => e.regidors);
    if (dins.length === 0) throw new Error(`Cap municipi al tram ${i} del mapa.`);
    const [min, max] = [Math.min(...dins), Math.max(...dins)];
    return {
      nom: min === max ? `${min}` : `${de(min)} a ${max}`,
      municipis: esglaons
        .filter((e) => tram(e.regidors) === i)
        .reduce((n, e) => n + e.municipis, 0),
    };
  });
}

export const totalRegidors = municipis.reduce((n, m) => n + regidorsEscollits(m), 0);
