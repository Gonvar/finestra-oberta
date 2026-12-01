// Els resultats a Catalunya de les últimes eleccions de cada institució i les subvencions que la
// Generalitat ha donat a les formacions polítiques, de Dades obertes de Catalunya. No és un servidor
// MCP: src/dades.ts ho desa a la branca `dades`.
//
// No hi ha una fitxa per partit: cada font identifica les candidatures a la seva manera (el mateix
// partit té codis i sigles diferents a cada elecció, i noms complets a les subvencions), i lligar-les
// voldria una taula escrita a mà, que NEUTRALITAT.md §2 no permet. Cada institució surt amb les
// candidatures tal com les dona la font.
import {
  dia,
  filesSocrata,
  getJson,
  metadades,
  numero,
  obligatori,
  SOCRATA,
  SourceError,
  type Fetch,
} from './comun.ts';

export const CONVOCATORIES = 'tgns-3xuy';
export const VOTS = 'ntc4-rnwr';
export const SUBVENCIONS = 'hqna-p2bx';

/**
 * Les institucions, amb el codi del tipus d'elecció de la font. Tot es llegeix al nivell Catalunya.
 * `vots` és fals al Senat, on es vota cada persona i les files no donen els vots de la candidatura.
 * `escons` és fals al Parlament Europeu, que es tria en una sola circumscripció per a tot l'Estat:
 * la font no dona escons a Catalunya. Les eleccions municipals, comarcals i provincials no hi són:
 * sumades per a tot Catalunya, les seves candidatures locals no es poden comparar.
 */
export const INSTITUCIONS = [
  { tipus: 'A', institucio: 'Parlament de Catalunya', vots: true, escons: true },
  { tipus: 'G', institucio: 'Congrés dels Diputats', vots: true, escons: true },
  { tipus: 'S', institucio: 'Senat', vots: false, escons: true },
  { tipus: 'E', institucio: 'Parlament Europeu', vots: true, escons: false },
] as const;

/** Socrata dona el dia de l'elecció com «2024-05-12T00:00:00.000». */
function diaEleccio(text: string, id: string) {
  const m = /^(\d{4}-\d{2}-\d{2})T00:00:00\.000$/.exec(text);
  if (m === null) throw new SourceError(`La data de l'elecció ${id} no és un dia: ${text}.`);
  return m[1]!;
}

/** La font dona el color de cada candidatura com «#E20A16». */
function color(text: string) {
  if (!/^#[0-9a-fA-F]{6}$/.test(text))
    throw new SourceError(`Color amb una forma inesperada: ${text}.`);
  return text.toUpperCase();
}

/** «514934.68» en euros, com dona els imports el conjunt de les subvencions. */
function import_(text: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(text))
    throw new SourceError(`Import amb una forma inesperada: ${text}.`);
  return Number(text);
}

/**
 * Les generals del 29 de novembre del 2026, de l'escrutini provisional del Ministeri de l'Interior,
 * mentre Dades obertes de Catalunya no les publiqui. El web de resultats no té una API documentada:
 * són les mateixes consultes que fa la seva pàgina. Quan la Generalitat publiqui unes generals
 * d'aquest dia o posteriors, aquest web ja no es consulta.
 */
export const INTERIOR = {
  url: 'https://resultados.29neleccionesgenerales.es',
  data: '2026-11-29',
  convocatoria: '11-26',
  // L'àmbit de Catalunya, el mateix al Congrés i al Senat. Es comprova pel nom i el codi que torna.
  catalunya: '000000000000000000000398',
  eleccio: { G: 2, S: 3 },
  nom: { G: 'Eleccions al Congrés 2026', S: 'Eleccions al Senat 2026' },
} as const;

type Partit = { codigo: string; cargos: { pro: number }; votos: { pro: number } };
type Ambit = {
  scope: {
    codigo: string;
    nombre: string;
    escrutinio: {
      fecha: { pro: string };
      porcMesasEscrutadas: { pro: number };
      partidos: Partit[];
    };
  };
};
type Cataleg = {
  elecciones: {
    eleccion: number;
    convocatoria: Record<
      string,
      { partidos: Record<string, { nombre: string; siglas: string; color: string }> }
    >;
  }[];
};

