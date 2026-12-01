import { useRef, useState, type FormEvent } from 'react';
import { MAX, MIN } from '../suggeriments-mida.ts';
import './bustia.css';

// La clau pública del giny de Turnstile. La secreta és el secret TURNSTILE_SECRET del Worker.
const CLAU_TURNSTILE = '1x00000000000000000000AA';
// Si Turnstile no respon en aquest temps, l'enviament s'atura i es proposa GitHub.
const ESPERA = 30_000;

type Turnstile = {
  render: (
    lloc: HTMLElement,
    opcions: {
      sitekey: string;
      appearance: 'interaction-only';
      execution: 'execute';
      language: string;
      callback: (token: string) => void;
      'error-callback': () => void;
    },
  ) => string;
  execute: (giny: string) => void;
  reset: (giny: string) => void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
    bustiaTurnstile?: () => void;
  }
}

/**
 * El guió de Turnstile es carrega quan algú comença a escriure, no en obrir la portada: qui només
 * mira el web no fa cap petició a Cloudflare per a la bústia.
 */
function carregaTurnstile() {
  return new Promise<Turnstile>((resol, rebutja) => {
    if (window.turnstile !== undefined) return resol(window.turnstile);
    window.bustiaTurnstile = () => resol(window.turnstile as Turnstile);
    const guio = document.createElement('script');
    guio.src =
      'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=bustiaTurnstile';
    guio.async = true;
    guio.onerror = () => {
      guio.remove();
      rebutja(new Error('Turnstile no carrega.'));
    };
    document.head.append(guio);
  });
}

type Estat =
  | { tipus: 'escrivint' }
  | { tipus: 'enviant' }
  | { tipus: 'enviat'; url: string }
  | { tipus: 'error'; missatge: string };

const ERRORS: Record<string, string> = {
  curt: `Escriu-hi almenys ${MIN} caràcters.`,
  limit: "Has enviat massa suggeriments seguits. Torna-ho a provar d'aquí a un minut.",
};
const ERROR = "No s'ha pogut enviar.";

export default function Bustia({ repo }: { repo: string }) {
  const [estat, setEstat] = useState<Estat>({ tipus: 'escrivint' });
  const [text, setText] = useState('');
  const lloc = useRef<HTMLDivElement>(null);
  const giny = useRef<Promise<{ turnstile: Turnstile; id: string }> | null>(null);
  const pendent = useRef<{
    resol: (token: string) => void;
    rebutja: (error: Error) => void;
  } | null>(null);

  // Un sol giny per a tota la visita. Si no carrega, el proper intent ho torna a provar.
  const prepara = () => {
    if (giny.current !== null) return giny.current;
    const carregat = carregaTurnstile().then((turnstile) => ({
      turnstile,
      id: turnstile.render(lloc.current as HTMLDivElement, {
        sitekey: CLAU_TURNSTILE,
        appearance: 'interaction-only',
        execution: 'execute',
        language: 'ca',
        callback: (token) => pendent.current?.resol(token),
        'error-callback': () => pendent.current?.rebutja(new Error('Turnstile ha fallat.')),
      }),
    }));
    carregat.catch(() => (giny.current = null));
    giny.current = carregat;
    return carregat;
  };

  // Cada token serveix per a un sol enviament: se'n demana un de nou cada vegada.
  const token = async () => {
    const { turnstile, id } = await prepara();
    return new Promise<string>((resol, rebutja) => {
      const temps = setTimeout(() => rebutja(new Error('Turnstile no respon.')), ESPERA);
      pendent.current = {
        resol: (t) => {
          clearTimeout(temps);
          resol(t);
        },
        rebutja: (error) => {
          clearTimeout(temps);
          rebutja(error);
        },
      };
      turnstile.reset(id);
      turnstile.execute(id);
    });
  };

  const envia = async (event: FormEvent) => {
    event.preventDefault();
    if (text.trim().length < MIN) return setEstat({ tipus: 'error', missatge: ERRORS.curt });
    setEstat({ tipus: 'enviant' });
    try {
      const resposta = await fetch('/suggeriments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, token: await token() }),
      });
      const cos = (await resposta.json()) as { url?: string; error?: string };
      if (resposta.ok && cos.url !== undefined) {
        setText('');
        setEstat({ tipus: 'enviat', url: cos.url });
      } else setEstat({ tipus: 'error', missatge: ERRORS[String(cos.error)] ?? ERROR });
    } catch {
      setEstat({ tipus: 'error', missatge: ERROR });
    }
  };

  // Si l'enviament falla, el mateix text es pot obrir a GitHub, que demana un compte.
  const aGithub = `${repo}/issues/new?${new URLSearchParams({ labels: 'suggeriment', title: 'Suggeriment', body: text })}`;

  return (
    <section className="bustia" aria-labelledby="bustia-titol">
      {/* Sense JavaScript, el formulari obre una issue nova a GitHub amb el text, que demana un compte. */}
      <form className="bustia-form" action={`${repo}/issues/new`} method="get" onSubmit={envia}>
        <input type="hidden" name="labels" value="suggeriment" />
        <input type="hidden" name="title" value="Suggeriment" />
        <label className="bustia-titol" id="bustia-titol" htmlFor="bustia-text">
          Què hi trobes a faltar?
        </label>
        <p className="bustia-ajuda" id="bustia-ajuda">
          Una dada, una pàgina o una cosa que no s'entén. Digues-nos-ho i ho mirarem.
        </p>
        <textarea
          id="bustia-text"
          name="body"
          rows={3}
          minLength={MIN}
          maxLength={MAX}
          required
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (estat.tipus !== 'enviant') setEstat({ tipus: 'escrivint' });
          }}
          onFocus={() => void prepara().catch(() => {})}
          aria-describedby="bustia-ajuda bustia-avis"
        />
        <div className="bustia-peu">
          <p className="bustia-avis" id="bustia-avis">
            Es publica a GitHub sense el teu nom, i tothom el pot llegir. No hi posis dades
            personals.
          </p>
          <button className="boto" type="submit" disabled={estat.tipus === 'enviant'}>
            {estat.tipus === 'enviant' ? 'Enviant…' : 'Envia'}
          </button>
        </div>
        <div ref={lloc} />
        <p className="bustia-estat" role="status">
          {estat.tipus === 'enviat' && (
            <>
              Gràcies. <a href={estat.url}>El teu suggeriment ja és a GitHub</a>.
            </>
          )}
          {estat.tipus === 'error' && estat.missatge}
          {estat.tipus === 'error' && estat.missatge === ERROR && (
            <>
              {' '}
              Torna-ho a provar, o <a href={aGithub}>escriu-lo directament a GitHub</a>.
            </>
          )}
        </p>
      </form>
    </section>
  );
}
