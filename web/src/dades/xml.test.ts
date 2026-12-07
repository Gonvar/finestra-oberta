import assert from 'node:assert/strict';
import { test } from 'node:test';
import { escapa, sitemap } from './xml.ts';
import { pagines } from './pagines.ts';
import { GET as mapa } from '../pages/sitemap.xml.ts';
import { GET as robots } from '../pages/robots.txt.ts';

test('escapa els cinc caràcters especials de l’XML', () => {
  assert.equal(escapa(`<a href="x">B & C l'altre</a>`), '&lt;a href=&quot;x&quot;&gt;B &amp; C l&apos;altre&lt;/a&gt;');
  assert.equal(escapa('&amp;'), '&amp;amp;');
});

test('el mapa porta una adreça absoluta per ruta, amb els accents codificats', () => {
  const xml = sitemap(['/', '/municipis/l-hospitalet/', '/parlament/una-persona-amb-accent-à/'], 'https://exemple.cat');
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<urlset /);
  assert.match(xml, /<loc>https:\/\/exemple\.cat\/<\/loc>/);
  assert.match(xml, /<loc>https:\/\/exemple\.cat\/parlament\/una-persona-amb-accent-%C3%A0\/<\/loc>/);
  assert.equal(xml.match(/<url>/g)!.length, 3);
});

test('sitemap.xml té totes les pàgines del web, i robots.txt hi apunta', async () => {
  const xml = await (await mapa({} as Parameters<typeof mapa>[0])).text();
  for (const { ruta } of pagines)
    assert.ok(xml.includes(`<loc>${escapa(new URL(ruta, 'https://finestraoberta.cat').href)}</loc>`), ruta);
  assert.equal(xml.match(/<url>/g)!.length, pagines.length);
  const text = await (await robots({} as Parameters<typeof robots>[0])).text();
  assert.match(text, /^Sitemap: https:\/\/finestraoberta\.cat\/sitemap\.xml$/m);
});
