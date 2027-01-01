import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

test('no browser test can be heard: all start from the silent one in app.mjs', async () => {
  for (const folder of ['browser', 'screens']) for (const file of await readdir(new URL(`./${folder}/`, import.meta.url))) {
    if (!file.endsWith('.spec.mjs')) continue;
    const code = await readFile(new URL(`./${folder}/${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(code, /from '@playwright\/test'/, file);
  }
});
