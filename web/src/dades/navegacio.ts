// Totes les seccions del web, agrupades per a què serveixen. La barra lateral de l'escriptori, el
// menú del mòbil i el peu surten d'aquesta llista, i una prova falla si una pàgina no hi és: cap
// secció no pot quedar amagada al peu.
export type Enllac = { nom: string; href: string };
export type Grup = { titol: string; enllacos: Enllac[] };

export const grups: Grup[] = [
  {
    titol: 'Entén',
    enllacos: [
      { nom: 'Com funciona', href: '/com-funciona/' },
      { nom: 'Govern', href: '/govern/' },
      { nom: 'Parlament', href: '/parlament/' },
      { nom: 'Municipis', href: '/municipis/' },
    ],
  },
  {
    titol: 'Segueix',
    enllacos: [
      { nom: 'Agenda', href: '/agenda/' },
      { nom: 'Què ha decidit el Parlament', href: '/parlament/decisions/' },
      { nom: 'Transport', href: '/transport/' },
    ],
  },
  {
    titol: 'Serveis',
    enllacos: [
      { nom: 'Ajuts oberts', href: '/ajuts/' },
      { nom: 'Feina pública', href: '/feina-publica/' },
    ],
  },
  {
    titol: 'Diners',
    enllacos: [
      { nom: 'Pressupost', href: '/pressupost/' },
      { nom: 'Contractes', href: '/contractes/' },
      { nom: 'Totes les dades', href: '/dades/' },
    ],
  },
  {
    titol: 'Sobre el web',
    enllacos: [
      { nom: "D'on surten les dades", href: '/metodologia/' },
      { nom: "Avisa d'un error", href: '/correccions/' },
      { nom: 'Privadesa', href: '/privadesa/' },
      { nom: 'Avís legal', href: '/avis-legal/' },
      { nom: 'Per a la IA', href: '/#ia' },
      { nom: 'Contribueix', href: 'https://github.com/Gonvar/finestra-oberta' },
    ],
  },
];

// La fitxa d'una persona o d'un municipi és dins de la seva secció; quan dues rutes hi encaixen,
// mana la més llarga, perquè /parlament/decisions/ no marqui també «Parlament».
export function enllacActual(ruta: string): string | undefined {
  const candidats = grups
    .flatMap((g) => g.enllacos.map((e) => e.href))
    .filter((href) => ruta.startsWith(href));
  return candidats.sort((a, b) => b.length - a.length)[0];
}
