// El que la fitxa de cada municipi calcula de la liquidació del seu pressupost. Les funcions reben la
// liquidació com a argument, perquè es puguin provar sense el fitxer de dades.
import { deCada100 } from './diners-vista.ts';
import type { Liquidacio } from './pressupost-municipal.ts';

/**
 * Els noms d'algunes polítiques de despesa no diuen a què es dedica. S'expliquen amb els programes que
 * hi posa l'estructura dels pressupostos locals (Ordre EHA/3565/2008, annex I); la resta ja s'entenen.
 */
export const QUE_ES: Record<string, string> = {
  '01': 'Tornar els préstecs i pagar-ne els interessos.',
  '16': "L'aigua, el clavegueram, les escombraries, la neteja dels carrers, l'enllumenat i els cementiris.",
  '91': "L'alcaldia, el ple i els altres òrgans de govern.",
  '92': "El funcionament de l'ajuntament: l'administració general i l'atenció a la ciutadania.",
  '93': 'Cobrar els impostos i portar els comptes.',
  '94': 'Diners que dona a altres administracions, com el consell comarcal.',
};

/**
 * Les xifres de la fitxa: el total, i de cada 100 euros gastats, quants va dedicar a cada política, de
 * més a menys. Cada política surt sola, i els euros sumen 100 com a «De cada 100 €» de la Generalitat.
 * Si el pressupost o el gastat no passen de zero no es pot dir quina part se'n va gastar ni repartir-la:
 * torna null, i la fitxa ho diu.
 */
export function despesaMunicipal(liquidacio: Liquidacio) {
  const pressupost = liquidacio.politiques.reduce((s, p) => s + p.credits_definitius, 0);
  const gastat = liquidacio.politiques.reduce((s, p) => s + p.obligacions_reconegudes, 0);
  const pagat = liquidacio.politiques.reduce((s, p) => s + p.pagaments, 0);
  if (!(pressupost > 0 && gastat > 0)) return null;
  const politiques = deCada100(
    liquidacio.politiques.map((p) => ({
      clau: p.codi,
      nom: p.politica,
      euros: p.obligacions_reconegudes,
    })),
    0,
    () => '',
  );
  return { pressupost, gastat, pagat, partGastada: gastat / pressupost, politiques };
}
