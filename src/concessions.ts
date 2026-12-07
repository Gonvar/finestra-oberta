// Quantes subvencions i ajuts ha concedit cada administració aquest any i per quant, de les
// concessions del Registre de subvencions i ajuts de Catalunya (RAISC). No és un servidor MCP:
// src/dades.ts ho desa a la branca `dades`. No es publica cap concessió una per una: surten sumades
// per organisme i beneficiari.
import {
  camp,
  dia,
  getJson,
  metadades,
  obligatori,
  SOCRATA,
  SourceError,
  type Fetch,
  type Fila,
} from './comun.ts';

export const CONCESSIONS = 's9xt-n979';
const LIMIT = 50_000;

const consulta = (params: Record<string, string>) =>
  `${SOCRATA}/resource/${CONCESSIONS}.json?${new URLSearchParams({ ...params, $limit: String(LIMIT) })}`;

function recompte(fila: Fila, nom: string) {
  const valor = obligatori(fila, nom, CONCESSIONS);
  if (!/^\d+$/.test(valor))
    throw new SourceError(`${nom} de ${CONCESSIONS} no és un nombre: ${valor}.`);
  return Number(valor);
}

/**
 * Els imports se sumen en cèntims: sumar euros amb decimals en coma flotant deixaria restes com
 * 0.30000000000000004. La font dona les sumes exactes, amb dos decimals com a molt.
 */
function centims(fila: Fila, nom: string) {
  const valor = obligatori(fila, nom, CONCESSIONS);
  const m = /^(-?)(\d+)(?:\.(\d{1,2})0*)?$/.exec(valor);
  if (m === null) throw new SourceError(`${nom} de ${CONCESSIONS} no és un import: ${valor}.`);
  const total = Number(m[2]) * 100 + Number((m[3] ?? '').padEnd(2, '0'));
  return m[1] === '-' ? -total : total;
}

// Els primers dies de l'any és normal que no hi hagi cap concessió.
const PRIMERS_DIES = '01-15';

const CLAU = [
  'administraci_',
  'entitat_oo_aa_o_departament',
  'entitat_oo_aa_o_departament_1',
  'ra_social_del_beneficiari',
];

