import assert from 'node:assert/strict';
import { test } from 'node:test';
import { textSobre } from './distintius.ts';

test('textSobre: tinta sobre els colors clars i blanc sobre els foscos', () => {
  assert.equal(textSobre('#7DBCEC'), '#14161f');
  assert.equal(textSobre('#D0DF00'), '#14161f');
  assert.equal(textSobre('#88016A'), '#ffffff');
  assert.equal(textSobre('#0069AA'), '#ffffff');
});
