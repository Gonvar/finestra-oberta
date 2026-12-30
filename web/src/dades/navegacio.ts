// Totes les seccions del web, agrupades per a què serveixen. La barra lateral de l'escriptori, el
// menú del mòbil i el peu surten d'aquesta llista, i una prova falla si una pàgina no hi és: cap
// secció no pot quedar amagada al peu.
// El color és el de la institució de la secció (DESIGN.md §2.1); sense color, la secció no és de cap.
export type Color = 'gov' | 'par' | 'mun' | 'dad' | 'ciu';
// Les principals (com funciona, les institucions i el pressupost) van més grans al menú del mòbil,
// perquè es trobin d'un cop d'ull entre la vintena de seccions.
export type Enllac = { nom: string; href: string; color?: Color; principal?: true };
export type Grup = { titol: string; enllacos: Enllac[] };

export const grups: Grup[] = [
  {
    titol: 'Entén',
    enllacos: [
      { nom: 'Com funciona', href: '/com-funciona/', color: 'ciu', principal: true },
      { nom: 'Govern', href: '/govern/', color: 'gov', principal: true },
      { nom: 'Parlament', href: '/parlament/', color: 'par', principal: true },
      { nom: 'Municipis', href: '/municipis/', color: 'mun', principal: true },
      { nom: 'Alts càrrecs i sous', href: '/govern/carrecs/', color: 'gov' },
      { nom: 'Eleccions', href: '/eleccions/' },
    ],
  },
  {
    titol: 'Segueix',
    enllacos: [
      { nom: 'Agenda', href: '/agenda/' },
      { nom: 'Què ha aprovat el Govern', href: '/govern/acords/', color: 'gov' },
      { nom: 'Què s’ha decidit al Ple', href: '/parlament/ple/', color: 'par' },
      { nom: 'Les lleis del Parlament', href: '/parlament/lleis/', color: 'par' },
      { nom: 'Transport', href: '/transport/', color: 'ciu' },
    ],
  },
  {
    titol: 'Serveis',
    enllacos: [
      { nom: 'Ajuts oberts', href: '/ajuts/', color: 'ciu' },
      { nom: 'Feina pública', href: '/feina-publica/', color: 'ciu' },
    ],
  },
  {
    titol: 'Diners',
    enllacos: [
      { nom: 'Pressupost', href: '/pressupost/', color: 'dad', principal: true },
      { nom: 'Contractes', href: '/contractes/', color: 'dad' },
      { nom: 'Subvencions concedides', href: '/subvencions/', color: 'dad' },
      { nom: 'Subvencions de l’Estat', href: '/subvencions-estat/', color: 'dad' },
      { nom: 'Totes les dades', href: '/dades/', color: 'dad' },
    ],
  },
  {
    titol: 'Sobre el web',
    enllacos: [
      { nom: "D'on surten les dades", href: '/metodologia/' },
      { nom: 'Bústia de suggeriments', href: '/bustia/' },
      { nom: "Avisa d'un error", href: '/correccions/' },
      { nom: 'Privadesa', href: '/privadesa/' },
      { nom: 'Avís legal', href: '/avis-legal/' },
      { nom: 'Per a la IA', href: '/#ia' },
      { nom: 'Contribueix', href: 'https://github.com/Gonvar/finestra-oberta' },
    ],
  },
];

// La fitxa d'una persona o d'un municipi és dins de la seva secció; quan dues rutes hi encaixen,
// mana la més llarga, perquè /parlament/ple/ no marqui també «Parlament».
export function enllacActual(ruta: string): string | undefined {
  const candidats = grups
    .flatMap((g) => g.enllacos.map((e) => e.href))
    .filter((href) => ruta.startsWith(href));
  return candidats.sort((a, b) => b.length - a.length)[0];
}
