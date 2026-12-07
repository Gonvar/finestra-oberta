// El Worker de la web: Cloudflare serveix els fitxers que genera Astro sense passar per aquí, i només
// /mcp, el servidor MCP de les dades publicades, i /suggeriments, la bústia de la portada, arriben a
// aquest codi (run_worker_first a wrangler.jsonc). Els crons del Worker llancen la foto del transport i la lectura diària de les dades.
import { createMcpHandler, type McpHttpHandler } from '@modelcontextprotocol/server';
import { creaDades, DADES, llegeixPunter } from './mcp/dades.ts';
import { creaServidor } from './mcp/servidor.ts';
import { rebSuggeriment, type EnvSuggeriments } from './suggeriments.ts';

type Env = EnvSuggeriments & {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  /** Un token de GitHub que només pot llançar els workflows d'aquest repositori. */
  GITHUB_TOKEN: string;
};

/** Cada cron de wrangler.jsonc i el workflow que llança. */
export const WORKFLOWS: Record<string, string> = {
  '7,17,27,37,47,57 * * * *': 'transport.yml',
  '0 5 * * *': 'dades.yml',
};

/**
 * Llança un workflow a main. El fa Cloudflare i no el `schedule` de GitHub, que en aquest repositori
 * o no s'ha disparat mai (el del transport) o ho ha fet amb fins a 10 hores de retard (el de les
 * dades). Si GitHub no l'accepta, l'error queda als registres del Worker i aquella execució falta: no
 * es torna a provar, perquè la següent arriba sola.
 */
export async function llancaWorkflow(fetchImpl: typeof fetch, token: string, workflow: string) {
  const adreca = `https://api.github.com/repos/Gonvar/finestra-oberta/actions/workflows/${workflow}/dispatches`;
  const resposta = await fetchImpl(adreca, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      // GitHub rebutja les crides sense User-Agent.
      'User-Agent': 'finestra-oberta',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ref: 'main' }),
  });
  // El cos diu per què: un 404 pot ser un token sense accés al repositori o un workflow que ja no hi és.
  if (resposta.status !== 204)
    throw new Error(
      `GitHub no ha llançat ${workflow}: ${resposta.status} ${(await resposta.text()).slice(0, 300)}`,
    );
}

/** El punter es torna a llegir com a molt cada minut, com el seu Cache-Control. */
const VIDA_PUNTER = 60_000;

/**
 * El servidor MCP de /mcp, fixat a la versió de les dades que diu actual.json. Si és la de la
 * compilació, llegeix els trossos de /conjunts/ de la mateixa web, que tenen el format del seu codi.
 * Si el punter va per davant (la web es torna a compilar després de cada publicació, i fins que acaba,
 * o si falla), els llegeix de la versió a dades.finestraoberta.cat. Cada versió té el seu servidor, i
 * cada fitxer es llegeix un sol cop: una versió no canvia.
 */
export function creaMcp(fetchImpl: typeof fetch, ara: () => number) {
  let compilada: Promise<string> | undefined;
  let punter: { versio: Promise<string>; fins: number } | undefined;
  let servidor: { versio: string; handler: McpHttpHandler } | undefined;

  const vigent = async () => {
    const resposta = await fetchImpl(`${DADES}/actual.json`);
    if (!resposta.ok) throw new Error(`actual.json ha respost ${resposta.status}.`);
    return llegeixPunter(await resposta.text()).versio;
  };

  return async (request: Request, env: Env) => {
    const assets = async (cami: string) => {
      const resposta = await env.ASSETS.fetch(new Request(new URL(`/${cami}`, request.url)));
      if (!resposta.ok) throw new Error(`/${cami} ha respost ${resposta.status}.`);
      return resposta.text();
    };
    if (compilada === undefined) {
      const llegida = assets('versio.json').then(
        (text) => (JSON.parse(text) as { versio: string }).versio,
      );
      // Un error de lectura no es desa: la petició següent ho torna a provar.
      llegida.catch(() => {
        if (compilada === llegida) compilada = undefined;
      });
      compilada = llegida;
    }
    const versioCompilada = compilada;
    if (punter === undefined || ara() >= punter.fins)
      punter = { versio: vigent(), fins: ara() + VIDA_PUNTER };
    let versio: string;
    try {
      versio = await punter.versio;
    } catch (error) {
      // Si R2 no respon, es serveixen les dades de la compilació, que porten les seves dates: no és
      // una dada inventada, i l'error queda als registres del Worker.
      console.error(error);
      punter = undefined;
      versio = await versioCompilada;
    }
    if (servidor === undefined || servidor.versio !== versio) {
      const llegeix =
        versio === (await versioCompilada)
          ? assets
          : async (cami: string) => {
              const url = `${DADES}/versions/${versio}/${cami}`;
              const resposta = await fetchImpl(url);
              if (!resposta.ok) throw new Error(`${url} ha respost ${resposta.status}.`);
              return resposta.text();
            };
      // Sense comprovació d'Origin ni de Host: el servidor és públic, no té sessions ni credencials
      // i només llegeix fitxers que ja són públics. Una pàgina d'un altre lloc no hi pot aconseguir
      // res que no pugui descarregar directament.
      const dades = creaDades(llegeix, versio);
      servidor = { versio, handler: createMcpHandler(() => creaServidor(dades)) };
    }
    return servidor.handler.fetch(request);
  };
}

const mcp = creaMcp((input, init) => fetch(input, init), Date.now);

export default {
  async fetch(request: Request, env: Env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/suggeriments') {
      try {
        return await rebSuggeriment(request, env, fetch);
      } catch (error) {
        // El detall queda als registres del Worker; a qui escriu només li cal saber que no ha anat.
        console.error(error);
        return Response.json({ error: 'servidor' }, { status: 502 });
      }
    }
    if (pathname !== '/mcp') return env.ASSETS.fetch(request);
    return mcp(request, env);
  },

  async scheduled(controller: { cron: string }, env: Env) {
    // Un secret que no s'ha creat arriba com a undefined, i GitHub respondria amb un 401 que no diu per què.
    if (!env.GITHUB_TOKEN) throw new Error('Falta el secret GITHUB_TOKEN del Worker.');
    const workflow = WORKFLOWS[controller.cron];
    if (workflow === undefined) throw new Error(`Cap workflow per al cron ${controller.cron}.`);
    await llancaWorkflow(fetch, env.GITHUB_TOKEN, workflow);
  },
};
