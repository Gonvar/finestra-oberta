// La part del navegador de les llistes de serveis: llegeix les files del JSON de la pàgina, aplica la
// cerca i les facetes, posa al dia el número de cada opció i pinta les files de pas en pas. Cada fila
// es fa clonant la primera que ve pintada del servidor, perquè les dues siguin sempre iguals.
import { filtra } from './filtre.ts';
import { adreca, nombre, pla } from './format.ts';

export type Config<F> = {
  arrel: HTMLElement;
  files: readonly F[];
  facetes: readonly ((fila: F) => readonly number[])[];
  /** El text on es busca de cada fila. */
  text: (fila: F) => string;
  omple: (node: HTMLElement, fila: F) => void;
  /** Què diu l'estat quan hi ha «visibles» files i se'n mostren «mostrades», també quan no n'hi ha cap. */
  estat: (visibles: number, mostrades: number) => string;
  pas: number;
};

export function munta<F>(c: Config<F>) {
  const arrel = c.arrel;
  const form = arrel.querySelector<HTMLFormElement>('[data-filtres]')!;
  const camp = form.querySelector<HTMLInputElement>('input[type="search"]')!;
  const facetes = [...form.querySelectorAll<HTMLFieldSetElement>('[data-faceta]')];
  const llista = arrel.querySelector<HTMLOListElement>('[data-resultats]')!;
  const estat = arrel.querySelector<HTMLElement>('[data-estat]')!;
  const mes = arrel.querySelector<HTMLButtonElement>('[data-mes]')!;
  const plega = form.querySelector<HTMLDetailsElement>('[data-plega]')!;
  const actius = form.querySelector<HTMLElement>('[data-actius]')!;
  const model = llista.querySelector<HTMLElement>('[data-fila]')!.cloneNode(true) as HTMLElement;
  const opcions = facetes.map((f) => f.querySelectorAll('input[type="radio"]').length - 1);
  if (opcions.length !== c.facetes.length)
    throw new Error('La pàgina i el script no tenen les mateixes facetes.');

  const textos = new Map(c.files.map((f) => [f, pla(c.text(f))]));
  let visibles: F[] = [];
  let mostrades = 0;

  const seleccio = () =>
    facetes.map((f) => {
      const triat = f.querySelector<HTMLInputElement>('input:checked')!.value;
      return triat === '' ? null : Number(triat);
    });

  // Amb el teclat res no es fon: les fletxes recorren les opcions i escriure també repinta, i cada tecla
  // tornaria a començar el fos.
  let ambTeclat = false;
  arrel.addEventListener('keydown', () => (ambTeclat = true));
  arrel.addEventListener('pointerdown', () => (ambTeclat = false));

  // La primera vegada les files ja hi són, pintades pel servidor: no han d'entrar de nou.
  let inicial = true;
  const nova = (fila: F) => {
    const node = model.cloneNode(true) as HTMLElement;
    c.omple(node, fila);
    if (!inicial && !ambTeclat) node.classList.add('nova');
    return node;
  };

  // Un número que canvia en filtrar es fon un instant, perquè es vegi quins han canviat. Només quan la
  // pàgina té moviment (Moviment.astro), i mai la primera vegada ni amb el teclat.
  const fon = (el: HTMLElement) => {
    if (inicial || ambTeclat || !document.documentElement.classList.contains('moviment')) return;
    el.animate([{ opacity: 0.25 }, { opacity: 1 }], {
      duration: 180,
      easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
    });
  };

  const posaEstat = () => {
    estat.textContent = c.estat(visibles.length, mostrades);
    // Sense resultats, l'estat mateix fa d'avís: així el lector de pantalla també en llegeix què cal fer.
    estat.classList.toggle('buit', visibles.length === 0);
    const queden = visibles.length - mostrades;
    mes.hidden = queden <= 0;
    mes.textContent = `Mostra’n ${nombre(Math.min(c.pas, queden))} més`;
  };

  const pinta = () => {
    const paraules = pla(camp.value).split(/\s+/).filter(Boolean);
    const r = filtra(c.files, c.facetes, opcions, seleccio(), (f) =>
      paraules.every((p) => textos.get(f)!.includes(p)),
    );
    visibles = r.visibles;
    facetes.forEach((faceta, k) => {
      const maxim = Math.max(1, ...r.comptes[k]!);
      for (const opcio of faceta.querySelectorAll<HTMLElement>('[data-opcio]')) {
        const valor = opcio.dataset.opcio!;
        const n = valor === '' ? r.totals[k]! : r.comptes[k]![Number(valor)]!;
        const compte = opcio.querySelector<HTMLElement>('[data-compte]')!;
        const text = nombre(n);
        if (compte.textContent !== text) {
          compte.textContent = text;
          fon(compte);
        }
        opcio.classList.toggle('zero', n === 0);
        if (valor !== '') opcio.style.setProperty('--p', String(n / maxim));
      }
    });
    const triades = seleccio().filter((s) => s !== null).length;
    actius.textContent = triades === 0 ? '' : `(${nombre(triades)})`;
    mostrades = Math.min(c.pas, visibles.length);
    llista.replaceChildren(...visibles.slice(0, mostrades).map(nova));
    posaEstat();
    inicial = false;
  };

  // Mentre s'escriu s'espera una mica, perquè el lector de pantalla no llegeixi cada lletra.
  let espera: number | undefined;
  camp.addEventListener('input', () => {
    clearTimeout(espera);
    espera = window.setTimeout(pinta, 250);
  });
  form.addEventListener('change', (e) => {
    if (e.target !== camp) pinta();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(espera);
    pinta();
  });

  mes.addEventListener('click', () => {
    const noves = visibles.slice(mostrades, mostrades + c.pas).map(nova);
    mostrades += noves.length;
    llista.append(...noves);
    posaEstat();
    // El focus va a la primera fila nova, perquè qui navega amb el teclat continuï on era.
    const primera = noves[0]!;
    primera.tabIndex = -1;
    primera.focus();
  });

  // En una pantalla ampla els filtres són al costat de la llista i sempre oberts; en una d'estreta,
  // plegats, perquè la llista no quedi a sota de tots.
  const ampla = window.matchMedia('(min-width: 64em)');
  const obre = () => {
    if (ampla.matches) plega.open = true;
  };
  ampla.addEventListener('change', obre);
  obre();

  form.hidden = false;
  pinta();
}

