# El Govern, el Parlament, les iniciatives legislatives, els ajuntaments, els municipis, les eleccions municipals, el mapa, els ajuts, el pressupost de la Generalitat i dels ajuntaments, els contractes, els adjudicataris, les oposicions, els acords del Govern i els alts càrrecs

Les dades que es publiquen cada dia: qui forma el Govern, què en publica el Portal de la Transparència, com es reparteixen els 135 escons del Parlament, quines lleis s'hi han proposat i en quin punt són, qui forma el ple de cada ajuntament, uns quants indicadors de cada municipi, com s'hi va votar a les últimes municipals i els seus límits per al mapa, els ajuts i les subvencions que encara es poden demanar, com va el pressupost de la Generalitat, quant va gastar cada ajuntament, quantes adjudicacions fa cada organisme i a qui, quins processos de selecció de personal tenen el termini obert, què ha acordat el Govern en aquesta legislatura i quant cobren els alts càrrecs i el personal directiu de la Generalitat. Són en JSON a la branca [`dades`](https://github.com/Gonvar/finestra-oberta/tree/dades), perquè la web les pugui mostrar sense consultar les fonts. La web les publica tal com hi són a `https://finestraoberta.cat/dades/`, i el servidor MCP [`finestra-oberta`](dades-publicades.md) les serveix als assistents. El codi que les genera és a `main`.

```sh
npm run dades
```

L'script ho llegeix i ho comprova tot abans d'escriure res. Si una comprovació falla, surt amb un error i deixa els fitxers com estaven. Per això es pot executar sense ningú al davant. Escriu a `dades/`, que no forma part de `main`.

## Actualització automàtica

La tasca [`dades.yml`](../.github/workflows/dades.yml) s'executa cada dia a les 5.00 UTC, llançada pel cron del Worker de la web com la foto del transport ([transport.md](transport.md)), i cada vegada que a main canvia `src/` o `fonts/`, perquè la web necessita les dades amb la forma que dona el codi nou. També es pot llançar a mà des de la pestanya Actions de GitHub.

- Primer comprova que el que hi ha publicat a `dades` encara es pot reproduir. Després executa `npm run dades` i comprova que el resultat nou també es pot reproduir a partir de les còpies de les fonts.
- Si la composició ha canviat, o si el que hi ha publicat ja no es pot reproduir, signa `procedencia.json` amb una atestació i en fa un commit a `dades`. El missatge del commit enllaça l'execució de la tasca.
- Després de desar les dades, crida el deploy hook de Workers Builds perquè Cloudflare torni a compilar la web amb les dades noves. Sense aquest pas, la web només es tornaria a compilar quan canviés `main`. L'URL del hook és el secret `CLOUDFLARE_DEPLOY_HOOK` de l'entorn `dades`. Si Cloudflare falla, es pot tornar a llançar només el job «Torna a compilar la web».
- El job «Publica a R2» copia la versió de la branca a `dades.finestraoberta.cat` ([dades-publicades.md](dades-publicades.md#les-versions-a-dadesfinestraobertacat)). Primer hi puja els fitxers i, a l'últim, `actual.json`, que diu quina és la versió vigent i que també se signa amb una atestació. Després comprova que `actual.json` porta l'empremta del `procedencia.json` de la branca, o falla. S'executa cada dia, també quan no hi ha dades noves: així hi carrega la primera versió, i si ja està al dia no escriu res. Si falla, es pot tornar a llançar sol.
- Si l'únic canvi és `data_consulta`, no fa cap commit: la composició és la mateixa.
- Les dades es llegeixen en grups, un per font, que s'actualitzen per separat: `govern` (`govern.json` i `transparencia.json`), `parlament` (`parlament.json` i `diputats.json`), `agenda`, `municipis` (`ajuntaments.json`, `municipis.json`, `eleccions-municipals.json` i `mapa-municipis.json`, que es lliguen pels codis dels ajuntaments), `activitat`, `iniciatives`, `ajuts`, `subvencions-estat`, `pressupost`, `pressupost-municipal`, `contractes` (`contractes.json` i `adjudicataris.json`), `oposicions`, `acords` (`acords-govern.json`), i els quatre dels alts càrrecs: `carrecs` (`alts-carrecs.json`), `directius` (`directius.json`), `eventuals` (`personal-eventual.json`) i `obligacions` (`carrecs-transparencia.json`), i `partits` (`partits.json`). Fins al desembre del 2026 els quatre primers eren un sol grup, `institucions`. Unes dades publicades amb el grup antic es reparteixen soles entre els nous: les seves còpies són, en ordre, les del Govern, el Parlament, l'agenda i els municipis, i cada fitxer ha de sortir amb l'empremta publicada.
- Si una font no respon (la connexió no arriba, o respon 429 o 5xx després de tres intents), se'n mantenen les dades de l'última vegada que va respondre, i les altres fonts s'actualitzen igual. Si respon però amb una forma o un contingut que no quadra (un municipi sense ple, un mapa que no coincideix amb Municat), també se'n mantenen les dades anteriors i les altres s'actualitzen, però l'execució ho marca com a error i s'obre la issue «La lectura de les dades falla»: aquest cas no es resol sol i no s'amaga. Mai no es publica la versió que no quadra. Un JSON mantingut conserva les dates que porta (`data_dades`, `data_consulta` o les pròpies del fitxer), i la web mostra aquestes dates i no la de l'execució: les dades d'una font caiguda no semblen d'avui. `procedencia.json` diu de quin dia són les dades de cada font i, si no s'ha pogut actualitzar, des de quin dia i amb quin error; l'execució ho mostra com un avís si la font no respon, i com un error si no quadra. Només es manté el que encara es pot reproduir a partir de les seves còpies amb el codi i la versió de Node d'ara: si s'ha canviat la versió de Node i l'ordre dels noms en surt diferent, una font caiguda atura la tasca.
- Si una font falla i no se'n pot mantenir res, o no se'n pot actualitzar cap, la tasca falla, s'obre la issue «La lectura de les dades falla» i `dades` es queda com estava. La issue es tanca sola quan una execució torna a anar bé. Aleshores cal mirar-ne el registre i corregir la causa.
- Llançada des d'una branca que no és `main`, la tasca llegeix les fonts i ho comprova tot, però no signa ni publica res. Serveix per provar un canvi abans de fusionar-lo.

Les dades no passen per pull request perquè no les escriu cap persona. El codi que les genera sí: un ruleset de `main` hi impedeix el push directe, el force push i l'esborrat, i tot canvi hi entra per una pull request pública, també els de qui administra el repositori.

### Qui pot escriure a `dades`

Ho decideix GitHub, no el workflow, que qualsevol branca podria canviar:

- Un ruleset de la branca `dades` hi impedeix el push, el force push i l'esborrat. L'única excepció són les claus de desplegament del repositori, i el repositori només en té una, la del workflow. No hi té excepció ningú més, tampoc qui administra el repositori.
- La clau privada és un secret de l'entorn `dades` de GitHub, i aquest entorn només s'obre per a execucions de la branca `main`. Una execució des d'una altra branca no la pot llegir.

- El job que publica comprova que el seu commit encara és el cap de `main` i que les fonts s'han consultat després de les dades publicades. Així, tornar a executar una execució antiga no torna a publicar dades velles.

Per tant, a `dades` només hi pot escriure el workflow de `main`, i el codi de `main` només canvia amb una pull request pública.

A `dades.finestraoberta.cat` passa el mateix:

- Només hi escriu el job «Publica a R2», amb un token de Cloudflare limitat al bucket `finestra-oberta-dades`. Les claus són secrets de l'entorn `dades`, i només les reben els passos que pugen.
- El job també comprova que el codi de les dades i dels trossos no ha canviat a `main`.
- Cap Worker no hi té accés amb un binding, que una previsualització d'una branca podria fer servir per escriure-hi.
- Una versió de `versions/` no es pot sobreescriure ni esborrar mai, tampoc amb el token. `actual.json` només s'escriu si ningú no l'ha canviat des que el job l'ha llegit.
- Qui administra el compte de Cloudflare pot treure aquest bloqueig o canviar `actual.json` a mà. Un punter canviat a mà no té atestació, i cada versió es pot comparar amb la branca.

## Com comprovar que les dades són de la font

Al costat de cada JSON hi ha:

- `captures/`: la resposta de cada font oficial tal com va arribar, sense cap canvi. Cada fitxer es diu com la seva empremta SHA-256. Hi ha una excepció: si una font dona dades personals que no es poden publicar, la còpia és la resposta sense aquestes dades, i a `procedencia.json` porta `"netejada": true`. Els JSON es generen a partir de la còpia netejada, i per això es poden reproduir igual. La documentació de cada font diu què se'n treu.
- `procedencia.json`: un grup per font (el Govern, el Parlament, l'agenda, els municipis, l'activitat i les iniciatives del Parlament, els ajuts, el pressupost de la Generalitat i dels ajuntaments, els contractes, les oposicions, els acords del Govern i els alts càrrecs). Cada grup diu el dia de la consulta, la versió de Node, l'empremta de cada JSON que en surt i, de cada resposta, l'URL demanat, l'URL que la va servir després de les redireccions, l'hora de la consulta, el codi HTTP, el tipus de contingut i l'empremta, en l'ordre en què es van demanar. Si l'última execució no en va poder publicar dades noves, perquè la font no va respondre o va respondre amb dades que no quadraven, `fallada` en diu des de quin dia i amb quin error, i el grup és el de l'última vegada que sí que es va poder publicar.

L'atestació signa `procedencia.json`. Com que aquest fitxer porta l'empremta dels JSON i de cada còpia, els signa tots alhora: no es poden barrejar fitxers i còpies de dues execucions dins d'una mateixa font.

Hi ha tres comprovacions, i les pot fer qualsevol persona. Cal [`gh`](https://cli.github.com/), Git i Node.js 24.

**1. Les ha generat la tasca automàtica de `main`, i no una persona.** Cada actualització porta una [atestació de GitHub](https://docs.github.com/en/actions/security-for-github-actions/using-artifact-attestations) que diu quin workflow, quin commit de `main` i quina execució han produït `procedencia.json`. Es desa al registre públic de [Sigstore](https://www.sigstore.dev/), que no controla aquest projecte i on no es pot esborrar res.

```sh
git clone https://github.com/Gonvar/finestra-oberta.git
cd finestra-oberta
git clone --branch dades https://github.com/Gonvar/finestra-oberta.git dades
gh attestation verify dades/procedencia.json --repo Gonvar/finestra-oberta \
  --signer-workflow Gonvar/finestra-oberta/.github/workflows/dades.yml --source-ref refs/heads/main
```

Si algú hagués canviat `procedencia.json` a mà, no hi hauria cap atestació amb la seva empremta.

**2. Les dades surten de les còpies, sense retocs.** Torna a generar els JSON a partir de `captures/` amb el codi que diu l'atestació, i comprova que surten idèntics, byte a byte, i que cada fitxer té l'empremta que diu `procedencia.json`. El commit es treu de l'atestació, i no del missatge del commit, perquè l'atestació no la pot triar qui publica:

```sh
CODI=$(gh attestation verify dades/procedencia.json --repo Gonvar/finestra-oberta \
  --signer-workflow Gonvar/finestra-oberta/.github/workflows/dades.yml --source-ref refs/heads/main \
  --format json --jq '.[0].verificationResult.signature.certificate.sourceRepositoryDigest')
git checkout "$CODI"
npm run verifica-dades
```

Cal el codi amb què es van generar, perquè un canvi posterior pot demanar les fonts d'una altra manera. També cal la versió de Node que diu `node` a cada grup de `procedencia.json`: l'ordre alfabètic dels grups, dels departaments i dels municipis depèn de la versió.

**3. La font encara diu el mateix.** Executa `npm run dades -- /tmp/ara` pel teu compte i compara `/tmp/ara/govern.json`, `/tmp/ara/parlament.json`, `/tmp/ara/diputats.json`, `/tmp/ara/ajuntaments.json`, `/tmp/ara/municipis.json`, `/tmp/ara/eleccions-municipals.json`, `/tmp/ara/mapa-municipis.json`, `/tmp/ara/activitat.json`, `/tmp/ara/iniciatives.json`, `/tmp/ara/ajuts.json`, `/tmp/ara/concessions.json`, `/tmp/ara/subvencions-estat.json`, `/tmp/ara/pressupost.json`, `/tmp/ara/pressupost-municipal.json`, `/tmp/ara/contractes.json`, `/tmp/ara/adjudicataris.json`, `/tmp/ara/oposicions.json`, `/tmp/ara/acords-govern.json`, `/tmp/ara/alts-carrecs.json`, `/tmp/ara/directius.json`, `/tmp/ara/personal-eventual.json`, `/tmp/ara/carrecs-transparencia.json`, `/tmp/ara/partits.json` i `/tmp/ara/colors-linies.json` amb els publicats. Si la composició ha canviat des de l'última actualització, la diferència ha de ser la d'aquest canvi. Aquesta comprovació també detecta unes dades antigues tornades a publicar, que passarien les dues primeres.

### Què no demostra

- Que la font oficial digui la veritat. Les dades són les que va publicar la font aquell dia. Si la font s'equivoca, l'error hi és.
- Que la resposta vingués del servidor oficial. HTTPS no signa les respostes, i el que es pot provar és que la tasca automàtica, executant un codi públic, va rebre aquests bytes en connectar-se a l'URL oficial.
- Qui administra el repositori pot canviar el ruleset, l'entorn o el workflow. Un canvi al workflow queda a la història de `main`, i un fitxer que no surt d'una execució del workflow de `main` no té atestació. Un canvi al ruleset o a l'entorn no és públic: si algú el fes servir per tornar a publicar dades antigues, ho detectaria la comprovació 3.

## `govern.json`

- **Font:** la [relació d'alts càrrecs dels departaments](https://analisi.transparenciacatalunya.cat/d/x9au-abcn) (`x9au-abcn`), que publica la Secretaria d'Administració i Funció Pública a Dades obertes de Catalunya.
- **Data:** `data_dades` és la data de l'última actualització del conjunt, no la del dia en què s'executa l'script.
- **Contingut:** el president i un conseller o consellera per departament, amb el nom, el càrrec, el departament i la retribució anual prevista en euros (`retribucio_anual`).
- **Noms:** la relació els escriu en majúscules i, en alguns casos, sense accents: «PANE MENA, OLGA». El nom ben escrit, «Olga Pané i Mena», surt de les [intervencions del Govern al Parlament](https://analisi.transparenciacatalunya.cat/d/7chp-hkce) (`7chp-hkce`), que té la seva pròpia data (`data_noms`). Totes les paraules del nom oficial han de ser al nom escrit, i ha de coincidir amb un sol nom.
- **Càrrecs:** «Consellera de Salut» es forma amb el sexe i el departament que dona la relació. Tal com els escriu la relació, el nom i el càrrec són a `nom_oficial` i `carrec_oficial`.
- **Comprovacions:**
  - Hi ha d'haver un president, i cada departament ha de tenir un conseller, i només un.
  - Cada persona ha de tenir un nom, i només un, a les intervencions. Una persona que encara no ha intervingut al Parlament atura l'script fins que s'hi afegeixi.
- **Foto i currículum:** `foto` i `cv` surten de les fitxes del [Consell Executiu](https://govern.cat/gov/consell-executiu) a govern.cat, copiades a `fonts/perfils-govern.json`. `data_perfils` és el dia en què es van copiar. `foto` és l'enllaç a la foto oficial, sense cap còpia, i `cv` són els paràgrafs del currículum en text pla. Cada membre es troba pel càrrec i els cognoms, i ha de coincidir amb una sola fitxa, amb una sola foto principal i amb un currículum que no sigui buit. Si algú no hi és, l'script s'atura. Segons l'[avís legal](https://govern.cat/gov/avis-legal) de govern.cat, els continguts són CC0. Igualment es mostra d'on surten.

### Com es copien les fitxes de govern.cat

govern.cat no respon als scripts: la seva API, al darrere de CloudFront, torna 403 a qualsevol petició que no vingui d'un navegador, també des d'un ordinador personal. Per això les fitxes es copien a mà, i cal tornar-ho a fer quan canvia el Govern (l'script s'atura si un membre no hi és):

1. Obre <https://govern.cat/gov/consell-executiu> al navegador i, a la consola de les eines de desenvolupament, enganxa:

   ```js
   const r = await (await fetch('/gov/api/v1/consell-executiu?size=100')).json();
   const fitxes = r.content.map((f) => ({
     nom: f.consellerIdioma.nom,
     carrec: f.consellerIdioma.carrec,
     fotos: f.audiovisual.filter((a) => a.tipusImatge === 1).map((a) => a.data),
     cv: f.consellerIdioma.descripcioCV,
   }));
   const desats = {
     consultat: new Date().toISOString().slice(0, 10),
     total: r.totalElements,
     fitxes,
   };
   const enllac = document.createElement('a');
   enllac.download = 'perfils-govern.json';
   enllac.href = URL.createObjectURL(new Blob([JSON.stringify(desats, null, 2)]));
   enllac.click();
   ```

2. Mou el fitxer `perfils-govern.json` que s'ha descarregat a `fonts/` i obre una pull request que digui quan es va copiar. La tasca de dades el llegeix d'allà quan es fusiona. (La consola de govern.cat no té la funció `copy`, i per això es descarrega.)

Aquesta còpia no té resposta desada a `captures/`, i per això no es pot verificar com la resta: `font_perfils` i `data_perfils` de govern.json diuen d'on surt i quan es va copiar. Només es copien aquests quatre camps. L'API en dona d'altres, com qui va publicar cada fitxa, que no s'han de desar.

## `dades/transparencia.json`

El que la Generalitat publica de cada membre del Govern a més del càrrec i la retribució. Cada apartat porta la seva font i la data de l'última actualització del conjunt (`data_dades`).

- **Fonts**, totes a Dades obertes de Catalunya:
  - [Declaracions d'activitats públiques i privades](https://analisi.transparenciacatalunya.cat/d/vdss-2ppz) (`vdss-2ppz`), de la Secretaria d'Administració i Funció Pública.
  - [Agenda pública amb grups d'interès](https://analisi.transparenciacatalunya.cat/d/hd8k-y28e) (`hd8k-y28e`), de la Direcció General de Govern Obert.
  - [Viatges a l'estranger](https://analisi.transparenciacatalunya.cat/d/5kte-hque) (`5kte-hque`), de la Direcció General de Govern Obert.
- **Llicència:** la de les condicions d'ús de Dades obertes de Catalunya. Els conjunts no en donen cap altra («See Terms of Use»).
- **Contingut de cada persona:**
  - `nomenament`: la data de nomenament que dona la declaració d'activitats.
  - `activitats`: els apartats de la declaració que no diuen «N/A», amb la llista d'activitats. Cada apartat porta el nom del camp (`camp`) i, a `apartat`, la descripció que en fan les metadades del mateix conjunt, sense resumir-la.
  - `agenda`: quantes files amb grups d'interès té l'agenda des del nomenament (`contactes`), i les cinc últimes. La relació posa una fila per grup i no diu quines són d'una mateixa reunió, i per això es compten les files tal com les dona: una reunió amb tres grups compta tres vegades. No compten les files sense grup («-»), que la relació fa servir per dir que en un trimestre no n'hi ha hagut cap. Si un membre nomenat fa més de dos trimestres no té cap fila, ni tan sols «-», la tasca falla: vol dir que el nom o el càrrec ja no es troben, i un zero seria fals. Si encara no hi surt, la persona no té el camp `agenda`, en lloc d'un zero. La tasca també falla si l'agenda no té cap fila i el primer nomenament ja fa més de dos trimestres.
  - `agenda.darrera_entrada`: el dia de la fila més recent de la persona, també si és «-». La fitxa de cada membre del Govern diu fins on arriba la seva agenda, amb el mateix text per a tothom.
  - `viatges`: quants viatges a l'estranger hi ha des del nomenament, la suma de les despeses publicades (`despeses`, que no hi és si encara no n'hi ha cap), quants encara no en tenen (`sense_despeses`) i els cinc últims.
- **Com es troba cada persona:** pel nom oficial de la relació d'alts càrrecs, com amb els noms ben escrits. L'agenda i els viatges inclouen tots els alts càrrecs i els mandats anteriors, i per això només compten les files amb el càrrec de president o de conseller i a partir del nomenament.
- **Comprovacions:**
  - Cada membre del Govern ha de tenir una declaració d'activitats activa, i només una, amb tots els apartats.
  - Les dates i els imports han de tenir la forma esperada.
  - Les metadades de les declaracions han de tenir columnes «Activitat pública N» i «Activitat privada N», cadascuna amb descripció.
  - Cap consulta no pot omplir una pàgina sencera de resultats.
- **Despeses:** es publiquen quan s'han validat, i l'import d'un viatge pot incloure el de la comitiva.

## `parlament.json`

- **Font:** la [distribució d'escons](https://www.parlament.cat/web/composicio/distribucio-escons/index.html) del Parlament de Catalunya i la fitxa de cada persona diputada. El Parlament no té cap API amb la composició: les dades es llegeixen de les pàgines web.
- **Data:** el Parlament no publica quan va canviar la composició per última vegada. Per això `data_consulta` és el dia en què es van llegir les pàgines i hi va sortir la composició que hi ha al fitxer. Com que la tasca automàtica només desa els canvis, pot ser anterior a l'última comprovació.
- **Contingut:** la legislatura, els grups amb els escons, el color i els subgrups, i cada persona amb el càrrec, el grup, la circumscripció, la llista electoral, el partit, l'enllaç a la seva fitxa i l'enllaç a la seva foto.
- **Comprovacions:**
  - Hi ha d'haver 135 persones i 135 escons diferents.
  - Totes les còpies d'un escó al mapa han de coincidir.
  - Cada fitxa ha de donar la circumscripció.
  - Almenys una fitxa ha de donar la foto, i dues fitxes no poden donar la mateixa. Una persona que encara no té foto surt sense `foto`, i la composició s'actualitza igualment.
  - Si una fitxa dona el grup, ha de ser el mateix que diu el mapa.
  - Les fitxes han de donar una sola legislatura en curs.
- **Grups:** són els d'avui, que poden no coincidir amb els resultats de les eleccions.
- **Fotos:** `foto` és l'enllaç a la foto oficial al web del Parlament, a la mida mitjana (fins a 600 px pel costat llarg). No se'n desa cap còpia. L'[avís legal](https://www.parlament.cat/pcat/serveis-parlament/avis-legal) del Parlament en permet la reutilització si se'n cita la font, no se n'altera el sentit i no es presenten com una versió oficial ni avalada pel Parlament. Cal mostrar-les amb «Foto: Parlament de Catalunya». Les condicions també són al camp `fotos` del fitxer.
- **Posicions:** cada persona porta a `posicio` el punt on la situa el dibuix del mapa d'escons, que surt de `posicionsEscons` a [mapa-escons.js](https://www.parlament.cat/js/mapa-escons.js). La web dibuixa l'hemicicle amb aquests punts, de manera que la disposició dels grups a la sala és la del Parlament. Si un escó no hi té posició, l'script s'atura.
- **Colors:** cada grup porta el color amb què el pinta el mapa d'escons. Un color que no tingui la forma d'un color CSS atura l'script.
- **Subgrups:** el mapa mostra els membres d'un subgrup dues vegades, una amb el grup i una altra amb el subgrup. Es comptabilitzen al grup i, a més, al subgrup.

## `diputats.json`

El que el Parlament publica de cada persona diputada a la seva fitxa, a més de la composició de `parlament.json`.

- **Font:** la [fitxa de cada persona diputada](https://www.parlament.cat/web/composicio/diputats-fitxa/index.html?p_codi=2510) al web del Parlament, la mateixa que es llegeix per a `parlament.json`, i les pàgines que enllaça: les rendes, les declaracions i l'agenda. El Parlament no ho publica en cap format de dades.
- **Data:** com a `parlament.json`, `data_consulta` és el dia en què es va llegir. Cada declaració porta a `data` la que el Parlament posa al títol: la de la declaració o, a les rendes, la de publicació.
- **Contingut:** de cada persona, en l'ordre de `parlament.json`:
  - `carrecs`: els òrgans de l'apartat «Càrrecs parlamentaris», amb el càrrec dins de l'òrgan si la fitxa en diu un, l'alta i, si n'hi ha, la baixa. Les ponències, els grups de treball i les reunions de portaveus van a `relacionats`, a sota de la seva comissió. Si la persona és en una ponència sense ser a la comissió, la comissió hi surt només amb el nom.
  - `biografia`, si la persona n'ha presentat: els apartats tal com surten a la fitxa i la data de presentació o d'actualització que diu la fitxa.
  - `rendes`: el que el Parlament li va pagar l'any anterior, que publica abans d'acabar el primer trimestre. A `blocs` hi ha la pàgina sencera, en el seu ordre, amb la nota del Parlament, les taules i les observacions. A `anualitats` hi ha els conceptes de les taules de cada any amb l'import en euros. Qui ha entrat fa poc pot no tenir-ne, i llavors la pàgina té un `avis`.
  - `declaracions`: la de béns, la d'activitats i càrrecs públics i la d'interessos econòmics, com a llista de `blocs` en l'ordre de la pàgina: títols, preguntes del formulari, textos, taules (amb les columnes i les files) i avisos del Parlament.
  - `compromisos`: els dos compromisos que signa tothom (tolerància zero davant la discriminació i l'assetjament, i polítiques d'igualtat). Com que el text és el mateix per a tothom, només se'n desa l'enllaç.
  - `agenda`: els actes del mes de `data_consulta` a l'agenda de la persona, amb la mateixa forma que els de l'agenda del Parlament (`agenda.json`) i l'hora d'acabar (`fins`) quan n'hi ha. L'agenda la informa cada persona: el que no hi és pot ser que no s'hagi informat.
- **Text:** el de la font, sense etiquetes HTML. Res no es resumeix ni es reescriu: un resum podria dir d'una persona el que la declaració no diu.
- **Què no hi és:** qui ha votat què i l'assistència de cada persona, perquè el Parlament no les publica. Tampoc les iniciatives i les intervencions: el Parlament les dona en un cercador que no es pot llegir amb un script, i la fitxa del Parlament n'enllaça la cerca de cada persona.
- **Comprovacions:**
  - Cada element dels càrrecs, de la biografia i dels enllaços a les declaracions s'ha de poder llegir. Si en sobra algun, l'script s'atura.
  - Cada declaració enllaçada ha de ser d'un tipus conegut. Una de nova atura l'script fins que es decideixi com es llegeix.
  - Cada pàgina de declaració ha d'enllaçar la fitxa de la mateixa persona, i només pot tenir les etiquetes HTML que es llegeixen. Les files de cada taula han de tenir les columnes de la capçalera.
  - Cada anualitat de les rendes ha de tenir la seva taula, i cada import la forma «93.852,50 €».
  - L'agenda ha de ser del mes demanat, amb les mateixes comprovacions que l'agenda del Parlament.
- **Peticions:** cinc pàgines per persona (les rendes, les tres declaracions i l'agenda), d'una en una i amb una pausa, com les fitxes.
- **Reutilització:** la mateixa que la de l'agenda del Parlament: l'[avís legal](https://www.parlament.cat/pcat/serveis-parlament/avis-legal) en permet la reutilització si se'n cita la font, no se n'altera el sentit i no es presenta com una versió oficial ni avalada pel Parlament.

## `ajuntaments.json`

- **Fonts:** totes dues són de la Secretaria de Governs Locals i de Relacions amb l'Aran (Municat), a Dades obertes de Catalunya, amb la [llicència de dades obertes de la Generalitat](https://administraciodigital.gencat.cat/ca/dades/dades-obertes/informacio-practica/llicencies/).
  - La [composició dels plens](https://analisi.transparenciacatalunya.cat/d/nm3n-3vbj) (`nm3n-3vbj`): cada persona electa de cada ajuntament, amb el càrrec, l'àrea de govern, el partit, l'ordre al ple i la data del nomenament.
  - Les [dades generals dels ens locals](https://analisi.transparenciacatalunya.cat/d/6nei-4b44) (`6nei-4b44`): el nom del municipi, la comarca, la província, els habitants, l'any del padró, la web i qui presideix l'ajuntament.
- **Data:** `data_dades` i `data_municipis` són la data de l'última actualització de cada conjunt. La freqüència que anuncia la composició dels plens és «variable».
- **Contingut:** tots els municipis de Catalunya, per ordre alfabètic, i de cadascun l'alcalde o l'alcaldessa segons el registre d'ens locals i les persones del ple en l'ordre que dona la font (`ordre`). Només els ajuntaments: els consells comarcals, les diputacions i les entitats municipals descentralitzades queden fora pel tipus d'ens que dona la font, no per qui les forma.
- **Codi:** `codi` són les sis primeres xifres del codi de Municat, el codi del municipi de l'INE amb el dígit de control, el mateix que fa servir l'Idescat. És el que lliga les dues fonts.
- **Noms, càrrecs i partits:** tal com els escriu la font, també quan són en majúscules. Tots els municipis i totes les persones tenen els mateixos camps. Si la font no en dona un (els habitants, la web, o el nom, el càrrec, l'àrea, el partit o la data d'una persona), hi és amb `null`, igual per a tothom.
- **Alcalde o alcaldessa (`alcalde`):** el nom (`president`), el càrrec (`carrec_president`) i el partit (`partitpol`) que dona el registre d'ens locals, tal com els escriu, i la data de la seva fila (`data_actualitzacio`). El diccionari del conjunt descriu aquesta data com a «Data de l'extracció», però cada municipi en té una de diferent, i n'hi ha del 2018: és la de la fila del registre, no la del nomenament ni `data_municipis`. El registre escriu el partit amb deu caràcters com a molt («ERC / ESQU»), i es publica així.
  - La composició dels plens no sempre diu qui és l'alcalde: el 30 de novembre del 2026, 209 dels 947 plens no tenien ningú amb aquest càrrec. I quan el diu, de vegades no és el nom que dona el registre. Cap de les dues fonts no es corregeix amb l'altra, ni se'n tria una: es publiquen totes dues, cadascuna amb la seva data.
  - `coincideix_amb_ple` diu si el nom del registre és el d'alguna persona del ple amb un càrrec que comença per «Alcald» («Alcalde President», «Alcaldessa»; «Tinent d'Alcalde» no compta). És `null` si ningú del ple no té aquest càrrec. Per comparar-los es treuen les majúscules, els accents, els signes, el que va entre parèntesis i la «i» entre cognoms, i les paraules poden anar en qualsevol ordre: «RICARD TOMÀS I PUIG (Ind.)» i «Ricard Tomàs Puig» coincideixen. Qualsevol altra diferència, també una lletra («Joan» i «Juan»), compta com un nom diferent, i la web mostra tots dos.
- **Seients sense persona (`sense_persona`):** totes dues fonts posen de vegades al camp del nom l'estat del seient i no una persona: «PENDENT», «VACANT», «Pendent d'acreditacio Junta Electoral Central», «pendent presa possessió». Un nom que, sense majúscules ni accents, comença per la paraula «pendent» o «vacant» es publica tal com és, amb `sense_persona` a `true`. Tots els altres, a `false`.
- **Comprovacions:**
  - Cada municipi del registre ha de tenir ple, i cada ple ha de ser d'un municipi del registre.
  - Un municipi només pot sortir una vegada al registre, i un codi no pot correspondre a dos ajuntaments.
  - Cada codi ha de tenir deu xifres, i els habitants, l'any i l'ordre han de ser nombres. Un municipi no pot tenir els habitants sense l'any del padró, ni al revés.
  - Cada municipi ha de tenir nom, comarca i província, i dues persones del mateix ple no poden tenir el mateix ordre.
- **Si falla:** es mantenen les dades anteriors del grup `municipis` i s'obre una issue. El Govern, el Parlament i les altres fonts s'actualitzen igual.

## `municipis.json`

- **Font:** [El municipi en xifres](https://www.idescat.cat/emex/) de l'Idescat, per la seva [API EMEX](https://www.idescat.cat/dev/api/emex/). Les [condicions d'ús](https://www.idescat.cat/dev/api/#cdu) en permeten la reutilització si se'n cita la font i no s'alteren les dades.
- **Contingut:** de cada municipi, els mateixos indicadors: la població, la població de nacionalitat estrangera, la nascuda a l'estranger, la que sap parlar català, l'atur registrat, la base imposable de l'IRPF per declarant, l'índex socioeconòmic territorial i la participació a les últimes eleccions municipals i al Parlament. De les taules de població també hi ha el total, perquè se'n pugui calcular el percentatge.
- **Per què aquests:** són els que l'Idescat dona per a tots els municipis sobre els temes que es van demanar per a la fitxa de cada municipi: la població i el seu origen, la llengua, la feina, la renda i la participació electoral. Tots els municipis tenen els mateixos, i a la llista d'`INDICADORS` de [src/municipis.ts](../src/municipis.ts) no hi ha cap tria per municipi. La renda familiar disponible no hi és perquè l'Idescat només la dona per als municipis de més de 1.000 habitants.
- **Forma:** cada indicador ha de dir l'any (quatre xifres, o amb «(p)» al darrere si l'Idescat diu que la dada és provisional, com «2024 (p)»), la taula i la data d'actualització. Si l'API els torna en un altre ordre, es desen en el d'`INDICADORS`.
- **Data:** cada indicador té el seu any (`any`) i la data en què l'Idescat el va actualitzar (`actualitzat`), els mateixos per a tots els municipis. El coneixement del català per municipi és del cens del 2011, l'últim que el dona per a tots.
- **Valors:** tal com els dona l'Idescat. Un valor que l'Idescat no dona per a un municipi és `null`, no un zero.
- **Comprovacions:**
  - Totes les crides han de tornar els mateixos municipis, en el mateix ordre, només municipis i cap de repetit.
  - Han de ser els mateixos municipis que els de Municat (`ajuntaments.json`), pel mateix codi.
  - Cada indicador ha de tenir un valor per municipi, i cada valor ha de ser un nombre o «_» (no hi és).
- **Si falla:** es mantenen les dades anteriors del seu grup i s'obre una issue. Les altres fonts s'actualitzen igual.

## `eleccions-municipals.json`

- **Font:** [Eleccions municipals. Vots](https://analisi.transparenciacatalunya.cat/d/vq27-2ky2) (`vq27-2ky2`), de la Secretaria de Governs Locals, a Dades obertes de Catalunya, amb la [llicència de dades obertes de la Generalitat](https://administraciodigital.gencat.cat/ca/dades/dades-obertes/informacio-practica/llicencies/).
- **Elecció:** les últimes municipals que té el conjunt (`any`). Es busca l'any més alt cada vegada, i quan la font hi afegeixi unes eleccions noves el fitxer passarà a ser el d'aquestes. El conjunt no diu si unes eleccions són generals o parcials: si algun dia hi surten unes de parcials amb un any nou, faltaran municipis, la comprovació fallarà i caldrà decidir com tractar-les.
- **Contingut:** de cada municipi, totes les candidatures que la font dona, amb les sigles, els vots, el percentatge (el que calcula la font) i els regidors. Totes tenen els mateixos camps.
- **Ordre:** de més a menys vots, i, amb els mateixos vots, per les sigles en ordre alfabètic. És la mateixa regla per a totes les candidatures.
- **Valors:** tal com els dona la font. L'única conversió és el percentatge: la font el dona en centèsimes («2268») i es publica com a percentatge (22,68). Les sigles són les de la font, que pot escriure el mateix partit de maneres diferents en municipis o anys diferents: no s'unifiquen.
- **Què no hi és:** les eleccions al Parlament per municipi. Aquest conjunt només té les municipals.
- **Comprovacions:**
  - Han de ser els mateixos municipis que els de Municat (`ajuntaments.json`), pel mateix codi.
  - Cada fila ha de tenir el codi, el municipi, les sigles, els vots, el percentatge i els regidors, i els tres últims han de ser nombres.
  - Un codi només pot correspondre a un municipi, i una candidatura només pot sortir una vegada a cada municipi.
  - Les files de l'elecció han de cabre en una sola consulta.
- **Si falla:** es mantenen les dades anteriors del seu grup i s'obre una issue. Les altres fonts s'actualitzen igual.

## `mapa-municipis.json`

- **Font:** els límits dels municipis de les [divisions administratives](https://geoserveis.icgc.cat/servei/catalunya/divisions-administratives/wfs?service=WFS&request=GetCapabilities) de l'Institut Cartogràfic i Geològic de Catalunya (ICGC), pel seu servei WFS. Les [condicions d'ús](http://www.icgc.cat/condicions) de l'ICGC en permeten la reutilització si se'n cita la font i la data de l'última actualització.
- **Per què l'ICGC:** és l'organisme que fa la cartografia oficial de Catalunya. Cap de les altres fonts de la taula de NEUTRALITAT.md no publica els límits dels municipis.
- **Capa:** `divisions_administratives_municipis_1000000`, la més simplificada, a escala 1:1.000.000. N'hi ha prou per a un mapa de tot Catalunya, però no serveix per saber per on passa exactament un límit.
- **Contingut:** de cada municipi, el codi, el nom i la geometria, en graus (EPSG:4326), tal com els dona el servei. El fitxer no simplifica ni arrodoneix res: si la web en dibuixa menys punts, és cosa de la web.
- **Data:** el servei no diu quan es van actualitzar els límits. `data_consulta` és el dia en què es van llegir, i és la data que es cita amb la font, perquè no n'hi ha cap altra.
- **Comprovacions:**
  - Han de ser els mateixos municipis que els de Municat (`ajuntaments.json`), pel mateix codi, i cap no pot sortir dues vegades.
  - Cada municipi ha de tenir codi de sis xifres, nom i un polígon o multipolígon d'anells tancats, amb coordenades dins de Catalunya. Si arriben en metres en lloc de graus, la consulta ha canviat i s'atura.
- **Si falla:** es mantenen les dades anteriors del seu grup i s'obre una issue. Les altres fonts s'actualitzen igual.

## `agenda.json`

Els actes públics del Govern i del Parlament del mes passat, l'actual i el següent. La web els mostra a [/agenda](https://finestraoberta.cat/agenda).

### `govern`

- **Font:** el conjunt [Actes del Govern](https://analisi.transparenciacatalunya.cat/d/wf87-e34n) (`wf87-e34n`), que publica la Direcció General de Comunicació a Dades obertes de Catalunya. Es demana amb una sola consulta, ordenada per data, hora i identificador perquè es pugui reproduir.
- **Data:** `data_dades` és la data de l'última actualització del conjunt.
- **Qui hi surt:** només els actes que el conjunt atribueix a `President`, `Consellers` o `Portaveu del Govern`, és a dir, al Consell Executiu. Les altres autoritats del conjunt (secretaris, directors i delegats) no hi surten. El criteri és a `autoritats`.
- **Només actes fets:** el conjunt publica els actes quan ja han passat. Els que encara no s'han fet no hi són, i la web ho diu.
- **Text:** el títol, la descripció, l'adreça, el municipi, l'autoritat i el departament són els de la font, amb les entitats HTML (`&nbsp;`, `&quot;`…) convertides en caràcters i els espais i salts de línia seguits convertits en un sol espai.
- **Comprovacions:**
  - El conjunt repeteix algunes files idèntiques: se'n deixa una. Si dues files amb el mateix `id` no són idèntiques, l'script s'atura.
  - Cada acte ha de tenir la data i l'hora en el format del conjunt.
  - Els actes han de cabre en una pàgina de 5.000 files.

### `parlament`

- **Font:** l'[agenda parlamentària](https://www.parlament.cat/web/actualitat/agenda/index.html) del web del Parlament, mes a mes. El Parlament no la publica en cap format de dades.
- **Data:** com a `parlament.json`, `data_consulta` és el dia en què es va llegir.
- **Categoria:** el web no la diu a cada acte, però la deixa filtrar. Per a cada mes es llegeix l'agenda sencera i després la de cada categoria del desplegable (sessions dels òrgans, actes institucionals, conferències de premsa i reunions de treball), i cada acte ha de sortir en una sola categoria.
- **Contingut:** la data, l'hora, el títol, els paràgrafs de l'acte tal com surten al web (`detalls`: el tipus de sessió, la sala, si s'emet en directe), els enllaços de l'acte (l'ordre del dia, el vídeo, el programa), el dia en què es va publicar i, si s'ha desconvocat, quan. La icona de càmera del costat de l'hora no es desa: enllaça la portada del Canal Parlament, no el vídeo de l'acte.
- **Ordre:** el del web. Els actes sense hora van just després de l'acte que els precedeix al web.
- **Sense hora:** alguns actes no en tenen perquè comencen en acabar-ne un altre, i el web ho diu a `detalls`.
- **Comprovacions:**
  - Cada pàgina ha de ser del mes demanat, i el dia de la setmana de cada data ha de coincidir.
  - Totes les files d'actes s'han de poder llegir: si en sobra alguna, l'script s'atura.
  - L'hora ha de ser `HH:MMh` o estar buida.
  - Tots els enllaços i paràgrafs de cada acte s'han de poder llegir.
  - Cada acte de l'agenda sencera ha de sortir en una categoria, i només en una.
- **Si una font falla:** l'agenda es genera amb la resta de dades, i si no es pot llegir, tampoc s'actualitzen el Govern ni el Parlament aquell dia. Així totes les dades d'un dia surten d'una mateixa execució i es poden comprovar juntes.
- **Cada dia:** a diferència de la composició, `agenda.json` es desa encara que l'únic canvi sigui `data_consulta`, perquè la web en treu quins actes ja han passat.
- **Reutilització:** la mateixa que la de les fotos: l'[avís legal](https://www.parlament.cat/pcat/serveis-parlament/avis-legal) del Parlament en permet la reutilització si se'n cita la font, no se n'altera el sentit i no es presenta com una versió oficial ni avalada pel Parlament.

## `activitat.json`

Què ha decidit el Parlament: el resultat de cada punt de les sessions del Ple de la legislatura en curs, i les lleis i els decrets llei publicats al DOGC des que va començar.

- **Fonts:**
  - Les [sessions tingudes del Ple](https://www.parlament.cat/web/activitat-parlamentaria/sessions-organs/sessions-tingudes/index.html?p_legislatura=15&p_codi=46) i la pàgina d'acords de cada sessió, al web del Parlament de Catalunya. Com la composició, es llegeixen de les pàgines web, amb les condicions de l'[avís legal](https://www.parlament.cat/pcat/serveis-parlament/avis-legal) del Parlament.
  - La [normativa del DOGC](https://analisi.transparenciacatalunya.cat/d/n6hn-rmy7) (`n6hn-rmy7`), de l'Entitat Autònoma del Diari Oficial i de Publicacions (EADOP), a Dades obertes de Catalunya, amb la [llicència de dades obertes de la Generalitat](https://administraciodigital.gencat.cat/ca/dades/dades-obertes/informacio-practica/llicencies/).
- **Legislatura:** és la primera de la llista de legislatures del Parlament. Quan en comenci una de nova, el fitxer passarà a ser el de la nova.
- **Sessions:** totes les del Ple, de la més nova a la més antiga, amb el número, el caràcter (ordinària, específica…), el dia, l'hora i l'enllaç a la pàgina d'acords. La llista del Parlament repeteix algunes sessions en dues files idèntiques: es desen una vegada.
- **Punts:** de cada sessió, tots els punts de l'ordre del dia, en l'ordre de la font, amb el títol, el número d'expedient i l'enllaç a la tramitació. `acord` és el text de l'acord tal com l'escriu el Parlament («S'aprova la Moció.», «Es rebutja.», «Se substancia.»…), i és buit si el Parlament no n'hi posa cap.
- **Resultat:** `resultat` és `aprovat`, `convalidat`, `derogat` (un decret llei que el Ple no convalida) o `rebutjat` quan l'acord comença per un dels textos de `RESULTATS` a [src/activitat.ts](../src/activitat.ts), i `null` en tots els altres casos. Hi ha una excepció: quan el Ple convalida un decret llei i n'acorda la tramitació com a projecte de llei, el Parlament posa el mateix acord al punt del decret llei (expedient 203) i al del projecte de llei que en neix (200), amb el mateix títol. És una sola convalidació, i `convalidat` només queda al punt del decret llei; el del projecte de llei, amb el mateix `acord`, té `null` (`unaConvalidacio`). La regla és la mateixa per a totes les iniciatives, les presenti qui les presenti. Un acord sobre una esmena a la totalitat («S'aprova l'esmena a la totalitat…») parla de l'esmena i no de la iniciativa, i queda sense resultat. El text original és sempre a `acord`. La taula es va comprovar el 22 de novembre de 2026 amb el text sencer de tots els acords de les 56 sessions del Ple de la legislatura: cap altra fórmula diu que s'aprova o es rebutja la iniciativa del punt. Els que queden sense resultat diuen, per exemple, que el punt «Se substancia», que s'ajorna o que es retira, o només nomenen la comissió que l'ha de tramitar. També en queden sense els que decideixen sobre la tramitació i no sobre la iniciativa («El Ple acorda de rebutjar la sol·licitud que el decret llei es tramiti com a projecte de llei»), perquè la convalidació del decret llei és un altre punt de la mateixa sessió, i la investidura, que no és cap iniciativa.
- **Normes:** les que el DOGC classifica amb el rang `Llei` o `Decret llei` i que es van publicar des del dia de la sessió constitutiva, de la més nova a la més antiga. De cadascuna: el títol, el rang, la data, la data i el número del DOGC, la vigència i l'enllaç ELI al Portal Jurídic. `data_dades` és l'última actualització del conjunt.
- **Vots i assistència:** no n'hi ha. El Parlament no publica qui ha votat què ni l'assistència de cada persona diputada, i el recompte de cada votació només surt al Diari de Sessions, en PDF. No s'endevinen a partir de res més, com la posició de cada grup.
- **Resums:** els resums de cada sessió fets amb IA són a `resums.json`, un fitxer a part lligat a cada sessió pel número, perquè `activitat.json` continuï dient només el que diu la font. Vegeu [resums.md](resums.md).
- **Comprovacions:**
  - La legislatura en curs ha de ser el primer element de la llista de legislatures.
  - Cada fila de la llista de sessions i cada punt d'una pàgina d'acords s'ha de poder llegir. Si la forma de la pàgina canvia, l'script s'atura.
  - Dues files de la llista amb el mateix número de sessió han de ser idèntiques.
  - Els punts d'una sessió, sumant totes les pàgines, han d'anar d'1 fins a l'últim sense salts.
  - Cada pàgina d'acords ha de tenir almenys un punt, i se n'han de llegir tots els que numera.
  - Cada norma ha de tenir el títol, el rang, les dates, el número del DOGC, la vigència i l'enllaç.
  - Les normes han de cabre en una sola consulta.
- **Si falla:** es mantenen les dades anteriors d'`activitat.json` i s'obre una issue. Les altres fonts s'actualitzen igual.

## `iniciatives.json`

Les iniciatives legislatives de la legislatura en curs: les que poden acabar en una llei del Parlament.

- **Font:** dues del Parlament de Catalunya, amb les condicions del seu [avís legal](https://www.parlament.cat/pcat/serveis-parlament/avis-legal):
  - les llistes d'[iniciatives legislatives](https://www.parlament.cat/web/activitat-parlamentaria/iniciatives-legislatives/index.html) del web: els projectes de llei, les proposicions de llei i les iniciatives legislatives populars (ILP);
  - l'API del cercador d'expedients (SIAP), `https://www.parlament.cat/api/siapcerca/v1/expedient?num_expedient=…`, que torna un expedient en JSON;
  - per a les ILP, els tràmits de l'expedient en CSV (l'exportació de l'informe «Llistat de tràmits» de la pàgina de l'expedient, `urlTramits` a [src/iniciatives.ts](../src/iniciatives.ts)) i el PDF del Butlletí Oficial del Parlament de Catalunya (BOPC) on es publica el text de la proposició.
- **Per què aquestes fonts:** `activitat.json` només diu què es va acordar al Ple, i no qui presenta cada iniciativa ni les que encara no hi han arribat. L'API no fa cerques: només respon per número d'expedient (un altre paràmetre torna un error 400). Les llistes del web no diuen qui presenta cada iniciativa i no porten les que ja són llei, però diuen fins a quin número arriba la legislatura i el motiu de cada cloenda. El conjunt `4zau-4u5s` de Dades obertes s'atura a la legislatura 13.
- **Com es llegeix:**
  1. La legislatura és la de la primera iniciativa de la llista de projectes de llei.
  2. Les tres llistes, pàgina a pàgina, fins a la primera pàgina que en porta d'una altra legislatura. Les llistes van de la legislatura més nova a la més antiga.
  3. L'API, expedient per expedient, de les tipologies 200 (projectes de llei) i 202 (proposicions de llei, també les ILP), de l'1 fins a l'últim número de les llistes i cinc números seguits sense expedient més. L'última iniciativa d'una tipologia pot ser llei i no sortir a cap llista. El 1/12/2026 van ser 6 pàgines i 140 consultes a l'API.
- **Contingut:** `legislatura` i `iniciatives`, de la presentada més tard a la més antiga (i per número, si són del mateix dia). De cada una:
  - `expedient`, `titol` (`titol_tramitacio`), `url` a l'expedient del SIAP i `comissio` (`entitat_com_tramitadora`, `null` si encara no en té).
  - `tipus`: `projecte` (tipologia 200, la presenta el Govern), `ilp` (tipologia 202 amb el procediment `I`) o `proposicio` (la resta de la 202).
  - `presentada`: el dia de `data_obertura`, a l'hora de Catalunya. El SIAP la dona en UTC.
  - `temes`: el camp `descriptors` partit per les barres. Són els temes que el Parlament assigna a l'expedient; molts no en tenen, i aleshores la llista és buida.
  - `proponents`: el camp `proponents_breu` partit per les comes, tal com l'escriu la font. Els diputats i diputades de vegades hi porten la sigla del seu grup, i de vegades no. `grups`: els que comencen per «Grup Parlamentari». Una proposició que signen diversos grups surt a cadascun. Les ILP no porten proponents: són les persones de la comissió promotora, que no tenen cap càrrec públic.
  - `estat`: `llei` si `codi_tipologia_finalitzacio` és `LLEI`, `tancada` si té `data_cloenda` i no és llei, i `en tràmit` si no en té. `data_cloenda` és aquest dia.
  - `cloenda`: el motiu que escriu la llista del web («Retirada», «Rebuig», «Decaïment», «Caducitat», «Disconformitat del Govern»), o `null` si no n'hi ha cap. El SIAP en dona un codi sense la descripció.
  - `llei`: el títol (`titol_definitiu`) i el dia (`data_promulgacio_llei`) de la llei, si n'és.
  - `text_oficial`: només a les ILP; a les altres iniciatives és `null`. L'`url` del PDF del BOPC que enllaça el tràmit «Publicació obertura tram. iniciativa legislativa popular», la `pagina` que diu l'enllaç i el `sha256` del PDF, o `null` si l'expedient encara no té aquest tràmit. El PDF és el butlletí sencer; la pàgina de l'enllaç de vegades és la de l'acord de la Mesa o del Govern, i el text de la proposició comença una o dues pàgines després. El CSV arriba en Windows-1252, encara que el servidor digui UTF-8, i l'identificador de l'informe és intern de la pàgina: si el Parlament la refà, la lectura fallarà. Els resums de les ILP fets amb IA són a `resums.json` (vegeu [resums.md](resums.md)).
- **Comprovacions:**
  - Cada pàgina de les llistes ha de dir quantes pàgines té, i s'han de poder llegir totes les iniciatives que hi surten. Les de la legislatura han d'anar abans que les de les altres.
  - Cada expedient de l'API ha de portar el número demanat, la tipologia, el procediment, el títol, `data_obertura`, `proponents_breu` i la situació, i els dies han de ser moments en UTC.
  - Només la situació `TR` pot no tenir dia de cloenda. Una iniciativa en tràmit no pot tenir motiu de cloenda, i una llei n'ha de tenir el títol.
  - Una iniciativa tancada que no és llei ha de sortir a les llistes, i totes les de les llistes han de ser a l'API. Les de la llista d'ILP han de tenir el procediment `I`.
  - Els tràmits d'una ILP han de tenir les columnes de sempre i com a màxim una publicació del text, i aquesta ha d'enllaçar un PDF del BOPC.
- **Quan canvia:** quan el Parlament registra una iniciativa o en canvia l'estat.
- **Si falla:** es mantenen les dades anteriors d'`iniciatives.json` i s'obre una issue. Les altres fonts s'actualitzen igual.

## `ajuts.json`

- **Font:** les [convocatòries del RAISC](https://analisi.transparenciacatalunya.cat/d/khxn-nv6a) (`khxn-nv6a`), el Registre de subvencions i ajuts de Catalunya, del Departament d'Economia i Finances, a Dades obertes de Catalunya, amb la [llicència de dades obertes de la Generalitat](https://administraciodigital.gencat.cat/ca/dades/dades-obertes/informacio-practica/llicencies/). Recull les convocatòries de totes les administracions de Catalunya, no només de la Generalitat.
- **Data:** `data_dades` és la data de l'última actualització del conjunt, que s'actualitza cada dia. `data_consulta` és el dia de la consulta, del qual depèn quines convocatòries són obertes: si el RAISC deixa de respondre i se'n mantenen les dades anteriors, aquesta data diu de quin dia són.
- **Contingut:** les convocatòries que el dia de la consulta, a l'hora de Catalunya, encara no han acabat el termini de presentació de sol·licituds (`fi` és avui o més endavant). Hi són també les que encara no l'han obert (`inici` és més endavant). Van ordenades pel final del termini i, després, pel codi RAISC.
- **Les que queden fora:** les que la font dona sense final de termini, o amb un final que no és una data (el conjunt en té, per exemple, amb «-»), perquè no es pot dir si són obertes. `finals_no_llegibles` diu quins valors tenen i quantes convocatòries n'hi ha de cadascun, perquè es vegi què s'ha deixat fora.
- **Dates:** el RAISC les escriu com a text, «19/10/2026». `inici` i `fi` són les mateixes dates en la forma `2026-10-19`; les originals són a `inici_font` i `fi_font`. Si l'inici no és una data, `inici` és `null` i el valor de la font és a `inici_font`.
- **Camps:** el títol en català, l'organisme i l'administració que convoca, el tipus de convocatòria i d'ajut, la finalitat, a qui va adreçada, l'import total, la seu electrònica on es demana i l'enllaç a les bases. Tal com els escriu la font. Totes les convocatòries tenen els mateixos camps, i el que la font no dona és `null`.
- **Com es llegeix:** el final del termini és text i SoQL no el pot comparar amb una data. Per això primer es demanen tots els finals de termini diferents del conjunt (són pocs) i després les convocatòries que en tenen un de vigent, de cent en cent dates perquè l'adreça de la consulta no sigui massa llarga.
- **Comprovacions:**
  - Hi ha d'haver almenys un final de termini d'avui o més endavant. El RAISC sempre té convocatòries obertes: si no en surt cap, la font ha canviat la forma de les dates, i una llista buida diria que no se'n pot demanar cap.
  - Cada convocatòria ha de tenir codi RAISC, i un codi només pot sortir una vegada. L'import ha de ser un nombre.
- **Cada dia canvia:** com que les convocatòries tanquen i n'obren de noves, `ajuts.json` canvia gairebé cada dia, i la branca `dades` té una actualització signada gairebé cada dia.
- **Si falla:** com les altres fonts, se'n mantenen les dades anteriors. Si en canvia la forma, a més, s'obre una issue.

## `concessions.json`

- **Font:** les [concessions del RAISC](https://analisi.transparenciacatalunya.cat/d/s9xt-n979) (`s9xt-n979`), el Registre de subvencions i ajuts de Catalunya, del Departament d'Economia i Finances, a Dades obertes de Catalunya, amb la [llicència de dades obertes de la Generalitat](https://administraciodigital.gencat.cat/ca/dades/dades-obertes/informacio-practica/llicencies/). Recull les subvencions, els préstecs i els ajuts que concedeixen totes les administracions de Catalunya.
- **Data:** `data_consulta` és el dia de la consulta, que és fins on arriben les concessions. `data_dades` és l'última actualització que declara el conjunt; la font hi té concessions de dies posteriors, i per això no serveix de límit.
- **Contingut:** les concessions des de l'1 de gener fins al dia de la consulta, comptades i sumades per administració, organisme convocant i beneficiari. Cap concessió no es publica una per una.
- **Beneficiaris:** la raó social tal com l'escriu la font, sense el NIF. La font no publica les persones físiques que no fan activitat econòmica, que surten totes juntes com a «Benef. no publicable». Les que sí que en fan (autònoms) hi surten amb el nom, com a la font.
- **Com es llegeix:** l'any té milions de concessions i una sola consulta agrupada passa del temps límit de la font. Es demana mes a mes, la font suma cada mes i el codi suma els mesos, en cèntims perquè no quedin restes de coma flotant.
- **Comprovacions:**
  - Cada grup ha de tenir tantes concessions amb import com concessions: si no, la suma i el recompte serien de concessions diferents.
  - Un grup repetit entre pàgines atura la tasca, perquè voldria dir que en falta un altre.
  - Els imports han de tenir dos decimals com a molt.
  - A partir del 15 de gener ha d'haver-hi alguna concessió de l'any.
  - Les concessions amb una data posterior a la consulta, o sense data, es compten a `concessions_posteriors` i `concessions_sense_data`, perquè no desapareguin sense dir-ho.
- **Si falla:** si no respon se'n mantenen les dades anteriors, i si en canvia la forma la tasca s'atura.

## `subvencions-estat.json`

- **Font:** les concessions de la [Base de Dades Nacional de Subvencions](https://www.infosubvenciones.es/bdnstrans/GE/es/concesiones) (BDNS), de la Intervenció General de l'Administració de l'Estat, amb les condicions del seu [avís legal](https://www.infosubvenciones.es/bdnstrans/GE/es/avisolegal). Per què aquesta font i què se'n llegeix és a [subvencions-estat.md](subvencions-estat.md).
- **Data:** `data_consulta` és el dia de la consulta, que és fins on arriben les concessions, i `any`, l'any de les concessions.
- **Contingut:** les concessions de l'Administració General de l'Estat a Catalunya des de l'1 de gener fins al dia de la consulta, comptades i sumades en total, per ministeri, per organisme, per convocatòria i per entitat beneficiària. Cap concessió no es publica una per una. `import` és l'import concedit i `ajuda_equivalent`, el valor de l'ajut que en calcula la font, que és diferent en els préstecs i els avals.
- **Beneficiaris:** de les entitats es publica el nom tal com l'escriu la font, sense el NIF. Els beneficiaris que no tenen un NIF de persona jurídica es compten a `persones_fisiques`, sense el nom.
- **Còpies:** la còpia de cada resposta està netejada (`"netejada": true`): només porta els camps que es fan servir, i sense el nom de les persones físiques. Vegeu [subvencions-estat.md](subvencions-estat.md#la-còpia-de-cada-resposta).
- **Com es llegeix:** mes a mes, en pàgines de 5.000 concessions, i el codi en fa les sumes en cèntims perquè no quedin restes de coma flotant.
- **Comprovacions:**
  - Cada mes ha de tornar tantes concessions com diu `totalElements`, i una pàgina que no és l'última ha de ser plena.
  - Una concessió que surt dues vegades, o que no és de l'Estat, atura la font.
  - Cada concessió ha de tenir data, beneficiari, convocatòria, ministeri i organisme, i un import i un ajut equivalent que siguin nombres.
  - A partir de l'1 de febrer ha d'haver-hi alguna concessió de l'any.
- **Si falla:** com les altres fonts, se'n mantenen les dades anteriors.

## `pressupost.json`

- **Fonts:** l'execució mensual del pressupost de la Generalitat de Catalunya, del Departament d'Economia i Finances, a Dades obertes de Catalunya, amb la [llicència de dades obertes de la Generalitat](https://administraciodigital.gencat.cat/ca/dades/dades-obertes/informacio-practica/llicencies/):
  - [Despeses](https://analisi.transparenciacatalunya.cat/d/ajns-4mi7) (`ajns-4mi7`).
  - [Ingressos](https://analisi.transparenciacatalunya.cat/d/42am-vra2) (`42am-vra2`).
- **Període:** l'últim mes publicat de cada conjunt (`exercici` i `mes`, tal com els escriu la font, per exemple «10 Octubre»). Segons la font, els imports són els acumulats des de l'1 de gener fins a l'últim dia d'aquell mes. Els dos conjunts poden anar per mesos diferents. Només hi surten les entitats que tenen files en aquell mes: a l'octubre del 2026 n'eren 82, i d'un mes a l'altre en varien una o dues.
- **Despeses:** per entitat i secció, el crèdit inicial, el pressupost definitiu, les obligacions reconegudes (el que ja s'ha de pagar) i les obligacions pagades.
- **Ingressos:** per entitat i capítol, la previsió inicial, la previsió final, els drets reconeguts nets i la recaptació neta.
- **Sumes:** les fa l'API de la font, amb `sum()` sobre totes les files de cada grup. El codi no suma res.
- **Sense total:** el fitxer no té cap total de totes les entitats. Les transferències d'una entitat a una altra hi comptarien dues vegades, a la que dona i a la que rep.
- **Ordre i noms:** el dels codis de la font. Primer el codi de l'entitat i després l'ordre de protocol de la secció o el número del capítol, tots dos com a nombres. Les seccions sense ordre de protocol van al final de la seva entitat, i quan l'ordre coincideix o falta, s'ordenen pel codi de la secció. Els noms són tal com els escriu la font, també quan són abreujats («Territori, Habitatge i Transició Ecol.»).
- **Comprovacions:**
  - El període ha de tenir un any de quatre xifres i un mes de la forma «10 Octubre».
  - Cada import, cada ordre de protocol i cada codi de capítol ha de ser un nombre, i cada fila ha de tenir el codi i el nom de l'entitat, i el codi i el nom de la secció o el codi del capítol. L'ordre de protocol i el nom del capítol poden faltar, i llavors són `null`: a l'octubre del 2026, 49 entitats no donaven l'ordre de cap secció.
  - Una entitat i una secció, o una entitat i un capítol, només poden sortir una vegada.
  - Cada consulta ha de tornar alguna fila i cabre en una pàgina.
- **Si falla:** es mantenen les dades anteriors del seu grup i s'obre una issue. Les altres fonts s'actualitzen igual.

## `pressupost-municipal.json`

- **Font:** la [liquidació del pressupost](https://analisi.transparenciacatalunya.cat/d/8squ-bk4r) (`8squ-bk4r`) que els ens locals presenten al Consorci Administració Oberta de Catalunya (AOC), a Dades obertes de Catalunya, amb la [llicència de dades obertes de la Generalitat](https://administraciodigital.gencat.cat/ca/dades/dades-obertes/informacio-practica/llicencies/).
- **Què hi ha:** de cada ajuntament (les files amb un `nom_complert` que comença per «Ajuntament »), les despeses per política de despesa: la classificació per programes (`tipus_classif = 'F'`) al nivell 2, com «Educació» o «Seguretat i mobilitat ciutadana». De cada política, els crèdits definitius (el que tenia per gastar a final d'any, amb els canvis fets durant l'any), les obligacions reconegudes (el que va gastar) i els pagaments. Els consells comarcals, les diputacions, les mancomunitats i les entitats municipals descentralitzades també són a la font, però no hi surten.
- **Exercici:** els dos últims exercicis amb liquidacions d'ajuntaments, i de cada ajuntament, l'últim que ha presentat (`exercici`). Cada ajuntament presenta la liquidació quan l'aprova, i durant mesos l'últim exercici no els té tots: el desembre del 2026, el 2025 en tenia 903 de 947 i el 2024, tots. Un ajuntament que no ha presentat cap dels dos no hi surt.
- **Codi:** la font escriu el codi INE10 de l'ens com a nombre, sense el zero de davant (`801930008` per a Barcelona). Es completa a 10 xifres i se'n treuen les 6 primeres, el codi del municipi amb el dígit de control, el mateix que a `ajuntaments.json`.
- **Ordre i noms:** per codi de municipi i per codi de política. Els noms són tal com els escriu la font. El codi no suma res: cada xifra és una fila de la font.
- **Comprovacions:**
  - Els dos exercicis han de ser anys de quatre xifres, i cada codi de política, de dues xifres.
  - Cada import ha de ser un nombre, i cada fila ha de tenir el codi i el nom de l'ens, l'exercici, la política i el seu nom.
  - Un ajuntament només pot tenir cada política una vegada per exercici, i dos ajuntaments no poden tenir el mateix codi de municipi.
  - La consulta ha de tornar alguna fila i cabre en una pàgina.
- **Si falla:** es mantenen les dades anteriors del seu grup i s'obre una issue. Les altres fonts s'actualitzen igual.

## `contractes.json`

- **Font:** les [inscripcions al Registre públic de contractes](https://analisi.transparenciacatalunya.cat/d/hb6v-jcbf) (`hb6v-jcbf`), del Departament d'Economia i Finances, a Dades obertes de Catalunya, amb la [llicència de dades obertes de la Generalitat](https://administraciodigital.gencat.cat/ca/dades/dades-obertes/informacio-practica/llicencies/). Hi ha els contractes de la Generalitat i el seu sector públic, dels ens locals i de les universitats.
- **Període:** les adjudicacions des de l'1 de gener fins al dia de l'última actualització de la font a Catalunya (`data_dades`), i no fins al dia de la consulta. Així el fitxer només canvia quan canvia la font, i els primers dies de gener encara és el de l'any anterior.
- **Contingut:** per àmbit, departament o ens (`agrupacio_organisme`) i procediment d'adjudicació, quantes inscripcions d'adjudicació hi ha i per quin import. Cada inscripció és un contracte o un lot d'un contracte. No es publica cap contracte un per un; a qui s'adjudica és a `adjudicataris.json`.
- **Què es compta:** només les inscripcions d'adjudicació i les de contractes menors.
  - Les liquidacions repeteixen el contracte. El 23/11/2026 se'n van comparar tres de l'any amb les inscripcions del mateix expedient, organisme i lot, i cadascuna tenia una inscripció de menor amb el mateix import i la mateixa data.
  - Les pròrrogues i les modificacions porten l'import de la pròrroga o de la modificació, no el del contracte.
- **Imports:** els d'adjudicació, en euros, tal com els dona la font. La font no diu si porten IVA. El 23/11/2026, totes les inscripcions d'adjudicació i de menors de l'any tenien import, cap no era sense data d'adjudicació i cap data no tenia hora.
- **Sumes:** les fa l'API de la font, amb `count(*)` i `sum()`. El codi no suma res. Es demana una consulta per àmbit, perquè una de sola per a tot l'any passa del temps límit; cada grup surt sencer d'una sola fila de la font. Si els grups d'un àmbit passen d'una pàgina de 50.000, es demanen més pàgines, ordenades per tota la clau del grup perquè no es trepitgin.
- **Dates posteriors:** la font té inscripcions amb una data d'adjudicació posterior a la de les dades (més de 2.000 el novembre del 2026, algunes del 2029). No hi són, i es compten a `adjudicacions_posteriors`. Les que no tenen data es compten a `adjudicacions_sense_data`.
- **Ordre i noms:** per àmbit, codi de l'organisme (com a text), nom i procediment. Els noms són tal com els escriu la font. Si un organisme canvia de nom o d'àmbit durant l'any, surt en una fila per a cada nom. Les adjudicacions sense procediment tenen `procediment` a `null` i van al final del seu organisme.
- **Comprovacions:**
  - Cap grup no pot sortir dues vegades: voldria dir que les pàgines es trepitgen.
  - Cada fila ha de tenir l'àmbit, el codi i el nom de l'organisme, un recompte que sigui un nombre i un import, i totes les inscripcions del grup han de tenir import: `sum()` se salta les que no en tenen.
  - A partir del 15 de gener, hi ha d'haver inscripcions d'adjudicació i de menors de l'any. Si la font canviés com escriu una situació, la consulta no en trobaria cap i el fitxer en donaria només una part.
  - Cada inscripció de l'any, també les liquidacions, ha de tenir la situació.
- **Si falla:** es mantenen les dades anteriors del seu grup i s'obre una issue. Les altres fonts s'actualitzen igual.

## `adjudicataris.json`

- **Font i període:** els de `contractes.json`, amb les mateixes inscripcions (adjudicacions i contractes menors de l'any fins a `data_dades`) i els mateixos `adjudicacions_posteriors` i `adjudicacions_sense_data`.
- **Contingut:** per àmbit, departament o ens (`agrupacio_organisme`) i adjudicatari, quantes inscripcions hi ha i per quin import. Les sumes les fa l'API de la font, amb una consulta per àmbit i pàgines de 50.000 grups.
- **Adjudicatari:** el nom tal com l'escriu la font, que no en publica el NIF. Una mateixa empresa escrita de dues maneres surt en dues files, i dues empreses amb el mateix nom surten en una. Les inscripcions sense adjudicatari tenen `adjudicatari` a `null` i van al final del seu organisme.
- **Persones físiques:** en els contractes menors hi pot haver persones físiques. El nom es publica tal com el publica la font, sense creuar-lo amb cap altra dada.
- **Ordre:** per àmbit, codi de l'organisme (com a text), nom de l'organisme i adjudicatari.
- **Comprovacions:** cap grup no pot sortir dues vegades: voldria dir que les pàgines es trepitgen. Les de `contractes.json` per a cada fila (àmbit, codi i nom de l'organisme, recomptes, imports i que totes les inscripcions del grup tinguin import). A més, la suma de les inscripcions per adjudicatari ha de ser la mateixa que per procediment: són dues agrupacions de les mateixes inscripcions, i si no lliguen, la font ha canviat entre consultes o una agrupació en perd.
- **Si falla:** es mantenen les dades anteriors del seu grup i s'obre una issue. Les altres fonts s'actualitzen igual.

## `oposicions.json`

- **Font:** els [processos de selecció de personal del CIDO](https://cido.diba.cat/oposicions), el Cercador d'informació i documentació oficials de la Diputació de Barcelona, llegits de la seva [API de dades obertes](https://dadesobertes.diba.cat/sites/default/files/public/documentacio_api_cido.pdf). La [nota legal del CIDO](https://cido.diba.cat/nota-legal) en permet la reutilització si no se n'altera el contingut ni el sentit i se'n cita la font i la data. Recull les convocatòries de tot Catalunya, no només de la província de Barcelona: de la Generalitat, dels ajuntaments de les quatre províncies, dels consells comarcals, de les diputacions, de l'Estat i d'altres entitats públiques. `ambit` diu de quin tipus és cada una, tal com el classifica el CIDO.
- **Per què aquesta font:** cap de les altres de NEUTRALITAT.md no publica les oposicions i les borses de treball de les administracions a Catalunya, també les de l’Estat, en una sola llista que es pugui llegir.
- **Data:** l'API no diu quan es van actualitzar les dades. `data_consulta` és el dia de la consulta, a l'hora de Catalunya, i el fitxer només es torna a publicar quan canvia alguna altra cosa.
- **Contingut:** els processos que el CIDO marca amb l'estat «Termini obert» (`idEstat` 3) el dia de la consulta. L'estat el posa el CIDO i no es compara amb les dates. El 23/11/2026 n'hi havia 1.572, i cap no tenia una data de finalització passada.
- **Camps:** l'identificador numèric del CIDO (`id`) i el codi de l'anunci (`identificador`), el títol, la institució, l'àmbit, si és una borsa de treball, el tipus de personal, el grup de titulació, el sistema de selecció, el nombre de places, les dates d'inici i de finalització, l'hora i les observacions del termini, i l'enllaç a la fitxa del CIDO. Tal com els escriu la font; el que no dona és `null`. Les borses de treball solen tenir `places` a 0. Si no hi ha data de finalització, `observacions_termini` sol dir per què (per exemple, que és obert permanentment).
- **Ordre:** per la data de finalització, els que no en tenen al final, i després per l'identificador del CIDO.
- **Com es llegeix:** es demanen els processos amb el termini obert ordenats per identificador, en pàgines de 2.000, fins al total que diu la font.
- **Comprovacions:**
  - El nombre de processos ha de ser el total que diu la font.
  - Hi ha d'haver almenys un procés obert. El CIDO sempre en té: una llista buida voldria dir que la consulta ja no filtra com s'espera.
  - Cada recurs ha de ser un procés de selecció, amb un `id` numèric que no surti dues vegades i l'estat obert.
  - Cada procés ha de tenir el codi de l'anunci, el títol, la institució, l'àmbit i l'enllaç, i ha de portar tots els camps que es publiquen, encara que siguin `null`. Les dates han de ser dies que existeixin, en la forma `AAAA-MM-DD`; les places, un enter de 0 o més o `null`, i `borsa_treball`, sí o no.
  - El total no pot canviar entre pàgines. No ho detecta tot: un procés que tanca i un altre que obre entre dues pàgines deixen el total igual. Mentre els processos oberts càpiguen en una pàgina, com el novembre del 2026, no pot passar.
- **Cada dia canvia:** com els ajuts, `oposicions.json` canvia gairebé cada dia.
- **Si falla:** es mantenen les dades anteriors del seu grup i s'obre una issue. Les altres fonts s'actualitzen igual.

## `acords-govern.json`

- **Font:** els [acords del Govern](https://analisi.transparenciacatalunya.cat/d/ub8p-uqwj) (`ub8p-uqwj`), del Departament de la Presidència, a Dades obertes de Catalunya, amb la [llicència de dades obertes de la Generalitat](https://administraciodigital.gencat.cat/ca/dades/dades-obertes/informacio-practica/llicencies/). Hi ha els acords del Consell Executiu des del 2014.
- **Per què aquesta font:** és la relació oficial dels acords que aprova el Govern, amb un codi per acord i l'enllaç al DOGC o al document de l'acord. govern.cat no respon als scripts.
- **Legislatura:** els acords de les sessions des del dia del nomenament de qui presideix ara la Generalitat (`inici`), segons la seva fitxa a les [declaracions d'activitats dels alts càrrecs](https://analisi.transparenciacatalunya.cat/d/vdss-2ppz) (`vdss-2ppz`), la mateixa font que `transparencia.json`. El 30/11/2026 era el 10/8/2024, i hi havia 2.966 acords en 110 sessions, del 13/8/2024 al 17/11/2026. Quan canviï la presidència, mentre la declaració nova no hi sigui, la lectura s'atura i es mantenen les dades anteriors.
- **Data i retard:** `data_dades` és l'última actualització del conjunt. La font publica cada sessió uns set dies després, però no sempre igual: la del 16/6/2026 hi va entrar el 25/6. Les sessions més recents poden no ser-hi encara.
- **Contingut:** les sessions, de la més recent a la més antiga, i els acords de cada sessió per codi. Una sessió és un dia de la font (`data`): la font no en distingeix dues del mateix dia. De cada acord, el codi, el títol i el departament tal com els escriu la font, `tipus`, `documents` i les dates de la fila.
- **`documents`:** els enllaços de les columnes `document1`, `document2`…, en ordre: al DOGC per als que tenen número GOV, o a un PDF de `documents.dadesobertes.gencat.cat`. El 30/11/2026, 38 acords en tenien dos.
- **`creat` i `modificat`:** els moments en què la font va crear i modificar la fila (`:created_at` i `:updated_at` de Socrata), no els de l'acord. Una fila nova sol tenir `modificat` un segon després de `creat`. N'hi ha que es modifiquen setmanes després (SIG26ARP1160 es va crear el 13/10/2026 i es va modificar el 18/11/2026), i la font no diu què ha canviat.
- **`tipus`:** «nomenament o cessament» si el títol, sense espais repetits, majúscules ni apòstrofs tipogràfics, comença per «Acord del Govern» o per «Acord GOV/N/AAAA, de [data],» i just després diu «de nomenament», «de cessament», «de designació», «pel qual es nomena» o «pel qual es nomenen». Si no, `null`.
  - El 30/11/2026 en marcava 194 dels 2.966. Es van llegir tots, i tots eren nomenaments, cessaments o designacions de persones.
  - `null` no vol dir que l'acord no tracti de càrrecs. La regla deixa fora els que diuen «pel qual es designa» (22 el 30/11/2026), perquè des del 2014 n'hi ha que designen un departament o un organisme; els que diuen «pel qual es proposa… el nomenament» (20), perquè el nomenament el fa una junta o un patronat; i els que comencen d'una altra manera, com «de ratificació del president, i de cessament…» (1).
  - Una regla més laxa, amb «nomena» o «cessa» en qualsevol lloc del títol, en marca de falsos: «la cessió gratuïta del domini», «les persones nomenades com a personal col·laborador», «pel qual es modifica l'Acord… de nomenament».
- **Com es llegeix:** les metadades del conjunt dels acords i del de les declaracions, la declaració de qui presideix la Generalitat, i tots els acords des d'`inici` en una sola consulta. Les columnes de documents són les que diuen les metadades, per si la font n'afegeix.
- **Comprovacions:**
  - Hi ha d'haver un sol president o presidenta de la Generalitat en actiu a les declaracions, i almenys un acord des del seu nomenament.
  - Cada acord ha de tenir un codi de la forma `SIG26PRE1234` que no surti dues vegades, el títol, el departament, el tipus de document «Acord del Govern», un dia de sessió sense hora i del mateix any que diu la font, `document1` i les dates de la fila. Cada document ha de ser una adreça https.
  - Tots els acords han de cabre en una pàgina de 50.000.
- **Quan canvia:** quan la font hi afegeix una sessió o modifica una fila, normalment un cop per setmana.
- **Si falla:** es mantenen les dades anteriors del seu grup i s'obre una issue. Les altres fonts s'actualitzen igual.

## `alts-carrecs.json`, `directius.json`, `personal-eventual.json` i `carrecs-transparencia.json`

- **Font:** quatre conjunts de Dades obertes de Catalunya, amb la [llicència de dades obertes de la Generalitat](https://administraciodigital.gencat.cat/ca/dades/dades-obertes/informacio-practica/llicencies/):
  - la [relació d'alts càrrecs dels departaments i les seves retribucions](https://analisi.transparenciacatalunya.cat/d/x9au-abcn) (`x9au-abcn`), de la Secretaria d'Administració i Funció Pública, la mateixa de `govern.json`. S'actualitza cada mes;
  - la [relació del personal directiu de les entitats del sector públic i les seves retribucions anuals previstes](https://analisi.transparenciacatalunya.cat/d/62n8-i8x7) (`62n8-i8x7`), de la mateixa secretaria. S'actualitza cada any;
  - la [relació de llocs de treball del personal eventual dels departaments](https://analisi.transparenciacatalunya.cat/d/pgq8-2pgt) (`pgq8-2pgt`), de la Direcció General de Funció Pública. S'actualitza cada any;
  - els [càrrecs i llocs inclosos en les obligacions de transparència](https://analisi.transparenciacatalunya.cat/d/37y5-gzur) (`37y5-gzur`), de la Direcció General de Serveis Digitals i Experiència Ciutadana. S'actualitza cada dia.
- **Per què aquestes fonts:** són les relacions oficials de qui dirigeix la Generalitat i el seu sector públic, i del que cobra. `govern.json` només en treu el president i els consellers.
- **Contingut:** un fitxer per conjunt, i un grup per fitxer, perquè un conjunt que no quadri no aturi els altres. Cada fitxer porta la seva font, el seu `data_dades` i una `nota`. Les files van en l'ordre de la font (`:id` de Socrata), i els textos són tal com els escriu la font.
  - `alts-carrecs.json`, `persones`: el nom, el sexe, el lloc, el departament i `retribucio_anual`, la retribució anual prevista en euros, convertida del text de la font («99.345,92 €» → 99345.92). Un lloc sense ningú hi surt amb el nom i el sexe «N/A». El 1/12/2026 n'hi havia 218, i un de vacant.
  - `directius.json`, `persones`: el nom, el lloc, l'entitat, el departament, `retribucio_fixa_anual` en euros, `carrec_acumulat` i `data_actualitzacio`, el dia en què la font va actualitzar l'import. El 1/12/2026 n'hi havia 257. Els 20 amb una retribució de 0 tenen tots un càrrec acumulat.
  - `personal-eventual.json`, `llocs`: l'any de la relació, el departament, la unitat, el codi, el lloc, la condició, el grup, el nivell i `complement_especific` en euros. **La Generalitat no publica qui ocupa aquests llocs**, i aquí no hi ha cap nom. El complement específic no és tota la retribució: el sou base depèn del grup i del nivell. La `nota` copia el significat dels codis de condició de la descripció de la font. El 1/12/2026 n'hi havia 181, de la relació del 2025.
  - `carrecs-transparencia.json`, `carrecs`: el codi, el departament, la unitat, el responsable, el tractament, el càrrec i la tipologia («ALT CARREC» o «SUBDIRECCIO O ASSIMILATS_AGENDA PUBLICA»). No hi ha retribucions. On la font escriu el text «null», aquí és `null`. El 1/12/2026 n'hi havia 1.354, i el codi 2011447 (Intracatalònia, SA) hi sortia dues vegades, una amb cada tipologia: es publiquen les dues files.
- **Com es llegeix:** les metadades i totes les files de cada conjunt, amb les columnes que es publiquen, en una consulta per conjunt.
- **Comprovacions:**
  - Cada conjunt ha de tenir almenys una fila, i totes han de cabre en una pàgina de 50.000.
  - Cada fila ha de tenir tots els camps que es publiquen. Les retribucions han de ser imports, i `data_actualitzacio`, un dia.
  - Un codi de lloc del personal eventual no es pot repetir en la relació d'un mateix any.
- **Quan canvia:** cada fitxer, quan canvia el seu conjunt.
- **Si falla:** es mantenen les dades anteriors del seu grup i s'obre una issue. Les altres fonts s'actualitzen igual.

## `partits.json`

- **Fonts:** a Dades obertes de Catalunya, amb la [llicència de dades obertes de la Generalitat](https://administraciodigital.gencat.cat/ca/dades/dades-obertes/informacio-practica/llicencies/):
  - [Processos electorals - Convocatòries](https://analisi.transparenciacatalunya.cat/d/tgns-3xuy) (`tgns-3xuy`) i [Processos electorals - Vots](https://analisi.transparenciacatalunya.cat/d/ntc4-rnwr) (`ntc4-rnwr`), de la Subdirecció General de Processos Electorals i Democràcia Directa.
  - [Subvencions a les formacions polítiques](https://analisi.transparenciacatalunya.cat/d/hqna-p2bx) (`hqna-p2bx`), de la mateixa subdirecció.
- **Per què aquestes fonts:** són els resultats oficials de les eleccions a Catalunya, amb els escons, i les subvencions que paga la Generalitat. La composició dels plens (`nm3n-3vbj`) i el registre d'ens locals (`6nei-4b44`) diuen el partit de cada persona electa, però cada ens l'escriu a la seva manera: l'1/12/2026, el registre d'ens locals tenia 403 etiquetes de partit diferents, com `ERC-AM`, `ERC - AM` i `AM`.
- **No hi ha una fitxa per partit.** Cada font identifica les candidatures a la seva manera: Junts és `CAT-JUNTS+` (codi 1143) al Parlament 2024 i `JxCAT - JUNTS` (1031) al Congrés 2023, a les municipals la font l'agrupa amb altres candidatures a `CM` (Compromís Municipal), i a la composició dels plens surt com a `JUNTS-CM`, `Junts-CM` o `J-CM`; les subvencions fan servir el nom complet. Lligar-les voldria una taula escrita a mà, que [NEUTRALITAT.md](../NEUTRALITAT.md) §2 no permet. Per això cada elecció surt amb les seves candidatures, tal com les dona la font.
- **`eleccions.institucions`:** per a cada institució, l'última elecció de `tgns-3xuy` que ja té resultats a `ntc4-rnwr`: el Parlament (tipus `A`), el Congrés (`G`), el Senat (`S`) i el Parlament Europeu (`E`), totes al nivell Catalunya (`CA`). De cada candidatura, el codi, les sigles, el nom i el color de la font, els vots i els escons.
  - Al Congrés i al Senat només hi ha els escons de Catalunya. El Parlament Europeu es tria en una sola circumscripció per a tot l'Estat, i la font no en dona escons a Catalunya: `escons` hi és `null`.
  - `vots` és `null` al Senat, perquè la font dona els vots de cada persona candidata.
  - El color és el de `candidatura_color`, en majúscules. La web el fa servir per pintar cada candidatura.
  - Les municipals, els consells comarcals i les diputacions no hi són. Sumades per a tot Catalunya, la font agrupa les candidatures locals a la seva manera (per exemple `AM`, Acord Municipal, o `ALTRES`) i el total no es pot comparar amb cap altra elecció. Els resultats de les municipals de cada municipi són a `eleccions-municipals.json`.
  - L'ordre és de més a menys escons, després de més a menys vots i, si empaten, per les sigles.
- **`subvencions.files`:** totes les files de `hqna-p2bx`: l'any, el tipus (`Electoral` o `Funcionament`), el procés o la legislatura, la formació tal com l'escriu la font i l'import total en euros. De la més recent a la més antiga i, cada any, per tipus, procés i de més a menys import.
- **Data:** `data_dades` és l'última actualització de cada conjunt de vots i de subvencions. El fitxer no porta el dia de la consulta: només canvia quan canvia la font. Les convocatòries (`tgns-3xuy`) no tenen data pròpia al fitxer: si la font en corregeix el nom o el dia, el fitxer canvia i `data_dades` pot quedar igual.
- **Com es llegeix:** les metadades dels vots i de les subvencions, totes les convocatòries, les eleccions que tenen resultats (`distinct id_eleccio`), les files de cada institució en una consulta per institució i totes les subvencions.
- **Comprovacions:**
  - Cada institució ha de tenir una elecció amb resultats, i no n'hi pot haver dues del mateix tipus el mateix dia.
  - Cada fila ha de tenir el codi, les sigles, el nom, un color `#RRGGBB` i, quan es publiquen, els vots i els escons com a nombres naturals. Al Senat, un codi no pot tenir dues sigles, dos noms o dos colors.
  - Al nivell Catalunya hi ha d'haver un sol territori, i cada candidatura hi ha de sortir un cop, llevat del Senat, on hi surt una vegada per persona i se'n sumen els escons.
  - Cada subvenció ha de tenir l'any, el tipus, el procés, la formació i un import amb punt decimal, i n'hi ha d'haver almenys una.
  - Totes les files de cada consulta han de cabre en una pàgina de 50.000.
- **Quan canvia:** quan hi ha unes eleccions noves amb resultats o la font corregeix una fila, i quan s'hi afegeixen subvencions.
- **Si falla:** es mantenen les dades anteriors del seu grup i s'obre una issue. Les altres fonts s'actualitzen igual.

## Pendent

- Qui ha votat què i l'assistència a les votacions. El Parlament diu al seu [portal de transparència](https://www.parlament.cat/web/transparencia/sumari/index.html?p_id=173806) que els resultats individuals es publicaran a la propera legislatura. Mentrestant, només es poden demanar amb el dret d'accés a la informació pública.

- Les declaracions de béns patrimonials dels membres del Govern no són a Dades obertes de Catalunya. Abans d'afegir-les, cal trobar-ne una font oficial que es pugui llegir sense haver de fer servir les pàgines de cada departament.
