import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Command } from 'cmdk';
import { Dialog } from '@base-ui/react/dialog';
import './cercador.css';

type Enllac = { nom: string; href: string; detall?: string };

type Props = {
  exemple: string;
  respostes: Enllac[];
  llocs: Enllac[];
  municipis: Enllac[];
  persones: Enllac[];
};

// Amb menys lletres, els municipis i les persones omplirien la llista amb un miler de files.
const MINIM_LLARG = 2;
// Amb més, la llista seria massa llarga per recórrer-la; una lletra més ja la redueix.
const MAXIM_PER_GRUP = 40;

/** «Vallès» → «valles»: qui escriu sense accents també ha de trobar el municipi. */
const senseAccents = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '');

// Els apòstrofs i els guions també separen paraules: «l'Hospitalet» ha de sortir en escriure «hosp».
const pla = (text: string) =>
  senseAccents(text)
    .toLowerCase()
    .replace(/['’(),·-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Només troba els noms que contenen el text escrit, sense accents ni majúscules: la cerca difusa de
 * cmdk trobava «On van els diners» en escriure «valles». Primer surt el que comença pel text,
 * després el que té una paraula que hi comença, i a l'últim la resta; si no, l'ordre de la font.
 */
function puntua(nom: string, consulta: string) {
  const text = pla(nom);
  const buscat = pla(consulta);
  if (text.startsWith(buscat)) return 3;
  if (text.includes(` ${buscat}`)) return 2;
  return text.includes(buscat) ? 1 : 0;
}

function troba(titol: string, enllacos: Enllac[], consulta: string) {
  const trobats = enllacos
    .map((e) => ({ e, punts: puntua(e.nom, consulta) }))
    .filter((x) => x.punts > 0)
    .sort((a, b) => b.punts - a.punts);
  return {
    titol,
    millor: trobats.length === 0 ? 0 : trobats[0]!.punts,
    enllacos: trobats.slice(0, MAXIM_PER_GRUP).map((x) => x.e),
  };
}

function Lupa() {
  return (
    <svg className="lupa" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="m11 11 3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export default function Cercador({ exemple, respostes, llocs, municipis, persones }: Props) {
  const [obert, setObert] = useState(false);
  // Obrir i tancar amb ⌘K és una drecera: no s'anima, perquè es fa moltes vegades. Amb un clic, sí.
  const [teclat, setTeclat] = useState(false);
  const [consulta, setConsulta] = useState('');
  const [camp, setCamp] = useState('');
  const desti = useRef<HTMLElement | null>(null);

  function obre(text: string) {
    setConsulta(text);
    setTeclat(false);
    setObert(true);
  }

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      // L'emplenament automàtic de Chrome envia keydown sense `key`, i cridar-hi un mètode petaria.
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setConsulta('');
        setTeclat(true);
        setObert((ara) => !ara);
      }
    }
    function boto() {
      setConsulta('');
      setTeclat(false);
      setObert(true);
    }
    document.addEventListener('keydown', tecla);
    document.addEventListener('obre-cercador', boto);
    // Els botons de la barra surten desactivats de l'HTML perquè un clic abans que l'illa escolti es perdria.
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-obre-cercador]'))
      b.disabled = false;
    // «Cerca» de les altres pàgines porta aquí amb #cerca; es treu perquè tornar enrere no el reobri.
    if (location.hash === '#cerca') {
      history.replaceState(null, '', location.pathname + location.search);
      boto();
    }
    return () => {
      document.removeEventListener('keydown', tecla);
      document.removeEventListener('obre-cercador', boto);
    };
  }, []);

  function envia(e: FormEvent) {
    e.preventDefault();
    obre(camp);
  }

  function ves(href: string) {
    if (!href.startsWith('#')) {
      window.location.href = href;
      return;
    }
    // En tancar-se, el diàleg torna el focus a qui l'ha obert i la pàgina hi torna a saltar.
    // Per evitar-ho, no torna el focus enlloc i, quan ja és tancat, la pàgina va a la secció.
    const seccio = document.querySelector<HTMLElement>(href);
    if (seccio === null) throw new Error(`No hi ha cap secció ${href} a la pàgina.`);
    desti.current = seccio;
    history.pushState(null, '', href);
    setObert(false);
  }

  function enTancarse(ara: boolean) {
    const seccio = desti.current;
    if (ara || seccio === null) return;
    desti.current = null;
    seccio.tabIndex = -1;
    seccio.focus({ preventScroll: true });
    seccio.scrollIntoView();
  }

  const ambDetall = consulta.trim().length >= MINIM_LLARG;

  // Els grups surten en aquest ordre, llevat que un altre tingui una coincidència millor.
  const grups = [
    troba('A la web', llocs, consulta),
    ...(ambDetall
      ? [
          troba('Municipis', municipis, consulta),
          troba('Persones del Govern i del Parlament', persones, consulta),
        ]
      : []),
    troba("Respostes d'exemple", respostes, consulta),
  ]
    .filter((g) => g.enllacos.length > 0)
    .sort((a, b) => b.millor - a.millor);

  function grup({ titol, enllacos }: ReturnType<typeof troba>) {
    return (
      <Command.Group key={titol} heading={titol}>
        {enllacos.map((e) => (
          <Command.Item
            // Una pregunta i una secció poden portar a la mateixa pàgina: la clau i el valor han de
            // ser únics, o React reaprofita files d'abans i la llista no canvia en escriure.
            key={`${e.nom} ${e.href}`}
            value={`${e.nom} ${e.href}`}
            onSelect={() => ves(e.href)}
          >
            <span className="paleta-nom">{e.nom}</span>
            {e.detall !== undefined && <span className="paleta-detall">{e.detall}</span>}
          </Command.Item>
        ))}
      </Command.Group>
    );
  }

  return (
    <>
      {/* Sense JavaScript, o abans que s'hidrati, enviar porta al bloc on es pot preguntar a una IA. */}
      <form className="cercador" role="search" action="#ia" onSubmit={envia}>
        <Lupa />
        <input
          type="search"
          aria-label="Cerca"
          placeholder={exemple}
          value={camp}
          onChange={(e) => setCamp(e.target.value)}
          enterKeyHint="search"
        />
        <button type="submit" className="pregunta">
          Cerca
        </button>
      </form>

      <Dialog.Root open={obert} onOpenChange={setObert} onOpenChangeComplete={enTancarse}>
        <Dialog.Portal>
          <Dialog.Backdrop className="paleta-fons" data-teclat={teclat ? '' : undefined} />
          <Dialog.Popup
            className="paleta"
            data-teclat={teclat ? '' : undefined}
            finalFocus={() => desti.current === null}
          >
            <Dialog.Title className="visualment-amagat">Cerca</Dialog.Title>
            <Command label="Cerca" shouldFilter={false}>
              <div className="paleta-camp">
                <Lupa />
                <Command.Input
                  value={consulta}
                  onValueChange={setConsulta}
                  aria-label="Cerca"
                  placeholder={exemple}
                />
              </div>
              {/* Sempre hi és, perquè el lector de pantalla anunciï el canvi quan s'hi escriu el text. */}
              <p className="paleta-cap" role="status">
                {ambDetall && grups.length === 0
                  ? `No hem trobat res amb «${consulta.trim()}».`
                  : ''}
              </p>
              <Command.List className="paleta-llista">
                {grups.map(grup)}
                <Command.Item forceMount value="ia" onSelect={() => ves('#ia')}>
                  Pregunta-ho a la teva IA
                </Command.Item>
              </Command.List>
            </Command>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
