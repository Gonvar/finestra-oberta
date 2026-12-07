# Finestra Oberta · Sistema de disseny

Versió 2.0 · 30 de novembre de 2026

Aquest document descriu la web tal com és al codi i és la norma per als canvis que vinguin. Els tokens són a [web/src/styles/global.css](web/src/styles/global.css). Si el document i el codi no diuen el mateix, un dels dos està malament, i es corregeix a la mateixa pull request. Els desajustos que ja hi són es llisten a «Pendent» (§7). Quan una decisió no hi surti, segueix els principis i pregunta abans d'inventar-ne una de nova.

## 1. Principis

0. **Qualsevol persona ho entén tot.** La informació de l'Administració ha de ser accessible, senzilla, propera i visual per a tothom. El model és [GOV.UK](https://www.gov.uk/guidance/government-design-principles): text clar, pàgines senzilles i només el que és útil. Aquest principi mana per damunt dels altres, excepte la font (principi 2), la neutralitat (principi 3) i l'accessibilitat (§5). Vol dir:
   - **Primer la resposta.** Cada pàgina respon la pregunta que es fa una persona, no pas com s'organitza l'Administració: «Quins ajuts pots demanar ara», «On van els diners de la Generalitat». La xifra o la decisió, a dalt; el detall, a sota.
   - **Cada terme oficial s'explica** on surt, amb un «Què vol dir…?» (§3).
   - **Frases d'unes 20 paraules com a molt** i un paràgraf per idea.
   - **Visual quan ajuda a entendre**: una barra per a una proporció, una xifra gran per a un total, uns passos per a un procés. Mai un gràfic que no respongui cap pregunta.
   - **Treu tot el que no calgui.** Cada text, cada xifra i cada enllaç s'ha de guanyar el lloc. La font i la data sempre se'l guanyen.
1. **El color vol dir una institució.** Cada color diu de qui és el que mires, a tota la web, i no decora (§2.1).
2. **Cada xifra porta la font i la data.** Una dada sense font no es publica.
3. **Neutralitat.** Ordre, colors i textos segueixen [NEUTRALITAT.md](NEUTRALITAT.md): cap tria de disseny no afavoreix ningú.
4. **El moviment explica, una vegada.** Només es mou el que ajuda a entendre un ordre o una mida, i res no fa esperar (§2.4).
5. **Per a tothom.** WCAG 2.2 AA com a mínim, el mòbil primer i controls nadius (§5).
6. **Res que sembli fet per IA.** La web ha de semblar feta per algú amb criteri (§6).
7. **Feta també per a la IA.** Cada secció té el seu servidor MCP, i la portada explica com connectar-lo.

### 1.1 Què mira cada revisió

Tota revisió d'una pull request que toca la web, també el `/code-review`, es pregunta:

1. Una persona que no sap com funciona l'Administració entén cada pàgina a la primera?
2. Cada terme tècnic s'explica i cada frase és tan curta com pot?
3. Cada element respon una pregunta útil?
4. El que és visual ajuda a entendre una dada?
5. Funciona al mòbil, amb el teclat, amb un lector de pantalla i amb el text ampliat al 200 %, i compleix §5?

La pregunta 4 inclou el moviment i els gràfics (§2.4 i §3, Gràfics). La 5 inclou el moviment reduït i la pàgina sense JavaScript. Si alguna resposta és que no, la pull request es corregeix abans d'entrar.

## 2. Tokens

### 2.1 Color

Hi ha cinc colors amb significat, cadascun amb un tint per als fons suaus. Una classe `.c-gov`, `.c-par`, `.c-mun`, `.c-dad` o `.c-ciu` posa `--color` i `--tint`, i les peces de §3 en fan servir. Sense classe, fan servir la tinta.

