// El canal RSS de la feina pública: tots els processos de la pàgina /feina-publica/, en l'ordre del
// fitxer.
import type { APIRoute } from 'astro';
import { elementsOposicions } from '../dades/canals.ts';
import { dia } from '../dades/institucions.ts';
import { oposicions } from '../dades/oposicions.ts';
import { WEB } from '../mcp/dades.ts';
import { rss } from '../dades/xml.ts';

export const GET: APIRoute = () =>
  new Response(
    rss({
      titol: 'Feina pública · Finestra Oberta',
      enllac: `${WEB}/feina-publica/`,
      adreca: `${WEB}/feina-publica.xml`,
      descripcio:
        'Les oposicions, els concursos i les borses de treball de les administracions a Catalunya amb el termini obert. Font: CIDO, de la Diputació de Barcelona.',
      data: oposicions.data_consulta,
      elements: elementsOposicions(oposicions.processos, dia),
    }),
    { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } },
  );
