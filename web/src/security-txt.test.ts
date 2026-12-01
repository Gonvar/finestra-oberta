import assert from 'node:assert/strict';
import test from 'node:test';
import { GET } from './pages/.well-known/security.txt.ts';

test('security.txt té un contacte i caduca d’aquí a menys d’un any (RFC 9116)', async () => {
  const resposta = await GET({} as Parameters<typeof GET>[0]);
  const text = await resposta.text();
  assert.match(
    text,
    /^Contact: https:\/\/github\.com\/Gonvar\/finestra-oberta\/security\/advisories\/new$/m,
  );
  const expires = text.match(/^Expires: (\S+)$/m);
  assert.ok(expires);
  const caduca = Date.parse(expires[1]);
  assert.ok(caduca > Date.now());
  assert.ok(caduca < Date.now() + 365 * 24 * 60 * 60 * 1000);
});