| Token   | Hex       | Vol dir                                                                                                     | Tint         | Hex       |
| ------- | --------- | ----------------------------------------------------------------------------------------------------------- | ------------ | --------- |
| `--gov` | `#1F5BD8` | Govern de la Generalitat                                                                                    | `--gov-tint` | `#EAF0FC` |
| `--par` | `#A3192F` | Parlament                                                                                                   | `--par-tint` | `#FBECEE` |
| `--mun` | `#94540A` | Municipis i ajuntaments                                                                                     | `--mun-tint` | `#FAF1E3` |
| `--dad` | `#0E7A59` | Diners i dades: pressupost, contractes, totes les dades                                                     | `--dad-tint` | `#E6F4EE` |
| `--ciu` | `#6A3FD1` | La ciutadania: tu, el teu vot i els serveis per a la gent («Com funciona», ajuts, feina pública, transport) | `--ciu-tint` | `#F0EBFC` |

| Token       | Hex       | Ús                                                      |
| ----------- | --------- | ------------------------------------------------------- |
| `--ink`     | `#14161F` | Text principal, enllaços, botó principal                |
| `--ink-2`   | `#3D4150` | Text secundari, entradetes, enllaços de la navegació    |
| `--ink-3`   | `#5F6475` | Dates, fonts i metadades                                |
| `--bg`      | `#FBFAF7` | Fons de la pàgina (i `theme-color`)                     |
| `--bg-2`    | `#F1EFE9` | Peu, xips, fons de les barres, superfícies secundàries  |
| `--surface` | `#FFFFFF` | Targetes, xifres, marcs dels gràfics                    |
| `--hair`    | `#E6E3DA` | Línies que separen files. Decoratiu: no fa de límit sol |

La senyera (`--senyera-groc` `#FCDD09`, `--senyera-vermell` `#DA121A`) només marca la pàgina actual a la navegació. No porta text ni és l'únic senyal (també hi ha el fons i la negreta), i no surt mai en gràfics ni a prop de dades de partits.

Decisions:

