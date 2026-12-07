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

/** Un element d'un canal RSS. `data` és un dia «AAAA-MM-DD» de la font; sense, l'element no en porta. */
export type ElementRss = {
  titol: string;
  enllac: string;
  /** L'identificador de la font, que no canvia encara que canviï el títol o l'enllaç. */
  guid: string;
  data: string | null;
  descripcio: string;
};

export type CanalRss = {
  titol: string;
  /** La pàgina del web que mostra el mateix. */
  enllac: string;
  /** On és publicat el canal. */
  adreca: string;
  descripcio: string;
  /** El dia en què la font va actualitzar les dades, mai el de la compilació. */
  data: string;
  elements: readonly ElementRss[];
};

/** «AAAA-MM-DD» en el format de dates de l'RSS (RFC 822), a mitjanit UTC. */
export const dataRss = (dia: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new Error(`La data ${dia} no és un dia AAAA-MM-DD.`);
  return new Date(`${dia}T00:00:00Z`).toUTCString();
};

/** Un canal RSS 2.0, amb els elements en l'ordre en què arriben. */
export function rss(c: CanalRss): string {
  const element = (e: ElementRss) =>
    [
      '    <item>',
      `      <title>${escapa(e.titol)}</title>`,
      `      <link>${escapa(e.enllac)}</link>`,
      `      <guid isPermaLink="false">${escapa(e.guid)}</guid>`,
      ...(e.data === null ? [] : [`      <pubDate>${dataRss(e.data)}</pubDate>`]),
      `      <description>${escapa(e.descripcio)}</description>`,
      '    </item>',
    ].join('\n');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapa(c.titol)}</title>`,
    `    <link>${escapa(c.enllac)}</link>`,
    `    <atom:link href="${escapa(c.adreca)}" rel="self" type="application/rss+xml" />`,
    `    <description>${escapa(c.descripcio)}</description>`,
    '    <language>ca</language>',
    `    <lastBuildDate>${dataRss(c.data)}</lastBuildDate>`,
    ...c.elements.map(element),
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}
