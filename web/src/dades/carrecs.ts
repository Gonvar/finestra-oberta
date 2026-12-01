// Els alts càrrecs, el personal directiu del sector públic i els llocs de personal eventual de la
// Generalitat, tal com src/carrecs.ts els desa a dades/, preparats per a /govern/carrecs/. No s'hi afegeix
// ni s'hi treu cap persona: els noms, els llocs i els departaments només s'escriuen perquè es llegeixin
// bé, i dels llocs eventuals només es mostra la relació més recent, perquè la font en pot portar una per
// any i cada lloc sortiria repetit.
import alts from '../../../dades/alts-carrecs.json' with { type: 'json' };
import directius from '../../../dades/directius.json' with { type: 'json' };
import eventuals from '../../../dades/personal-eventual.json' with { type: 'json' };

import { indexador, opcionsDe } from '../components/serveis/filtre.ts';

export { alts, directius, eventuals };

/** La font escriu «N/A» al nom d'un lloc que no diu qui ocupa. */
export const nomDeLaFont = (nom: string) => (nom === 'N/A' ? null : nom);

// Les partícules dels cognoms, que van en minúscula: «Ana de la Fuente».
const PARTICULES = new Set(['de', 'del', 'la', 'les', 'los', 'i', 'y', 'da', 'dos']);

/** La primera lletra de cada part d'una paraula en majúscula: «joan-maria» → «Joan-Maria». */
const capitalitza = (paraula: string) =>
  paraula.replace(
    /(^|[-.])(\p{L})/gu,
    (_, abans: string, lletra: string) => abans + lletra.toLocaleUpperCase('ca'),
  );

