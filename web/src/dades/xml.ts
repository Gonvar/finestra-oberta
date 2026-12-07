// L'XML que el build escriu a mà: el mapa del web (sitemap.xml) i els canals RSS. Són formats petits i
// fixos, i no cal cap paquet per escriure'ls; només s'ha d'escapar cada text que surt de les dades.

/** Un text dins d'un element o d'un atribut XML. */
export const escapa = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

/** El mapa del web: una adreça per ruta, en l'ordre en què arriben. */
export function sitemap(rutes: readonly string[], base: string): string {
  const urls = rutes.map((r) => `  <url><loc>${escapa(new URL(r, base).href)}</loc></url>`);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}
