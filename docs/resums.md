# `resums.json`: què va passar a cada sessió del Ple

Un resum en català planer de cada sessió del Ple de la legislatura en curs, perquè qualsevol persona entengui de què es va parlar i què es va decidir sense haver de llegir l'ordre del dia sencer. **L'escriu un model d'IA**, no el Parlament ni ningú del projecte. El text que val és sempre el del Parlament, enllaçat a cada resum. Les regles són a [NEUTRALITAT.md](../NEUTRALITAT.md) §5.

## Què llegeix el model

Només els punts de la sessió tal com són a `activitat.json`: el número, el caràcter i la data de la sessió, i el títol i l'acord de cada punt. [`entrada`](../src/resums.ts) ho escriu sempre igual. El model no fa cerques ni llegeix cap altra web, i no veu vots ni assistència, perquè el Parlament no els publica (vegeu [institucions.md](institucions.md#activitatjson)).

## Com es fa

- **Model:** Claude Sonnet 5.5 (`claude-sonnet-5-5`), d'Anthropic.
- **Instruccions:** `INSTRUCCIONS` a [src/resums.ts](../src/resums.ts). Es publiquen tal com són a `resums.json` i a la [metodologia](https://finestraoberta.cat/metodologia/#resums).
- **Qui els escriu i quan:** el workflow de dades no crida cap API. El model escriu els resums fora del workflow, en lots petits, i es desen a [fonts/resums-ple.json](../fonts/resums-ple.json) en una pull request. Un segon model, sense el context del primer, compara cada resum amb els punts oficials: res que no hi sigui, cap xifra mal comptada, cap valoració i cap punt posat com a decidit si només és d'un tipus. Els resums que no passen es tornen a escriure sencers.
- **Sessions noves:** una sessió nova no té resum fins que se n'escriu un i s'afegeix a `fonts/resums-ple.json` en una pull request. Mentrestant, surt a `sense_resum`.

## Què es comprova en publicar

El [workflow de dades](../.github/workflows/dades.yml) publica un resum de `fonts/resums-ple.json` només si:

- l'empremta és la de la sessió d'ara: els mateixos punts, les mateixes instruccions i el mateix model;
- té un sol paràgraf i 299 paraules com a màxim;
- no té cap paraula en castellà;
- no fa servir una de les paraules que jutgen de `VALORACIONS` («polèmic», «històric», «fracàs»…) que no surti als punts oficials amb la mateixa paraula al davant. «Memòria històrica» en el títol d'una llei no és una valoració; «una sessió històrica», sí.

Si una sessió canvia (uns punts nous o uns acords que s'actualitzen), el seu resum ja no correspon i surt a `sense_resum` amb el motiu fins que se'n tingui un de nou. Cap sessió sense resum no atura la publicació de les dades oficials: el registre de la tasca ho avisa amb un `warning`.

## Camps

- `avis`: que el text és d'una IA i com es calcula l'empremta.
- `model` i `instruccions`: el model que els ha escrit i les instruccions exactes.
- `resums`: un per sessió, de la més nova a la més antiga.
  - `sessio` i `data`: el número i el dia de la sessió, com a `activitat.json`.
  - `font`: els acords de la sessió al web del Parlament.
  - `model`: el model que l'ha escrit.
  - `generat`: el dia que es va escriure el resum.
  - `empremta`: el SHA-256 de `JSON.stringify([model, instruccions, entrada])`.
  - `text`: el resum.
- `sense_resum`: les sessions sense resum publicat, amb `sessio`, `empremta` i `motiu`.

## Com comprovar un resum

El text d'un model no es pot reproduir byte a byte com les dades. El que sí que es pot comprovar és que el resum correspon a la sessió publicada i a les instruccions publicades:

```sh
node -e '
import("./src/resums.ts").then(async ({ empremta }) => {
  const fs = await import("node:fs");
  const { sessions } = JSON.parse(fs.readFileSync("dades/activitat.json"));
  const { resums } = JSON.parse(fs.readFileSync("dades/resums.json"));
  for (const r of resums)
    console.log(r.sessio, empremta(sessions.find((s) => s.numero === r.sessio)) === r.empremta);
});'
```

`resums.json` també porta una atestació de GitHub, com `procedencia.json`, que diu quin workflow i quin commit de `main` l'han escrit.

## Els resums de les iniciatives legislatives populars

Cada ILP que ja té el text publicat té també un resum del que proposa, a `ilp` de `resums.json`. Es fan igual que els del Ple, amb aquestes diferències:

- **Què llegeix el model:** el text de la proposició de llei (títol, exposició de motius i articulat) del PDF del BOPC que diu `text_oficial` a `iniciatives.json`, a partir de la pàgina de l'enllaç. No llegeix res més.
- **Instruccions:** `INSTRUCCIONS_ILP` a [src/resums.ts](../src/resums.ts). Demanen que es digui què canviaria la llei en condicional, que les raons de l'exposició de motius s'atribueixin a la comissió promotora, que no es nomeni cap persona i 120 paraules com a màxim.
- **On es desen:** [fonts/resums-ilp.json](../fonts/resums-ilp.json), en una pull request, amb la mateixa revisió d'un segon model.
- **Què es comprova en publicar:** l'empremta, que és el SHA-256 de `JSON.stringify([model, instruccions, sha256 del PDF])`; un sol paràgraf; 120 paraules com a màxim; cap paraula en castellà, i cap paraula de `VALORACIONS` que no surti al títol de la ILP. El workflow no llegeix el PDF, només en compara l'empremta: si el Parlament el canvia, el resum ja no es publica.
- **Camps de `ilp`:** `avis`, `model`, `instruccions`, `resums` (amb `expedient`, `font`, que és el PDF, `model`, `generat`, `empremta` i `text`) i `sense_resum` (amb `expedient` i `motiu`). Una ILP sense el text publicat surt a `sense_resum`.

## Les descripcions de les lleis i els decrets llei

Cada llei i cada decret llei de `normes` d'`activitat.json` té una descripció curta del que fa, a `normes` de `resums.json`. Es fan igual que els resums de les ILP, amb aquestes diferències:

- **Què llegeix el model:** el títol i el text de la norma tal com es va publicar al DOGC, de la disposició original en XML (`/dof/cat/xml` de l'URI ELI, [`textOriginal`](../src/resums.ts)): el preàmbul i l'articulat, sense les etiquetes HTML. Si el text passa de 20.000 caràcters, només en llegeix els primers 20.000. La disposició original no canvia quan la norma es modifica.
- **Instruccions:** `INSTRUCCIONS_NORMES` a [src/resums.ts](../src/resums.ts). Demanen que es digui què fa la norma sense repetir-ne el títol, que les raons del preàmbul s'hi atribueixin, que no es nomeni cap persona ni cap partit i 60 paraules com a màxim.
- **On es desen:** [fonts/resums-normes.json](../fonts/resums-normes.json), en una pull request, amb la mateixa revisió d'un segon model.
- **Què es comprova en publicar:** l'empremta, que és el SHA-256 de `JSON.stringify([model, instruccions, url, títol])`; un sol paràgraf; 60 paraules com a màxim; cap paraula en castellà, i cap paraula de `VALORACIONS` que no surti al títol de la norma. Una norma nova surt a `sense_resum` fins que se n'escriu la descripció.
- **Camps de `normes`:** `avis`, `model`, `instruccions`, `resums` (amb `url`, que és l'URI ELI d'`activitat.json`, `font`, que és l'XML que ha llegit el model, `model`, `generat`, `empremta` i `text`) i `sense_resum` (amb `url` i `motiu`).