- **Els enllaços van en tinta i subratllats**, amb el subratllat al 45 % i d'1 px, que passa a 2 px en passar-hi per sobre. El blau voldria dir «Govern». Els de la navegació i del peu van en `--ink-2` sense subratllat, i passen a `--ink` en passar-hi per sobre.
- **Els serveis per a la gent són `--ciu`**, perquè són de qui els fa servir, no de cap institució.
- **L'agenda va en tinta neutra**, perquè és del Govern i del Parlament alhora. El color de cada institució només és el punt, sempre amb el nom al costat.
- **Els colors dels grups parlamentaris són dades, no marca.** Surten de la font (el mapa d'escons del Parlament) i no s'escriuen al codi ([NEUTRALITAT.md](NEUTRALITAT.md) §3). Van al seient, a la mostra de la llegenda, al costat de la sigla i a la barra de la fila d'una taula de resultats, sempre amb el nom del grup a la mateixa fila. Mai com a fons ni per a res més. Els colors de les candidatures de les dades electorals (`candidatura_color`) segueixen la mateixa regla.
- **Els hemicicles van en tinta neutra.** El marc és una targeta blanca i cada seient té un contorn de tinta al 18 % (`rgb(20 22 31 / 0.18)`), perquè els colors clars de la font es vegin. Les dades municipals no porten colors de partit. El ple d'un ajuntament alterna dos tons de tinta: `--ink-2` i una barreja del 62 % de `--ink-2` amb `--surface`. Mai no s'inventa un color de partit.
- **Els trams de retard de Rodalies són tres tons de `--ciu`**, del més clar (de 5 a 15 minuts) al més fosc (30 minuts o més): una barreja del 72 % de `--ciu` amb `--surface`, `--ciu`, i una barreja del 30 % de `--ciu` amb `--ink`. És una sola mesura, el retard, que creix: per això són tons d'un mateix color i no tres colors. Els trams se separen amb un fil blanc, i la llegenda i les xifres de cada tram són al costat, en text.
- **On va el color:** com a fons suau, el tint (`.explica`, `.xip`); com a color ple, només peces petites (botons, números dels passos, la icona «?», punts, quadrets i barres). Cap targeta no té un fons de color ple.
- **El text sobre color és sempre blanc**, i només sobre els cinc colors o `--ink`. El text en color (avantítol, xifres de `.xifres`) va en pes 600 o més.
- **El color mai és l'únic indicador.** Cada punt, quadret o barra de color té el nom al costat.
- No hi ha cap altre color. Un valor nou es comprova amb el càlcul de contrast de WCAG (§5) abans d'entrar a la taula i a `global.css`. Les imatges per compartir no poden llegir les variables: [pinta.ts](web/src/previsualitzacio/pinta.ts) en repeteix els valors i s'hi ha de canviar alhora.

### 2.2 Tipografia

S'usa la font del sistema (`--font`: San Francisco a Apple, Segoe UI a Windows i la `sans-serif` del sistema a la resta) i `--mono` (`ui-monospace, 'SF Mono', Menlo, monospace`) per al codi. No es carrega cap font externa. Les imatges per compartir fan servir Inter Display, que és al repositori, perquè surtin iguals a qualsevol màquina.

| Classe           | Mida                                | Pes | Interlineat | Espaiat   |
| ---------------- | ----------------------------------- | --- | ----------- | --------- |
| `.titol-portada` | `clamp(2.6rem, 7vw, 5.25rem)`       | 650 | 1,02        | −0,045 em |
| `.capcalera h1`  | `clamp(2.375rem, 5.6vw, 4.25rem)`   | 650 | 1,03        | −0,042 em |
| `.xifra-gran`    | `clamp(2.5rem, 5.5vw, 4rem)`        | 650 | 1           | −0,045 em |
| `.titol-seccio`  | `clamp(1.75rem, 3.4vw, 2.5rem)`     | 650 | 1,08        | −0,035 em |
| `.xifres .valor` | `clamp(2.125rem, 3.8vw, 3rem)`      | 650 | 1           | −0,04 em  |
| `.entradeta`     | `clamp(1.125rem, 1.6vw, 1.3125rem)` | 400 | 1,45        | −0,014 em |
| `.titol-bloc`    | `1.1875rem`                         | 600 | 1,3         | −0,015 em |
| Text (`body`)    | `1.0625rem`                         | 400 | 1,55        | −0,01 em  |
| `.secundari`     | `0.9375rem`                         | 400 | 1,45        | 0         |
| `.avantitol`     | `0.9375rem`                         | 600 | —           | −0,005 em |
| `.font-dada`     | `0.8125rem`                         | 400 | 1,45        | 0         |

- **L'espaiat depèn de la mida:** negatiu als títols grans, zero al text petit.
- **Quatre pesos:** 400 per al text, 500 per a la navegació i els botons d'icona, 600 per a etiquetes i títols de bloc, i 650 per als títols grans i les xifres.
- Els títols porten `text-wrap: balance` i els paràgrafs, `text-wrap: pretty`. L'entradeta fa 40rem com a molt, i les pàgines de text (`.prosa`), 65ch amb interlineat 1,65.
- Les xifres que s'alineen o que compten porten `font-variant-numeric: tabular-nums`.
- Les mides van en `rem`, i les unitats de la finestra només dins d'un `clamp()` amb límits en `rem`, perquè la pàgina respecti la mida de text de cada persona.

### 2.3 Espai, forma i profunditat

- **Contingut:** `.contingut`, de `--ample` (72rem) com a molt, amb marges `--marge-e` i `--marge-d` (`max(20px, env(safe-area-inset-*))`).
- **Entre seccions:** `--entre-seccions`, 4rem i 6rem des de 48em, i 9rem a la portada des de 62em, perquè cada secció es llegeixi sola. El blanc separa; no calen línies.
- **Radis:** `--r-s` (10px) per a files i opcions, `--r-m` (16px) per a `.explica`, el cercador i els nodes de la cadena, `--r-l` (24px) per a targetes, xifres, marcs de gràfic i el menú, i 999px per a botons, xips, barres i punts. Les marques petites fan de 2 a 4px.
- **Sense vores.** Una targeta es separa del fons amb `--ombra-1`, i una fila de la següent amb `box-shadow: inset 0 1px 0 var(--hair)`. El botó secundari porta un contorn interior d'1px en `--hair`. Un camp de text porta un contorn interior de `--ink-3` (d'1 a 1,5px), perquè es vegi on s'escriu (WCAG 1.4.11). Una barra sobre blanc que ha de destacar (WCAG 1.4.11) porta un contorn interior del seu color.
- **Ombres:** `--ombra-1` en repòs; `--ombra-2` en passar per sobre d'una targeta enllaç i a les capes que s'obren damunt de la pàgina (menú, etiqueta del mapa).
- **Barra de navegació translúcida:** `rgb(251 250 247 / 0.8)` amb `backdrop-filter: saturate(180%) blur(20px)` i una línia de tinta al 6 %.

