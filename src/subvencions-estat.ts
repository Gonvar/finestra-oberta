// Les subvencions que l'Administració General de l'Estat concedeix a Catalunya, de la Base de Dades
// Nacional de Subvencions (BDNS). Les de la Generalitat i les dels ens locals ja són al RAISC, i per
// això aquí només es llegeixen les de l'Estat. No és un servidor MCP: src/dades.ts ho desa a la
// branca `dades`. Vegeu docs/subvencions-estat.md.
import { getJson, SourceError, type Fetch } from './comun.ts';

export const API = 'https://www.infosubvenciones.es/bdnstrans/api';
export const WEB = 'https://www.infosubvenciones.es/bdnstrans/GE/es/concesiones';
export const AVIS_LEGAL = 'https://www.infosubvenciones.es/bdnstrans/GE/es/avisolegal';

/** Catalunya (ES51) i les quatre províncies (ES511 a ES514), segons el catàleg /regiones de l'API. */
export const REGIONS = [49, 50, 51, 52, 53];
// Una pàgina de 5.000 concessions tarda uns 5 segons, lluny del temps límit de 20.
export const PAGINA = 5000;

type Concessio = {
  id: number;
  fechaConcesion: string;
  /** Null quan el NIF no és d'una entitat: la neteja n'ha tret el nom (vegeu netejaResposta). */
  beneficiario: string | null;
  importe: number;
  ayudaEquivalente: number;
  numeroConvocatoria: string;
  convocatoria: string;
  nivel1: string;
  nivel2: string;
  nivel3: string;
};

type Resposta = { content: unknown[]; totalElements: number; last: boolean };

const esText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const esImport = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function llegeixConcessio(c: unknown): Concessio {
  if (typeof c !== 'object' || c === null) throw new SourceError('Una concessió no és un objecte.');
  const f = c as Record<string, unknown>;
  if (f.beneficiario !== null && !esText(f.beneficiario))
    throw new SourceError(`La concessió ${String(f.id)} de la BDNS no té beneficiario.`);
  for (const camp of [
    'fechaConcesion',
    'numeroConvocatoria',
    'convocatoria',
    'nivel1',
    'nivel2',
    'nivel3',
  ])
    if (!esText(f[camp]))
      throw new SourceError(`La concessió ${String(f.id)} de la BDNS no té ${camp}.`);
  if (typeof f.id !== 'number') throw new SourceError('Una concessió de la BDNS no té id.');
  for (const camp of ['importe', 'ayudaEquivalente'])
    if (!esImport(f[camp]))
      throw new SourceError(`La concessió ${f.id} de la BDNS té ${camp} ${String(f[camp])}.`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.fechaConcesion as string))
    throw new SourceError(`Data de concessió inesperada: ${String(f.fechaConcesion)}.`);
  return f as Concessio;
}

/**
 * El beneficiari és el NIF i el nom en un sol text: «B12345678 TRANSPORTS INVENTATS SL». El nom només es
 * publica si el NIF és d'una persona jurídica (la lletra inicial dels NIF d'entitat). Els altres,
 * com els NIF que la BDNS emmascara («***3640** NOM») o els que comencen per K, L o M, poden ser de
 * persones físiques, i el nom no es publica (docs/subvencions-estat.md).
 */
export function beneficiari(text: string) {
  const m = /^(\S+)\s+(\S.*?)\s*$/.exec(text);
  if (m === null) throw new SourceError(`Beneficiari sense NIF i nom: ${text}.`);
  return /^[ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J]$/.test(m[1]!) ? m[2]! : null;
}

/** Els camps de cada concessió que fa servir aquest codi. La resta no es desa. */
const CAMPS = [
  'id',
  'fechaConcesion',
  'beneficiario',
  'importe',
  'ayudaEquivalente',
  'numeroConvocatoria',
  'convocatoria',
  'nivel1',
  'nivel2',
  'nivel3',
] as const;

