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

export async function construirPartits(fetchImpl: Fetch) {
  const metaVots = await metadades(fetchImpl, VOTS);
  const metaSubvencions = await metadades(fetchImpl, SUBVENCIONS);
  const institucions = [];
  for (const { tipus, institucio, vots, escons: ambEscons, eleccio } of await eleccions(
    fetchImpl,
  )) {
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
        escons: number | null;
      }
    >();
    for (const fila of files) {
      const codi = obligatori(fila, 'candidatura_codi', VOTS);
      const sigles = obligatori(fila, 'candidatura_sigles', VOTS);
      const denominacio = obligatori(fila, 'candidatura_denominacio', VOTS);
      const colorFila = color(obligatori(fila, 'candidatura_color', VOTS));
      const escons = ambEscons ? numero(obligatori(fila, 'escons', VOTS), 'Els escons') : null;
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
      c.escons = c.escons! + escons!;
    }
    if (candidatures.size === 0)
      throw new SourceError(`${eleccio.nom} no té resultats a nivell Catalunya.`);
    const territoris = new Set(files.map((f) => obligatori(f, 'territori_codi', VOTS)));
    if (territoris.size !== 1)
      throw new SourceError(`${eleccio.nom} té ${territoris.size} territoris de nivell Catalunya.`);
    const llista = [...candidatures].map(([codi, c]) => ({ codi, ...c }));
    institucions.push({
      institucio,
      tipus,
      eleccio: eleccio.id,
      nom: eleccio.nom,
      data: eleccio.data,
      escons: ambEscons ? llista.reduce((n, c) => n + c.escons!, 0) : null,
      candidatures: llista
        // De més a menys escons, després de més a menys vots i, si empaten, per les sigles.
        .sort(
          (a, b) =>
            (a.escons === null || b.escons === null ? 0 : b.escons - a.escons) ||
            (a.vots === null || b.vots === null ? 0 : b.vots - a.vots) ||
            a.sigles.localeCompare(b.sigles, 'ca'),
        ),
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
