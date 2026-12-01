import { useEffect } from 'react';
import { toast, Toaster } from 'sonner';

/**
 * La web es torna a compilar després de cada publicació de dades, i uns minuts va per darrere del punter
 * de dades.finestraoberta.cat. Si la diferència dura, la compilació ha fallat i la pàgina ensenya dades
 * velles: només aleshores ho diu.
 */
const MARGE = 2 * 60 * 60 * 1000;

// Fora del bloc de codi: el Toaster afegeix una secció que, dins d'un contenidor flex, ocuparia espai.
export default function Avisos({ versio, punter }: { versio: string; punter: string }) {
  useEffect(() => {
    fetch(punter, { cache: 'no-cache' })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<{ versio: string }>;
      })
      .then((actual) => {
        if (actual.versio > versio && Date.now() - Date.parse(actual.versio) > MARGE)
          toast("Hi ha dades més noves que les d'aquesta pàgina.", {
            duration: Infinity,
            closeButton: true,
          });
      })
      // Sense el punter, la pàgina és la mateixa: no hi ha res a dir.
      .catch(() => {});
  }, [punter, versio]);

  return (
    <Toaster
      position="bottom-center"
      duration={2000}
      toastOptions={{
        style: {
          background: 'var(--ink)',
          color: '#fff',
          border: 0,
          borderRadius: 'var(--r-m)',
          boxShadow: 'var(--ombra-2)',
          fontFamily: 'var(--font)',
          fontSize: '0.9375rem',
        },
      }}
    />
  );
}
