// Regenera govern.json, parlament.json, diputats.json, ajuntaments.json, municipis.json, eleccions-municipals.json, mapa-municipis.json, agenda.json, activitat.json, iniciatives.json, votacions.json, ajuts.json, concessions.json, subvencions-estat.json, pressupost.json, pressupost-municipal.json, contractes.json, adjudicataris.json, oposicions.json, acords-govern.json, alts-carrecs.json, directius.json, personal-eventual.json, carrecs-transparencia.json, partits.json i colors-linies.json des de les fonts oficials, amb la còpia de cada resposta:
//   node src/dades.ts [carpeta]
// La carpeta és dades/ si no se'n diu cap altra. Primer ho llegeix i ho comprova tot, i després ho
// escriu. Si una font no respon, se'n manté el que s'hi va publicar l'última vegada i se'n deixa un
// avís. Si respon amb dades que no quadren, també se'n manté l'anterior, però surt amb el codi 4:
// les dades es poden publicar, i algú ha de mirar la font. Si no se'n pot mantenir res, surt amb el
// codi 1 i deixa la carpeta com estava.
import { fileURLToPath } from 'node:url';
import { SourceError } from './comun.ts';
import { FONTS, NETEJES } from './construeix.ts';
import { genera } from './procedencia.ts';

const carpeta = process.argv[2] ?? fileURLToPath(new URL('../dades', import.meta.url));
// El dia a Catalunya, no en UTC: una execució a les 00.30 ja és l'endemà, i un termini d'ajuts
// que acaba el dia abans ja no és obert.
const avui = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());
try {
  const {
    fitxers: {
      'govern.json': govern,
      'parlament.json': parlament,
      'diputats.json': diputats,
      'ajuntaments.json': ajuntaments,
      'municipis.json': municipis,
      'eleccions-municipals.json': eleccions,
      'mapa-municipis.json': mapa,
      'agenda.json': agenda,
      'activitat.json': activitat,
      'iniciatives.json': iniciatives,
      'votacions.json': votacions,
      'ajuts.json': ajuts,
      'concessions.json': concessions,
      'subvencions-estat.json': subvencionsEstat,
      'pressupost.json': pressupost,
      'pressupost-municipal.json': pressupostMunicipal,
      'contractes.json': contractes,
      'adjudicataris.json': adjudicataris,
      'oposicions.json': oposicions,
      'acords-govern.json': acords,
      'alts-carrecs.json': altsCarrecs,
      'directius.json': directius,
      'personal-eventual.json': eventuals,
      'carrecs-transparencia.json': obligacions,
      'partits.json': partits,
      'colors-linies.json': colors,
    },
    fallades,
    incoherencies,
  } = await genera(carpeta, fetch, avui, FONTS, undefined, NETEJES);
  // GitHub mostra aquestes línies com a avisos i errors de l'execució.
  for (const [font, missatge] of Object.entries(fallades))
    console.log(
      Object.hasOwn(incoherencies, font)
        ? `::error::${font} ha respost amb dades que no quadren i se'n mantenen les anteriors: ${missatge}`
        : `::warning::${font} no ha respost i se'n mantenen les dades anteriors: ${missatge}`,
    );
  console.log(
    `Govern: ${govern.consellers.length} consellers (dades del ${govern.data_dades}). ` +
      `Parlament: ${parlament.diputats.length} diputats en ${parlament.grups.length} grups, amb ${diputats.diputats.reduce((n, d) => n + d.declaracions.length, 0)} declaracions i ${diputats.diputats.reduce((n, d) => n + d.agenda.actes.length, 0)} actes a les agendes del mes. ` +
      `Ajuntaments: ${ajuntaments.municipis.length} municipis i ` +
      `${ajuntaments.municipis.reduce((n, m) => n + m.ple.length, 0)} persones als plens ` +
      `(dades del ${ajuntaments.data_dades}). ` +
      `Municipis: ${municipis.indicadors.length} indicadors de l'Idescat per a ${municipis.municipis.length} municipis. ` +
      `Eleccions municipals del ${eleccions.any}: ${eleccions.municipis.reduce((n, m) => n + m.candidatures.length, 0)} candidatures en ${eleccions.municipis.length} municipis. ` +
      `Mapa: límits de ${mapa.municipis.length} municipis. ` +
      `Agenda: ${agenda.govern.actes.length} actes del Govern i ${agenda.parlament.actes.length} del Parlament. ` +
      `Activitat: ${activitat.sessions.length} sessions del Ple i ${activitat.normes.normes.length} normes. ` +
      `Iniciatives legislatives: ${iniciatives.iniciatives.length} de la legislatura ${iniciatives.legislatura}. ` +
      `Votacions: ${votacions.diaris.reduce((n, d) => n + d.votacions.length, 0)} en ${votacions.diaris.length} Diaris de Sessions del Ple. ` +
      `Ajuts: ${ajuts.convocatories.length} convocatòries amb el termini sense acabar (dades del ${ajuts.data_dades}). ` +
      `Concessions: ${concessions.files.reduce((n, f) => n + f.concessions, 0)} subvencions i ajuts concedits el ${concessions.any} en ${concessions.files.length} files d’organisme i beneficiari. ` +
      `Subvencions de l’Estat: ${subvencionsEstat.total.concessions} concessions a Catalunya el ${subvencionsEstat.any}, de ${subvencionsEstat.convocatories.length} convocatòries. ` +
      `Pressupost: ${pressupost.despeses.seccions.length} files d’entitat i secció (${pressupost.despeses.mes} ${pressupost.despeses.exercici}) i ` +
      `${pressupost.ingressos.capitols.length} d’entitat i capítol d’ingressos (${pressupost.ingressos.mes} ${pressupost.ingressos.exercici}). ` +
      `Pressupost dels ajuntaments: ${pressupostMunicipal.municipis.length} liquidacions (${pressupostMunicipal.municipis.filter((m) => m.exercici === pressupostMunicipal.exercicis[0]).length} del ${pressupostMunicipal.exercicis[0]}). ` +
      `Contractes: ${contractes.files.reduce((n, f) => n + f.inscripcions, 0)} adjudicacions del ${contractes.any} en ${contractes.files.length} files d’organisme i procediment (dades del ${contractes.data_dades}), en ${adjudicataris.files.length} files d’organisme i adjudicatari. ` +
      `Oposicions: ${oposicions.processos.length} processos de selecció amb el termini obert al CIDO. ` +
      `Acords del Govern: ${acords.sessions.reduce((n, s) => n + s.acords.length, 0)} en ${acords.sessions.length} sessions des del ${acords.inici} (dades del ${acords.data_dades}). ` +
      `Alts càrrecs: ${altsCarrecs.persones.length} dels departaments, ${directius.persones.length} directius del sector públic, ${eventuals.llocs.length} llocs de personal eventual i ${obligacions.carrecs.length} càrrecs amb obligacions de transparència. ` +
      `Partits: ${partits.eleccions.institucions.map((i) => `${i.institucio} ${i.data.slice(0, 4)}`).join(', ')}; ${partits.subvencions.files.length} subvencions. ` +
      `Colors de les línies: ${Object.keys(colors.rodalies).length} de Rodalies i ${Object.keys(colors.fgc).length} d’FGC.`,
  );
  if (Object.keys(incoherencies).length > 0) process.exitCode = 4;
} catch (error) {
  if (!(error instanceof SourceError)) throw error;
  console.error(`No s'han actualitzat les dades: ${error.message}`);
  process.exitCode = 1;
}