const endema = (data: string) => {
  const d = new Date(`${data}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

export async function construirConcessions(fetchImpl: Fetch, avui: string) {
  const meta = await metadades(fetchImpl, CONCESSIONS);
  // La font té concessions de dies posteriors a l'última actualització que declara, i per això el
  // límit és el dia de la consulta. Les que tenen una data més endavant es compten a part.
  const any = avui.slice(0, 4);
  const limit = endema(avui);

  // Una sola consulta per a tot l'any passa del temps límit de la font: l'any en té milions. Partida
  // per mesos, cada mes surt en poques pàgines i el codi suma els mesos.
  const sumes = new Map<string, { fila: Fila; concessions: number; centims: number }>();
  for (let mes = 1; mes <= Number(avui.slice(5, 7)); mes++) {
    const inici = `${any}-${String(mes).padStart(2, '0')}-01`;
    const seguent =
      mes === 12 ? `${Number(any) + 1}-01-01` : `${any}-${String(mes + 1).padStart(2, '0')}-01`;
    const fi = seguent < limit ? seguent : limit;
    const vistes = new Set<string>();
    for (let offset = 0; ;) {
      const pagina = await getJson<Fila[]>(
        fetchImpl,
        consulta({
          $select: [
            CLAU.join(', '),
            'count(*) as concessions',
            'count(import_subvenci_pr_stec_ajut) as amb_import',
            'sum(import_subvenci_pr_stec_ajut) as import',
          ].join(', '),
          $where: `data_concessi >= '${inici}' and data_concessi < '${fi}'`,
          $group: CLAU.join(', '),
          $order: CLAU.join(', '),
          $offset: String(offset),
        }),
      );
      for (const f of pagina) {
        const k = JSON.stringify(CLAU.map((c) => f[c] ?? null));
        // Una clau repetida voldria dir que les pàgines es trepitgen i que en falta una altra.
        if (vistes.has(k))
          throw new SourceError(
            `Les concessions del RAISC repeteixen un grup de l'organisme ${String(f.entitat_oo_aa_o_departament)} el ${inici.slice(0, 7)}.`,
          );
        vistes.add(k);
        const concessions = recompte(f, 'concessions');
        // sum() se salta els imports que falten: la suma seria d'unes concessions i el recompte d'unes altres.
        if (recompte(f, 'amb_import') !== concessions)
          throw new SourceError(
            `Hi ha concessions de l'organisme ${String(f.entitat_oo_aa_o_departament)} sense import.`,
          );
        const suma = sumes.get(k);
        if (suma === undefined)
          sumes.set(k, { fila: f, concessions, centims: centims(f, 'import') });
        else {
          suma.concessions += concessions;
          suma.centims += centims(f, 'import');
        }
      }
      offset += pagina.length;
      if (pagina.length < LIMIT) break;
    }
  }

  const [posteriors] = await getJson<Fila[]>(
    fetchImpl,
    consulta({ $select: 'count(*) as concessions', $where: `data_concessi >= '${limit}'` }),
  );
  const [senseData] = await getJson<Fila[]>(
    fetchImpl,
    consulta({ $select: 'count(*) as concessions', $where: 'data_concessi IS NULL' }),
  );
  if (posteriors === undefined || senseData === undefined)
    throw new SourceError(`El recompte de ${CONCESSIONS} és buit.`);

  const files = [...sumes.values()].map(({ fila, concessions, centims }) => ({
    administracio: obligatori(fila, 'administraci_', CONCESSIONS),
    organisme_codi: obligatori(fila, 'entitat_oo_aa_o_departament', CONCESSIONS),
    organisme: obligatori(fila, 'entitat_oo_aa_o_departament_1', CONCESSIONS),
    beneficiari: camp(fila, 'ra_social_del_beneficiari'),
    concessions,
    import: centims / 100,
  }));
  if (files.length === 0 && avui.slice(5) >= PRIMERS_DIES)
    throw new SourceError(`El RAISC no té cap concessió el ${any}.`);
  // Una concessió sense beneficiari no és d'un valor que vagi abans dels altres: va al final del
  // seu organisme.
  files.sort(
    (a, b) =>
      a.administracio.localeCompare(b.administracio, 'ca') ||
      a.organisme_codi.localeCompare(b.organisme_codi, 'ca') ||
      a.organisme.localeCompare(b.organisme, 'ca') ||
      Number(a.beneficiari === null) - Number(b.beneficiari === null) ||
      (a.beneficiari ?? '').localeCompare(b.beneficiari ?? '', 'ca'),
  );

  return {
    font: `Dades obertes de Catalunya: ${meta.name} (${meta.attribution})`,
    url: `${SOCRATA}/d/${CONCESSIONS}`,
    data_dades: dia(meta),
    data_consulta: avui,
    nota: `Les subvencions, els préstecs i els ajuts concedits des de l’1 de gener fins al dia de la consulta, inscrits al RAISC per totes les administracions de Catalunya, comptats i sumats per administració, organisme convocant i beneficiari. La font suma cada mes, i aquí se sumen els mesos. Els imports són els reconeguts en la concessió, en euros. El beneficiari és la raó social tal com l’escriu la font, que no publica les persones físiques que no fan activitat econòmica: surten totes juntes com a «Benef. no publicable». Una mateixa entitat escrita de dues maneres surt en dues files, i si un organisme canvia de nom durant l’any, surt amb cada nom. Les files sense beneficiari tenen beneficiari a null i van al final del seu organisme. L’ordre és el de l’administració, el codi de l’organisme (com a text), el nom i el beneficiari. Les concessions amb una data posterior a la de la consulta, o sense data, no hi són: es compten a concessions_posteriors i concessions_sense_data.`,
    any: Number(any),
    concessions_posteriors: recompte(posteriors, 'concessions'),
    concessions_sense_data: recompte(senseData, 'concessions'),
    files,
  };
}
