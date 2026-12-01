// Files sintètiques amb la forma de les de Dades obertes de Catalunya del 22/11/2026 (registre d'ens
// locals i composició dels plens). Els municipis i les persones són inventats.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { construirAjuntaments, ENS_LOCALS, PLENS } from './ajuntaments.ts';
import type { Fetch } from './comun.ts';

const META = {
  name: 'Conjunt',
  attribution: 'Secretaria de Governs Locals',
  rowsUpdatedAt: 1795235416,
};

const MUNICIPIS = [
  {
    codi_ens: '0899990001',
    nom_complert: 'Vilanova de Prova',
    comarca: 'Comarca A',
    provincia: 'Barcelona',
    cens: '1200',
    any_cens: '2025',
    web: 'http://www.exemple.cat',
    president: 'Persona U',
    carrec_president: 'Alcalde President',
    partitpol: 'P1',
    data_actualitzacio: '2024-07-21T00:00:00.000',
  },
  {
    codi_ens: '1799980002',
    nom_complert: 'Àger de Prova',
    comarca: 'Comarca B',
    provincia: 'Girona',
  },
];

const ELECTES = [
  {
    codi_10: '0899990001',
    nom_ens: 'Ajuntament de Vilanova de Prova',
    nom: 'PERSONA U',
    carrec: 'Alcalde President',
    area: 'Hisenda',
    partit_politic: 'P1',
    ordre: '1',
    data_nomenament: '2023-06-17T00:00:00.000',
  },
  {
    codi_10: '0899990002',
    nom_ens: 'Ajuntament de Vilanova de Prova',
    nom: 'Persona Dos',
    carrec: 'Regidora',
    partit_politic: 'P2',
    ordre: '2',
  },
  { codi_10: '1799980002', nom_ens: "Ajuntament d'Àger de Prova", ordre: '1' },
];

function fake(municipis: object[] = MUNICIPIS, electes: object[] = ELECTES) {
  const fetchImpl: Fetch = async (input) => {
    const url = String(input);
    if (url.includes('/api/views/')) return Response.json(META);
    if (url.includes(`/resource/${ENS_LOCALS}.json`)) return Response.json(municipis);
    if (url.includes(`/resource/${PLENS}.json`)) return Response.json(electes);
    return new Response('no', { status: 404 });
  };
  return { fetchImpl };
}

test('cada municipi surt amb el seu ple, en l’ordre de la font, i amb els mateixos camps', async () => {
  const { fetchImpl } = fake();
  const resultat = await construirAjuntaments(fetchImpl);
  assert.equal(resultat.data_dades, '2026-11-21');
  assert.deepEqual(
    resultat.municipis.map((m) => m.nom),
    ['Àger de Prova', 'Vilanova de Prova'],
  );
  const [ager, vilanova] = resultat.municipis;
  assert.deepEqual(vilanova, {
    codi: '089999',
    nom: 'Vilanova de Prova',
    ajuntament: 'Ajuntament de Vilanova de Prova',
    comarca: 'Comarca A',
    provincia: 'Barcelona',
    habitants: 1200,
    any_habitants: 2025,
    web: 'http://www.exemple.cat',
    alcalde: {
      nom: 'Persona U',
      sense_persona: false,
      carrec: 'Alcalde President',
      partit: 'P1',
      data_actualitzacio: '2024-07-21',
      coincideix_amb_ple: true,
    },
    ple: [
      {
        nom: 'PERSONA U',
        sense_persona: false,
        carrec: 'Alcalde President',
        area: 'Hisenda',
        partit: 'P1',
        ordre: 1,
        data_nomenament: '2023-06-17',
      },
      {
        nom: 'Persona Dos',
        sense_persona: false,
        carrec: 'Regidora',
        area: null,
        partit: 'P2',
        ordre: 2,
        data_nomenament: null,
      },
    ],
  });
  // Un seient que la font dona sense nom es publica amb els camps buits, no s'amaga.
  assert.deepEqual(ager!.habitants, null);
  assert.deepEqual(ager!.web, null);
  assert.deepEqual(ager!.ple, [
    {
      nom: null,
      sense_persona: false,
      carrec: null,
      area: null,
      partit: null,
      ordre: 1,
      data_nomenament: null,
    },
  ]);
  // El registre tampoc no en dona l'alcalde, i ningú del ple no té càrrec d'alcalde.
  assert.deepEqual(ager!.alcalde, {
    nom: null,
    sense_persona: false,
    carrec: null,
    partit: null,
    data_actualitzacio: null,
    coincideix_amb_ple: null,
  });
});

test('el nom del registre coincideix amb el del ple encara que l’escriguin diferent', async () => {
  const municipis = [{ ...MUNICIPIS[0]!, president: 'Persona Úna Tres' }, MUNICIPIS[1]!];
  const electes = [{ ...ELECTES[0]!, nom: 'PERSONA UNA I TRES (Ind.)' }, ...ELECTES.slice(1)];
  const { fetchImpl } = fake(municipis, electes);
  const [, vilanova] = (await construirAjuntaments(fetchImpl)).municipis;
  assert.equal(vilanova!.alcalde.coincideix_amb_ple, true);
  // Cada font conserva el nom tal com l'escriu.
  assert.equal(vilanova!.alcalde.nom, 'Persona Úna Tres');
  assert.equal(vilanova!.ple[0]!.nom, 'PERSONA UNA I TRES (Ind.)');
});

