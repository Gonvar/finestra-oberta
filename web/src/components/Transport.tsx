// La part de la pàgina del transport que surt de l'històric. Es llegeix al navegador perquè
// s'actualitza cada mitja hora i la web només es compila un cop al dia.
// Cada operador té la seva secció: Rodalies i FGC no fan servir el mateix criteri i no s'han de
// llegir com si es poguessin comparar.
import { useEffect, useId, useState, type CSSProperties } from 'react';
import { interval } from '../dades/agenda.ts';
import {
  ambArticle,
  avui,
  de,
  desDe,
  diaDe,
  finsA,
  HISTORIC,
  horaDe,
  LINIES_FGC_CURTES,
  momentDe,
  nomDia,
  nomDiaCurt,
  percentatge,
  POCS_TRENS,
  sumaLinies,
  totals,
  ultimsDies,
  xifra,
  type Dia,
  type LiniaFgc,
  type LiniaRodalies,
  type AvisRodalies,
  type Resum,
} from '../dades/transport.ts';

type Estat = { tipus: 'carregant' } | { tipus: 'error' } | { tipus: 'llest'; resum: Resum };
type Dies = 1 | 7 | 30;

const PERIODES: { dies: Dies; nom: string }[] = [
  { dies: 1, nom: '1 dia' },
  { dies: 7, nom: '7 dies' },
  { dies: 30, nom: '30 dies' },
];

/** «Avui» només si el dia més recent és avui: si el workflow s'ha aturat, és un altre dia. */
const elDia = (dia: string) => (dia === avui() ? 'Avui' : majuscula(ambArticle(nomDia(dia))));

const majuscula = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const nomTrens = (n: number) => (n === 1 ? 'tren' : 'trens');
/** «de 131 trens», «d’1 tren». */
const deTrens = (n: number) => `${de(n)} ${nomTrens(n)}`;
const cancellats = (n: number) => `${xifra(n)} ${n === 1 ? 'cancel·lat' : 'cancel·lats'}`;

/** El color oficial d'una línia i el text que s'hi llegeix, per codi de línia. */
type Distintius = Record<string, { fons: string; text: string }>;

export default function Transport({
  colors,
}: {
  colors: { rodalies: Distintius; fgc: Distintius };
}) {
  const [estat, setEstat] = useState<Estat>({ tipus: 'carregant' });
  const [dies, setDies] = useState<Dies>(7);

  useEffect(() => {
    fetch(`${HISTORIC}/resum.json`, { cache: 'no-cache' })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<Resum>;
      })
      .then((resum) => setEstat({ tipus: 'llest', resum }))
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
  const periode = estat.resum.dies.slice(0, dies);
  const trentaDies = ultimsDies(estat.resum.dies, 30);
  const rod = totals(Object.entries(ara.rodalies.linies));
  const fgc = 'linies' in ara.fgc ? totals(Object.entries(ara.fgc.linies)) : null;
  const selector = { dies, setDies, periode };
  const quan = `${elDia(avui(new Date(ara.consultat)))} a les ${horaDe(ara.consultat)}`;

  return (
    <div className="transport">
      <section className="seccio" aria-labelledby="ara-titol">
        <h2 className="titol-seccio" id="ara-titol">
          {quan}
        </h2>
        <p className="secundari subtitol">
          Els trens que circulaven en aquell moment i els avisos de Rodalies i del metro.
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
        </p>
        <h3 className="titol-bloc">Avisos de Renfe</h3>
        <AvisosRodalies avisos={ara.avisos_rodalies.avisos} distintius={colors.rodalies} />
        <p className="font-dada">
          Font: <a href="https://data.renfe.com/dataset/incidencias-avisos">avisos de Renfe</a>,
          actualitzades {momentDe(ara.avisos_rodalies.dades_de)}. Els avisos que només diuen una
          estació, sense la línia, no hi són.
        </p>
        <h3 className="titol-bloc">Trens amb 5 minuts o més de retard, per línia</h3>
        <Periode {...selector} />
        <Linies
          distintius={colors.rodalies}
          linies={sumaLinies<LiniaRodalies>(periode, 'rodalies').map(([linia, l]) => ({
            linia,
            part: l.amb_retard_de_5_min_o_mes,
            total: l.trens,
            nota: [
              l.cancellats && cancellats(l.cancellats),
              l.sense_retard_publicat && `${xifra(l.sense_retard_publicat)} sense dada`,
            ]
              .filter(Boolean)
              .join(' · '),
          }))}
        />
        <Columnes
          titol="Dia a dia"
          etiqueta="Amb 5 min o més"
          dies={trentaDies}
          xifra={(d) => {
            const t = totals(Object.entries(d.rodalies));
            return [t.amb_retard_de_5_min_o_mes, t.trens];
          }}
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
        <Periode {...selector} />
        <Linies
          distintius={colors.fgc}
          linies={sumaLinies<LiniaFgc>(periode, 'fgc').map(([linia, l]) => ({
            linia,
            part: l.fora_d_hora,
            total: l.trens,
            nota: [
              LINIES_FGC_CURTES.includes(linia) && 'no hi surten tots els trens',
              l.sense_dada && `${xifra(l.sense_dada)} sense dada`,
            ]
              .filter(Boolean)
              .join(' · '),
          }))}
        />
        <Columnes
          titol="Dia a dia"
          etiqueta="Fora d'hora"
          dies={trentaDies}
          xifra={(d) => {
            const t = totals(Object.entries(d.fgc));
            return [t.fora_d_hora, t.trens];
          }}
        />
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
    </div>
  );
}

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