### 2.4 Moviment

Segueix les skills de moviment de `.claude/skills/` (`review-animations`, `animate`, `choreograph`).

| Token           | Valor                            | Ús                                                       |
| --------------- | -------------------------------- | -------------------------------------------------------- |
| `--ease-out`    | `cubic-bezier(0.23, 1, 0.32, 1)` | Tot el que entra o respon a un gest                      |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Reservat; avui no el fa servir cap peça                  |
| `--t-boto`      | 140ms                            | Estat de botons, xips i files                            |
| `--t-bloc`      | 200ms                            | Targetes, menú, ressaltats                               |
| `--t-entra`     | 300ms                            | Entrada de la pàgina (`.entra`), amb 40ms entre elements |

**Què es mou i per què:**

- **L'entrada de la pàgina** (`.entra`, amb `--ordre`): situa la mirada. El títol i l'entradeta de la portada no es mouen, perquè s'han de poder llegir de seguida.
- **Els gràfics, quan hi arribes, una sola vegada:** les barres creixen fins a la seva mida, els passos i les cadenes es dibuixen en l'ordre en què es llegeixen, i els escons s'omplen en l'ordre de la font. El moviment diu l'ordre o la mida, no decora.
- **La resposta a un gest:** en prémer, `scale(0.97)` als botons i `scale(0.985)` a les targetes. En passar per sobre d'una targeta enllaç, puja 2px i hi apareix `--ombra-2` (per opacitat).
- **El canvi de pàgina** es fon en 180ms (`@view-transition`), en lloc de parpellejar en blanc.

**Pressupostos:**

- Entrades de 300 a 700ms, amb `--ease-out`. Mai `ease-in` en una entrada.
- Res no apareix des de `scale(0)`: una capa entra des de 0,96–0,98, i un punt o un seient, des de 0,4–0,6. Només les barres i les línies creixen des de zero.
- Els retards escalonats d'un grup acaben d'arrencar en uns 600ms com a molt. En un grup llarg (escons, barres, quadrets), els intervals s'escurcen cap al final. Un compte de `data-compta` dura 900ms.
- Canvis d'estat de 140 a 200ms (`--t-boto`, `--t-bloc`). Un canvi de color (en passar per sobre, en triar) va amb `ease`, i no amb `--ease-out`, que és per al que entra o es mou.
- El moviment en passar per sobre només va dins de `@media (hover: hover) and (pointer: fine)`: en una pantalla tàctil, el toc ja és un clic.
- Les entrades i els gràfics només animen `transform` i `opacity`. Un canvi d'estat pot fer la transició de `color`, `background-color`, `box-shadow` o `fill`. Mai `transition: all`.
- Res no fa esperar ni amaga text: el text i els números finals són a l'HTML des del principi.

**Les peces compartides ([Moviment.astro](web/src/components/Moviment.astro)):**

