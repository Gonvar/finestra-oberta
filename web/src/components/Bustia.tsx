import { useRef, useState, type FormEvent } from 'react';
import './bustia.css';

// La clau pública del giny de Turnstile. La secreta és el secret TURNSTILE_SECRET del Worker.
const CLAU_TURNSTILE = '1x00000000000000000000AA';
const MIN = 10;
const MAX = 2000;

type Turnstile = {
  render: (
    lloc: HTMLElement,
    opcions: {
      sitekey: string;
      appearance: 'interaction-only';
      language: string;
      callback: (token: string) => void;
      'expired-callback': () => void;
      'error-callback': () => void;
    },
  ) => string;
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
    guio.onerror = () => rebutja(new Error('Turnstile no carrega.'));
    document.head.append(guio);
  });
}

type Estat =
  | { tipus: 'escrivint' }
  | { tipus: 'enviant' }
  | { tipus: 'enviat'; url: string }
  | { tipus: 'error'; missatge: string };

const ERRORS: Record<string, string> = {
  limit: "Has enviat massa suggeriments seguits. Torna-ho a provar d'aquí a un minut.",
  robot: 'No hem pogut comprovar que no ets un robot. Torna-ho a provar.',
};
const ERROR = "No s'ha pogut enviar. Torna-ho a provar d'aquí a una estona.";

export default function Bustia({ repo }: { repo: string }) {
  const [estat, setEstat] = useState<Estat>({ tipus: 'escrivint' });
  const [text, setText] = useState('');
  const lloc = useRef<HTMLDivElement>(null);
  const giny = useRef<{ turnstile: Turnstile; id: string } | null>(null);
  const token = useRef<Promise<string> | null>(null);
  const resolToken = useRef<(token: string) => void>(() => {});

  const nouToken = () => {
    token.current = new Promise((resol) => (resolToken.current = resol));
  };

  const prepara = () => {
    if (token.current !== null) return;
    nouToken();
    carregaTurnstile()
      .then((turnstile) => {
        const id = turnstile.render(lloc.current as HTMLDivElement, {
          sitekey: CLAU_TURNSTILE,
          appearance: 'interaction-only',
          language: 'ca',
          callback: (t) => resolToken.current(t),
          'expired-callback': () => {
            nouToken();
            turnstile.reset(id);
          },
          'error-callback': () => setEstat({ tipus: 'error', missatge: ERRORS.robot }),
        });
        giny.current = { turnstile, id };
      })
      .catch(() => setEstat({ tipus: 'error', missatge: ERROR }));
  };

  const envia = async (event: FormEvent) => {
    event.preventDefault();
    prepara();
    setEstat({ tipus: 'enviant' });
    try {
      const resposta = await fetch('/suggeriments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, token: await token.current }),
      });
      const cos = (await resposta.json()) as { url?: string; error?: string };
      if (resposta.ok && cos.url !== undefined) {
        setText('');
        setEstat({ tipus: 'enviat', url: cos.url });
      } else setEstat({ tipus: 'error', missatge: ERRORS[cos.error ?? ''] ?? ERROR });
    } catch {
      setEstat({ tipus: 'error', missatge: ERROR });
    }
    // Cada token de Turnstile serveix per a un sol enviament.
    if (giny.current !== null) {
      nouToken();
      giny.current.turnstile.reset(giny.current.id);
    }
  };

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
          onFocus={prepara}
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
        </p>
      </form>
    </section>
  );
}
