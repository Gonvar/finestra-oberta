// El text d'un PDF, sense cap dependència: la tasca de dades no instal·la paquets (vegeu
// .github/workflows/dades.yml). Només llegeix el que fan servir els PDF del Diari de Sessions del
// Parlament: fluxos FlateDecode, objectes dins de fluxos d'objectes, i tipus de lletra d'un byte per
// caràcter en WinAnsi, amb les diferències que hi afegeix cada tipus de lletra (les lligadures, per
// exemple, van en codis de control que canvien d'un tipus de lletra a l'altre). No és un lector de PDF
// general: el que no sap llegir ho deixa fora, i qui el fa servir ha de comprovar que el text que
// n'espera hi és.
import { constants, inflateRawSync } from 'node:zlib';
import { SourceError } from './comun.ts';

// Un caràcter per byte, sense canviar-ne cap: TextDecoder('latin1') és en realitat windows-1252, que
// converteix els bytes 0x80–0x9F en caràcters de més d'un byte.
const bytesEnText = (bytes: Uint8Array) =>
  Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('latin1');
/** El caràcter de cada byte en WinAnsi (cp1252), la codificació si el tipus de lletra no en diu cap altra. */
const WINANSI = [
  ...new TextDecoder('windows-1252').decode(Uint8Array.from({ length: 256 }, (_, i) => i)),
];

/** El text dels noms de glif de les diferències que no són una lletra sola. */
const GLIFS: Record<string, string> = {
  fi: 'fi',
  f_i: 'fi',
  fl: 'fl',
  f_l: 'fl',
  ff: 'ff',
  f_f: 'ff',
  ffi: 'ffi',
  f_f_i: 'ffi',
  ffl: 'ffl',
  f_f_l: 'ffl',
  space: ' ',
  minus: '-',
  hyphen: '-',
  quotesingle: "'",
  grave: '`',
};

function textDelGlif(nom: string) {
  if (Object.hasOwn(GLIFS, nom)) return GLIFS[nom]!;
  const uni = nom.match(/^uni([0-9A-F]{4})$/);
  if (uni !== null) return String.fromCharCode(parseInt(uni[1]!, 16));
  // Les versaletes («I.sc») són la mateixa lletra.
  const lletra = nom.match(/^([A-Za-z])(?:\.\w+)?$/);
  return lletra === null ? null : lletra[1]!;
}

type Flux = { dic: string; dades: Uint8Array };

const REFERENCIA = /^(\d+)\s+\d+\s+R$/;
const FI_DE_NOM = /[\s/<>[\]()%{}]/;

/** El valor brut d'una clau d'un diccionari: un altre diccionari, una matriu, una referència o un nom. */
function valor(dic: string, clau: string) {
  const m = new RegExp(`/${clau}(?=[\\s/<>\\[\\]()])\\s*`).exec(dic);
  if (m === null) return null;
  const resta = dic.slice(m.index + m[0].length);
  const ref = resta.match(/^\d+\s+\d+\s+R\b/);
  if (ref !== null) return ref[0];
  if (resta.startsWith('<<') || resta.startsWith('[')) {
    const [obre, tanca] = resta.startsWith('<<') ? ['<<', '>>'] : ['[', ']'];
    let nivell = 0;
    for (let j = 0; j < resta.length; j++) {
      if (resta.startsWith(obre, j)) nivell++;
      else if (resta.startsWith(tanca, j) && --nivell === 0)
        return resta.slice(0, j + tanca.length);
    }
    return null;
  }
  const simple = resta.match(/^\/?[^\s/<>[\]()%{}]+/);
  return simple === null ? null : simple[0];
}

function descomprimeix(flux: Flux, nom: string) {
  const filtre = valor(flux.dic, 'Filter');
  if (filtre === null) return flux.dades;
  if (filtre !== '/FlateDecode' && filtre !== '[/FlateDecode]')
    throw new SourceError(`${nom} té un flux amb el filtre ${filtre}, que no sabem llegir.`);
  // Alguns Diaris tenen fluxos tallats o amb la suma de control final malament, i els lectors de PDF
  // els mostren igualment: es llegeix tot el que es pot descomprimir, sense la suma de control. Que el
  // text sigui sencer ho comproven les capçaleres de pàgina del Diari (vegeu votacions.ts).
  try {
    return inflateRawSync(flux.dades.subarray(2), { finishFlush: constants.Z_SYNC_FLUSH });
  } catch (error) {
    // zlib diu que les dades no són un flux comprimit: el PDF està malmès.
    if (!(error instanceof Error && 'code' in error && String(error.code).startsWith('Z_')))
      throw error;
    throw new SourceError(`${nom} té un flux comprimit malmès: ${error.message}`);
  }
}

