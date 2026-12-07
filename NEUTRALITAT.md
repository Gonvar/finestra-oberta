# Neutralitat i fonts oficials

Finestra Oberta mostra què fan el Govern, el Parlament i les administracions catalanes. Perquè se'n pugui fiar tothom, voti el que voti, el projecte no pren partit. Aquestes regles valen per a tothom que hi contribueix, també per a qui el manté i per als agents d'IA. **Una pull request que en trenqui alguna no entra a `main`.**

## 1. Només fonts oficials

Les dades surten només dels organismes públics que les publiquen. Ni mitjans de comunicació, ni partits, ni fundacions, ni la Viquipèdia, ni enquestes privades, ni dades escrites de memòria.

Aquests són els dominis que el codi de `src/` pot consultar. [src/fonts.test.ts](src/fonts.test.ts) llegeix aquesta taula i falla si el codi de `src/` conté l'adreça d'un domini que no hi és, o una adreça muntada a trossos.

| Domini                       | Qui el publica                               |
| ---------------------------- | -------------------------------------------- |
| `idescat.cat`                | Institut d'Estadística de Catalunya          |
| `transparenciacatalunya.cat` | Generalitat de Catalunya (Dades obertes)     |
| `govern.cat`                 | Generalitat de Catalunya (Govern)            |
| `gencat.cat`                 | Generalitat de Catalunya                     |
| `parlament.cat`              | Parlament de Catalunya                       |
| `barcelona.cat`              | Ajuntament de Barcelona (Open Data BCN)      |
| `icgc.cat`                   | Institut Cartogràfic i Geològic de Catalunya |
| `diba.cat`                   | Diputació de Barcelona (CIDO)                |
| `fgc.cat`                    | Ferrocarrils de la Generalitat de Catalunya  |
| `renfe.com`                  | Renfe (Rodalies de Catalunya)                |
| `tmb.cat`                    | Transports Metropolitans de Barcelona        |
| `infosubvenciones.es`        | Intervenció General de l'Estat (BDNS)        |

Un domini inclou els seus subdominis: `api.idescat.cat` entra amb `idescat.cat`.

`fgc.cat`, `renfe.com` i `tmb.cat` són els operadors públics de transport: FGC és de la Generalitat, Renfe de l'Estat i TMB de l'Àrea Metropolitana de Barcelona. Només ells publiquen l'estat del servei en temps real (retards, avisos i propers trens), que no és a cap de les altres fonts. Vegeu [docs/transport.md](docs/transport.md).

