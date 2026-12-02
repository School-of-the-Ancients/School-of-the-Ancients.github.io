import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = name => readFileSync(new URL(`../${name}`, import.meta.url));
const documents = [
  'assets/school-of-the-ancients-technical-report.pdf',
  'assets/school-of-the-ancients-slides.pdf',
];

test('the homepage links to the published report and slides', () => {
  const home = read('index.html').toString('utf8');
  for (const name of documents) {
    assert.ok(home.includes(`href="/${name}"`), name);
    assert.equal(read(name).subarray(0, 5).toString('latin1'), '%PDF-', name);
  }
});

test('the report and slides are listed for automated readers and in the media notes', () => {
  const llms = read('llms.txt').toString('utf8');
  const sitemap = read('sitemap.xml').toString('utf8');
  const notes = read('assets/README.md').toString('utf8');
  for (const name of documents) {
    assert.ok(llms.includes(`https://schooloftheancients.com/${name}`), name);
    assert.ok(sitemap.includes(`https://schooloftheancients.com/${name}`), name);
    assert.ok(notes.includes(name.replace('assets/', '')), name);
  }
  assert.match(read('RIGHTS.md').toString('utf8'), /technical report and overview slides/);
});