/** Els objectes del PDF pel número: els diccionaris (també els de dins dels fluxos d'objectes) i els fluxos. */
function objectes(pdf: string, bytes: Uint8Array, nom: string) {
  const dics = new Map<number, string>();
  const fluxos = new Map<number, Flux>();
  const capcalera = /(\d+)\s+\d+\s+obj\b/g;
  for (let m = capcalera.exec(pdf); m !== null; m = capcalera.exec(pdf)) {
    const num = Number(m[1]);
    const inici = m.index + m[0].length;
    const fi = pdf.indexOf('endobj', inici);
    if (fi === -1) throw new SourceError(`${nom} té un objecte sense final.`);
    const flux = /\bstream\r?\n/.exec(pdf.slice(inici, fi));
    if (flux === null) {
      dics.set(num, pdf.slice(inici, fi).trim());
      capcalera.lastIndex = fi;
      continue;
    }
    // Les dades d'un flux poden contenir «endobj», i fins i tot «endstream»: si el diccionari en diu
    // la llargada, és aquesta.
    const dades = inici + flux.index + flux[0].length;
    const dic = pdf.slice(inici, inici + flux.index).trim();
    const longitud = valor(dic, 'Length');
    const final =
      longitud !== null &&
      /^\d+$/.test(longitud) &&
      /^\s*endstream/.test(pdf.slice(dades + Number(longitud), dades + Number(longitud) + 12))
        ? dades + Number(longitud)
        : pdf.indexOf('endstream', dades);
    if (final === -1) throw new SourceError(`${nom} té un flux sense final.`);
    dics.set(num, dic);
    fluxos.set(num, { dic, dades: bytes.subarray(dades, final) });
    capcalera.lastIndex = final;
  }
  for (const flux of fluxos.values()) {
    if (!/\/Type\s*\/ObjStm\b/.test(flux.dic)) continue;
    const contingut = bytesEnText(descomprimeix(flux, nom));
    const primer = Number(valor(flux.dic, 'First'));
    const parells = contingut.slice(0, primer).trim().split(/\s+/).map(Number);
    for (let i = 0; i < parells.length; i += 2) {
      const fi = i + 3 < parells.length ? primer + parells[i + 3]! : contingut.length;
      dics.set(parells[i]!, contingut.slice(primer + parells[i + 1]!, fi).trim());
    }
  }
  return { dics, fluxos };
}

type Operand = string | number[] | number[][];

