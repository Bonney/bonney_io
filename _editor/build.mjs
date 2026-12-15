// Builds the site editor artifact into _editor/dist.
// Usage: node _editor/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dist = path.join(here, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const copy = (from, to = from) => {
  const dst = path.join(dist, to);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(path.join(root, from), dst);
};

// ---- Content -------------------------------------------------------------
const files = [];
const add = (p, group) => {
  const raw = read(p);
  files.push({ path: p, group, kind: p.endsWith('.md') ? 'md' : 'html', raw });
};
for (const dir of ['_posts', '_drafts']) {
  for (const f of fs.readdirSync(path.join(root, dir)).filter(f => f.endsWith('.md')).sort().reverse()) {
    add(`${dir}/${f}`, dir === '_posts' ? 'Posts' : 'Drafts');
  }
}
for (const p of ['index.html', 'resume.html', 'typography.md']) add(p, 'Pages');

const includes = {
  header: read('_includes/header.html'),
  footer: read('_includes/footer.html'),
};

// ---- Images --------------------------------------------------------------
const images = [];
const walk = dir => {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) walk(p);
    else if (/\.(png|jpe?g|webp|gif)$/i.test(e.name) && !/favicon/.test(e.name)) { images.push(p); copy(p); }
  }
};
['src/images', 'queue/images', 'wotter/images'].forEach(walk);

// ---- Site styles, scoped to .site -----------------------------------------
const order = [
  'colors.css', 'typography.css', 'sections.css', 'social-posts.css', 'base.css',
  'pylon-source/tokens.css', 'pylon-source/hstack.css', 'pylon-source/vstack.css',
  'pylon-source/row.css', 'pylon-source/list.css', 'pylon-source/spacer.css',
  'pylon-source/divider.css', 'pylon-source/text.css', 'pylon-source/view.css',
  'pylon-source/stretch.css',
];
let css = order.map(f => read(`src/styles/${f}`)).join('\n')
  .replace(/@import[^;]+;/g, '')
  .replace(/(^|[\s,}])(:root|html|body)(?=\s*[{,])/gm, '$1:scope');
const fonts = read('src/styles/fonts.css')
  .replace(/url\('\.\.\/fonts\/([^']+)'\)/g, (_, f) => `url('src/fonts/${f.replace(/ /g, '-')}')`);
fs.writeFileSync(path.join(dist, 'site.css'), `${fonts}\n@scope (.site) {\n${css}\n}\n`);
for (const f of [
  'IBMPlexSansVariable/IBM Plex Sans Var-Roman.woff2', 'IBMPlexSansVariable/IBM Plex Sans Var-Italic.woff2',
  'Charter/charter_regular.woff2', 'Charter/charter_italic.woff2', 'Charter/charter_bold.woff2', 'Charter/charter_bold_italic.woff2',
  'JetBrainsMono/JetBrainsMono-Regular.woff2', 'JetBrainsMono/JetBrainsMono-Italic.woff2',
  'JetBrainsMono/JetBrainsMono-Bold.woff2', 'JetBrainsMono/JetBrainsMono-BoldItalic.woff2',
]) copy(`src/fonts/${f}`, `src/fonts/${f.replace(/ /g, '-')}`);

// ---- Vendor + page -------------------------------------------------------
for (const f of fs.readdirSync(path.join(here, 'vendor'))) {
  fs.copyFileSync(path.join(here, 'vendor', f), path.join(dist, f));
}
fs.copyFileSync(path.join(here, 'editor.js'), path.join(dist, 'editor.js'));
const data = JSON.stringify({ files, includes, images, builtAt: new Date().toISOString() }).replace(/</g, '\\u003c');
const page = fs.readFileSync(path.join(here, 'index.html'), 'utf8').replace('/*__DATA__*/', () => data);
fs.writeFileSync(path.join(dist, 'index.html'), page);

const out = [];
const list = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? list(p) : out.push(path.relative(dist, p)); } };
list(dist);
fs.writeFileSync(path.join(here, 'dist-files.json'), JSON.stringify(out.map(p => ({ as: p, path: path.join(dist, p) })), null, 1));
console.log(`Built ${files.length} files, ${images.length} images, ${out.length} artifact files.`);
