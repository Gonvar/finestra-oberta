// L'històric del transport públic que publica el workflow de transport a historic.finestraoberta.cat.
// La pàgina el llegeix al navegador, i no en compilar-se, perquè es fa una foto cada mitja hora i la
// web només es compila un cop al dia. Vegeu docs/transport.md.

export const HISTORIC = 'https://historic.finestraoberta.cat';

/** `trens` només compta els que tenen el retard publicat; els altres van a `sense_retard_publicat`. */
export type LiniaRodalies = {
  trens: number;
  amb_retard_de_5_min_o_mes: number;
  /** Cada tram inclou els següents: els de 30 minuts o més també compten als de 15 i als de 5. */
  amb_retard_de_15_min_o_mes: number;
  amb_retard_de_30_min_o_mes: number;
  sense_retard_publicat: number;
  cancellats: number;
};
/** `trens` només compta els que FGC diu si van en hora; els altres van a `sense_dada`. */
export type LiniaFgc = { trens: number; fora_d_hora: number; sense_dada: number };
type AvisMetro = { id: number; linies: string[]; estacions: string[]; textos: string[] };
type AvisBus = { id: number; linies: string[]; causa: string; tipus: string; text: string };
/**
 * Un avís de Rodalies tal com el dona Renfe: les línies, el període si en diu un i els textos, que
 * solen ser el mateix en castellà i en català sense dir quin és quin. Els que només diuen l'estació no
 * hi són (vegeu docs/transport.md).
 */
export type AvisRodalies = {
  id: string;
  inici?: string;
  fi?: string;
  linies: string[];
  textos: string[];
};

export type Dia = {
  dia: string;
  fotos: number;
  primera: string;
  darrera: string;
  rodalies: Record<string, LiniaRodalies>;
  fgc: Record<string, LiniaFgc>;
  tmb: { metro: Record<string, number>; bus: Record<string, number> };
};

export type Resum = {
  actualitzat: string;
  ara: {
    consultat: string;
    rodalies: { dades_de: string; linies: Record<string, LiniaRodalies> };
    // Quan l'API d'FGC no respon, la foto es fa igual i ho diu.
    fgc: { dades_de: string; linies: Record<string, LiniaFgc> } | { no_ha_respost: string };
    avisos_rodalies: { dades_de: string; avisos: AvisRodalies[] };
    tmb: { metro: AvisMetro[]; bus: AvisBus[] };
  };
  dies: Dia[];
};

/**
 * Amb pocs trens, un percentatge exagera: 2 de 2 és un 100 % que pesa més a la vista que 5 de 22.
 * Per sota d'aquest nombre només es diuen els trens, sense barra.
 */
export const POCS_TRENS = 10;

/**
 * Els trens amb retard d'una línia de Rodalies, repartits en trams que no se solapen: de 5 a 15
 * minuts, de 15 a 30 i 30 o més. Sumen els de 5 minuts o més, que és la xifra que es diu al costat.
 */
export const tramsRetard = (l: LiniaRodalies): [number, number, number] => [
  l.amb_retard_de_5_min_o_mes - l.amb_retard_de_15_min_o_mes,
  l.amb_retard_de_15_min_o_mes - l.amb_retard_de_30_min_o_mes,
  l.amb_retard_de_30_min_o_mes,
];
export const NOMS_TRAMS = ['De 5 a 15 minuts', 'De 15 a 30 minuts', '30 minuts o més'] as const;

/** Una fila dels CSV amb tot l'històric: un dia i una línia, amb les xifres de l'operador. */
export type FilaCsv<T> = { dia: string; fotos: number; linia: string; xifres: T };

/**
 * Llegeix rodalies.csv o fgc.csv. Són fitxers que escriu el workflow, només amb dates, codis de línia
 * i nombres: no hi ha cometes ni comes dins d'un valor. Una fila amb un nombre que no ho és, o amb més
 * o menys columnes que la capçalera, és un fitxer trencat, i és un error.
 */