/** Cada línia d'un flux de contingut: una per cada canvi de línia i per cada bloc BT … ET. */
function textDelFlux(
  contingut: string,
  fonts: Map<string, string[]>,
  dibuixa: (nom: string) => string[],
) {
  const linies: string[] = [];
  let linia = '';
  let font = WINANSI;
  const desades: string[][] = [];
  let operands: Operand[] = [];
  const matrius: Operand[][] = [];
  const salta = () => {
    linies.push(linia);
    linia = '';
  };
  const escriu = (bytes: number[]) => {
    for (const b of bytes) linia += font[b]!;
  };
  let i = 0;
  while (i < contingut.length) {
    const c = contingut[i]!;
    if (/\s/.test(c)) i++;
    else if (c === '%') {
      while (i < contingut.length && contingut[i] !== '\n' && contingut[i] !== '\r') i++;
    } else if (c === '(') {
      const bytes: number[] = [];
      let nivell = 1;
      i++;
      while (i < contingut.length) {
        const d = contingut[i]!;
        if (d === '\\') {
          const seguent = contingut[i + 1];
          const octal = contingut.slice(i + 1, i + 4).match(/^[0-7]{1,3}/);
          if (octal !== null) {
            bytes.push(parseInt(octal[0], 8) & 0xff);
            i += 1 + octal[0].length;
          } else {
            i += 2;
            // Una barra al final de la línia continua la cadena a la línia següent.
            if (seguent === '\r' && contingut[i] === '\n') i++;
            else if (seguent !== undefined && seguent !== '\r' && seguent !== '\n') {
              const escapat: Record<string, number> = { n: 10, r: 13, t: 9, b: 8, f: 12 };
              bytes.push(escapat[seguent] ?? seguent.charCodeAt(0));
            }
          }
          continue;
        }
        i++;
        if (d === '(') nivell++;
        else if (d === ')' && --nivell === 0) break;
        bytes.push(d.charCodeAt(0));
      }
      operands.push(bytes);
    } else if (contingut.startsWith('<<', i) || contingut.startsWith('>>', i)) {
      // Els diccionaris (els de BDC, per exemple) no tenen text que es vegi.
      i += 2;
    } else if (c === '<') {
      const fi = contingut.indexOf('>', i);
      if (fi === -1) break;
      const hex = contingut.slice(i + 1, fi).replace(/\s/g, '');
      const parells = (hex.length % 2 === 0 ? hex : `${hex}0`).match(/../g);
      operands.push(parells === null ? [] : parells.map((h) => parseInt(h, 16)));
      i = fi + 1;
    } else if (c === '[') {
      matrius.push(operands);
      operands = [];
      i++;
    } else if (c === ']') {
      const cadenes = operands.filter(
        (o): o is number[] => Array.isArray(o) && o.every((b) => typeof b === 'number'),
      );
      operands = matrius.pop() ?? [];
      operands.push(cadenes);
      i++;
    } else {
      let j = i + (c === '/' ? 1 : 0);
      while (j < contingut.length && !FI_DE_NOM.test(contingut[j]!)) j++;
      if (j === i) j++;
      const paraula = contingut.slice(i, j);
      i = j;
      if (paraula.startsWith('/') || /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(paraula)) {
        operands.push(paraula);
        continue;
      }
      const darrer = operands.at(-1);
      if (['BT', 'ET', 'Td', 'TD', 'Tm', 'T*'].includes(paraula)) salta();
      else if (paraula === 'Tf') {
        const nomFont = operands.find((o) => typeof o === 'string' && o.startsWith('/'));
        const trobada = typeof nomFont === 'string' ? fonts.get(nomFont.slice(1)) : undefined;
        font = trobada === undefined ? WINANSI : trobada;
      } else if (paraula === 'q') desades.push(font);
      else if (paraula === 'Q') font = desades.pop() ?? font;
      else if (Array.isArray(darrer) && paraula === 'Tj') escriu(darrer as number[]);
      else if (Array.isArray(darrer) && (paraula === "'" || paraula === '"')) {
        salta();
        escriu(darrer as number[]);
      } else if (Array.isArray(darrer) && paraula === 'TJ')
        for (const cadena of darrer as number[][]) escriu(cadena);
      else if (paraula === 'Do' && typeof darrer === 'string') {
        salta();
        linies.push(...dibuixa(darrer.slice(1)));
      } else if (paraula === 'ID') {
        // Una imatge dins del contingut: les seves dades, fins a EI, no són operadors.
        const fi = contingut.slice(i).search(/\sEI(?=\s|$)/);
        i = fi === -1 ? contingut.length : i + fi + 3;
      }
      operands = [];
    }
  }
  salta();
  return linies;
}

/**
 * Les línies de text d'un PDF, pàgina per pàgina, amb el text dels formularis on es dibuixen. Les
 * línies buides no hi són, i els espais seguits (també els no separables) en són un de sol.
 */