/** Les dades de la pàgina, que van en un <script type="application/json">. */
export function llegeix<T>(id: string): T {
  return JSON.parse(document.getElementById(id)!.textContent!) as T;
}

/** Posa un text a l'element amb aquest data-camp. */
export function posa(node: HTMLElement, camp: string, text: string) {
  node.querySelector(`[data-camp="${camp}"]`)!.textContent = text;
}

/**
 * Posa una adreça de la font a la fila (Adreca.astro): l'enllaç o el text, i el text original si l'adreça
 * s'ha tret d'un text més llarg. «titolId» és el títol de la fila, que descriu l'enllaç.
 */
export function posaAdreca(node: HTMLElement, clau: string, valor: string | null, titolId: string) {
  const fila = node.querySelector<HTMLElement>(`[data-adreca="${clau}"]`)!;
  const e = adreca(valor);
  const a = fila.querySelector('a')!;
  if (e.href === null) a.removeAttribute('href');
  else a.href = e.href;
  a.hidden = e.href === null;
  a.setAttribute('aria-describedby', titolId);
  fila.querySelector('[data-domini]')!.textContent = e.href === null ? '' : e.text;
  const text = fila.querySelector<HTMLElement>('[data-text]')!;
  text.hidden = e.href !== null;
  text.textContent = e.href === null ? e.text : '';
  const original = fila.querySelector<HTMLElement>('.original')!;
  original.hidden = e.original === null;
  original.querySelector('[data-original]')!.textContent = e.original;
}

/** Dona a la fila l'identificador del títol, que descriu el botó de «Més dades» i els enllaços. */
export function posaTitol(node: HTMLElement, titol: string, titolId: string) {
  const h = node.querySelector<HTMLElement>('[data-camp="titol"]')!;
  h.id = titolId;
  h.textContent = titol;
  node.querySelector('summary')!.setAttribute('aria-describedby', titolId);
}