/** «alPrincipi»: la primera paraula va al principi del nom, i llavors una partícula també porta majúscula. */
function enMinuscula(text: string, alPrincipi = true) {
  return text
    .toLocaleLowerCase('ca')
    .split(/\s+/)
    .filter(Boolean)
    .map((p, i) =>
      (i > 0 || !alPrincipi) && PARTICULES.has(p)
        ? p
        : /^[dl]['’]/.test(p)
          ? p.slice(0, 2) + capitalitza(p.slice(2))
          : capitalitza(p),
    )
    .join(' ');
}

/**
 * El nom com es diu: la font l'escriu en majúscules i amb els cognoms davant, «ILLA ROCA, SALVADOR», i
 * aquí és «Salvador Illa Roca». Sense coma no se sap on acaba el nom, i es deixa en el mateix ordre.
 */
export function nomLlegible(nom: string) {
  const coma = nom.indexOf(',');
  if (coma === -1) return enMinuscula(nom);
  return `${enMinuscula(nom.slice(coma + 1))} ${enMinuscula(nom.slice(0, coma), false)}`;
}

/**
 * Les paraules dels noms dels departaments, que la font escriu amb majúscula, i les de les institucions i
 * els territoris que surten als llocs, per tornar-les-hi quan un lloc ve tot en majúscules: «CONSELLER/A
 * DE LA PRESIDÈNCIA». Una paraula que no hi és queda en minúscula, que en català és el més habitual.
 */
export function paraulesPropies(departaments: readonly string[]) {
  const propies = new Set([
    ...['generalitat', 'govern', 'parlament', 'estat', 'catalunya', 'aran', 'madrid', 'europa'],
    ...['barcelona', 'girona', 'lleida', 'tarragona', 'penedès', 'ebre', 'pirineu', 'perpinyà'],
  ]);
  for (const nom of departaments)
    for (const p of nom.split(/[\s,()'’]+/))
      if (p !== 'Departament' && /^\p{Lu}\p{Ll}{2}/u.test(p))
        propies.add(p.toLocaleLowerCase('ca'));
  return propies;
}

/** Un lloc escrit tot en majúscules, en minúscula i amb la majúscula als noms propis. */
export function llocLlegible(lloc: string, propies: ReadonlySet<string>) {
  if (lloc !== lloc.toLocaleUpperCase('ca')) return lloc;
  const text = lloc
    .toLocaleLowerCase('ca')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(^|[\s'’(])(\p{L}[\p{L}·]*)/gu, (tot, abans: string, p: string) =>
      propies.has(p) ? abans + capitalitza(p) : tot,
    )
    // Una sigla, com «LGBTI+», es queda en majúscules.
    .replace(/\b(\p{L}+)\+/gu, (_, sigla: string) => `${sigla.toLocaleUpperCase('ca')}+`);
  return text.charAt(0).toLocaleUpperCase('ca') + text.slice(1);
}

/** Els departaments es diuen igual a les tres relacions encara que la font els escrigui diferent. */
export const departamentNet = (departament: string) =>
  departament.replace(/’/g, "'").replace(/ I /g, ' i ');

/** Els trams del sou fix anual del personal directiu, en euros. */
const TRAMS = [60_000, 80_000, 100_000, 120_000];

/** Quantes persones cobren dins de cada tram, de qui no té sou fix al sou més alt. */
export function perTram(sous: readonly number[]) {
  const euros = (n: number) => `${new Intl.NumberFormat('ca').format(n)} €`;
  const noms = [
    'Sense sou fix',
    `Menys de ${euros(TRAMS[0]!)}`,
    ...TRAMS.slice(1).map((l, i) => `De ${euros(TRAMS[i]!)} a ${euros(l)}`),
    `${euros(TRAMS.at(-1)!)} o més`,
  ];
  const n = noms.map(() => 0);
  for (const s of sous) n[s === 0 ? 0 : 1 + TRAMS.filter((l) => s >= l).length]!++;
  return noms.map((nom, i) => ({ nom, n: n[i]! }));
}

// Els càrrecs, pel principi del lloc tal com l'escriu la font, de més amunt a més avall. El primer que
// encaixa mana: un «SECRETARI/ÀRIA GENERAL» no compta també com a «SECRETARI/ÀRIA».
const CARRECS = [
  ['PRESIDENT DE LA GENERALITAT', 'President de la Generalitat'],
  ['CONSELLER/A', 'Conseller/a'],
  ['SECRETARI/ÀRIA GENERAL', 'Secretari/ària general'],
  ['SECRETARI/ÀRIA', 'Altres secretaris/àries'],
  ['DIRECTOR/A GENERAL', 'Director/a general'],
  ['DELEGAT/ADA', 'Delegat/ada del Govern'],
] as const;
export const ALTRES_CARRECS = 'Altres càrrecs';

/** El càrrec d'un lloc dels alts càrrecs, o «Altres càrrecs». */
export const carrec = (lloc: string) =>
  CARRECS.find(([prefix]) => lloc.replace(/\s+/g, ' ').startsWith(prefix))?.[1] ?? ALTRES_CARRECS;

/**
 * Per a cada càrrec, quantes persones l'ocupen i el sou més habitual, que és el que cobren més persones
 * (si empaten, el més alt). En l'ordre de CARRECS, i els altres al final.
 */
export function perCarrec(persones: readonly { lloc: string; retribucio_anual: number }[]) {
  const ordre = [...CARRECS.map(([, nom]) => nom), ALTRES_CARRECS];
  return ordre.flatMap((nom) => {
    const sous = persones.filter((p) => carrec(p.lloc) === nom).map((p) => p.retribucio_anual);
    if (sous.length === 0) return [];
    const [habitual] = perSou(sous).sort((a, b) => b.n - a.n || b.sou - a.sou);
    return [{ carrec: nom, persones: sous.length, sou: habitual!.sou }];
  });
}

/** Quantes persones cobren cada sou, del més alt al més baix. */
export function perSou(sous: readonly number[]) {
  const n = new Map<number, number>();
  for (const s of sous) n.set(s, (n.get(s) ?? 0) + 1);
  return [...n].map(([sou, n]) => ({ sou, n })).sort((a, b) => b.sou - a.sou);
}

/** Quantes files té cada departament, de més a menys i, si empaten, per ordre alfabètic. */
export function quantsPerDepartament(departaments: readonly string[]) {
  const n = new Map<string, number>();
  for (const d of departaments) n.set(d, (n.get(d) ?? 0) + 1);
  return [...n]
    .map(([departament, n]) => ({ departament, n }))
    .sort((a, b) => b.n - a.n || a.departament.localeCompare(b.departament, 'ca'));
}

/** Els llocs de la relació de l'any més recent de la font. */
export function delDarrerAny<T extends { any: string }>(llocs: readonly T[]) {
  const any = llocs.map((l) => l.any).reduce((a, b) => (b > a ? b : a));
  return { any, llocs: llocs.filter((l) => l.any === any) };
}

export type Persona = {
  tipus: 'Alt càrrec' | 'Directiu del sector públic';
  /** null si la font no diu qui ocupa el lloc. */
  nom: string | null;
  lloc: string;
  /** L'empresa o l'organisme, només del personal directiu. */
  entitat: string | null;
  departament: string;
  sou: number;
  /** El càrrec que la font diu que acumula, si en té. */
  acumulat: string | null;
};

/** Totes les persones de les dues relacions, del sou més alt al més baix i, si empaten, pel nom. */
export function persones(): Persona[] {
  const propies = paraulesPropies(alts.persones.map((p) => p.departament));
  const totes: Persona[] = [
    ...alts.persones.map((p) => ({
      tipus: 'Alt càrrec' as const,
      nom: nomDeLaFont(p.nom) === null ? null : nomLlegible(p.nom),
      lloc: llocLlegible(p.lloc, propies),
      entitat: null,
      departament: departamentNet(p.departament),
      sou: p.retribucio_anual,
      acumulat: null,
    })),
    ...directius.persones.map((p) => ({
      tipus: 'Directiu del sector públic' as const,
      nom: nomDeLaFont(p.nom) === null ? null : nomLlegible(p.nom),
      lloc: p.lloc,
      entitat: p.entitat,
      departament: departamentNet(p.departament),
      sou: p.retribucio_fixa_anual,
      acumulat: p.carrec_acumulat === 'N/A' ? null : p.carrec_acumulat.replace(/\s+/g, ' '),
    })),
  ];
  return totes.sort(
    // A igual sou, per nom, i el lloc que la font no diu qui ocupa, al final.
    (a, b) =>
      b.sou - a.sou ||
      (a.nom === null ? 1 : 0) - (b.nom === null ? 1 : 0) ||
      (a.nom ?? '').localeCompare(b.nom ?? '', 'ca'),
  );
}

/** Una persona per a la llista del navegador: [tipus, nom, lloc, entitat, departament, sou, acumulat]. */
export type FilaPersona = [
  number,
  string | null,
  string,
  string | null,
  number,
  number,
  string | null,
];

/** Les opcions de cada faceta i les files amb els índexs, per al JSON de la pàgina. */
export function compacta(totes: readonly Persona[]) {
  const tipus = opcionsDe(totes, (p) => [p.tipus]);
  const departament = opcionsDe(
    totes,
    (p) => [p.departament],
    (a, b) => String(a.valor).localeCompare(String(b.valor), 'ca'),
  );
  const t = indexador(tipus);
  const d = indexador(departament);
  const files = totes.map((p): FilaPersona => [
    t(p.tipus),
    p.nom,
    p.lloc,
    p.entitat,
    d(p.departament),
    p.sou,
    p.acumulat,
  ]);
  return { tipus, departament, files };
}