export function liniesDelPdf(bytes: Uint8Array, nom: string) {
  const pdf = bytesEnText(bytes);
  if (!pdf.startsWith('%PDF-')) throw new SourceError(`${nom} no és un PDF.`);
  const { dics, fluxos } = objectes(pdf, bytes, nom);
  const resol = (v: string | null) => {
    const ref = v === null ? null : v.match(REFERENCIA);
    if (ref === null) return v;
    const dic = dics.get(Number(ref[1]));
    return dic === undefined ? null : dic;
  };
  /** El text de cada codi d'un tipus de lletra: WinAnsi amb les diferències de la seva codificació. */
  const codificacio = (font: string) => {
    const taula = [...WINANSI];
    const codi = resol(valor(font, 'Encoding'));
    const diferencies = codi === null ? null : resol(valor(codi, 'Differences'));
    if (diferencies === null) return taula;
    let posicio = 0;
    for (const [element] of diferencies.matchAll(/\d+|\/[^\s/[\]]+/g)) {
      if (!element.startsWith('/')) posicio = Number(element);
      else {
        const text = textDelGlif(element.slice(1));
        if (text !== null) taula[posicio] = text;
        posicio++;
      }
    }
    return taula;
  };
  const fontsDe = (recursos: string | null) => {
    const fonts = new Map<string, string[]>();
    const dic = recursos === null ? null : resol(valor(recursos, 'Font'));
    if (dic === null) return fonts;
    for (const [, nomFont, ref] of dic.matchAll(/\/([^\s/<>[\]()]+)\s*(\d+\s+\d+\s+R)/g)) {
      const font = resol(ref!);
      if (font !== null) fonts.set(nomFont!, codificacio(font));
    }
    return fonts;
  };
  // Els recursos d'una pàgina poden ser a la pàgina o heretats del node de l'arbre que la conté.
  const recursosDe = (dic: string) => {
    let actual: string | null = dic;
    for (let nivell = 0; actual !== null; nivell++) {
      if (nivell > 32) throw new SourceError(`${nom} té un arbre de pàgines circular.`);
      const recursos = resol(valor(actual, 'Resources'));
      if (recursos !== null) return recursos;
      actual = resol(valor(actual, 'Parent'));
    }
    return null;
  };
  const linies: string[] = [];
  // Un formulari (XObject) es pot dibuixar dins d'un altre: n'hi ha prou amb no tornar a entrar en un
  // que ja s'està dibuixant.
  const dibuixant = new Set<number>();
  const llegeix = (ref: string, recursos: string | null) => {
    const num = Number(ref.match(REFERENCIA)![1]);
    const flux = fluxos.get(num);
    if (flux === undefined) throw new SourceError(`${nom} no té el flux de contingut ${num}.`);
    dibuixant.add(num);
    const dibuixa = (nomObjecte: string) => {
      const objectes = recursos === null ? null : resol(valor(recursos, 'XObject'));
      const objecte = objectes === null ? null : valor(objectes, nomObjecte);
      if (objecte === null || !REFERENCIA.test(objecte)) return [];
      const formulari = fluxos.get(Number(objecte.match(REFERENCIA)![1]));
      if (formulari === undefined || !/\/Subtype\s*\/Form\b/.test(formulari.dic)) return [];
      if (dibuixant.has(Number(objecte.match(REFERENCIA)![1]))) return [];
      const propis = resol(valor(formulari.dic, 'Resources'));
      return llegeix(objecte, propis === null ? recursos : propis);
    };
    const text = textDelFlux(bytesEnText(descomprimeix(flux, nom)), fontsDe(recursos), dibuixa);
    dibuixant.delete(num);
    return text;
  };
  const pagina = (dic: string) => {
    const contingut = valor(dic, 'Contents');
    if (contingut === null) return;
    // /Contents és un flux, una matriu de fluxos o una referència a una matriu.
    const ref = contingut.match(REFERENCIA);
    const llista = ref !== null && !fluxos.has(Number(ref[1])) ? resol(contingut) : contingut;
    if (llista === null) throw new SourceError(`${nom} té una pàgina sense contingut.`);
    const recursos = recursosDe(dic);
    for (const [flux] of llista.matchAll(/\d+\s+\d+\s+R/g))
      for (const linia of llegeix(flux, recursos)) {
        const neta = linia.replace(/\s+/g, ' ').trim();
        if (neta !== '') linies.push(neta);
      }
  };
  // Les pàgines, en l'ordre de l'arbre de pàgines, que és el del document.
  const node = (dic: string, profunditat: number) => {
    if (profunditat > 32) throw new SourceError(`${nom} té un arbre de pàgines circular.`);
    if (!/\/Type\s*\/Pages\b/.test(dic)) return pagina(dic);
    const fills = valor(dic, 'Kids');
    if (fills === null) throw new SourceError(`${nom} té un node de pàgines sense fills.`);
    for (const [fill] of fills.matchAll(/\d+\s+\d+\s+R/g)) {
      const dicFill = resol(fill);
      if (dicFill === null) throw new SourceError(`${nom} no té la pàgina ${fill}.`);
      node(dicFill, profunditat + 1);
    }
  };
  const cataleg = [...dics.values()].filter((dic) => /\/Type\s*\/Catalog\b/.test(dic)).at(-1);
  const arrel = cataleg === undefined ? null : resol(valor(cataleg, 'Pages'));
  if (arrel === null) throw new SourceError(`${nom} no té l'arbre de pàgines.`);
  node(arrel, 0);
  return linies;
}