- Si el moviment no és reduït, un script del `<head>` ([Pagina.astro](web/src/layouts/Pagina.astro)) posa `.moviment` a `<html>` abans del primer pintat. Sense aquesta classe, tot es veu sencer i quiet.
- **`data-apareix`:** quan l'element entra a la vista (amb un marge del 12 % per baix), rep `data-vist`, que no es treu mai. Quan hi entra el focus del teclat, rep `data-vist="teclat"`, i una regla de `global.css` hi anul·la les animacions i les transicions: surt sencer de cop. L'estat d'abans s'escriu amb `.moviment … [data-apareix]:not([data-vist])`, i la transició només al selector amb `[data-vist]`. Així, quan arriba `.moviment`, res no s'esvaeix. Si a dins hi ha enllaços, l'estat d'abans també exclou `:focus-within`: un element amb el focus no pot ser invisible.
- **Barres (`.barra`):** les que no són dins d'un `[data-apareix]` creixen una vegada en 700ms quan hi arribes. Les que ja es veuen en carregar la pàgina es queden plenes. Canviar un filtre no les torna a fer créixer.
- **`.revela`:** una entrada curta (de `translateY(8px)` i opacitat 0, en 300ms), una sola vegada, quan hi arribes. Tornar enrere no la desfà, i el que ja es veu en carregar no es mou.
- **`data-compta`:** el número compta des de zero fins al valor que ja hi ha escrit, amb el mateix format català. Només compten els números de 10 o més que encara no es veuen. El lector de pantalla llegeix el valor final, i la xifra reserva l'amplada final perquè el text del costat no es mogui.
- **Lligat al desplaçament** només hi ha els fils que marquen fins on has arribat (`PasAPas`, «Què s’ha decidit al Ple»), dins de `@supports (animation-timeline: view())`.
- **En imprimir**, l'script treu `.moviment` i els números que encara no han comptat tornen al valor final: el paper surt sencer.
- **Moviment reduït:** desapareixen `.entra` i el fos entre pàgines, `.revela` no s'amaga, i cap transició no s'executa. **Sense JavaScript:** la pàgina és completa i quieta.

## 3. Components

### Pàgina

Cada pàgina fa servir [Pagina.astro](web/src/layouts/Pagina.astro): l'enllaç «Salta al contingut», la navegació, el `main` amb `id="principal"`, el peu, els avisos i el moviment. A dalt hi ha la capçalera (`.capcalera`, de [subpagines.css](web/src/styles/subpagines.css)): l'avantítol, el `h1`, l'entradeta i, si cal, la font.

### Navegació

- Barra fixa de 60px, translúcida (§2.3). Amb poca alçada (`max-height: 30em`, per exemple amb el text ampliat), deixa de ser fixa.
- A l'esquerra, el logotip i el nom en pes 650. El logotip són quatre quadrets com els vidres d'una finestra, en `--gov`, `--par`, `--mun` i `--dad`. La icona del web i les imatges per compartir porten el mateix.
- A la dreta, «Cerca» a totes les pàgines: a la portada obre el cercador (⌘K o Ctrl+K) i, sense JavaScript, porta a «Què hi pots consultar», i a la resta porta a la portada i l'obre. Després, «Comparteix» i, per sota de 62em, «Menú», que obre un `popover` des de dalt amb totes les seccions. Té una creu fixa a dalt («Tanca el menú») i un botó «Tanca» a baix, es tanca amb Esc o tocant fora, i sempre deixa una franja de pàgina visible. Per sota de 36em, els botons es queden amb la icona i el nom amagat.
- Des de 62em, una barra lateral fixa a l'esquerra (`<nav aria-label="Seccions">`) amb totes les seccions, en els mateixos cinc grups que el peu, separats per una línia `--hair`. Cada enllaç porta un quadret del color de la seva institució (§2.1); l'agenda i «Sobre el web», que no són de cap, el porten `--ink-3`. El menú del mòbil porta la mateixa llista: les seccions principals (Com funciona, Govern, Parlament, Municipis i Pressupost) a tota l'amplada, en 1,25rem i pes 600, i la resta en dues columnes, o en una per sota de 22em. Totes surten de [navegacio.ts](web/src/dades/navegacio.ts), i una prova falla si una pàgina no hi és: cap secció no pot quedar només al peu.
- La pàgina on ets porta `aria-current="page"`, fons del tint de la institució (o `--bg-2`), pes 650 i, al costat, una barra de 4px amb la senyera (`--senyera-groc`, `--senyera-vermell`). La fitxa d'una persona o d'un municipi marca la seva secció. Els enllaços fan 44px d'alt.

