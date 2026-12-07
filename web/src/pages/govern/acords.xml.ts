// El canal RSS dels acords del Govern: cada acord de les últimes sessions, en l'ordre del fitxer.
import type { APIRoute } from 'astro';
import { acordsGovern } from '../../dades/acords.ts';
import { elementsAcords } from '../../dades/canals.ts';
import { WEB } from '../../mcp/dades.ts';
import { rss } from '../../dades/xml.ts';

export const GET: APIRoute = () =>
  new Response(
    rss({
      titol: 'Acords del Govern · Finestra Oberta',
      enllac: `${WEB}/govern/acords/`,
      adreca: `${WEB}/govern/acords.xml`,
      descripcio:
        'Els acords del Govern de la Generalitat de les últimes sessions, amb el títol oficial. Font: Acords del Govern, a Dades obertes de Catalunya.',
      data: acordsGovern.data_dades,
      elements: elementsAcords(acordsGovern.sessions),
    }),
    { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } },
  );
