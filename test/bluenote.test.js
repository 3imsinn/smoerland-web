import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { execFileSync } from 'node:child_process';

test('Bluenote sync preserves IDs and discovers nested books without editing Markdown', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'smoerland-bn-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  for (const entry of ['content', 'templates', 'site.config.json', 'bluenote.json']) {
    await fs.cp(path.resolve(import.meta.dirname, '..', entry), path.join(root, entry), { recursive: true });
  }
  const read = () => fs.readFile(path.join(root, 'bluenote.json'), 'utf8');
  const sync = () => execFileSync(process.execPath, [path.resolve(import.meta.dirname, '../scripts/bluenote.js')], { cwd: root });
  const original = JSON.parse(await read());
  const home = original.nodes.find(n => n.file === 'content/home.md');
  assert.equal(home.url, '/');
  const file = 'content/books/test/neu.md';
  const source = '---\ntitle: Neuer Titel\ntemplate: book\n---\n\nText\n';
  await fs.mkdir(path.join(root, 'content/books/test'), { recursive: true });
  await fs.writeFile(path.join(root, file), source);
  sync();
  const first = await read();
  const { nodes } = JSON.parse(first);
  assert.equal(nodes.find(n => n.url === '/').id, home.id);
  const added = nodes.find(n => n.file === file);
  assert.equal(added.parent, 'books');
  assert.equal(added.url, '/books/test/neu/');
  assert.equal(added.title, 'Neuer Titel');
  sync();
  assert.equal(await read(), first);
  assert.equal(await fs.readFile(path.join(root, file), 'utf8'), source);
});