const natural = (n: unknown, nom: string) => {
  if (!Number.isSafeInteger(n) || (n as number) < 0)
    throw new SourceError(`${nom} de l'escrutini provisional no és un nombre: ${n}.`);
  return n as number;
};

async function provisional(
  fetchImpl: Fetch,
  cataleg: () => Promise<Cataleg>,
  tipus: 'G' | 'S',
  vots: boolean,
) {
  const eleccio = INTERIOR.eleccio[tipus];
  const ambit = await getJson<Ambit>(
    fetchImpl,
    `${INTERIOR.url}/backend-difu/scope/data/getScopeData/${INTERIOR.catalunya}/1/${eleccio}/1/0`,
  );
  if (ambit.scope.codigo !== '09' || ambit.scope.nombre !== 'CATALUNYA')
    throw new SourceError(`L'àmbit de l'escrutini provisional és ${ambit.scope.nombre}.`);
  const deEleccio = (await cataleg()).elecciones.find((e) => e.eleccion === eleccio);
  const convocatoria =
    deEleccio === undefined ? undefined : deEleccio.convocatoria[INTERIOR.convocatoria];
  if (convocatoria === undefined)
    throw new SourceError(`El catàleg de l'escrutini provisional no té l'elecció ${eleccio}.`);
  const partits = convocatoria.partidos;
  const vistes = new Set<string>();
  const candidatures = [];
  for (const p of ambit.scope.escrutinio.partidos) {
    const escons = natural(p.cargos.pro, 'Els escons');
    const votsPartit = natural(p.votos.pro, 'Els vots');
    // La font omple la llista amb files buides de codi «00».
    if (p.codigo === '00') {
      if (escons !== 0 || votsPartit !== 0)
        throw new SourceError(`Una fila sense candidatura té escons o vots.`);
      continue;
    }
    if (vistes.has(p.codigo))
      throw new SourceError(`La candidatura ${p.codigo} surt dues vegades a l'escrutini.`);
    vistes.add(p.codigo);
    const fitxa = partits[p.codigo];
    if (fitxa === undefined)
      throw new SourceError(`La candidatura ${p.codigo} no és al catàleg de l'escrutini.`);
    candidatures.push({
      codi: p.codigo,
      sigles: fitxa.siglas,
      denominacio: fitxa.nombre,
      color: color(fitxa.color),
      vots: vots ? votsPartit : null,
      escons,
    });
  }
  if (candidatures.length === 0) throw new SourceError(`L'escrutini provisional és buit.`);
  const { fecha, porcMesasEscrutadas } = ambit.scope.escrutinio;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?\+00:00$/.test(String(fecha.pro)))
    throw new SourceError(`L'hora de l'escrutini provisional no és una hora: ${fecha.pro}.`);
  const escrutat = porcMesasEscrutadas.pro;
  if (typeof escrutat !== 'number' || escrutat < 0 || escrutat > 100)
    throw new SourceError(`El percentatge escrutat no és un percentatge: ${escrutat}.`);
  return {
    nom: INTERIOR.nom[tipus],
    candidatures,
    hora: fecha.pro,
    escrutat,
  };
}

/** Les últimes eleccions de cada institució que ja tenen resultats. */
async function eleccions(fetchImpl: Fetch) {
  const convocatories = await filesSocrata(fetchImpl, CONVOCATORIES, {
    $select: 'id_eleccio, codi_tipus_eleccio, nom_eleccio, data_eleccio',
  });
  const ambResultats = new Set(
    (await filesSocrata(fetchImpl, VOTS, { $select: 'distinct id_eleccio' })).map((f) =>
      obligatori(f, 'id_eleccio', VOTS),
    ),
  );
  return INSTITUCIONS.map((inst) => {
    const candidates = convocatories
      .filter(
        (f) =>
          obligatori(f, 'codi_tipus_eleccio', CONVOCATORIES) === inst.tipus &&
          ambResultats.has(obligatori(f, 'id_eleccio', CONVOCATORIES)),
      )
      .map((f) => {
        const id = obligatori(f, 'id_eleccio', CONVOCATORIES);
        return {
          id,
          nom: obligatori(f, 'nom_eleccio', CONVOCATORIES),
          data: diaEleccio(obligatori(f, 'data_eleccio', CONVOCATORIES), id),
        };
      })
      .sort((a, b) => b.data.localeCompare(a.data));
    const [ultima, segona] = candidates;
    if (ultima === undefined)
      throw new SourceError(`No hi ha cap elecció de tipus ${inst.tipus} amb resultats.`);
    // Dues eleccions del mateix tipus el mateix dia no es poden ordenar.
    if (segona !== undefined && segona.data === ultima.data)
      throw new SourceError(`Hi ha dues eleccions de tipus ${inst.tipus} el ${ultima.data}.`);
    return { ...inst, eleccio: ultima };
  });
}

