// La versió de les dades d'aquesta compilació. El Worker la compara amb actual.json per saber si /mcp
// pot llegir els trossos de /conjunts/ o ha de llegir els d'una versió més nova a R2.
import type { APIRoute } from 'astro';
import { versio } from '../dades/publicades.ts';

export const GET: APIRoute = () => Response.json({ versio });
