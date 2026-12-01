// El color oficial de cada línia de Rodalies i d'FGC, tal com el publica el workflow de dades a
// colors-linies.json (src/colors-linies.ts). Es llegeix en compilar la web i es passa a la pàgina.
import { signats } from '../mcp/dades.ts';
import { contingut, procedencia } from './publicades.ts';

export type ColorsLinies = { rodalies: Record<string, string>; fgc: Record<string, string> };

const FITXER = 'colors-linies.json';

/**
 * Cloudflare compila la web amb la versió publicada de les dades, que no té aquest fitxer fins que el
 * workflow de dades corre amb el codi que el genera. Fins llavors, els distintius van en tinta.
 */
export const colorsLinies: ColorsLinies | null = signats(procedencia).some(
  (s) => s.fitxer === FITXER,
)
  ? (JSON.parse(contingut(FITXER)) as ColorsLinies)
  : null;
