import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { buildSite } from './build.js';

const { pages } = await buildSite();
const file = 'bluenote.json';
const current = await fs.readFile(file, 'utf8').catch(error => {
  if (error.code !== 'ENOENT') throw error;
});
const project = current ? JSON.parse(current) : {
  version: 1, id: randomUUID(), kind: 'website', name: 'Smoerland Verlag',
  contentPath: 'content', mediaPath: 'assets', remote: 'origin', branch: 'main',
  previewUrl: 'http://127.0.0.1:4175', nodes: []
};
if (project.kind !== 'website' || project.contentPath !== 'content' || project.version !== 1)
  throw new Error('Unbekanntes Bluenote-Projekt');
const entries = new Map(pages.map(page => ['content/' + page.relativePath.split(path.sep).join('/'), page]));
const books = project.nodes.find(node => node.type === 'part' && node.id === 'books');
if (!books && !current) project.nodes.push({ id: 'books', title: 'Bücher', type: 'part', parent: null });
for (const node of project.nodes) {
  if (!node.file) continue;
  const page = entries.get(node.file);
  if (!page) throw new Error('Fehlende oder doppelte Seite in bluenote.json: ' + node.file);
  node.title = page.title;
  node.url = page.url;
  entries.delete(node.file);
}
for (const [file, page] of entries) {
  const node = {
    id: randomUUID(), type: 'page', title: page.title, file, url: page.url,
    parent: file.startsWith('content/books/') && (books || !current) ? 'books' : null
  };
  if (page.url === '/') project.nodes.unshift(node);
  else project.nodes.push(node);
}
const next = JSON.stringify(project, null, 2) + '\n';
if (current !== next) {
  const tmp = file + '.' + randomUUID();
  await fs.writeFile(tmp, next, { flag: 'wx' });
  await fs.rename(tmp, file);
}
console.log(pages.length + ' Seiten in bluenote.json');
