// Tot el web es pot indexar; el mapa diu quines pàgines hi ha.
import type { APIRoute } from 'astro';
import { WEB } from '../mcp/dades.ts';

export const GET: APIRoute = () =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${WEB}/sitemap.xml\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