test('si el registre i el ple donen noms diferents, es publiquen tots dos i no se’n tria cap', async () => {
  const municipis = [
    { ...MUNICIPIS[0]!, president: 'Persona Dos', partitpol: 'P2' },
    MUNICIPIS[1]!,
  ];
  const { fetchImpl } = fake(municipis);
  const [, vilanova] = (await construirAjuntaments(fetchImpl)).municipis;
  assert.equal(vilanova!.alcalde.nom, 'Persona Dos');
  assert.equal(vilanova!.alcalde.partit, 'P2');
  assert.equal(vilanova!.alcalde.coincideix_amb_ple, false);
  // El ple queda igual: Persona Dos hi és com a regidora i PERSONA U com a alcalde.
  assert.deepEqual(
    vilanova!.ple.map((p) => [p.nom, p.carrec]),
    [
      ['PERSONA U', 'Alcalde President'],
      ['Persona Dos', 'Regidora'],
    ],
  );
});

test('un tinent d’alcalde no compta com a alcalde del ple', async () => {
  const electes = [{ ...ELECTES[0]!, carrec: "1r Tinent d'Alcalde" }, ...ELECTES.slice(1)];
  const { fetchImpl } = fake(MUNICIPIS, electes);
  const [, vilanova] = (await construirAjuntaments(fetchImpl)).municipis;
  assert.equal(vilanova!.alcalde.coincideix_amb_ple, null);
  assert.equal(vilanova!.alcalde.nom, 'Persona U');
});

test('un nom que és l’estat del seient es publica tal com és i es marca', async () => {
  const electes = [
    ELECTES[0]!,
    { ...ELECTES[1]!, nom: "Pendent d'acreditacio Junta Electoral Central" },
    { ...ELECTES[2]!, nom: 'VACANT' },
  ];
  const { fetchImpl } = fake(MUNICIPIS, electes);
  const [ager, vilanova] = (await construirAjuntaments(fetchImpl)).municipis;
  assert.deepEqual(
    [...vilanova!.ple, ...ager!.ple].map((p) => [p.nom, p.sense_persona]),
    [
      ['PERSONA U', false],
      ["Pendent d'acreditacio Junta Electoral Central", true],
      ['VACANT', true],
    ],
  );
});

test('el ple va per l’ordre de la font, encara que vingui barrejat per codi', async () => {
  const electes = [{ ...ELECTES[0]!, ordre: '10' }, { ...ELECTES[1]!, ordre: '2' }, ELECTES[2]!];
  const { fetchImpl } = fake(MUNICIPIS, electes);
  const { municipis } = await construirAjuntaments(fetchImpl);
  assert.deepEqual(
    municipis[1]!.ple.map((p) => p.ordre),
    [2, 10],
  );
});

test('falla si dues persones del mateix ple tenen el mateix ordre', async () => {
  const electes = [ELECTES[0]!, { ...ELECTES[1]!, ordre: '1' }, ELECTES[2]!];
  const { fetchImpl } = fake(MUNICIPIS, electes);
  await assert.rejects(construirAjuntaments(fetchImpl), /mateix ordre/);
});

test('falla si el cens és buit, en lloc de publicar zero habitants', async () => {
  const { fetchImpl } = fake([{ ...MUNICIPIS[0]!, cens: '' }, MUNICIPIS[1]!]);
  await assert.rejects(construirAjuntaments(fetchImpl), /El cens no és un nombre/);
});

test('falla si hi ha els habitants sense l’any del padró', async () => {
  const { any_cens: _, ...senseAny } = MUNICIPIS[0]!;
  const { fetchImpl } = fake([senseAny, MUNICIPIS[1]!]);
  await assert.rejects(construirAjuntaments(fetchImpl), /no tots dos/);
});

test('falla si un municipi no té comarca', async () => {
  const { comarca: _, ...senseComarca } = MUNICIPIS[0]!;
  const { fetchImpl } = fake([senseComarca, MUNICIPIS[1]!]);
  await assert.rejects(construirAjuntaments(fetchImpl), /no té comarca/);
});

test('falla si un municipi no té ple', async () => {
  const { fetchImpl } = fake(MUNICIPIS, ELECTES.slice(0, 2));
  await assert.rejects(construirAjuntaments(fetchImpl), /Àger de Prova \(179998\) no té ple/);
});

test('falla si un ple no és de cap municipi del registre', async () => {
  const { fetchImpl } = fake(MUNICIPIS.slice(0, 1));
  await assert.rejects(construirAjuntaments(fetchImpl), /no són al registre: 179998/);
});

test('falla si un codi correspon a dos ajuntaments', async () => {
  const electes = [...ELECTES, { ...ELECTES[1], nom_ens: 'Ajuntament d’un altre lloc' }];
  const { fetchImpl } = fake(MUNICIPIS, electes);
  await assert.rejects(construirAjuntaments(fetchImpl), /089999 correspon a/);
});

test('falla si un municipi surt dues vegades al registre', async () => {
  const { fetchImpl } = fake([...MUNICIPIS, MUNICIPIS[0]!]);
  await assert.rejects(construirAjuntaments(fetchImpl), /089999 surt dues vegades/);
});

test('falla si un codi no té deu xifres', async () => {
  const { fetchImpl } = fake([{ ...MUNICIPIS[0]!, codi_ens: '08999' }, MUNICIPIS[1]!]);
  await assert.rejects(construirAjuntaments(fetchImpl), /Codi d'ens inesperat: 08999/);
});

test('falla si el cens no és un nombre', async () => {
  const { fetchImpl } = fake([{ ...MUNICIPIS[0]!, cens: 'molts' }, MUNICIPIS[1]!]);
  await assert.rejects(construirAjuntaments(fetchImpl), /El cens no és un nombre/);
});
