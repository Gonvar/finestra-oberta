// La part de la pàgina del transport que surt de l'històric. Es llegeix al navegador perquè
// s'actualitza cada 10 minuts i la web només es compila un cop al dia.
// Cada operador té la seva secció: Rodalies i FGC no fan servir el mateix criteri i no s'han de
// llegir com si es poguessin comparar.
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react';
import { interval } from '../dades/agenda.ts';
import {
  ambArticle,
  avui,
  de,
  HISTORIC,
  horaDe,
  LINIES_FGC_CURTES,
  llegeixCsv,
  momentDe,
  nomDia,
  nomDiaAny,
  nomDiaCurt,
  nomMes,
  nomMesCurt,
  NOMS_TRAMS,
  ordreLinies,
  percentatge,
  perMesos,
  POCS_TRENS,
  sumaLinies,
  totals,
  tramsRetard,
  ultimsDies,
  xifra,
  type AvisRodalies,
  type Dia,
  type FilaCsv,
  type LiniaFgc,
  type LiniaRodalies,
  type Resum,
} from '../dades/transport.ts';

type Historic = {
  rodalies: FilaCsv<LiniaRodalies>[];
  fgc: FilaCsv<LiniaFgc>[];
  /** Quants dies té i quin és el primer, comptant tots dos operadors. */
  dies: number;
  primerDia: string;
};
type Estat =
  | { tipus: 'carregant' }
  | { tipus: 'error' }
  | { tipus: 'llest'; resum: Resum; historic: Historic };
/** «ara» és l'última foto; un nombre, els últims dies amb fotos. */
type Periode = 'ara' | 1 | 7 | 30;

const PERIODES: { periode: Periode; nom: string }[] = [
  { periode: 'ara', nom: 'Ara' },
  { periode: 1, nom: '1 dia' },
  { periode: 7, nom: '7 dies' },
  { periode: 30, nom: '30 dies' },
];

/** «Avui» només si el dia més recent és avui: si el workflow s'ha aturat, és un altre dia. */
const elDia = (dia: string) => (dia === avui() ? 'Avui' : majuscula(ambArticle(nomDia(dia))));

const majuscula = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const nomTrens = (n: number) => (n === 1 ? 'tren' : 'trens');
/** «de 131 trens», «d’1 tren». */
const deTrens = (n: number) => `${de(n)} ${nomTrens(n)}`;
const cancellats = (n: number) => `${xifra(n)} ${n === 1 ? 'cancel·lat' : 'cancel·lats'}`;
const nomAvisos = (n: number) => (n === 1 ? '1 avís' : `${xifra(n)} avisos`);

/** Les línies de l'última foto, en el mateix ordre que les dels dies. */
const liniesAra = <T,>(linies: Record<string, T>) =>
  Object.entries(linies).sort(([a], [b]) => ordreLinies(a, b));

