// El mapa del web per als cercadors: totes les pàgines de src/dades/pagines.ts, que és la llista de
// les que es construeixen. Sense data de modificació: la web es torna a compilar cada dia amb les
// dades noves, i una data de compilació no diria res de cada pàgina.
import type { APIRoute } from 'astro';
import { pagines } from '../dades/pagines.ts';
import { WEB } from '../mcp/dades.ts';
import { sitemap } from '../dades/xml.ts';

export const GET: APIRoute = () =>
  new Response(
    sitemap(
      pagines.map((p) => p.ruta),
      WEB,
    ),
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
