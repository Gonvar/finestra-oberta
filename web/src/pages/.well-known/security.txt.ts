import type { APIRoute } from 'astro';

// La web es torna a publicar cada dia amb les dades noves, així que la data de caducitat (RFC 9116, que
// demana menys d'un any) es renova sola i no cal recordar-se d'actualitzar-la.
const DIES_DE_VALIDESA = 180;

export const GET: APIRoute = () => {
  const caduca = new Date(Date.now() + DIES_DE_VALIDESA * 24 * 60 * 60 * 1000);
  const text = [
    'Contact: https://github.com/Gonvar/finestra-oberta/security/advisories/new',
    `Expires: ${caduca.toISOString().slice(0, 19)}Z`,
    'Preferred-Languages: ca, es, en',
    'Canonical: https://finestraoberta.cat/.well-known/security.txt',
    'Policy: https://github.com/Gonvar/finestra-oberta/blob/main/SECURITY.md',
    '',
  ].join('\n');
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
