# Transport públic

Servidor MCP amb les dades obertes dels operadors de transport públic:

- **Rodalies de Catalunya**: el [GTFS Realtime de Renfe](https://data.renfe.com/dataset/incidencias-avisos) en JSON (`gtfsrt.renfe.com`) i el portal CKAN [data.renfe.com](https://data.renfe.com), sense clau. Llicència CC BY 4.0, la que indica cada conjunt.
- **Ferrocarrils de la Generalitat de Catalunya**: el portal Opendatasoft [dadesobertes.fgc.cat](https://dadesobertes.fgc.cat), sense clau. Llicència CC BY 4.0, la que indica cada conjunt.
- **TMB**: l'[API de TMB](https://developer.tmb.cat), amb una clau gratuïta. Les condicions d'ús són a [developer.tmb.cat](https://developer.tmb.cat).

```sh
TMB_APP_ID=… TMB_APP_KEY=… node src/index.ts transport
```

Sense `TMB_APP_ID` i `TMB_APP_KEY`, les eines de Rodalies i d'FGC funcionen igual, i les de TMB responen que falta la clau. La clau es demana a [developer.tmb.cat](https://developer.tmb.cat), i el filtre de _referrer_ s'ha de deixar buit, perquè el servidor no envia cap `Referer`.

## Eines

1. **`retards`** (`rodalies` o `fgc`): els trens que circulen ara mateix, per línia.
   - De Rodalies: quants n'hi ha, quants s'han cancel·lat, quants porten 5 minuts o més de retard, i el retard mitjà i el màxim, en minuts, tal com el publica Renfe.
   - D'FGC: quants van en hora i quants no, segons el camp `en_hora` del Geotren. FGC no en publica els minuts.
2. **`avisos`** (`rodalies`, `fgc` o `tmb`): les incidències vigents, amb les línies i les estacions afectades i el text de l'operador.
3. **`estacions`** (`rodalies`, `fgc` o `tmb`, i `q`): les estacions el nom de les quals conté les paraules de la cerca. De TMB, també les parades de bus, amb el codi que fa servir `propers_tmb`.
4. **`linies_fgc`**: les línies d'FGC i el seu recorregut.
5. **`horaris_fgc`** (`estacio` i `des_de`): els trens previstos avui en una estació d'FGC a partir d'una hora.
6. **`propers_tmb`** (`metro` o `parada_bus`): els minuts que falten per als propers metros d'una estació, per línia i direcció, o per als propers busos d'una parada.
7. **`demanda`** (`rodalies` o `fgc`, `estacio` i `any`): els viatgers per estació. De Rodalies, per franja de mitja hora, del 2018. D'FGC, per mes, del 2019 al 2024.

## Comportament de les fonts que el servidor té en compte

- **El feed de Renfe és de tot l'Estat.** Els dos primers dígits de l'identificador d'un viatge (`5126L28416R2N`) o d'una ruta (`51T0025R2`) són el nucli de rodalies, i el 51 és el de Barcelona. Al final hi ha la línia (`R2N`). Primer es mira el nucli. Un identificador del nucli 51 amb una altra forma és un error, i no es descarta en silenci, ni als retards ni als avisos. El d'un altre nucli no afecta Rodalies.
- **Els avisos d'estació de Renfe no diuen el nucli.** Es reconeixen amb la llista d'estacions de Rodalies que publica Renfe, que és del 2019. Un avís d'una estació oberta després no surt.
- **Les dates de les dades de Renfe surten del portal.** El dia de la llista d'estacions és el de l'última actualització del recurs a data.renfe.com, i l'any de la demanda surt de la descripció del conjunt («año 2018»). Si no hi és, és un error.
- **Un mateix avís de Renfe surt repetit** quan afecta moltes rutes. S'ajunta per l'identificador.
- **Els avisos de Renfe porten dos textos marcats com a castellà**, i el segon sovint és en català. Es donen tots dos, tal com són.
- **Renfe publica retards negatius** (trens avançats). Es compten a la mitjana tal com arriben, i el criteri ho diu.
- **El llindar de 5 minuts és una tria del servidor**, no de Renfe. Per això va al nom del camp, i el retard mitjà i el màxim es donen igualment.
- **FGC no publica les seves incidències en un format llegible sense dependències.** Les alertes GTFS-RT d'FGC són en protobuf i són sobretot observacions de cada tren («dos primers cotxes reservats escolars»). El servidor llegeix el conjunt `avisos`, que pot ser buit.
- **L'accessibilitat d'FGC segueix GTFS:** 1 és accessible, 2 no accessible i 0 sense informació. Si les andanes d'una estació diuen coses diferents, la resposta diu «segons l'andana».
- **Passada la mitjanit, FGC encara publica els horaris del dia de servei anterior**, que escriuen les 00.35 com a `24:35`. Si els horaris són d'un dia anterior al d'avui, l'hora demanada es compara sumant-hi 24 hores.
- **ODSQL, el llenguatge de consulta d'FGC, no compara hores escrites com a text.** El servidor es baixa els horaris del dia d'una estació i els filtra ell mateix. GTFS escriu les hores de després de mitjanit com a `24:10`.
- **Els codis de les estacions de metro de TMB són per línia**: Catalunya és el 126 a la L1 i el 326 a la L3. El servidor demana totes les línies de l'estació.
- **Els textos dels avisos de TMB porten HTML** (`<br>`). Se'n treuen les etiquetes. Una entitat HTML que no es coneix és un error, com a la resta de fonts: no es pot endevinar quin caràcter és. El 23/11/2026 cap avís de TMB en portava.
- **Un codi de parada de bus que no existeix** torna la mateixa resposta que una parada sense cap bus previst. El servidor ho diu a la nota.

## Històric i pàgina «Com van els trens»

El workflow [`transport.yml`](../.github/workflows/transport.yml) fa una foto cada 10 minuts (del minut 7 al 57 de cada hora) i la publica a [historic.finestraoberta.cat](https://historic.finestraoberta.cat), un bucket R2 de Cloudflare de lectura pública. La pàgina [finestraoberta.cat/transport](https://finestraoberta.cat/transport/) en llegeix el resum des del navegador, perquè la web només es compila un cop al dia.

Cada foto ([src/foto-transport.ts](../src/foto-transport.ts)) llegeix les mateixes fonts que les eines `retards` i `avisos`: el GTFS-RT de Renfe (els trens i els avisos), el Geotren d'FGC i els avisos de metro i de bus de TMB. Ni Renfe ni cap altre organisme no guarda l'històric dels avisos de Rodalies: només publica els vigents. La primera foto de cada dia també baixa el [GTFS de rodalies de Renfe](https://ssl.renfe.com/ftransit/Fichero_CER_FOMENTO/fomento_transit.zip), el mateix dels colors de les línies, i en treu l'horari de Rodalies del dia. Les altres fotos del dia el llegeixen del bucket.

| Fitxer                                           | Què hi ha                                                                                                                                                                                                           | Quant temps es guarda                              |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `captures/AAAA-MM-DD/HHMMSS-<font>.json.gz`      | Els bytes de la resposta de cada font, comprimits i tal com van arribar                                                                                                                                             | Per sempre                                         |
| `captures/AAAA-MM-DD/HHMMSS-rodalies-horari.zip` | El GTFS de Renfe tal com va arribar, a la primera foto del dia                                                                                                                                                      | Per sempre                                         |
| `horaris/AAAA-MM-DD.json`                        | L'hora de sortida de l'origen de cada viatge de Rodalies del dia (`sortides`), amb l'adreça, l'empremta SHA-256 i el fitxer de la còpia del GTFS                                                                    | Per sempre                                         |
| `fotos/AAAA-MM-DD/HHMMSS.json`                   | Els trens de cada línia i el seu retard, els que encara no havien sortit (`rodalies.per_sortir`), i els avisos de Rodalies i de TMB, amb l'empremta SHA-256 de cada còpia i de l'horari del dia (`horari_rodalies`) | Per sempre                                         |
| `dies/AAAA-MM-DD.json`                           | El dia acumulat, tren a tren: el retard més gran de cada tren de Rodalies, si algun cop un tren d'FGC no anava en hora i els avisos de Rodalies i de TMB, cadascun amb la primera i l'última foto on surt           | Per sempre                                         |
| `rodalies.csv` i `fgc.csv`                       | Tots els dies amb trens des del 23 de novembre de 2026, amb una fila per dia i línia: les mateixes xifres que el resum, sense el límit de 30 dies                                                                   | Es reescriuen a cada foto                          |
| `buits.json`                                     | Les estones sense foto (`foto`) o amb fotos sense els trens d'FGC (`fgc`): des de quan, fins quan (`null` si encara dura), quantes execucions i l'últim error                                                       | Es reescriu a cada execució, sense esborrar-ne cap |
| `resum.json`                                     | El que llegeix la web: l'última foto, amb els avisos de Rodalies vigents, i el resum dels últims 30 dies                                                                                                            | Es reescriu a cada foto                            |

- **Fins a principis de desembre de 2026 la foto es feia cada mitja hora**, i des de llavors, cada 10 minuts. Amb una foto cada mitja hora, un tren que fa el trajecte en menys de mitja hora pot no sortir a cap foto, i el retard més gran d'un tren pot caure entre dues fotos: els dies d'abans i els de després no es poden comparar del tot. El camp `fotos` de cada dia, que també és als CSV, diu quantes fotos té.
- **Un tren compta un cop per dia.** De Rodalies, «amb retard» vol dir que en alguna foto portava 5 minuts o més. D'FGC, que en alguna foto no anava en hora.
- **Un tren de Rodalies que encara no ha sortit no compta.** Renfe publica els trens fins a una hora abans que surtin, amb retard 0, i cap camp del temps real no diu si ja han sortit. Si comptessin, la part de trens amb retard semblaria més petita: a la foto de les 18.08 del 6/12/2026, 41 dels 97 trens de Rodalies encara no havien sortit, i la web deia que un 25 % anaven amb retard, quan dels que ja circulaven n'eren un 41 %. Per això la foto compara l'hora de la consulta amb la sortida de l'origen segons l'horari, i els que no han sortit van a part (`per_sortir`), fora del resum i del dia. Si en una foto posterior ja circulen, compten com els altres.
- **Un viatge que no és a l'horari del dia compta com a tren en circulació.** Són els `SPECIAL_…`, que no són al GTFS, i els del dia anterior que passen de mitjanit. Pel que s'ha vist, l'identificador d'un viatge porta el dia de la setmana (el 6/12/2026 eren `5139D…`, del servei `5139D`), i per això un viatge d'ahir no es confon amb un d'avui. Si un mateix identificador sortís dos dies seguits, un tren d'ahir que passa de mitjanit comptaria com a tren per sortir. Un viatge de l'horari sense cap parada no en té l'hora de sortida, i compta igual (el 6/12/2026 n'hi havia 1 de 1.237).
- **L'horari és el de `calendar.txt`.** El GTFS de Renfe no té `calendar_dates.txt`, i `calendar.txt` comença el dia que es publica: el 6/12/2026 anava del 6/12/2026 al 4/1/2027. Les hores de després de mitjanit s'escriuen `24:10`, i alguns camps porten espais. Un dia sense cap viatge de Rodalies a l'horari és un error, no un horari buit.
- **Si el GTFS de Renfe no respon, no hi ha foto**, com quan no respon el temps real de Rodalies, i la següent el torna a baixar.
- **Un tren de Rodalies que en alguna foto surt cancel·lat compta com a cancel·lat**, i no també com a tren en circulació, encara que no hagi de sortir fins més tard.
- **Els retards de Rodalies es donen en tres trams**: 5 minuts o més, 15 o més i 30 o més. Cada tram inclou els següents: un tren que en alguna foto portava 40 minuts compta a tots tres. Com el de 5 minuts, són una tria del projecte, i per això van al nom de cada camp.
- **Un tren sense dada no compta al total.** Si Renfe no en publica el retard, o FGC no diu si va en hora, el tren no pot sumar a la part amb retard. Si comptés al total, faria semblar la línia més puntual. Es dona a part (`sense_retard_publicat`, `sense_dada`).
- **Els avisos de Rodalies són els del feed `alerts` de Renfe que afecten una ruta del nucli 51**, amb les línies i els textos tal com arriben, i ajuntats per l'identificador, com a l'eina `avisos`. La foto no llegeix la llista d'estacions de data.renfe.com, perquè si aquest portal no respon no es perdi la foto dels trens. Per això un avís que només diu l'estació, sense la línia (per exemple, un ascensor fora de servei), no surt a la foto ni al dia: només és a la còpia de la resposta. El 30/11/2026 n'hi havia 1 així, i 5 amb la línia.
- **La pàgina mostra els avisos de Rodalies de l'última foto** (`ara.avisos_rodalies` del resum), un per avís, amb les línies, el període si Renfe en dona un i la data del feed. Els textos surten tots i tal com arriben: Renfe sol donar el mateix avís en castellà i en català sense dir quin és quin, i no se'n tria cap. Es desen també a les fotos i als dies.
- **No s'esborra res.** Les còpies, també la del GTFS, les fotos i els horaris es guarden per sempre, com els dies: una foto ocupa uns 56 kB amb les seves còpies. Les fotos d'un dia es troben amb la llista `fotos` de `dies/AAAA-MM-DD.json`, que en dona l'hora de consulta: la foto consultada a les 17.38.12, hora de Catalunya, és `fotos/AAAA-MM-DD/173812.json`, i les seves còpies són al camp `captures`.
- **Els CSV són per baixar tot l'històric d'un cop.** `rodalies.csv` i `fgc.csv` van separats perquè no compten el mateix. La columna `fotos` diu quantes fotos té el dia: un dia amb poques fotos té menys trens vistos. Un dia en què no s'ha vist cap tren d'un operador no té cap fila al seu CSV.
- **Si falta `resum.json` o un CSV, el workflow els torna a fer de zero** a partir de tots els dies de `dies/`, en lloc de començar-ne un de nou només amb avui. Surt el mateix que s'hauria anat fent foto a foto, perquè es fa amb les mateixes funcions. També es pot demanar a mà, amb l'opció `refes` del workflow, quan canvien les columnes o els camps del resum.
- **Una font que no respon es torna a provar** fins a tres cops, amb 10 segons de pausa. Fins al 6 de desembre de 2026 no es feia, i 78 de les 588 execucions del workflow (un 13 %) havien fallat. De les sis últimes, cinc van ser perquè Renfe no va respondre en 20 segons. Una resposta que es talla a mitges també es torna a provar. Una adreça que ja no hi és (un 404) o una petició que la font rebutja (un 400) no.
- **Si FGC no dona els trens, la foto es fa igual amb Rodalies i TMB.** Moltes nits, entre la 1.00 i les 3.30, l'API d'FGC no respon o respon un 400. Del 5 al 29 de desembre de 2026, aquest 400 va aturar 171 de les 200 execucions fallades, i es van perdre també les fotos de Rodalies i de TMB. La foto ho diu a `fgc.no_ha_respost`, amb l'error, no en desa cap còpia, i el dia no hi afegeix cap tren d'FGC. Com que no hi ha cap còpia, aquest error no es pot comprovar: és el que va veure el workflow, signat amb la foto.
- **Si falla Rodalies o TMB, no hi ha foto**, i el que hi ha publicat es queda com estava.
- **Un buit curt no fa fallar el workflow.** S'apunta a `buits.json`, que no se signa, i surt com a avís a l'execució. S'obre la issue «La foto del transport falla», una de sola, quan fa 1 hora que no hi ha foto o 6 que falta FGC, o de seguida si l'error de Rodalies o de TMB no és que no responguin (un 404, un format que ha canviat). Es tanca sola amb la primera foto sense cap buit llarg. Si falla una altra cosa (la foto no es pot afegir al que ja hi ha publicat o no surt de les còpies, la clau de TMB surt en un fitxer, la signatura o la pujada), l'execució falla i no s'apunta cap buit. També falla si s'havia demanat refer el resum (`refes`) i no hi ha foto.
- **Les còpies es desen tal com van arribar, byte a byte.** Una resposta que no és UTF-8 és un error.
- **El workflow no instal·la cap paquet de tercers.** La foto només fa servir `src/historic.ts`, `src/operadors.ts`, `src/colors-linies.ts` i `src/comun.ts`, que no tenen dependències. Cada clau només arriba als passos que la necessiten. Si la clau de TMB surt en algun fitxer que s'havia de publicar, no es publica res.
- **Els dies van pel dia a Catalunya**, no pel dia en UTC. L'horari també.
- **Les fotos no veuen tots els trens de les línies d'FGC de trajectes curts.** Un tren que fa el trajecte entre dues fotos no surt a cap. El 4/12/2026, amb una foto cada mitja hora, se'n van veure 60 dels 193 viatges programats de la L6, 128 dels 293 de la L7 i 35 dels 257 de la L12. Dels de les línies llargues (S1, S2, S3, S4, S8 i R5) se'n veuen gairebé tots. Amb una foto cada 10 minuts encara no s'ha tornat a comparar. La pàgina ho diu a la llista de línies d'FGC i a «Com es compta».
- **La web no mostra el percentatge d'una línia amb menys de 10 trens** en el període, perquè exageraria: 2 de 2 seria un 100 %.
- **Qui llança la foto és el cron del Worker de la web** ([`web/wrangler.jsonc`](../web/wrangler.jsonc) i [`web/src/worker.ts`](../web/src/worker.ts)), amb l'API `workflow_dispatch` de GitHub. El `schedule` de GitHub no s'havia disparat mai en aquest repositori: el 23 de novembre de 2026 només hi havia les dues fotos llançades a mà. Si GitHub no accepta la crida, l'error queda als registres del Worker i aquella foto falta.
- **El token del Worker** és el secret `GITHUB_TOKEN` del Worker (`wrangler secret put GITHUB_TOKEN`): un token _fine-grained_ limitat a aquest repositori amb el permís _Actions: Read and write_ i res més.
- **Les claus** de TMB (`TMB_APP_ID`, `TMB_APP_KEY`) i d'R2 (`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_ENDPOINT`) són secrets de l'entorn `dades` de GitHub, que només s'obre per a `main`. L'adreça de TMB es desa sense la clau.

### Els colors de les línies

Els distintius de les línies de la pàgina (R1, S1…) van amb el color oficial de cada línia, el `route_color` del GTFS que publica cada operador: el [GTFS de rodalies de Renfe](https://ssl.renfe.com/ftransit/Fichero_CER_FOMENTO/fomento_transit.zip) (les rutes del nucli 51) i el conjunt `gtfs_routes` d'FGC. El workflow de dades els publica a `colors-linies.json` ([src/colors-linies.ts](../src/colors-linies.ts)), i la web els llegeix en compilar-se.

- **No es reprodueixen els logotips** de Rodalies ni d'FGC, que són marques dels operadors. El distintiu és el codi de la línia sobre el seu color.
- **El text del distintiu és blanc o negre, el que contrasti més** amb el color. Els operadors publiquen el text sempre en blanc, que sobre colors clars com el de la R1 (`#7DBCEC`) no arriba al contrast mínim de WCAG.
- **Una línia sense color a la font va en tinta**, com abans. També totes, fins que la versió publicada de les dades té `colors-linies.json`.
- **Dues rutes de la mateixa línia amb colors diferents són un error** de la font, i no se'n tria cap.
- Els avisos del metro de TMB no porten color: l'API de TMB demana una clau que el workflow de dades no té.

### Com comprovar una foto

Cada execució signa la foto, l'horari, el dia, el resum i els CSV amb una atestació de GitHub. Per comprovar una foto, baixa-la amb les seves còpies, l'horari del dia i la còpia del GTFS que diu l'horari (`fitxer`), amb la mateixa estructura de carpetes, i executa:

```sh
node src/verifica-foto.ts <carpeta> fotos/2026-12-06/093712.json
node src/verifica-foto.ts <carpeta> horaris/2026-12-06.json
gh attestation verify <carpeta>/fotos/2026-12-06/093712.json --repo Gonvar/finestra-oberta
```

El primer torna a fer la foto a partir de les còpies i de l'horari, i comprova que surt igual i que cada còpia i l'horari tenen la seva empremta. El segon torna a treure l'horari de la còpia del GTFS i comprova que surt igual. El tercer comprova que la foto la va publicar el workflow de `main`.

Les fotos sense `horari_rodalies`, d'abans que la foto llegís l'horari, es comproven amb el codi del commit `43d09d6` (`git switch --detach 43d09d6`). Les fotos sense la còpia `rodalies-avisos`, d'abans que la foto llegís els avisos de Renfe, es comproven amb el codi del commit `9558588` (`git switch --detach 9558588`).

## Reutilització

- **Renfe**: la [informació legal de data.renfe.com](https://data.renfe.com/legal) permet reutilitzar les dades, també amb finalitats comercials, si se'n cita l'origen (Renfe Operadora) i la data de l'última actualització. Cada conjunt indica, a més, la seva llicència (CC BY 4.0 a [incidencias-avisos](https://data.renfe.com/dataset/incidencias-avisos)).
- **FGC**: cada conjunt de [dadesobertes.fgc.cat](https://dadesobertes.fgc.cat) indica la seva llicència, CC BY 4.0, que les instruccions del servidor demanen citar.
- **TMB**: les condicions d'ús de l'API són a [developer.tmb.cat](https://developer.tmb.cat).

## Proves

- [src/transport.test.ts](../src/transport.test.ts): proves sense xarxa amb dades sintètiques amb la forma de cada API.
- [src/historic.test.ts](../src/historic.test.ts) i [web/src/dades/transport.test.ts](../web/src/dades/transport.test.ts): l'històric i la pàgina, amb dades sintètiques.
- L'horari de Rodalies a la foto només s'ha provat amb dades sintètiques: un GTFS petit amb la forma del de Renfe del 6/12/2026 (camps amb espais, hores de després de mitjanit, un viatge sense parades, un servei d'un altre dia i una ruta d'un altre nucli), i dues execucions de `foto-transport.ts` seguides amb un `fetch` fals, la primera baixant el GTFS i la segona llegint l'horari desat, i `verifica-foto.ts` de les fotos i de l'horari. No s'ha executat contra el GTFS real ni contra el temps real de Renfe. Les xifres del 6/12/2026 d'aquest document (41 de 97 trens per sortir, 1.237 viatges, els identificadors) es van comprovar a mà des d'un navegador, i les d'FGC del 4/12/2026, comparant les fotos amb l'horari d'FGC.
- El resum i els CSV refets s'han comprovat amb les dades publicades el 6 de desembre de 2026: refets a partir dels 14 dies de `dies/` i de l'última foto, el resum surt igual que el publicat (tret dels camps nous), i els trens de cada dia de `rodalies.csv` sumen el mateix que al resum. No s'ha executat el workflow: ni la baixada de `dies/` ni la pujada dels CSV a R2, que només fa a `main`. Els reintents només s'han provat amb respostes sintètiques.
- L'històric s'ha comprovat contra les fonts reals el 23 de novembre de 2026: dues fotos seguides, la segona sobre el resum de la primera, i `verifica-foto.ts`. No s'ha provat la pujada a R2, que només fa el workflow de `main`.
- Els avisos de Rodalies a la foto s'han comprovat contra les fonts reals el 30 de novembre de 2026: dues fotos seguides amb les respostes reals de Renfe i d'FGC, la primera sobre el dia i el resum publicats aquell dia (sense avisos de Rodalies), i `verifica-foto.ts` de totes dues. TMB hi era sintètic i buit, perquè no hi havia la clau, i per això no es va executar `foto-transport.ts` sencer. L'eina `avisos` de Rodalies, per stdio, va donar els mateixos 5 avisos amb línia i 1 només d'estació.
- Comprovat contra les APIs reals per stdio el 23 de novembre de 2026: els retards de Rodalies i d'FGC, els avisos dels tres operadors, la cerca d'estacions dels tres operadors, les línies d'FGC, els horaris de Sarrià (i «Sarria» sense accent, que falla amb el motiu), els propers metros a Catalunya i busos a la parada 108, una crida amb estació i parada alhora, la demanda de Sant Cugat el 2024 i de Sants, una estació inexistent, TMB sense clau i TMB amb una clau falsa (401).
