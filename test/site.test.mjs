import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = fileURLToPath(new URL('../site', import.meta.url));
const pages = ['index.html', 'sponsor.html', 'metrics.html'];
const media = [
  'queen.mp4', 'tunnel.mp4', 'trails.mp4', 'city.mp4', 'colony.mp4', 'forest.mp4', 'developer.mp4',
  'queen.webp', 'city.webp', 'tunnel.webp', 'mark.webp', 'queen-portrait.webp',
  'builder-portrait.webp', 'scout-portrait.webp', 'watcher-portrait.webp', 'keeper-portrait.webp',
].map(name => 'media/' + name);
const allowed = new Set([...pages, ...media, 'CNAME', 'styles.css', 'films.js', 'guide.js', 'metrics.js']);

function inventory(root) {
  const files = new Set();
  function visit(path) {
    const stat = fs.lstatSync(join(root, path));
    assert.ok(!stat.isSymbolicLink(), 'Symlink: ' + path);
    if (stat.isDirectory() && (path === '' || path === 'media')) {
      for (const name of fs.readdirSync(join(root, path))) visit(path ? path + '/' + name : name);
      return;
    }
    assert.ok(stat.isFile() && allowed.has(path), 'Unreviewed file: ' + path);
    files.add(path);
  }
  visit('');
  return files;
}

function checkLinks(html, files, page = 'index.html') {
  const base = new URL(page, 'https://aetherantcolony.com/');
  for (const [tag, element] of html.matchAll(/<([a-z][\w-]*)\b[^>]*>/gi)) {
    for (const [, attr, double, single, bare] of tag.matchAll(/\s(href|src|poster)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
      const raw = double ?? single ?? bare;
      assert.ok(raw && !/[\\\s]|^\/\/|&(?:#|\w+;)/.test(raw), 'Unsafe URL: ' + raw);
      const url = new URL(raw, base);
      assert.ok(!url.username && !url.password && url.protocol === 'https:', 'Unsafe URL: ' + raw);
      if (element.toLowerCase() === 'a' && attr.toLowerCase() === 'href' && url.origin === 'https://github.com') continue;
      assert.equal(url.origin, base.origin, 'Remote resource: ' + raw);
      assert.ok(files.has(url.pathname.slice(1) || 'index.html'), 'Missing asset: ' + raw);
    }
  }
}

test('Pages contains only reviewed files, including all dynamically loaded films', () => {
  const files = inventory(site);
  for (const path of [...pages, ...media, 'styles.css', 'films.js', 'CNAME']) assert.ok(files.has(path), path);
  assert.equal(fs.readFileSync(join(site, 'CNAME'), 'utf8').trim(), 'aetherantcolony.com');
});

for (const page of pages) test(page + ' loads local assets and links securely', () => {
  const files = inventory(site);
  const html = fs.readFileSync(join(site, page), 'utf8');
  checkLinks(html, files, page);
  const policy = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/i)?.[1];
  assert.ok(policy, 'Missing content security policy');
  assert.deepEqual(policy.split(';').map(rule => rule.trim()).sort(), [
    "base-uri 'none'", "default-src 'none'", "form-action 'none'", "img-src 'self'",
    "media-src 'self'", "script-src 'self'", "style-src 'self'",
    ...(page === 'metrics.html' ? ['connect-src https://api.npmjs.org https://api.github.com https://registry.npmjs.org'] : []),
  ].sort());
});

test('private files and symlinks under approved names stop publication', t => {
  const dir = fs.mkdtempSync(join(tmpdir(), 'aether-site-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(join(dir, '.env'), 'fixture');
  assert.throws(() => inventory(dir), /Unreviewed file/);
  fs.renameSync(join(dir, '.env'), join(dir, 'index.html'));
  fs.symlinkSync('index.html', join(dir, 'sponsor.html'));
  assert.throws(() => inventory(dir), /Symlink/);
});

test('rejects unsafe navigation, remote scripts and broken poster paths', () => {
  const files = new Set(pages);
  checkLinks('<a href="/#install"><a href="sponsor.html"><a href="https://github.com/calcosmic/Aether">', files);
  for (const url of ['javascript:void(0)', 'http://github.com', '//github.com', 'https://github.com@other.example']) {
    assert.throws(() => checkLinks(`<a href="${url}">`, files), /Unsafe URL/);
  }
  assert.throws(() => checkLinks('<script src=https://github.com/app.js></script>', files), /Remote resource/);
  assert.throws(() => checkLinks("<video poster='media/missing.webp'>", files), /Missing asset/);
});
