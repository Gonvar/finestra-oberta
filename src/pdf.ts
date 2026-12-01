// El text d'un PDF, sense cap dependència: la tasca de dades no instal·la paquets (vegeu
// .github/workflows/dades.yml). Només llegeix el que fan servir els PDF del Diari de Sessions del
// Parlament: fluxos FlateDecode i cadenes de text en una sola codificació de 8 bits (WinAnsi). No és
// un lector de PDF general: el que no sap llegir ho deixa fora, i qui el fa servir ha de comprovar
// que el text que n'espera hi és.
import { inflateSync } from 'node:zlib';
import { SourceError } from './comun.ts';

const WINDOWS_1252 = new TextDecoder('windows-1252');
const LATIN1 = new TextDecoder('latin1');

/** Els fluxos que no són de contingut de pàgina: imatges, tipus de lletra, objectes i referències. */
const NO_CONTINGUT =
  /\/Subtype\s*\/(?:Image|Type1C|CIDFontType0C|OpenType)|\/Length[123]\b|\/Type\s*\/(?:ObjStm|XRef|Metadata|EmbeddedFile)/;

/** Una cadena literal de PDF, «(...)», amb les seves seqüències d'escapament. */
function cadena(literal: string) {
  const bytes: number[] = [];
  for (let i = 1; i < literal.length - 1; i++) {
    const c = literal[i]!;
    if (c !== '\\') {
      bytes.push(c.charCodeAt(0));
      continue;
    }
    const seguent = literal[++i]!;
    const octal = literal.slice(i).match(/^[0-7]{1,3}/);
    if (octal !== null) {
      bytes.push(parseInt(octal[0], 8) & 0xff);
      i += octal[0].length - 1;
    } else if (seguent === '\r' || seguent === '\n') {
      // Una barra al final de la línia continua la cadena a la línia següent.
      if (seguent === '\r' && literal[i + 1] === '\n') i++;
    } else {
      const escapat: Record<string, number> = { n: 10, r: 13, t: 9, b: 8, f: 12 };
      bytes.push(escapat[seguent] ?? seguent.charCodeAt(0));
    }
  }
  return WINDOWS_1252.decode(Uint8Array.from(bytes));
}

// Una cadena literal (amb parèntesis equilibrats d'un nivell, que és el que fan servir aquests PDF),
// una matriu de TJ, o un operador que mou la línia.
const ELEMENT =
  /\((?:\\[\s\S]|[^\\()]|\((?:\\[\s\S]|[^\\()])*\))*\)|\[(?:\\[\s\S]|\((?:\\[\s\S]|[^\\)])*\)|[^\]])*\]\s*TJ|(?<![\w/])(?:Tm|Td|TD|T\*)(?!\w)/g;
const CADENA = /\((?:\\[\s\S]|[^\\()]|\((?:\\[\s\S]|[^\\()])*\))*\)/g;

/** El text d'un flux de contingut: una línia per cada canvi de línia i per cada bloc BT … ET. */
function textDelFlux(contingut: string) {
  const linies: string[] = [];
  for (const bloc of contingut.split(/(?<![\w/])BT(?!\w)/).slice(1)) {
    let linia = '';
    for (const [element] of bloc.split(/(?<![\w/])ET(?!\w)/)[0]!.matchAll(ELEMENT)) {
      if (element.startsWith('(')) linia += cadena(element);
      else if (element.startsWith('['))
        for (const [c] of element.matchAll(CADENA)) linia += cadena(c);
      else {
        linies.push(linia);
        linia = '';
      }
    }
    linies.push(linia);
  }
  return linies;
}

/**
 * Les línies de text d'un PDF, en l'ordre en què els fluxos de contingut són al fitxer. Les línies
 * buides no hi són.
 */
export function liniesDelPdf(bytes: Uint8Array, nom: string) {
  const pdf = LATIN1.decode(bytes);
  if (!pdf.startsWith('%PDF-')) throw new SourceError(`${nom} no és un PDF.`);
  const linies: string[] = [];
  const inici = /\bstream\r?\n/g;
  for (let m = inici.exec(pdf); m !== null; m = inici.exec(pdf)) {
    const dades = m.index + m[0].length;
    const fi = pdf.indexOf('endstream', dades);
    if (fi === -1) throw new SourceError(`${nom} té un flux sense final.`);
    inici.lastIndex = fi;
    const diccionari = pdf.slice(pdf.lastIndexOf('obj', m.index), m.index);
    if (!/\/FlateDecode/.test(diccionari) || NO_CONTINGUT.test(diccionari)) continue;
    let contingut: string;
    try {
      contingut = LATIN1.decode(inflateSync(bytes.subarray(dades, fi)));
    } catch (error) {
      // zlib diu que les dades no són un flux comprimit vàlid: el PDF està malmès.
      if (!(error instanceof Error && 'code' in error && String(error.code).startsWith('Z_')))
        throw error;
      throw new SourceError(`${nom} té un flux comprimit malmès: ${error.message}`);
    }
    for (const linia of textDelFlux(contingut)) if (linia.trim() !== '') linies.push(linia.trim());
  }
  return linies;
}