/**
 * La còpia que es desa de cada resposta de la BDNS (vegeu Neteja a src/procedencia.ts). La BDNS dona
 * el nom sencer de les persones físiques, i la còpia es publica per sempre, mentre que l'avís legal
 * en limita la publicitat a l'any de la concessió i el següent. Per això de cada concessió només es
 * desen els camps de CAMPS, i el beneficiari és null si el NIF no és d'una entitat.
 */
export function netejaResposta(_url: string, cos: Uint8Array) {
  let r: unknown;
  try {
    r = JSON.parse(new TextDecoder().decode(cos));
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new SourceError('La BDNS no ha respost amb JSON.');
  }
  const { content, totalElements, last } = r as Record<string, unknown>;
  if (!Array.isArray(content) || typeof totalElements !== 'number' || typeof last !== 'boolean')
    throw new SourceError('La BDNS ha respost sense la llista de concessions.');
  const netes = content.map((c: unknown) => {
    if (typeof c !== 'object' || c === null)
      throw new SourceError('Una concessió no és un objecte.');
    const f = c as Record<string, unknown>;
    if (!esText(f.beneficiario))
      throw new SourceError(`La concessió ${String(f.id)} de la BDNS no té beneficiario.`);
    return Object.fromEntries(
      CAMPS.map((camp) => [
        camp,
        camp === 'beneficiario' && beneficiari(f.beneficiario as string) === null ? null : f[camp],
      ]),
    );
  });
  return new TextEncoder().encode(JSON.stringify({ content: netes, totalElements, last }));
}

/** El primer i l'últim dia de cada mes de l'any fins avui, en la forma DD/MM/AAAA de l'API. */
export function mesos(avui: string) {
  const [any, mes] = avui.split('-').map(Number) as [number, number];
  const dma = (iso: string) => iso.split('-').reverse().join('/');
  return Array.from({ length: mes }, (_, i) => {
    const m = String(i + 1).padStart(2, '0');
    const ultim = new Date(Date.UTC(any, i + 1, 0)).toISOString().slice(0, 10);
    return { des: dma(`${any}-${m}-01`), fins: dma(i + 1 === mes ? avui : ultim) };
  });
}

const consulta = (des: string, fins: string, pagina: number) =>
  `${API}/concesiones/busqueda?${new URLSearchParams({
    fechaDesde: des,
    fechaHasta: fins,
    tipoAdministracion: 'C',
    regiones: REGIONS.join(','),
    order: 'codConcesion',
    direccion: 'asc',
    pageSize: String(PAGINA),
    page: String(pagina),
  })}`;

type Suma = { concessions: number; import: number; ajuda_equivalent: number };
const zero = (): Suma => ({ concessions: 0, import: 0, ajuda_equivalent: 0 });
// Els imports tenen cèntims: la suma es fa en cèntims perquè no acumuli errors de coma flotant.
const centims = (euros: number) => Math.round(euros * 100);
function afegeix(s: Suma, c: Concessio) {
  s.concessions += 1;
  s.import += centims(c.importe);
  s.ajuda_equivalent += centims(c.ayudaEquivalente);
}
const enEuros = (s: Suma): Suma => ({
  concessions: s.concessions,
  import: s.import / 100,
  ajuda_equivalent: s.ajuda_equivalent / 100,
});

function agrupa<C extends Concessio, T extends Record<string, string>>(
  concessions: C[],
  clau: (c: C) => T,
) {
  const grups = new Map<string, T & Suma>();
  for (const c of concessions) {
    const k = clau(c);
    const id = JSON.stringify(k);
    const g = grups.get(id) ?? { ...k, ...zero() };
    afegeix(g, c);
    grups.set(id, g);
  }
  // De més a menys diners, i amb el mateix import, per ordre alfabètic de la clau.
  return [...grups.entries()]
    .sort(([ka, a], [kb, b]) => b.import - a.import || ka.localeCompare(kb, 'ca'))
    .map(([, g]) => ({ ...g, ...enEuros(g) }));
}