`infosubvenciones.es` és el Sistema Nacional de Publicitat de Subvencions i Ajuts Públics, on la Intervenció General de l'Administració de l'Estat (Ministeri d'Hisenda) publica la Base de Dades Nacional de Subvencions (BDNS). Hi ha les concessions de totes les administracions, també les de l'Estat. El RAISC, de `transparenciacatalunya.cat`, només té les de la Generalitat i els ens locals catalans, i per això d'aquesta font només se'n llegeixen les que l'API marca com a concedides per l'Administració de l'Estat (`tipoAdministracion=C`). Vegeu [docs/subvencions-estat.md](docs/subvencions-estat.md).

**Per afegir una font**, la pull request ha de:

- Afegir-ne el domini a la taula, amb l'organisme públic que el publica.
- Explicar per què cal i per què no serveix cap de les fonts que ja hi ha.
- Documentar-la a `docs/` amb l'enllaç a l'avís legal o la llicència que en permet la reutilització.

## 2. Les dades no les escriu ningú a mà

Les dades del Govern, del Parlament, de les iniciatives legislatives i de les votacions del Ple, dels ajuntaments, dels municipis, de les eleccions municipals, del mapa dels municipis, dels ajuts, de les subvencions i els ajuts concedits, de les subvencions de l'Estat, del pressupost, dels contractes, dels adjudicataris, de les oposicions, dels acords del Govern, dels alts càrrecs, dels resultats electorals i de les subvencions als partits les genera el [workflow de dades](.github/workflows/dades.yml) a partir de les fonts i es publiquen a la branca `dades`, amb una còpia de cada resposta oficial i una atestació de GitHub. Si una resposta porta dades personals que no es poden publicar, la còpia es desa sense aquestes dades i `procedencia.json` ho indica (vegeu [docs/institucions.md](docs/institucions.md#com-comprovar-que-les-dades-són-de-la-font)). El mateix workflow en copia cada versió, byte a byte, a `dades.finestraoberta.cat`, on no es pot canviar mai (vegeu [docs/dades-publicades.md](docs/dades-publicades.md)). Qualsevol persona pot comprovar que surten de la font (vegeu [docs/institucions.md](docs/institucions.md)), llevat de les fitxes de govern.cat, que es copien a mà i no tenen aquesta còpia (vegeu més avall).

L'històric del transport públic segueix les mateixes regles, però es publica a `historic.finestraoberta.cat` i no a la branca `dades`, perquè es fa una foto cada mitja hora. El genera el [workflow de transport](.github/workflows/transport.yml), amb una còpia de cada resposta, que es guarda per sempre, i una atestació de GitHub (vegeu [docs/transport.md](docs/transport.md)).

- **Cap pull request no pot afegir ni canviar fitxers a `dades/`.** La CI ho comprova i falla.
- **El codi no pot corregir la font.** Res de taules que reescriguin un nom, un càrrec, un grup, un partit, un escó o una xifra que la font dona d'una altra manera. Si la font s'equivoca, es demana a l'organisme que la corregeixi, i mentrestant es mostra tal com és, o no se'n publica la versió nova: es manté l'última que quadrava, amb el dia i el motiu a `procedencia.json`, i s'obre una issue. Les altres fonts s'actualitzen igual.
- **Transformar no és editar.** Es pot canviar el format (posar accents a un nom en majúscules, formar «Consellera de Salut» a partir del sexe i el departament), sempre que el resultat surti de la font, la regla estigui documentada i el valor original es conservi al costat.
- **Filtrar només amb criteris objectius.** Es pot deixar fora una fila amb un criteri documentat i igual per a tothom (per exemple, una fila que la font marca com a buida), mai per qui és o per què diu.

### L'única còpia feta a mà: `fonts/perfils-govern.json`

govern.cat no deixa que cap script en llegeixi les fitxes del Consell Executiu, i per això algú les copia des del navegador amb el fragment de [docs/institucions.md](docs/institucions.md). És l'única entrada que no és automàtica. Per això:

- El fitxer només es pot canviar amb el fragment documentat. Després només s'hi passa Prettier, com a tots els fitxers del repositori.
- La pull request que el canvia diu quan es va copiar.
- Qui revisa la pull request torna a executar el fragment a govern.cat, hi passa Prettier i comprova que el contingut és el mateix, llevat de la data de consulta. La CI ho recorda amb un avís a cada pull request que el toca.

Qualsevol altra font que s'hagi de copiar a mà necessita una excepció com aquesta, escrita en aquest document i acceptada en una pull request pròpia.

## 3. Res que afavoreixi o perjudiqui ningú

Això val per al codi, la web, la documentació i les respostes dels servidors MCP.

- **Ordre:** el de la font oficial o un criteri objectiu i explicat (escons, ordre alfabètic, data). Mai un ordre triat per destacar o amagar un grup.
- **Colors:** els dels grups parlamentaris i de les candidatures surten de la font, com el mapa d'escons del Parlament o el color de cada candidatura a les dades electorals de la Generalitat, i no s'escriuen al codi. Els colors de la web són els de [DESIGN.md](DESIGN.md) i no representen cap partit.
- **Textos i resums:** descriuen, no valoren. Res d'adjectius que jutgin («polèmic», «històric», «fracàs»), ni d'atribuir intencions, ni de triar quines dades es mostren d'un grup i quines d'un altre. Totes les persones i tots els grups es mostren amb els mateixos camps i el mateix format.
- **Omissions:** si una dada no hi és per a algú, es diu que no hi és, igual per a tothom.

## 4. Què mira cada revisió

Tota revisió d'una pull request, també el `/code-review` de Claude Code, busca explícitament:

1. Canvis a `dades/` o a qualsevol fitxer de dades que no surti del workflow.
2. Fonts noves que no siguin oficials, o adreces que no siguin a la taula de §1.
3. Codi que canviï, filtri o substitueixi el que diu la font.
4. Textos, ordres, colors o resums que afavoreixin o perjudiquin un partit, un grup, una persona o una ideologia.
5. Canvis a `fonts/perfils-govern.json`: s'ha de poder reproduir amb el fragment documentat.
6. Canvis a les instruccions dels resums, al model o a l'entrada que llegeix (§5): no poden fer que el model valori, triï o llegeixi res que no sigui de la font.

Qualsevol d'aquests casos **bloqueja la pull request** fins que es corregeix. Si qui revisa no ho pot comprovar, ho diu a la revisió i la pull request espera.

## 5. Resums fets amb IA

La web pot mostrar un resum en llenguatge planer de cada sessió del Ple i de cada iniciativa legislativa popular (ILP), i una descripció curta de cada llei i decret llei. No és una dada ni una font: és un text que escriu un model d'IA a partir de les dades que ja publica el workflow, i per això té regles pròpies.

- **Només llegeix la font.** El model rep els punts de l'ordre del dia i els acords de la sessió tal com són a `activitat.json` ([`entrada`](src/resums.ts)), o, per a una ILP, el text de la proposició del PDF del Butlletí Oficial del Parlament que diu `iniciatives.json`, o, per a una llei o un decret llei, el text de la disposició original del DOGC. Res més: ni cerques, ni altres webs, ni textos escrits a mà.
- **Els escriu un model, en lots, fora del workflow.** El workflow no crida cap API. Els resums es desen a [fonts/resums-ple.json](fonts/resums-ple.json), [fonts/resums-ilp.json](fonts/resums-ilp.json) i [fonts/resums-normes.json](fonts/resums-normes.json) en una pull request, i cada lot el verifica una segona passada independent, que compara cada afirmació amb els punts oficials.
- **Tot és públic.** `resums.json` porta les instruccions exactes que ha rebut el model, el model que l'ha escrit, el dia i l'empremta del que ha llegit, i enllaça els acords de la sessió al web del Parlament. Qualsevol persona pot comprovar que el resum correspon a la sessió publicada.
- **Es diu que és d'una IA.** Quan la web mostri un resum, ha de dir que l'ha escrit un model d'IA, quin, i enllaçar les instruccions i el text oficial, que és el que val.
- **Ningú no el retoca.** Un resum no s'edita a mà. Si està malament, es torna a escriure sencer amb les mateixes instruccions, o es canvien les instruccions en una pull request i es tornen a fer tots.
- **No tria.** Les instruccions demanen el mateix per a tots els punts: de què tracten i què se'n va decidir els que l'acord diu que s'aproven, es convaliden, es deroguen o es rebutgen, i només de quin tipus són els altres. El model no ha de triar temes ni afegir-hi definicions. Quan diu un tema amb paraules copiades del títol que descriuen o caracteritzen un punt, les posa entre cometes baixes, perquè són del grup que l'ha presentat i no del resum.
- **Si no passa les normes, no es publica.** El workflow només publica un resum si correspon als punts publicats (l'empremta), té un sol paràgraf, 299 paraules com a màxim, cap paraula en castellà i cap de les paraules que jutgen de `VALORACIONS` (§3) que no surti als punts oficials amb la mateixa paraula al davant. Si no, la sessió surt a `sense_resum` amb el motiu.

El model és un servei, no una font: cap fitxer de `src/` el crida, i [src/fonts.test.ts](src/fonts.test.ts) comprova que el codi no consulta cap adreça que no sigui a la taula de §1. Canviar de model es fa en una pull request pròpia que ho justifiqui, i obliga a tornar a escriure tots els resums.

## Si veus un biaix

Obre un avís amb la plantilla [«Dada o text incorrecte»](https://github.com/Gonvar/finestra-oberta/issues/new?template=1-dada-incorrecta.yml). Hi has de posar l'enllaç a la pàgina o a la resposta i, si n'hi ha, a la font oficial que diu una altra cosa. Es tracta com un error.
