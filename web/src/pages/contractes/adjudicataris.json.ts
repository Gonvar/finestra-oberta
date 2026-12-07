// Les files d'adjudicataris.json en la forma compacta que llegeix la cerca de /contractes/ (vegeu
// dades/adjudicataris.ts). Surt del fitxer comprovat amb l'empremta de procedencia.json.
import type { APIRoute } from 'astro';
import { contingut } from '../../dades/publicades.ts';
import { compacta, type FilaAdjudicatari } from '../../dades/adjudicataris.ts';

export const GET: APIRoute = () => {
  const { files } = JSON.parse(contingut('adjudicataris.json')) as { files: FilaAdjudicatari[] };
  return Response.json(compacta(files));
};