export async function construirSubvencionsEstat(fetchImpl: Fetch, avui: string) {
  const concessions: Concessio[] = [];
  for (const { des, fins } of mesos(avui)) {
    let delMes = 0;
    for (let pagina = 0; ; pagina++) {
      const r = await getJson<Resposta>(fetchImpl, consulta(des, fins, pagina));
      if (!Array.isArray(r.content) || typeof r.totalElements !== 'number')
        throw new SourceError('La BDNS ha respost sense la llista de concessions.');
      concessions.push(...r.content.map(llegeixConcessio));
      delMes += r.content.length;
      if (r.last) {
        // Si la font registra concessions mentre es llegeix, el total canvia entre pàgines.
        if (delMes !== r.totalElements)
          throw new SourceError(
            `La BDNS diu ${r.totalElements} concessions del ${des} al ${fins} i n'ha tornat ${delMes}.`,
          );
        break;
      }
      if (r.content.length < PAGINA)
        throw new SourceError(`La BDNS ha tornat una pàgina incompleta del ${des} al ${fins}.`);
    }
  }
  const ids = new Set(concessions.map((c) => c.id));
  // Si la font registra concessions mentre es llegeix, una pot passar a una altra pàgina i sortir
  // dues vegades. L'endemà es torna a llegir.
  if (ids.size !== concessions.length)
    throw new SourceError('La BDNS ha tornat la mateixa concessió en dues pàgines.');
  for (const c of concessions)
    if (c.nivel1 !== 'ESTADO')
      throw new SourceError(`La concessió ${c.id} no és de l'Estat: ${c.nivel1}.`);
  // L'Estat en concedeix cada setmana: si a partir de febrer no n'hi ha cap, la font ha canviat.
  if (concessions.length === 0 && avui.slice(5) >= '02-01')
    throw new SourceError("La BDNS no té cap concessió de l'Estat a Catalunya aquest any.");

  const total = zero();
  const fisiques = zero();
  const deEntitats: (Concessio & { nom: string })[] = [];
  for (const c of concessions) {
    afegeix(total, c);
    if (c.beneficiario === null) {
      afegeix(fisiques, c);
      continue;
    }
    const nom = beneficiari(c.beneficiario);
    // Només passa si la resposta no ha passat per netejaResposta: no s'ha de publicar.
    if (nom === null)
      throw new SourceError(
        `La concessió ${c.id} té el nom d'un beneficiari que no és una entitat.`,
      );
    deEntitats.push({ ...c, nom });
  }

  const any = Number(avui.slice(0, 4));
  return {
    font: 'Base de Dades Nacional de Subvencions (BDNS). Origen de les dades: Intervenció General de l’Administració de l’Estat',
    url: WEB,
    avis_legal: AVIS_LEGAL,
    data_consulta: avui,
    any,
    nota: 'Les concessions de subvencions i ajuts de l’Administració General de l’Estat (tipoAdministracion=C) que la BDNS registra amb Catalunya o una de les seves províncies com a regió, amb data de concessió de l’1 de gener al dia de la consulta. Les de la Generalitat i les dels ens locals no hi són: són al RAISC. Les sumes les fa aquest codi a partir de cada concessió. import és l’import concedit i ajuda_equivalent, el valor de l’ajut que la font en calcula, que és diferent en els préstecs i els avals; tots dos en euros, tal com els dona la font. Els ministeris, els organismes i les convocatòries són els textos de la font. Els beneficiaris que no tenen un NIF de persona jurídica (la font emmascara el de les persones físiques) es compten a persones_fisiques i no se’n publica el nom; de les entitats es publica el nom, sense el NIF, tal com l’escriu la font, sense els espais del final: una entitat escrita de dues maneres surt en dues files. Cada llista va de més a menys import.',
    total: enEuros(total),
    persones_fisiques: enEuros(fisiques),
    ministeris: agrupa(concessions, (c) => ({ ministeri: c.nivel2 })),
    organismes: agrupa(concessions, (c) => ({ ministeri: c.nivel2, organisme: c.nivel3 })),
    convocatories: agrupa(concessions, (c) => ({
      codi_bdns: c.numeroConvocatoria,
      titol: c.convocatoria,
      ministeri: c.nivel2,
      organisme: c.nivel3,
    })),
    entitats: agrupa(deEntitats, (c) => ({ nom: c.nom })),
  };
}
