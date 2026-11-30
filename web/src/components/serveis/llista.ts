// La part del navegador de les llistes de serveis: llegeix les files del JSON de la pàgina, aplica la
// cerca i les facetes, posa al dia el número de cada opció i pinta les files de pas en pas. Cada fila
// es fa clonant la primera que ve pintada del servidor, perquè les dues siguin sempre iguals.
import { filtra } from './filtre.ts';
import { nombre, pla } from './format.ts';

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

  // La primera vegada les files ja hi són, pintades pel servidor: no han d'entrar de nou.
  let inicial = true;
  const nova = (fila: F, ordre: number) => {
    const node = model.cloneNode(true) as HTMLElement;
    c.omple(node, fila);
    if (!inicial) {
      node.classList.add('nova');
      node.style.setProperty('--ordre', String(Math.min(ordre, 6)));
    }
    return node;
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
        opcio.querySelector('[data-compte]')!.textContent = nombre(n);
        opcio.classList.toggle('zero', n === 0);
        if (valor !== '') opcio.style.setProperty('--p', String(n / maxim));
      }
    });
    const triades = seleccio().filter((s) => s !== null).length;
    actius.textContent = triades === 0 ? '' : `(${nombre(triades)})`;
    mostrades = Math.min(c.pas, visibles.length);
    llista.replaceChildren(...visibles.slice(0, mostrades).map((f, i) => nova(f, i)));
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
    const noves = visibles.slice(mostrades, mostrades + c.pas).map((f, i) => nova(f, i));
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
