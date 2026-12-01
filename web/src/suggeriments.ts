// La bústia de suggeriments de la portada: cada suggeriment que passa Turnstile i el límit per IP
// s'obre com una issue pública del repositori, amb el token GITHUB_TOKEN_SUGGERIMENTS, que només pot
// crear issues. No es desa res més: ni l'adreça IP, que només serveix de clau del límit, ni cap nom.
import { z } from 'zod';
import { MAX, MIN } from './suggeriments-mida.ts';

export const ETIQUETA = 'suggeriment';

const Entrada = z.object({
  text: z.string().trim().min(MIN).max(MAX),
  token: z.string().min(1).max(2048),
});

/** L'acció del giny de la bústia, la mateixa a Bustia.tsx. */
export const ACCIO = 'bustia';

const Verificacio = z.object({
  success: z.boolean(),
  action: z.string().optional(),
  hostname: z.string().optional(),
});

/** El web i les seves previsualitzacions de Workers. */
export function hostAcceptat(host: string | undefined) {
  return host === 'finestraoberta.cat' || (host?.endsWith('.arnau-gv10.workers.dev') ?? false);
}

export type EnvSuggeriments = {
  /** Un token fine-grained d'aquest repositori amb el permís Issues: Read and write i res més. */
  GITHUB_TOKEN_SUGGERIMENTS: string;
  /** La clau secreta del giny de Turnstile de finestraoberta.cat. */
  TURNSTILE_SECRET: string;
  LIMIT_SUGGERIMENTS: { limit: (opcions: { key: string }) => Promise<{ success: boolean }> };
};

/**
 * El text va dins d'un bloc de codi perquè GitHub no l'interpreti: ni mencions que avisin ningú, ni
 * imatges, ni enllaços. La tanca és més llarga que qualsevol tira d'accents greus del text.
 */
export function cosIssue(text: string) {
  const tira = Math.max(0, ...[...text.matchAll(/`+/g)].map((m) => m[0].length));
  const tanca = '`'.repeat(Math.max(3, tira + 1));
  return `Enviat des de la bústia de suggeriments de finestraoberta.cat.\n\n${tanca}text\n${text}\n${tanca}\n`;
}

export function titolIssue(text: string) {
  const linia = text.split('\n')[0].trim();
  return `Suggeriment: ${linia.length > 70 ? `${linia.slice(0, 69)}…` : linia}`;
}

const json = (status: number, cos: object) => Response.json(cos, { status });

export async function rebSuggeriment(
  request: Request,
  env: EnvSuggeriments,
  fetchImpl: typeof fetch,
) {
  if (request.method !== 'POST') return json(405, { error: 'metode' });
  // Un secret que no s'ha creat arriba com a undefined: millor un error clar als registres.
  if (!env.GITHUB_TOKEN_SUGGERIMENTS || !env.TURNSTILE_SECRET)
    throw new Error('Falten els secrets GITHUB_TOKEN_SUGGERIMENTS o TURNSTILE_SECRET del Worker.');

  let cru: unknown;
  try {
    cru = await request.json();
  } catch {
    return json(400, { error: 'entrada' });
  }
  const entrada = Entrada.safeParse(cru);
  if (!entrada.success) return json(400, { error: 'entrada' });

  const ip = request.headers.get('CF-Connecting-IP');
  if (ip === null) return json(400, { error: 'entrada' });
  if (!(await env.LIMIT_SUGGERIMENTS.limit({ key: ip })).success)
    return json(429, { error: 'limit' });

  const verificacio = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: entrada.data.token }),
  });
  if (!verificacio.ok) throw new Error(`Turnstile ha respost ${verificacio.status}.`);
  const resultat = Verificacio.parse(await verificacio.json());
  // Un token d'un altre giny o d'un altre lloc no val, encara que Turnstile el doni per bo.
  if (!resultat.success || resultat.action !== ACCIO || !hostAcceptat(resultat.hostname))
    return json(403, { error: 'robot' });

  const resposta = await fetchImpl('https://api.github.com/repos/Gonvar/finestra-oberta/issues', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN_SUGGERIMENTS}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'finestra-oberta',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: titolIssue(entrada.data.text),
      body: cosIssue(entrada.data.text),
      labels: [ETIQUETA],
    }),
  });
  if (resposta.status !== 201)
    throw new Error(
      `GitHub no ha creat la issue: ${resposta.status} ${(await resposta.text()).slice(0, 300)}`,
    );
  const { html_url } = z.object({ html_url: z.url() }).parse(await resposta.json());
  return json(201, { url: html_url });
}