function Periode(props: { dies: Dies; setDies: (d: Dies) => void; periode: Dia[] }) {
  const nom = useId();
  const primer = props.periode.at(-1);
  const darrer = props.periode[0];
  return (
    <div className="periode-fila">
      <fieldset className="periode">
        <legend className="visualment-amagat">Període</legend>
        {PERIODES.map((p) => (
          <label key={p.dies}>
            <input
              type="radio"
              name={nom}
              checked={props.dies === p.dies}
              onChange={() => props.setDies(p.dies)}
            />
            {p.nom}
          </label>
        ))}
      </fieldset>
      {primer && darrer && (
        <p className="secundari">
          {primer === darrer
            ? `${elDia(primer.dia)}, fins a les ${horaDe(primer.darrera)}.`
            : `${interval(primer.dia, darrer.dia)}, fins a les ${horaDe(darrer.darrera)}.`}
        </p>
      )}
    </div>
  );
}

type Fila = { linia: string; part: number; total: number; nota: string };

/** Una fila per línia: el codi, la barra i la xifra. Amb pocs trens, només la xifra. */
function Linies({ linies, distintius }: { linies: Fila[]; distintius: Distintius }) {
  return (
    <ol className="linies" ref={apareix} data-apareix>
      {linies.map(({ linia, part, total, nota }, i) => {
        const pocs = total < POCS_TRENS;
        const color = distintius[linia];
        return (
          <li key={linia} style={{ '--i': i } as CSSProperties}>
            <span
              className={color ? 'codi-linia amb-color' : 'codi-linia'}
              style={color && { background: color.fons, color: color.text }}
            >
              <span className="visualment-amagat">Línia </span>
              {linia}
            </span>
            {pocs ? (
              <span className="pocs">Pocs trens</span>
            ) : (
              <span className="barra c-ciu" aria-hidden="true">
                <span style={{ width: `${(part / total) * 100}%` }} />
              </span>
            )}
            <span className="xifra">
              {!pocs && <strong>{percentatge(part, total)}</strong>}
              <span>
                {xifra(part)} {deTrens(total)}
              </span>
              {nota && <span className="nota-linia">{nota}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Columnes(props: {
  titol: string;
  etiqueta: string;
  dies: Dia[];
  xifra: (d: Dia) => [number, number];
}) {
  const files = props.dies.map((d) => {
    const [part, total] = props.xifra(d);
    return { d, part, total, p: percentatge(part, total) };
  });
  const darrer = files.at(-1);
  return (
    <figure className="columnes">
      <figcaption className="titol-bloc">{props.titol}</figcaption>
      <div className="marc-grafic" aria-hidden="true" ref={apareix} data-apareix>
        <div className="grafic">
          <span className="referencia" style={{ bottom: '50%' }}>
            <span>50&nbsp;%</span>
          </span>
          <div className="eix">
            {files.map(({ d, part, total }, i) => (
              <span key={d.dia} className="columna" style={{ '--i': i } as CSSProperties}>
                {total >= POCS_TRENS && (
                  <span className="ple" style={{ height: `${(part / total) * 100}%` }} />
                )}
              </span>
            ))}
          </div>
        </div>
        <p className="secundari eix-dates">
          <span>{files[0] && nomDiaCurt(files[0].d.dia)}</span>
          <span>{darrer && `${elDia(darrer.d.dia)}, fins a les ${horaDe(darrer.d.darrera)}`}</span>
        </p>
      </div>
      <details className="xifres-dia">
        <summary>Les xifres de cada dia</summary>
        <div className="taula">
          <table>
            <thead>
              <tr>
                <th scope="col">Dia</th>
                <th scope="col">{props.etiqueta}</th>
                <th scope="col">Trens</th>
                <th scope="col">Part</th>
              </tr>
            </thead>
            <tbody>
              {[...files].reverse().map(({ d, part, total, p }) => (
                <tr key={d.dia}>
                  <th scope="row">{nomDia(d.dia)}</th>
                  <td>{xifra(part)}</td>
                  <td>{xifra(total)}</td>
                  <td>{total < POCS_TRENS ? '—' : p}</td>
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

/**
 * Els avisos de Rodalies, un per avís i en l'ordre de Renfe. No van per línia com els del metro,
 * perquè n'hi ha que afecten totes les línies i sortirien repetits a cadascuna.
 */
function AvisosRodalies({
  avisos,
  distintius,
}: {
  avisos: AvisRodalies[];
  distintius: Distintius;
}) {
  if (avisos.length === 0)
    return <p className="que-llarg">Renfe no publicava cap avís per a Rodalies.</p>;
  return (
    <ul className="avisos-rodalies">
      {avisos.map((a) => (
        <li key={a.id}>
          <p className="linies-avis">
            <span className="visualment-amagat">
              {a.linies.length === 1 ? 'Línia ' : 'Línies '}
            </span>
            {a.linies.map((l) => {
              const color = distintius[l];
              return (
                <span
                  key={l}
                  className={color ? 'codi-linia amb-color' : 'codi-linia'}
                  style={color && { background: color.fons, color: color.text }}
                >
                  {l}
                </span>
              );
            })}
          </p>
          {a.inici && (
            <p className="secundari">
              {desDe(diaDe(a.inici))}
              {a.fi && ` ${finsA(diaDe(a.fi))}`}
            </p>
          )}
          {a.textos.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </li>
      ))}
    </ul>
  );
}
