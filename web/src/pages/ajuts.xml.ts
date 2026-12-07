// El canal RSS dels ajuts oberts: totes les convocatòries de la pàgina /ajuts/, en l'ordre del fitxer.
import type { APIRoute } from 'astro';
import { ajuts } from '../dades/ajuts.ts';
import { elementsAjuts } from '../dades/canals.ts';
import { dia } from '../dades/institucions.ts';
import { WEB } from '../mcp/dades.ts';
import { rss } from '../dades/xml.ts';

export const GET: APIRoute = () =>
  new Response(
    rss({
      titol: 'Ajuts oberts · Finestra Oberta',
      enllac: `${WEB}/ajuts/`,
      adreca: `${WEB}/ajuts.xml`,
      descripcio:
        'Els ajuts i les subvencions de les administracions catalanes que encara es poden demanar. Font: RAISC, Registre de subvencions i ajuts de Catalunya.',
      data: ajuts.data_dades,
      elements: elementsAjuts(ajuts.convocatories, dia, `${WEB}/ajuts/`),
    }),
    { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } },
  );