### Seccions de les pàgines

Una `.seccio` de cada dues dins de `<main>` va sobre una franja `--surface` d'amplada completa (dins la columna del contingut, sense passar per sota de la barra lateral). Les targetes i les altres peces blanques d'aquestes seccions tenen el fons `--bg`. Com que `--surface` i `--bg` són molt semblants, la franja porta una línia `--hair` a dalt i a baix: és l'única excepció a «sense vores» de §2.3. Així es veu on comença i on acaba cada secció.

### Ruta

Les fitxes (una persona del Govern o del Parlament, un municipi) comencen amb `<nav aria-label="Ruta">` i una llista ordenada «Secció / Nom». La secció és un enllaç de 44px d'alt; el nom porta `aria-current="page"`.

### Avantítol

`.avantitol`: una paraula damunt del títol que diu de quina institució és, amb un quadret i el text del seu color. Sense classe de color, va en `--ink-2` (pàgines «Sobre el web»).

### Targeta i xifres

- **Targeta** (`.targeta`): fons `--surface`, `--r-l`, `--ombra-1` i 1,5rem d'espai. Si tota la targeta és un enllaç (`a.targeta` o `.targeta.enllac`), respon com diu §2.4.
- **Xifres** (`.xifres`): fins a tres targetes en fila des de 48em. Cada una té el número (`.valor`, del color de la secció) i què és (`.que`). La font va dins del bloc o sota el grup de xifres i gràfics que en surten.

### Font de la dada

`.font-dada`, sota la dada o el gràfic, en `--ink-3` i 13px. Té dues fórmules, segons d'on surt la data:

- «Font: X, actualitzades el D» quan la font diu quan va canviar les dades.
- «Font: X, consultades el D» quan la data és el dia que el workflow de dades les va llegir.

X és un enllaç a la pàgina oficial. Amb més d'una font, «Fonts:» i cada una amb la seva data. Una nota sobre la dada («Imports en milions d'euros», «En l'ordre de la font») va davant de «Font:».

### «Què vol dir…?»

`.explica`, un `<details>` amb el tint de la secció. El resum és sempre «Què vol dir «terme»?» («Què volen dir «x» i «y»?» si n'explica més d'un), amb la icona «?» del color de la secció. La definició surt del glossari compartit ([termes.ts](web/src/components/com-funciona/termes.ts)) amb `terme(id)`, perquè una paraula vulgui dir el mateix a tota la web. Després de la definició hi pot anar una frase amb les xifres de la pàgina. El glossari de «Com funciona» mostra tots els termes.

### Passos, files i barres

- **Passos** (`.passos`): una llista ordenada amb el número en un cercle del color de la secció i una línia de `--hair` fins al pas següent. Per a un procés de principi a final.
- **Files** (`.files`): una llista separada per línies interiors.
- **Barra** (`.barra`): la pista és el total, en `--bg-2`, i la part plena (`span`) és la dada, del color de la secció. Va amb `aria-hidden="true"`: la xifra en text és al costat.

### Xip, botons, etiqueta i punt

- **Xip** (`.xip`): 44px d'alt, 999px de radi, fons `--tint` o `--bg-2`, text `--ink-2`. Per als índexs de pàgina i les marques curtes («Alcaldia»).
- **Botó** (`.boto`): 44px d'alt, fons `--color` o `--ink`, text blanc en pes 600. El secundari (`.secundari-boto`) és blanc amb contorn `--hair`.
- **Etiqueta i punt** (`.etiqueta`, `.punt`): un punt de 8px del color de la institució, sempre amb el nom.

### Cadena «Qui tria qui»

[Cadena.astro](web/src/components/comu/Cadena.astro) és la mateixa peça a tota la web: Tu (`--ciu`) → Parlament → President o presidenta → Govern, o Tu → Ple de l'ajuntament → Alcalde o alcaldessa → Ajuntament. És una llista ordenada, i cada fletxa diu en text què fa una baula amb la següent («votes», «tria»). Les xifres es calculen de les dades. Va en vertical i passa a una fila quan la caixa fa 52em (40em la compacta). En entrar a la vista, es dibuixa d'un extrem a l'altre en uns 700ms.