/** Els resultats d'una elecció a Catalunya a Dades obertes de Catalunya. */
async function resultatsGeneralitat(
  fetchImpl: Fetch,
  { tipus, vots, escons: ambEscons }: (typeof INSTITUCIONS)[number],
  eleccio: { id: string; nom: string },
) {
  const files = await filesSocrata(fetchImpl, VOTS, {
    $select: `territori_codi, candidatura_codi, candidatura_sigles, candidatura_denominacio, candidatura_color${vots ? ', vots' : ''}${ambEscons ? ', escons' : ''}`,
    // Els valors són constants del codi o identificadors de la font, sense cap cometa.
    $where: `id_eleccio = '${eleccio.id}' and id_nivell_territorial = 'CA'`,
  });
  const candidatures = new Map<
    string,
    {
      sigles: string;
      denominacio: string;
      color: string;
      vots: number | null;
      escons: number;
    }
  >();
  for (const fila of files) {
    const codi = obligatori(fila, 'candidatura_codi', VOTS);
    const sigles = obligatori(fila, 'candidatura_sigles', VOTS);
    const denominacio = obligatori(fila, 'candidatura_denominacio', VOTS);
    const colorFila = color(obligatori(fila, 'candidatura_color', VOTS));
    // Sense escons a la font, es compten com a zero i al fitxer surten com a null.
    const escons = ambEscons ? numero(obligatori(fila, 'escons', VOTS), 'Els escons') : 0;
    const c = candidatures.get(codi);
    if (c === undefined) {
      candidatures.set(codi, {
        sigles,
        denominacio,
        color: colorFila,
        vots: vots ? numero(obligatori(fila, 'vots', VOTS), 'Els vots') : null,
        escons,
      });
      continue;
    }
    // Al Senat hi ha una fila per persona, i una candidatura hi surt tantes vegades com persones
    // presenta. A les altres institucions, cada candidatura hi surt un cop.
    if (tipus !== 'S')
      throw new SourceError(`La candidatura ${sigles} surt dues vegades a ${eleccio.nom}.`);
    if (c.sigles !== sigles || c.denominacio !== denominacio || c.color !== colorFila)
      throw new SourceError(
        `La candidatura ${codi} de ${eleccio.nom} té dues sigles, dos noms o dos colors.`,
      );
    c.escons += escons;
  }
  if (candidatures.size === 0)
    throw new SourceError(`${eleccio.nom} no té resultats a nivell Catalunya.`);
  const territoris = new Set(files.map((f) => obligatori(f, 'territori_codi', VOTS)));
  if (territoris.size !== 1)
    throw new SourceError(`${eleccio.nom} té ${territoris.size} territoris de nivell Catalunya.`);
  return [...candidatures].map(([codi, c]) => ({ codi, ...c }));
}