export function llegeixCsv<T extends Record<string, number>>(text: string): FilaCsv<T>[] {
  const [capcalera, ...files] = text.trimEnd().split('\n');
  const columnes = (capcalera as string).split(',').slice(3);
  return files.map((fila) => {
    const [dia, fotos, linia, ...valors] = fila.split(',');
    const textos = [fotos, ...valors];
    // Number('') és 0: un valor buit ha de ser un error, no un zero.
    if (valors.length !== columnes.length || textos.some((t) => !/^\d+$/.test(t as string)))
      throw new Error(`Fila de l'històric que no s'entén: ${fila}`);
    const nombres = textos.map(Number);
    return {
      dia: dia as string,
      fotos: nombres[0] as number,
      linia: linia as string,
      xifres: Object.fromEntries(columnes.map((c, i) => [c, nombres[i + 1]])) as T,
    };
  });
}

/**
 * Les files sumades per mes («2026-11»), del més antic al més recent, de totes les línies o d'una de
 * sola. `dies` diu quants dies amb trens té cada mes: el primer i l'últim no solen ser sencers.
 */
export function perMesos<T extends Record<string, number>>(
  files: FilaCsv<T>[],
  linia: string | null,
): { mes: string; dies: number; xifres: T }[] {
  const mesos = new Map<string, { dies: Set<string>; xifres: Record<string, number> }>();
  for (const f of files) {
    if (linia !== null && f.linia !== linia) continue;
    const mes = f.dia.slice(0, 7);
    const m = mesos.get(mes) ?? { dies: new Set<string>(), xifres: {} };
    m.dies.add(f.dia);
    for (const [k, v] of Object.entries(f.xifres)) m.xifres[k] = (m.xifres[k] ?? 0) + v;
    mesos.set(mes, m);
  }
  return [...mesos]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([mes, m]) => ({ mes, dies: m.dies.size, xifres: m.xifres as T }));
}

/**
 * Les línies d'FGC de trajectes de pocs minuts: un tren que fa el trajecte entre dues fotos no surt a
 * cap. Surt de comparar les fotos del 4/12/2026 amb l'horari d'FGC d'aquell dia, que van veure 60 dels
 * 193 viatges de la L6, 128 dels 293 de la L7 i 35 dels 257 de la L12. Dels de les línies llargues (S1,
 * S2, S3, S4, S8 i R5) en van veure gairebé tots.
 */
export const LINIES_FGC_CURTES = ['L6', 'L7', 'L12'];

/** L'ordre de les línies és el del seu codi (R1, R2, R2N… R11), el mateix per a totes. */
export const ordreLinies = (a: string, b: string) => a.localeCompare(b, 'ca', { numeric: true });

/** Els últims `n` dies amb fotos, del més antic al més recent, per dibuixar-los d'esquerra a dreta. */
export const ultimsDies = (dies: Dia[], n: number) => dies.slice(0, n).reverse();

/**
 * Cada línia amb els trens sumats de tots els dies. Un tren es compta un cop cada dia que circula:
 * un tren que surt cada dia de la setmana compta set vegades.
 */
export function sumaLinies<T extends Record<string, number>>(
  dies: Dia[],
  operador: 'rodalies' | 'fgc',
): [string, T][] {
  const suma = new Map<string, Record<string, number>>();
  for (const d of dies)
    for (const [linia, xifres] of Object.entries(d[operador])) {
      const s = suma.get(linia) ?? {};
      for (const [k, v] of Object.entries(xifres as Record<string, number>)) s[k] = (s[k] ?? 0) + v;
      suma.set(linia, s);
    }
  return [...suma].sort(([a], [b]) => ordreLinies(a, b)).map(([l, s]) => [l, s as T]);
}