### Peu

Fons `--bg-2`. Cinc grups d'enllaços de 44px (Entén, Segueix, Serveis, Diners i Sobre el web), en dues columnes al mòbil i cinc des de 48em. Des de 62em, la barra lateral ja té totes les seccions, i el peu només deixa «Sobre el web», en una fila. A sota, una línia: projecte independent, sense vinculació amb cap administració ni cap partit, les dades de fonts oficials i el crèdit a Reforma Digital.

### Gràfics

- **Cada gràfic respon una pregunta**, que és el seu títol: «Quan s'acaben els terminis», «De cada 100 € que pot gastar la Generalitat».
- **Es construeix en compilar la web, a partir de `dades/`.** L'única excepció és el transport, que llegeix l'històric al navegador.
- **Té un equivalent en text amb els mateixos números**: les etiquetes de cada fila, una llegenda o una llista. El dibuix va amb `aria-hidden="true"`, o amb `role="img"` i un `<title>` que diu què mostra.
- **Etiquetes directes:** el nom i el número al costat de cada barra o fila. Quan el dibuix no ho permet (hemicicle, mapa), la llegenda és al costat i fa d'equivalent en text. Així el color no és mai l'única pista (§2.1).
- **Sense distorsions:** les barres comencen a zero i són proporcionals al valor; l'ordre és el de la font o de més a menys, i es diu.
- **El ressaltat va amb el ratolí i amb el teclat**: en passar per sobre d'una part o donar-li el focus, la resta s'apaga. Si una part del dibuix no es pot fer servir amb el teclat (els seients, el mapa), una llista o una taula dona el mateix.

### Llibreries