async function llegeix(fitxer: string) {
  const r = await fetch(`${HISTORIC}/${fitxer}`, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${fitxer}: ${r.status}`);
  return r;
}

/** El color oficial d'una línia i el text que s'hi llegeix, per codi de línia. */
type Distintius = Record<string, { fons: string; text: string }>;

export default function Transport({
  colors,
}: {
  colors: { rodalies: Distintius; fgc: Distintius };
}) {
  const [estat, setEstat] = useState<Estat>({ tipus: 'carregant' });
  const [periode, setPeriode] = useState<Periode>(7);

  useEffect(() => {
    Promise.all([
      llegeix('resum.json').then((r) => r.json() as Promise<Resum>),
      llegeix('rodalies.csv').then((r) => r.text()),
      llegeix('fgc.csv').then((r) => r.text()),
    ])
      .then(([resum, rodalies, fgc]) => {
        const historic = {
          rodalies: llegeixCsv<LiniaRodalies>(rodalies),
          fgc: llegeixCsv<LiniaFgc>(fgc),
        };
        const dies = [...new Set([...historic.rodalies, ...historic.fgc].map((f) => f.dia))].sort();
        const [primerDia] = dies;
        // El resum sempre té algun dia: uns CSV sense cap fila són uns fitxers trencats.
        if (primerDia === undefined) throw new Error("L'històric no té cap dia");
        setEstat({
          tipus: 'llest',
          resum,
          historic: { ...historic, dies: dies.length, primerDia },
        });
      })
      .catch(() => setEstat({ tipus: 'error' }));
  }, []);

  if (estat.tipus === 'carregant')
    return (
      <div className="transport seccio">
        <p className="estat-carrega" role="status">
          Carregant les dades…
        </p>
      </div>
    );
  if (estat.tipus === 'error')
    return (
      <div className="transport seccio">
        <div className="estat-carrega" role="alert">
          <p>Ara no es poden carregar les dades. Torna-ho a provar d'aquí a una estona.</p>
          <p>Mentrestant, l'estat del servei és al web de cada operador:</p>
          <ul className="operadors-web">
            <li>
              <a href="https://rodalies.gencat.cat/ca/alteracions_del_servei/">Rodalies</a>
            </li>
            <li>
              <a href="https://www.fgc.cat/ca/">FGC</a>
            </li>
            <li>
              <a href="https://www.tmb.cat/ca/transport-barcelona/estat-xarxa-metro">
                Metro de TMB
              </a>
            </li>
          </ul>
        </div>
      </div>
    );

  const { ara } = estat.resum;
  const { historic } = estat;
  const dies = periode === 'ara' ? [] : estat.resum.dies.slice(0, periode);
  const trentaDies = ultimsDies(estat.resum.dies, 30);
  const darrer = trentaDies.at(-1) as Dia;
  const fins = `${elDia(darrer.dia)}, fins a les ${horaDe(darrer.darrera)}`;
  const rod = totals(Object.entries(ara.rodalies.linies));
  const fgc = 'linies' in ara.fgc ? totals(Object.entries(ara.fgc.linies)) : null;
  const quan = `${elDia(avui(new Date(ara.consultat)))} a les ${horaDe(ara.consultat)}`;
  const selector = {
    periode,
    setPeriode,
    nota:
      periode === 'ara'
        ? `${quan}.`
        : dies.length === 1
          ? `${fins}.`
          : `${interval((dies.at(-1) as Dia).dia, darrer.dia)}, fins a les ${horaDe(darrer.darrera)}.`,
  };

  const avisos = ara.avisos_rodalies.avisos;
  const liniesRodalies =
    periode === 'ara'
      ? liniesAra(ara.rodalies.linies)
      : sumaLinies<LiniaRodalies>(dies, 'rodalies');
  const liniesFgc =
    periode === 'ara'
      ? 'linies' in ara.fgc
        ? liniesAra(ara.fgc.linies)
        : []
      : sumaLinies<LiniaFgc>(dies, 'fgc');

  const puntRodalies = (l: LiniaRodalies) => ({ parts: tramsRetard(l), total: l.trens });
  const puntFgc = (l: LiniaFgc) => ({ parts: [l.fora_d_hora], total: l.trens });
  /** L'evolució de totes les línies (`linia` és null) o d'una de sola, per dies i per mesos. */
  const evolucio = <T extends Record<string, number>>(
    deDia: (d: Dia) => Record<string, T>,
    files: FilaCsv<T>[],
    linia: string | null,
    buit: T,
    punt: (l: T) => { parts: number[]; total: number },
  ) => ({
    // Cada dia té la seva columna, encara que la línia no hi tingui cap tren: l'eix és un calendari.
    dies: trentaDies.map((d) => {
      const linies = Object.entries(deDia(d)).filter(([l]) => linia === null || l === linia);
      return {
        clau: d.dia,
        nom: nomDia(d.dia),
        curt: nomDiaCurt(d.dia),
        fotos: d.fotos,
        ...punt(linies.length === 0 ? buit : totals(linies)),
      };
    }),
    mesos: perMesos(files, linia).map((m) => ({
      clau: m.mes,
      nom: `${nomMes(m.mes)} (${m.dies === 1 ? '1 dia' : `${m.dies} dies`})`,
      curt: nomMesCurt(m.mes),
      fotos: null,
      ...punt(m.xifres),
    })),
    fins,
  });
  const evolucioRodalies = (linia: string | null) =>
    evolucio((d) => d.rodalies, historic.rodalies, linia, SENSE_TRENS_RODALIES, puntRodalies);
  const evolucioFgc = (linia: string | null) =>
    evolucio((d) => d.fgc, historic.fgc, linia, SENSE_TRENS_FGC, puntFgc);

  return (
    <div className="transport">
      <section className="seccio" aria-labelledby="ara-titol">
        <h2 className="titol-seccio" id="ara-titol">
          {quan}
        </h2>
        <p className="secundari subtitol">
          Els trens que circulaven en aquell moment i els avisos del metro.
        </p>
        <ul className="operadors" ref={apareix} data-apareix>
          <li>
            <a className="targeta operador" href="#rodalies-titol">
              <span className="nom-operador">Rodalies</span>
              <span className="valor">
                {xifra(rod.amb_retard_de_5_min_o_mes)}
                <span className="de"> {de(rod.trens)}</span>
              </span>
              <span className="que">trens amb 5 minuts o més de retard</span>
              <Proporcio part={rod.amb_retard_de_5_min_o_mes} total={rod.trens} />
            </a>
          </li>
          <li>
            <a className="targeta operador" href="#fgc-titol">
              <span className="nom-operador">FGC</span>
              {fgc === null ? (
                <span className="que">FGC no donava la posició dels trens.</span>
              ) : (
                <>
                  <span className="valor">
                    {xifra(fgc.fora_d_hora)}
                    <span className="de"> {de(fgc.trens)}</span>
                  </span>
                  <span className="que">trens que no anaven en hora</span>
                  <Proporcio part={fgc.fora_d_hora} total={fgc.trens} />
                </>
              )}
            </a>
          </li>
          <li>
            <a className="targeta operador" href="#tmb-titol">
              <span className="nom-operador">Metro de TMB</span>
              <span className="valor">{ara.tmb.metro.length}</span>
              <span className="que">
                {ara.tmb.metro.length === 1 ? 'avís al metro' : 'avisos al metro'}
              </span>
            </a>
          </li>
        </ul>
        <p className="font-dada">
          Fonts: <a href="https://data.renfe.com/dataset/horarios-viaje-cercanias">Renfe</a>,{' '}
          <a href="https://dadesobertes.fgc.cat/explore/dataset/posicionament-dels-trens/">FGC</a> i{' '}
          <a href="https://developer.tmb.cat">TMB</a>, consultades {momentDe(ara.consultat)}.
        </p>
      </section>

      <section className="seccio" aria-labelledby="rodalies-titol">
        <h2 className="titol-seccio" id="rodalies-titol">
          Rodalies
        </h2>
        <p className="que-llarg">
          A les {horaDe(ara.consultat)}, {xifra(rod.amb_retard_de_5_min_o_mes)} {deTrens(rod.trens)}{' '}
          portaven 5 minuts o més de retard, segons Renfe.{' '}
          {rod.cancellats === 0
            ? 'Cap tren no estava cancel·lat.'
            : rod.cancellats === 1
              ? 'Un altre tren estava cancel·lat.'
              : `Uns altres ${xifra(rod.cancellats)} trens estaven cancel·lats.`}
          {rod.sense_retard_publicat > 0 &&
            ` ${majuscula(deTrens(rod.sense_retard_publicat))} més, Renfe no en publicava el retard.`}
          {avisos.length === 0 && ' Renfe no tenia cap avís vigent.'}
        </p>
        <AvisosRodalies avisos={avisos} distintius={colors.rodalies} />
        <h3 className="titol-bloc">Trens amb 5 minuts o més de retard, per línia</h3>
        <SelectorPeriode {...selector} />
        <LlegendaTrams />
        <Linies
          distintius={colors.rodalies}
          linies={liniesRodalies.map(([linia, l]) => ({
            linia,
            parts: tramsRetard(l),
            total: l.trens,
            nota: [
              l.cancellats && cancellats(l.cancellats),
              l.sense_retard_publicat && `${xifra(l.sense_retard_publicat)} sense dada`,
            ]
              .filter(Boolean)
              .join(' · '),
            detall: () => (
              <>
                <dl className="trams-linia">
                  {NOMS_TRAMS.map((nom, i) => (
                    <div key={nom}>
                      <dt>
                        <span className={`mostra tram-${i + 1}`} aria-hidden="true" />
                        {nom}
                      </dt>
                      <dd>{deTrensCurt(tramsRetard(l)[i] as number)}</dd>
                    </div>
                  ))}
                </dl>
                <Evolucio
                  titol={`La ${linia}`}
                  etiquetes={NOMS_TRAMS}
                  {...evolucioRodalies(linia)}
                />
              </>
            ),
          }))}
        />
        <Evolucio
          titol="Totes les línies"
          etiquetes={NOMS_TRAMS}
          llegenda
          {...evolucioRodalies(null)}
        />
      </section>

      <section className="seccio" aria-labelledby="fgc-titol">
        <h2 className="titol-seccio" id="fgc-titol">
          FGC
        </h2>
        {fgc === null ? (
          <p className="que-llarg">
            A les {horaDe(ara.consultat)}, FGC no donava la posició dels trens.
          </p>
        ) : (
          <p className="que-llarg">
            A les {horaDe(ara.consultat)}, {xifra(fgc.fora_d_hora)} {deTrens(fgc.trens)} no anaven
            en hora, segons FGC.
            {fgc.sense_dada > 0 && ` ${majuscula(deTrens(fgc.sense_dada))} més, FGC no ho deia.`}
          </p>
        )}
        <h3 className="titol-bloc">Trens que no han anat en hora, per línia</h3>
        <SelectorPeriode {...selector} />
        <Linies
          distintius={colors.fgc}
          linies={liniesFgc.map(([linia, l]) => ({
            linia,
            parts: [l.fora_d_hora],
            total: l.trens,
            nota: [
              LINIES_FGC_CURTES.includes(linia) && 'no hi surten tots els trens',
              l.sense_dada && `${xifra(l.sense_dada)} sense dada`,
            ]
              .filter(Boolean)
              .join(' · '),
            detall: () => (
              <Evolucio titol={`La ${linia}`} etiquetes={ETIQUETES_FGC} {...evolucioFgc(linia)} />
            ),
          }))}
        />
        <Evolucio titol="Totes les línies" etiquetes={ETIQUETES_FGC} {...evolucioFgc(null)} />
      </section>

      <section className="seccio" aria-labelledby="tmb-titol">
        <h2 className="titol-seccio" id="tmb-titol">
          Metro de TMB
        </h2>
        <p className="que-llarg">
          {ara.tmb.metro.length === 1
            ? 'Hi havia 1 avís'
            : `Hi havia ${ara.tmb.metro.length} avisos`}{' '}
          al metro a les {horaDe(ara.consultat)}. TMB no publica els retards.
        </p>
        <AvisosMetro avisos={ara.tmb.metro} />
      </section>

      <section className="seccio" aria-labelledby="historic-titol">
        <h2 className="titol-seccio" id="historic-titol">
          Tot l'històric
        </h2>
        <p className="que-llarg">
          Hi ha {xifra(historic.dies)} dies, des del {nomDiaAny(historic.primerDia)}. Cada foto es
          desa amb la còpia del que van respondre els operadors.
        </p>
        <ul className="baixades">
          <li>
            <a className="boto secundari-boto" href={`${HISTORIC}/rodalies.csv`}>
              Baixa el full de càlcul de Rodalies (CSV)
            </a>
          </li>
          <li>
            <a className="boto secundari-boto" href={`${HISTORIC}/fgc.csv`}>
              Baixa el full de càlcul d'FGC (CSV)
            </a>
          </li>
        </ul>
        <p className="secundari comprova">
          <a href="https://github.com/Gonvar/finestra-oberta/blob/main/docs/transport.md#històric-i-pàgina-com-van-els-trens">
            On són les fotos i com comprovar que les xifres no s'han tocat
          </a>
          .
        </p>
      </section>
    </div>
  );
}

const ETIQUETES_FGC = ["Fora d'hora"];
/** Un dia en què una línia no surt a cap foto: no se n'ha vist cap tren, i la columna queda buida. */
const SENSE_TRENS_RODALIES: LiniaRodalies = {
  trens: 0,
  amb_retard_de_5_min_o_mes: 0,
  amb_retard_de_15_min_o_mes: 0,
  amb_retard_de_30_min_o_mes: 0,
  sense_retard_publicat: 0,
  cancellats: 0,
};
const SENSE_TRENS_FGC: LiniaFgc = { trens: 0, fora_d_hora: 0, sense_dada: 0 };

/** «12 trens», «1 tren». */
const deTrensCurt = (n: number) => `${xifra(n)} ${nomTrens(n)}`;

/** La part sobre el total, com a barra. És un complement de la xifra, que ja es llegeix al costat. */
function Proporcio({ part, total }: { part: number; total: number }) {
  if (total < POCS_TRENS) return null;
  return (
    <span className="barra c-ciu" aria-hidden="true">
      <span style={{ width: `${(part / total) * 100}%` }} />
    </span>
  );
}

/**
 * Com `data-apareix` de Moviment.astro, que no arriba a l'illa: les dades es pinten després de llegir
 * l'històric. Sense `.moviment` (moviment reduït o sense observador) el CSS ja ho mostra tot.
 */
// Sense cap neteja (amb el moviment aturat), React torna a cridar la funció amb null en desmuntar.
function apareix(el: HTMLElement | null): void | (() => void) {
  if (el === null || !document.documentElement.classList.contains('moviment')) return;
  const observa = new IntersectionObserver(
    (entrades) => {
      if (!entrades.some((e) => e.isIntersecting)) return;
      observa.disconnect();
      el.dataset.vist = '';
    },
    { rootMargin: '0px 0px -12% 0px' },
  );
  observa.observe(el);
  return () => observa.disconnect();
}

function SelectorPeriode(props: {
  periode: Periode;
  setPeriode: (p: Periode) => void;
  nota: string;
}) {
  const nom = useId();
  return (
    <div className="periode-fila">
      <fieldset className="periode">
        <legend className="visualment-amagat">Període</legend>
        {PERIODES.map((p) => (
          <label key={p.periode}>
            <input
              type="radio"
              name={nom}
              checked={props.periode === p.periode}
              onChange={() => props.setPeriode(p.periode)}
            />
            {p.nom}
          </label>
        ))}
      </fieldset>
      <p className="secundari">{props.nota}</p>
    </div>
  );
}

/** `parts` són els trossos de la barra, que no se solapen: sumats, són els trens amb retard. */
type Fila = {
  linia: string;
  parts: number[];
  total: number;
  nota: string;
  /** El que s'ensenya en obrir la fila. Es calcula llavors, no per a totes les línies alhora. */
  detall: () => ReactNode;
};

/** La barra d'una proporció. Amb més d'una part, cada una va amb el to del seu tram. */
function Barra({ parts, total }: { parts: number[]; total: number }) {
  return (
    <span className={parts.length > 1 ? 'barra trams c-ciu' : 'barra c-ciu'} aria-hidden="true">
      {parts.map(
        (part, i) =>
          part > 0 && (
            <span
              key={i}
              className={parts.length > 1 ? `tram-${i + 1}` : undefined}
              style={{ width: `${(part / total) * 100}%` }}
            />
          ),
      )}
    </span>
  );
}

/**
 * Una fila per línia: el codi, la barra i la xifra. Amb pocs trens, només la xifra. Cada fila s'obre
 * i ensenya el detall de la línia.
 */
function Linies({ linies, distintius }: { linies: Fila[]; distintius: Distintius }) {
  if (linies.length === 0) return null;
  return (
    <ol className="linies" ref={apareix} data-apareix>
      {linies.map((fila, i) => (
        <FilaLinia key={fila.linia} fila={fila} color={distintius[fila.linia]} ordre={i} />
      ))}
    </ol>
  );
}

function FilaLinia(props: { fila: Fila; color: Distintius[string] | undefined; ordre: number }) {
  const { linia, parts, total, nota, detall } = props.fila;
  const { color } = props;
  const [oberta, setOberta] = useState(false);
  const pocs = total < POCS_TRENS;
  const part = parts.reduce((a, b) => a + b, 0);
  return (
    <li style={{ '--i': props.ordre } as CSSProperties}>
      <details onToggle={(e) => setOberta(e.currentTarget.open)}>
        <summary>
          <span
            className={color ? 'codi-linia amb-color' : 'codi-linia'}
            style={color && { background: color.fons, color: color.text }}
          >
            <span className="visualment-amagat">Línia </span>
            {linia}
          </span>
          {pocs ? <span className="pocs">Pocs trens</span> : <Barra parts={parts} total={total} />}
          <span className="xifra">
            {!pocs && <strong>{percentatge(part, total)}</strong>}
            <span>
              {xifra(part)} {deTrens(total)}
            </span>
            {nota && <span className="nota-linia">{nota}</span>}
          </span>
        </summary>
        {oberta && <div className="detall-linia">{detall()}</div>}
      </details>
    </li>
  );
}

/** «Des del 6 de desembre a les 12.52», «Des de l’11 de novembre a les 12.20». */
function desDe(iso: string) {
  const moment = momentDe(iso);
  return moment.startsWith('el ') ? `Des del ${moment.slice(3)}` : `Des de ${moment}`;
}

/**
 * Els avisos de Renfe de l'última foto, cadascun un sol cop, amb les línies que diu Renfe i el text
 * tal com arriba. No van dins de cada línia: són d'ara, i les files poden ser de 7 o de 30 dies.
 */
function AvisosRodalies({
  avisos,
  distintius,
}: {
  avisos: AvisRodalies[];
  distintius: Distintius;
}) {
  if (avisos.length === 0) return null;
  return (
    <details className="avisos-renfe">
      <summary>
        {nomAvisos(avisos.length)} {avisos.length === 1 ? 'vigent' : 'vigents'} de Renfe
      </summary>
      <ul>
        {avisos.map((a) => (
          <li key={a.id}>
            <span className="linies-avis">
              <span className="visualment-amagat">Línies: </span>
              {a.linies.map((linia) => {
                const color = distintius[linia];
                return (
                  <span
                    key={linia}
                    className={color ? 'codi-linia amb-color' : 'codi-linia'}
                    style={color && { background: color.fons, color: color.text }}
                  >
                    {linia}
                  </span>
                );
              })}
            </span>
            {/* Renfe sol donar el text en castellà i després en català: es mostra l'últim. */}
            <p>
              {a.textos.at(-1)}
              {a.inici && <span className="secundari"> {desDe(a.inici)}.</span>}
            </p>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Quin to és cada tram de retard. */
function LlegendaTrams() {
  return (
    <ul className="llegenda-trams">
      {NOMS_TRAMS.map((nom, i) => (
        <li key={nom}>
          <span className={`mostra tram-${i + 1}`} aria-hidden="true" />
          {nom}
        </li>
      ))}
    </ul>
  );
}

/** Un dia o un mes: els trossos de la columna, que no se solapen, i les xifres de la taula. */
type Punt = {
  clau: string;
  nom: string;
  curt: string;
  /** Les fotos d'un dia: amb menys fotos es veuen menys trens. D'un mes no es diuen. */
  fotos: number | null;
  parts: number[];
  total: number;
};

/**
 * Com ha anat cada dia dels últims 30 o cada mes de tot l'històric, en columnes, amb la taula de les
 * mateixes xifres. `etiquetes` són els noms de les `parts`, per a les columnes de la taula.
 */
function Evolucio(props: {
  titol: string;
  etiquetes: readonly string[];
  /** Amb més d'una part, la llegenda dels tons, si no és ja al costat. */
  llegenda?: boolean;
  dies: Punt[];
  mesos: Punt[];
  fins: string;
}) {
  const nom = useId();
  const [perMesos, setPerMesos] = useState(false);
  const punts = perMesos ? props.mesos : props.dies;
  const files = punts.map((p) => {
    const part = p.parts.reduce((a, b) => a + b, 0);
    return { ...p, part, percent: percentatge(part, p.total) };
  });
  // Amb poques columnes hi cap el nom de cada una; amb moltes, només el de la primera i el de l'última.
  const totes = files.length <= 8;
  const primer = files[0] as (typeof files)[number];
  const ultim = files.at(-1) as (typeof files)[number];
  // Si cap dia (o cap mes) arriba als trens que calen per dir un percentatge, no hi ha res a dibuixar.
  const esDibuixa = files.some((f) => f.total >= POCS_TRENS);
  return (
    <figure className="columnes">
      <figcaption className="titol-bloc">
        {props.titol}, {perMesos ? 'mes a mes' : 'dia a dia'}
      </figcaption>
      <fieldset className="periode">
        <legend className="visualment-amagat">Agrupa</legend>
        <label>
          <input type="radio" name={nom} checked={!perMesos} onChange={() => setPerMesos(false)} />
          30 dies
        </label>
        <label>
          <input type="radio" name={nom} checked={perMesos} onChange={() => setPerMesos(true)} />
          Tots els mesos
        </label>
      </fieldset>
      {props.llegenda && esDibuixa && <LlegendaTrams />}
      {!esDibuixa && (
        <p className="secundari sense-grafic">
          Pocs trens cada {perMesos ? 'mes' : 'dia'}: les xifres són a la taula.
        </p>
      )}
      <div
        className="marc-grafic"
        aria-hidden="true"
        hidden={!esDibuixa}
        ref={apareix}
        data-apareix
      >
        <div className="grafic">
          <span className="referencia" style={{ bottom: '50%' }}>
            <span>50&nbsp;%</span>
          </span>
          <div className={totes ? 'eix poques' : 'eix'}>
            {files.map(({ clau, parts, part, total }, i) => (
              <span key={clau} className="columna" style={{ '--i': i } as CSSProperties}>
                {total >= POCS_TRENS && (
                  <span className="ple" style={{ height: `${(part / total) * 100}%` }}>
                    {/* Un dia amb trens i cap amb retard deixa un fil, perquè no sembli un dia sense dades. */}
                    {part === 0 ? (
                      <span />
                    ) : (
                      parts.map(
                        (tram, t) =>
                          tram > 0 && (
                            <span
                              key={t}
                              className={parts.length > 1 ? `tram-${t + 1}` : undefined}
                              style={{ flexGrow: tram }}
                            />
                          ),
                      )
                    )}
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
        {totes ? (
          <p className="secundari eix-noms">
            {files.map((f) => (
              <span key={f.clau}>{f.curt}</span>
            ))}
          </p>
        ) : (
          <p className="secundari eix-dates">
            <span>{primer.curt}</span>
            <span>{perMesos ? ultim.curt : props.fins}</span>
          </p>
        )}
      </div>
      <details className="xifres-dia">
        <summary>{perMesos ? 'Les xifres de cada mes' : 'Les xifres de cada dia'}</summary>
        <div className="taula">
          <table>
            <thead>
              <tr>
                <th scope="col">{perMesos ? 'Mes' : 'Dia'}</th>
                {props.etiquetes.map((e) => (
                  <th key={e} scope="col">
                    {e}
                  </th>
                ))}
                <th scope="col">Trens</th>
                <th scope="col">Percentatge</th>
                {!perMesos && <th scope="col">Fotos</th>}
              </tr>
            </thead>
            <tbody>
              {files.toReversed().map((f) => (
                <tr key={f.clau}>
                  <th scope="row">{f.nom}</th>
                  {/* Sense cap tren vist no hi ha xifres: no són zeros. */}
                  {f.parts.map((n, i) => (
                    <td key={i}>{f.total === 0 ? '—' : xifra(n)}</td>
                  ))}
                  <td>{f.total === 0 ? '—' : xifra(f.total)}</td>
                  <td>{f.total < POCS_TRENS ? '—' : f.percent}</td>
                  {f.fotos !== null && <td>{xifra(f.fotos)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

type AvisMetro = Resum['ara']['tmb']['metro'][number];

/**
 * Els avisos per línia, tal com els publica TMB. Un avís que afecta dues línies surt a totes dues, i
 * un que no en diu cap surt a part: la llista té tots els avisos de la xifra de dalt.
 */
function AvisosMetro({ avisos }: { avisos: AvisMetro[] }) {
  const perLinia = new Map<string, AvisMetro[]>();
  for (const a of avisos)
    for (const l of a.linies.length ? a.linies : ['Sense línia']) {
      perLinia.set(l, [...(perLinia.get(l) ?? []), a]);
    }
  const linies = [...perLinia].sort(([a], [b]) =>
    a === 'Sense línia'
      ? 1
      : b === 'Sense línia'
        ? -1
        : a.localeCompare(b, 'ca', { numeric: true }),
  );
  return (
    <ul className="avisos">
      {linies.map(([linia, llista]) => (
        <li key={linia}>
          <details>
            <summary>
              <span className="codi-linia">{linia}</span>
              <span>{llista.length === 1 ? '1 avís' : `${llista.length} avisos`}</span>
            </summary>
            <ul>
              {llista.map((a) => (
                <li key={a.id}>
                  {a.estacions.length > 0 && <strong>{a.estacions.join(', ')}: </strong>}
                  {a.textos.join(' ')}
                </li>
              ))}
            </ul>
          </details>
        </li>
      ))}
    </ul>
  );
}
