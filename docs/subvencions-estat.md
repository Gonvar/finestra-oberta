# Subvencions de l'Estat a Catalunya

Les subvencions i els ajuts que l'Administració General de l'Estat concedeix a Catalunya surten de la [Base de Dades Nacional de Subvencions](https://www.infosubvenciones.es/bdnstrans/GE/es/concesiones) (BDNS). La publica la Intervenció General de l'Administració de l'Estat (IGAE), del Ministeri d'Hisenda, al Sistema Nacional de Publicitat de Subvencions i Ajuts Públics, amb una [API pública i sense clau](https://www.infosubvenciones.es/bdnstrans/GE/es/doc).

## Per què aquesta font

La BDNS té les concessions de totes les administracions. Les de la Generalitat i les dels ens locals catalans ja són al Registre d'ajuts i subvencions de Catalunya (RAISC), a Dades obertes de Catalunya. Les de l'Estat (ministeris, l'Agència Estatal d'Investigació, l'ICAA, el SEPE…) no són a cap altra font oficial de [NEUTRALITAT.md](../NEUTRALITAT.md).

## Què se'n llegeix

Només les concessions que compleixen aquests tres criteris, tots filtres de la mateixa API (`/concesiones/busqueda`):

- `tipoAdministracion=C`: les ha concedit l'Administració de l'Estat. Les autonòmiques i les locals no es llegeixen, perquè ja són al RAISC i es duplicarien.
- `regiones=49,50,51,52,53`: la regió de la concessió és Catalunya (ES51) o una de les seves quatre províncies (ES511 a ES514), segons el catàleg `/regiones` de la mateixa API.
- La data de concessió és de l'any en curs.

Del 1/1 al 6/12/2026 en surten 26.476.

## Condicions d'ús

L'[avís legal](https://www.infosubvenciones.es/bdnstrans/GE/es/avisolegal) permet la reutilització, també comercial, amb aquestes condicions:

- Cal citar l'origen: «Origen de los datos: Intervención General de la Administración del Estado».
- Cal dir la data de l'última actualització quan el document original la porta.
- No es pot desnaturalitzar el sentit de la informació ni suggerir que la IGAE dona suport a la reutilització.
- Les dades personals només es poden reutilitzar per controlar l'actuació dels gestors públics, que és la finalitat d'aquest projecte. La publicitat de les concessions a persones físiques es limita a l'any de la concessió i el següent.

Per això les persones físiques no s'hi publiquen amb el nom, i només se'n compten les concessions i l'import. El nom només es publica si el NIF és d'una persona jurídica, sense el NIF, com als contractes. La BDNS emmascara el NIF de les persones físiques (`***1234**`), i els NIF que no són d'entitat, com els que comencen per K, L o M, també es compten sense nom.

## La còpia de cada resposta

La còpia de cada resposta que es desa a `captures/` (vegeu [institucions.md](institucions.md#com-comprovar-que-les-dades-són-de-la-font)) es publica per sempre. La BDNS dona el nom sencer de les persones físiques darrere del NIF emmascarat (`***1234** NOM COGNOMS`), i aquesta còpia el publicaria més enllà del termini de l'avís legal. Per això no és la resposta exacta de la font. Abans de desar-la, `netejaResposta` (`src/subvencions-estat.ts`):

- només hi deixa els camps de cada concessió que fa servir el codi: `id`, `fechaConcesion`, `beneficiario`, `importe`, `ayudaEquivalente`, `numeroConvocatoria`, `convocatoria`, `nivel1`, `nivel2` i `nivel3`, i de la resposta, `content`, `totalElements` i `last`;
- posa `null` al `beneficiario` quan el NIF no és d'una persona jurídica.

A `procedencia.json`, aquestes còpies porten `"netejada": true`. El JSON es genera a partir de la còpia netejada, i per això qualsevol persona el pot tornar a generar idèntic. El que no es pot comprovar amb la còpia és que la BDNS donés aquests valors. Per comprovar-ho, cal tornar a consultar la font, com a la comprovació 3 d'[institucions.md](institucions.md#com-comprovar-que-les-dades-són-de-la-font).