export function totals<T extends Record<string, number>>(linies: [string, T][]) {
  const t: Record<string, number> = {};
  for (const [, x] of linies) for (const [k, v] of Object.entries(x)) t[k] = (t[k] ?? 0) + v;
  return t as T;
}

/** «23 %». Sense trens no hi ha cap part: es diu que no n'hi ha, no un zero. */
export function percentatge(part: number, total: number) {
  if (total === 0) return null;
  return `${Math.round((part / total) * 100)} %`;
}

const hora = new Intl.DateTimeFormat('ca', {
  timeZone: 'Europe/Madrid',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const dia = new Intl.DateTimeFormat('ca', {
  timeZone: 'Europe/Madrid',
  day: 'numeric',
  month: 'long',
});
const mes = new Intl.DateTimeFormat('ca', {
  timeZone: 'Europe/Madrid',
  month: 'long',
  year: 'numeric',
});
const mesCurt = new Intl.DateTimeFormat('ca', { timeZone: 'Europe/Madrid', month: 'short' });
const diaAny = new Intl.DateTimeFormat('ca', {
  timeZone: 'Europe/Madrid',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const diaCurt = new Intl.DateTimeFormat('ca', {
  timeZone: 'Europe/Madrid',
  day: 'numeric',
  month: 'numeric',
});

/** El dia d'avui a Catalunya, «AAAA-MM-DD», com els dies del resum. */
export const avui = (ara = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(ara);

export const horaDe = (iso: string) => hora.format(new Date(iso)).replace(':', '.');
/** Els dies del resum són «AAAA-MM-DD» a Catalunya: es llegeixen a migdia perquè no canviïn de dia. */
export const nomDia = (d: string) => dia.format(new Date(`${d}T12:00:00Z`));
export const nomDiaCurt = (d: string) => diaCurt.format(new Date(`${d}T12:00:00Z`));
export const diaDe = (iso: string) => dia.format(new Date(iso));
/** «23 de novembre del 2026». */
export const nomDiaAny = (d: string) => diaAny.format(new Date(`${d}T12:00:00Z`));
/** «nov.», per a l'eix d'un gràfic. */
export const nomMesCurt = (m: string) => mesCurt.format(new Date(`${m}-15T12:00:00Z`));
/** «novembre del 2026», d'un mes escrit «2026-11». */
export const nomMes = (m: string) => mes.format(new Date(`${m}-15T12:00:00Z`));

/** «el 23 de novembre», però «l’1 de desembre» i «l’11 de desembre», com es pronuncien. */
export const ambArticle = (dia: string) => (/^1?1 /.test(dia) ? `l’${dia}` : `el ${dia}`);

/** «Des del 5 de desembre», però «Des de l’1 de desembre». */
export const desDe = (dia: string) => (/^1?1 /.test(dia) ? `Des de l’${dia}` : `Des del ${dia}`);
/** «fins al 14 de desembre», però «fins a l’1 de gener». */
export const finsA = (dia: string) => (/^1?1 /.test(dia) ? `fins a l’${dia}` : `fins al ${dia}`);

/** Per a la frase «el 23 de novembre a les 10.07». */
export const momentDe = (iso: string) => `${ambArticle(diaDe(iso))} a les ${horaDe(iso)}`;

/** Un nombre de trens o d'avisos amb el punt dels milers: «1.146». */
export const xifra = (n: number) => new Intl.NumberFormat('ca').format(n);

/**
 * «de 23», però «d’1», «d’11» i «d’11.000», que comencen amb vocal quan es llegeixen. «1.000» es
 * llegeix «mil» i «1.000.000», «un milió»: compta el primer grup de xifres i de quins milers és.
 */
export function de(n: number) {
  let grup = n;
  let milers = 0;
  while (grup >= 1000) {
    grup = Math.floor(grup / 1000);
    milers++;
  }
  const vocal = grup === 11 || (grup === 1 && milers % 2 === 0);
  return `${vocal ? 'd’' : 'de '}${xifra(n)}`;
}
