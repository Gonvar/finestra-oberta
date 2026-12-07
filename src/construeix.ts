// Tots els fitxers que publica el workflow de dades, agrupats per font. src/dades.ts els genera i
// src/verifica-dades.ts els torna a construir a partir de les còpies de cada font, amb aquestes
// mateixes funcions. Cada font té les seves còpies: si una falla, les altres es publiquen igual. Per
// això cada grup és tan petit com permeten les dependències: un municipi que no quadra no ha de
// deixar el Govern ni el Parlament sense actualitzar.
import { readFile } from 'node:fs/promises';
import { construirAcords } from './acords.ts';
import { construirActivitat } from './activitat.ts';
import { construirAgenda } from './agenda.ts';
import { construirAjuntaments } from './ajuntaments.ts';
import { construirAjuts } from './ajuts.ts';
import {
  construirAltsCarrecs,
  construirCarrecsTransparencia,
  construirDirectius,
  construirEventuals,
} from './carrecs.ts';
import { construirColorsLinies } from './colors-linies.ts';
import type { Fetch } from './comun.ts';
import type { Netejes } from './procedencia.ts';
import { construirConcessions } from './concessions.ts';
import { construirContractes } from './contractes.ts';
import { construirDiputats } from './diputats.ts';
import { construirEleccionsMunicipals } from './eleccions.ts';
import { construirIniciatives } from './iniciatives.ts';
import {
  construirGovern,
  construirParlament,
  construirTransparencia,
  llegirPerfils,
  PERFILS_GOVERN,
} from './institucions.ts';
import { construirMapa } from './mapa.ts';
import { construirMunicipis } from './municipis.ts';
import { construirOposicions } from './oposicions.ts';
import { construirPartits } from './partits.ts';
import { construirPressupost } from './pressupost.ts';
import { construirPressupostMunicipal } from './pressupost-municipal.ts';
import { construirSubvencionsEstat, netejaResposta } from './subvencions-estat.ts';
import { construirVotacions } from './votacions.ts';

export const FONTS = {
  govern: async (fetchImpl: Fetch) => {
    // govern.cat no respon als scripts: les fitxes es copien a mà (NEUTRALITAT.md §2).
    const perfils = llegirPerfils(await readFile(PERFILS_GOVERN, 'utf8'));
    const govern = await construirGovern(fetchImpl, perfils);
    return {
      'govern.json': govern,
      'transparencia.json': await construirTransparencia(fetchImpl, [
        govern.president,
        ...govern.consellers,
      ]),
    };
  },
  parlament: async (fetchImpl: Fetch, avui: string, pausaMs: number) => {
    const { parlament, fitxes } = await construirParlament(fetchImpl, avui, pausaMs);
    return {
      'parlament.json': parlament,
      'diputats.json': await construirDiputats(fetchImpl, fitxes, avui, pausaMs),
    };
  },
  agenda: async (fetchImpl: Fetch, avui: string, pausaMs: number) => ({
    'agenda.json': await construirAgenda(fetchImpl, avui, pausaMs),
  }),
  // Els municipis, el mapa i les eleccions es lliguen pels codis dels ajuntaments.
  municipis: async (fetchImpl: Fetch, avui: string) => {
    const ajuntaments = await construirAjuntaments(fetchImpl);
    const codis = new Set(ajuntaments.municipis.map((m) => m.codi));
    return {
      'ajuntaments.json': ajuntaments,
      'municipis.json': await construirMunicipis(fetchImpl, codis),
      'eleccions-municipals.json': await construirEleccionsMunicipals(fetchImpl, codis),
      'mapa-municipis.json': await construirMapa(fetchImpl, codis, avui),
    };
  },
  activitat: async (fetchImpl: Fetch, avui: string, pausaMs: number) => ({
    'activitat.json': await construirActivitat(fetchImpl, avui, pausaMs),
  }),
  iniciatives: async (fetchImpl: Fetch, avui: string, pausaMs: number) => ({
    'iniciatives.json': await construirIniciatives(fetchImpl, avui, pausaMs),
  }),
  votacions: async (fetchImpl: Fetch, avui: string, pausaMs: number) => ({
    'votacions.json': await construirVotacions(fetchImpl, avui, pausaMs),
  }),
  ajuts: async (fetchImpl: Fetch, avui: string) => ({
    'ajuts.json': await construirAjuts(fetchImpl, avui),
  }),
  concessions: async (fetchImpl: Fetch, avui: string) => ({
    'concessions.json': await construirConcessions(fetchImpl, avui),
  }),
  'subvencions-estat': async (fetchImpl: Fetch, avui: string) => ({
    'subvencions-estat.json': await construirSubvencionsEstat(fetchImpl, avui),
  }),
  pressupost: async (fetchImpl: Fetch) => ({
    'pressupost.json': await construirPressupost(fetchImpl),
  }),
  'pressupost-municipal': async (fetchImpl: Fetch) => ({
    'pressupost-municipal.json': await construirPressupostMunicipal(fetchImpl),
  }),
  contractes: (fetchImpl: Fetch) => construirContractes(fetchImpl),
  oposicions: async (fetchImpl: Fetch, avui: string) => ({
    'oposicions.json': await construirOposicions(fetchImpl, avui),
  }),
  acords: async (fetchImpl: Fetch) => ({
    'acords-govern.json': await construirAcords(fetchImpl),
  }),
  carrecs: async (fetchImpl: Fetch) => ({
    'alts-carrecs.json': await construirAltsCarrecs(fetchImpl),
  }),
  directius: async (fetchImpl: Fetch) => ({
    'directius.json': await construirDirectius(fetchImpl),
  }),
  eventuals: async (fetchImpl: Fetch) => ({
    'personal-eventual.json': await construirEventuals(fetchImpl),
  }),
  obligacions: async (fetchImpl: Fetch) => ({
    'carrecs-transparencia.json': await construirCarrecsTransparencia(fetchImpl),
  }),
  partits: async (fetchImpl: Fetch) => ({
    'partits.json': await construirPartits(fetchImpl),
  }),
  linies: async (fetchImpl: Fetch) => ({
    'colors-linies.json': await construirColorsLinies(fetchImpl),
  }),
};

/** Les fonts que donen dades personals que no es poden publicar, amb la neteja de les seves còpies. */
export const NETEJES: Netejes<typeof FONTS> = { 'subvencions-estat': netejaResposta };