[Base UI](https://base-ui.com) per als diàlegs i els menús (cercador, compartir), [cmdk](https://cmdk.paco.me) per a la paleta de cerca i [Sonner](https://sonner.emilkowal.ski) per als avisos. Quan l'HTML ja ho resol (`<details>`, `popover`), es fa servir l'element nadiu. Els estils surten dels tokens de §2.

## 4. Text

- **Tot en català**, amb frases curtes i paraules de tots els dies: «Què ha decidit el Parlament», no pas «Acords adoptats en sessió».
- **Es parla de tu:** «Quins ajuts pots demanar ara», «Votes el Parlament».
- **Els càrrecs, en femení i masculí:** «diputats i diputades», «el president o la presidenta», «alcalde o alcaldessa».
- **Abans d'escriure un text, comprova si ha d'existir**, amb la skill [`clean-copy`](.claude/skills/clean-copy/SKILL.md). No hi van els textos que repeteixen una etiqueta, que expliquen un botó que ja es veu, que fan l'elogi del producte o que s'avancen a un dubte que ningú no tenia.
- **El que sí que hi va:** la font i la data d'una xifra (§3), el que vol dir un terme oficial (§3) i, en un estat buit, què vol dir i què es pot fer.
- **Els números, en format català:** punt als milers, coma als decimals i un espai abans de «%» («9.147», «1.234,5 milions», «45 %»).
- **Neutralitat.** Els textos segueixen [NEUTRALITAT.md](NEUTRALITAT.md) §3: descriuen i no valoren, sense adjectius que jutgin («polèmic», «històric»), i tots els grups tenen el mateix tractament. Els exemples, també els de les proves i les imatges per compartir, no fan servir noms ni grups reals.

## 5. Accessibilitat

- **WCAG 2.2 AA** com a mínim a totes les pàgines.
- **Contrast.** Cada parella de text i fons es comprova amb el càlcul de WCAG: 4,5:1 per al text normal i 3:1 per al text gran i els elements gràfics. Les ràtios dels tokens d'avui:

| Text      | `--bg` | `--surface` | `--bg-2` | El seu tint |
| --------- | ------ | ----------- | -------- | ----------- |
| `--ink`   | 17,28  | 18,04       | 15,69    | 15,45–16,11 |
| `--ink-2` | 9,72   | 10,14       | 8,82     | 8,69–9,06   |
| `--ink-3` | 5,64   | 5,89        | 5,12     | 5,05–5,26   |
| `--gov`   | 5,67   | 5,92        | 5,15     | 5,18        |
| `--par`   | 7,35   | 7,67        | 6,67     | 6,70        |
| `--mun`   | 5,70   | 5,95        | 5,17     | 5,31        |
| `--dad`   | 5,10   | 5,32        | 4,63     | 4,70        |
| `--ciu`   | 6,20   | 6,47        | 5,63     | 5,55        |

Text blanc sobre color: `--gov` 5,92, `--par` 7,67, `--mun` 5,95, `--dad` 5,32, `--ciu` 6,47 i `--ink` 18,04. El to clar del ple municipal fa 3,48 sobre blanc, prou per a un element gràfic (3:1). Els tres tons dels trams de retard fan 3,58, 6,47 i 14,26 sobre blanc. El més clar fa 3,43 sobre `--bg` i 3,07 sobre `--ciu-tint`, que és la pista de la barra. `--hair` fa 1,28 sobre blanc: no pot ser l'únic límit d'un element que s'ha de veure.

- **Focus visible:** contorn de 2px en `--gov`, amb 3px de separació.
- **Objectius tàctils de 44px** com a mínim: enllaços de la navegació i del peu, xips, botons, resums de `.explica` i files dels gràfics.
- **De 320px en amunt**, la pàgina no es desplaça mai en horitzontal.
- **Text al 200 %:** les condicions `@media` van en `em` i les composicions que depenen de l'espai fan servir `@container` (en `em` o `rem`), perquè es tornin a apilar abans que el text quedi encongit.
- **Teclat:** tot el que fa el ratolí es pot fer amb el teclat. El moviment no amaga mai l'element que té el focus (§2.4).
- **Gràfics i SVG:** cada un té el seu equivalent en text (§3, Gràfics).
- Cada camp té una etiqueta, encara que no es vegi (un `<label>` amb `.visualment-amagat`, o `aria-label`). El text d'exemple del camp (`placeholder`) no fa d'etiqueta.
- Cada pàgina comença amb «Salta al contingut», que només es veu amb el focus. La barra fixa no tapa mai l'element amb el focus (`scroll-padding-top: 5rem`).
- L'idioma de la pàgina és `lang="ca"`.

## 6. El que no es fa

Són els recursos que fan que una web sembli feta per IA, o que no ajuden a entendre res.

- Vores a les targetes. La targeta es separa amb l'ombra suau.
- Degradats de color, al fons o als títols.
- Emojis com a icones.
- Gràfics decoratius que no responen cap pregunta, o que no tenen el text al costat.
- Colors de partit inventats, o colors de la font fora del costat del nom.
- Enllaços en blau o en el color d'una institució.
- `transition: all`, i animacions de propietats que no siguin `transform` o `opacity` en una entrada.
- Moviment a cada desplaçament, o animacions que es repeteixen cada vegada que tornes a passar per un lloc.
- Etiquetes en majúscules i monoespaiada damunt de cada secció, o en forma de píndola damunt de cada bloc.
- Fletxes «→» com a vinyetes de llista, ombres dures desplaçades, subratllats de retolador i tot centrat.

## 7. Com canviar aquest document

Una regla nova surt d'una correcció o d'una decisió de la persona que porta el projecte, i diu per què. Per incorporar-la, fes servir la skill `learn-taste`. Si canvia un token, canvia alhora `global.css`, aquest document i, si és un color, `pinta.ts`. Si la regla es pot comprovar amb codi (un color fora de la taula, un `transition: all`), proposa també una regla de lint.

### Pendent

Ara no hi ha cap desajust conegut entre aquest document i el codi. Quan se'n trobi un, s'apunta aquí i es corregeix al codi, no al document.