export async function construirPartits(fetchImpl: Fetch) {
  const metaVots = await metadades(fetchImpl, VOTS);
  const metaSubvencions = await metadades(fetchImpl, SUBVENCIONS);
  const institucions = [];
  // El Congrés i el Senat llegeixen el mateix catàleg, un sol cop, perquè no puguin veure'n dues versions.
  let cataleg: Promise<Cataleg> | undefined;
  const catalegInterior = () => {
    if (cataleg === undefined)
      cataleg = getJson<Cataleg>(
        fetchImpl,
        `${INTERIOR.url}/backend-difu/nomenclator/getPartidosColorAgrup`,
      );
    return cataleg;
  };
  for (const inst of await eleccions(fetchImpl)) {
    const { tipus, institucio, escons: ambEscons, eleccio } = inst;
    // Les generals del 29N surten de l'escrutini provisional fins que la Generalitat les publiqui.
    const ambInterior = (tipus === 'G' || tipus === 'S') && eleccio.data < INTERIOR.data;
    const escrutini = ambInterior
      ? await provisional(fetchImpl, catalegInterior, tipus, inst.vots)
      : null;
    const llista =
      escrutini === null
        ? await resultatsGeneralitat(fetchImpl, inst, eleccio)
        : escrutini.candidatures;
    institucions.push({
      institucio,
      tipus,
      eleccio: escrutini === null ? eleccio.id : `interior-${INTERIOR.convocatoria}`,
      nom: escrutini === null ? eleccio.nom : escrutini.nom,
      data: escrutini === null ? eleccio.data : INTERIOR.data,
      provisional:
        escrutini === null
          ? null
          : {
              font: 'Ministeri de l’Interior: resultats provisionals de les eleccions generals del 29 de novembre del 2026',
              url: INTERIOR.url,
              hora: escrutini.hora,
              escrutat: escrutini.escrutat,
            },
      escons: ambEscons ? llista.reduce((n, c) => n + c.escons, 0) : null,
      candidatures: llista
        // De més a menys escons, després de més a menys vots i, si empaten, per les sigles.
        .sort(
          (a, b) =>
            b.escons - a.escons ||
            (a.vots === null || b.vots === null ? 0 : b.vots - a.vots) ||
            a.sigles.localeCompare(b.sigles, 'ca'),
        )
        .map((c) => ({ ...c, escons: ambEscons ? c.escons : null })),
    });
  }

  const subvencions = (
    await filesSocrata(fetchImpl, SUBVENCIONS, {
      $select: 'any, tipus, proc_s_electoral, formaci_pol_tica, subvenci_total',
    })
  ).map((f) => ({
    any: numero(obligatori(f, 'any', SUBVENCIONS), 'L’any'),
    tipus: obligatori(f, 'tipus', SUBVENCIONS),
    proces: obligatori(f, 'proc_s_electoral', SUBVENCIONS),
    formacio: obligatori(f, 'formaci_pol_tica', SUBVENCIONS),
    import: import_(obligatori(f, 'subvenci_total', SUBVENCIONS)),
  }));
  if (subvencions.length === 0) throw new SourceError(`El conjunt ${SUBVENCIONS} és buit.`);

  return {
    eleccions: {
      font: `Dades obertes de Catalunya: ${metaVots.name} (${metaVots.attribution})`,
      url: `${SOCRATA}/d/${VOTS}`,
      data_dades: dia(metaVots),
      nota: 'Els resultats a Catalunya de les últimes eleccions al Parlament, al Congrés, al Senat i al Parlament Europeu, tal com els dona la font. Cada elecció té les seves candidatures, amb el codi, les sigles, el nom i el color de la font: el mateix partit pot tenir noms diferents a cada elecció, i aquí no es lliguen. Al Congrés i al Senat només hi ha els escons de Catalunya. Al Senat es vota cada persona, i per això no hi ha vots de la candidatura. El Parlament Europeu es tria en una sola circumscripció per a tot l’Estat, i per això no hi ha escons de Catalunya. De més a menys escons, després de més a menys vots i, si empaten, per les sigles.',
      institucions,
    },
    subvencions: {
      font: `Dades obertes de Catalunya: ${metaSubvencions.name} (${metaSubvencions.attribution})`,
      url: `${SOCRATA}/d/${SUBVENCIONS}`,
      data_dades: dia(metaSubvencions),
      nota: 'Les subvencions de la Generalitat a les formacions polítiques per les eleccions al Parlament i al Consell General d’Aran, i per al funcionament de les que tenen representació al Parlament, tal com les dona la font, amb el nom de cada formació com l’escriu la font. De la més recent a la més antiga i, cada any, per tipus i procés i de més a menys import.',
      files: subvencions.sort(
        (a, b) =>
          b.any - a.any ||
          a.tipus.localeCompare(b.tipus, 'ca') ||
          a.proces.localeCompare(b.proces, 'ca') ||
          b.import - a.import ||
          a.formacio.localeCompare(b.formacio, 'ca'),
      ),
    },
  };
}
