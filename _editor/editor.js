{
const $ = s => document.querySelector(s);
const DATA = JSON.parse($('#data').textContent);
const LS = {
  get(k) { try { return localStorage.getItem('bcc-ed:' + k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem('bcc-ed:' + k) : localStorage.setItem('bcc-ed:' + k, v); } catch {} },
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const oh = e => e.outerHTML.replace(/ style=""/g, '');
const docId = p => p.replace(/[^\w.-]/g, '_');

// ---------- Files ----------
const files = DATA.files.map(f => ({ ...f, orig: f.raw, cur: f.raw, saved: null, isNew: false }));
for (const f of files) { const d = LS.get('draft:' + f.path); if (d != null && d !== f.orig) f.cur = d; }
try {
  const extra = JSON.parse(LS.get('newfiles') || '[]');
  for (const n of extra) if (!files.some(f => f.path === n.path)) files.push({ path: n.path, group: n.group, kind: 'md', orig: '', cur: LS.get('draft:' + n.path) ?? n.raw, saved: null, isNew: true });
} catch {}
const byPath = p => files.find(f => f.path === p);

// ---------- Front matter ----------
const FM_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
function splitFM(raw) {
  const m = raw.match(FM_RE);
  return m ? { fm: m[1], body: raw.slice(m[0].length) } : { fm: null, body: raw };
}
const unq = v => {
  v = v.trim();
  if (/^".*"$/.test(v)) { try { return JSON.parse(v); } catch { return v.slice(1, -1); } }
  if (/^'.*'$/.test(v)) return v.slice(1, -1).replace(/''/g, "'");
  return v;
};
const yq = v => (/^[\s"'\[{>|*&!%@`#-]|: | #|:$|^\s|\s$/.test(v) || v === '') ? JSON.stringify(v) : v;
function parseFM(fm) {
  const lines = fm == null ? [] : fm.split(/\r?\n/);
  const o = { has: fm != null, title: '', date: '', tIdx: -1, dIdx: -1, tLine: null, dLine: null, rest: [] };
  lines.forEach((l, i) => {
    let m;
    if ((m = l.match(/^title:[ \t]*(.*)$/))) { o.title = unq(m[1]); o.tIdx = i; o.tLine = l; }
    else if ((m = l.match(/^date:[ \t]*(.*)$/))) { o.date = unq(m[1]); o.dIdx = i; o.dLine = l; }
    else o.rest.push(l);
  });
  o.t0 = o.title; o.d0 = o.date;
  return o;
}
function buildFM(o) {
  const lines = o.rest.slice();
  const put = (idx, line) => { if (idx < 0) idx = 0; lines.splice(Math.min(idx, lines.length), 0, line); };
  const items = [];
  if (o.tIdx >= 0 || o.title) items.push([o.tIdx >= 0 ? o.tIdx : 0, o.title === o.t0 && o.tLine ? o.tLine : 'title: ' + yq(o.title)]);
  if (o.dIdx >= 0 || o.date) items.push([o.dIdx >= 0 ? o.dIdx : 1, o.date === o.d0 && o.dLine ? o.dLine : 'date: ' + o.date]);
  items.sort((a, b) => a[0] - b[0]).forEach(([i, l]) => put(i, l));
  return lines.join('\n');
}

// ---------- Liquid protection ----------
const TOK = i => `⟦lq${i}⟧`;
const TOK_RE = /⟦lq(\d+)⟧/g;
function protect(src, st) {
  if (st.kind === 'md') {
    src = src.replace(/\{\{\s*["']([^"']+)["']\s*\|\s*relative_url\s*\}\}/g, (_, p) => { st.rel.add(p); return p; });
  }
  const keep = m => TOK(st.liquid.push(m) - 1);
  return src
    .replace(/\{%-?\s*(if|unless|for|case|capture|comment|raw)\b[\s\S]*?\{%-?\s*end\1\s*-?%\}/g, keep)
    .replace(/\{%[\s\S]*?%\}|\{\{[\s\S]*?\}\}/g, keep);
}
const restore = (s, st) => s.replace(TOK_RE, (_, i) => st.liquid[+i] ?? '');

function chipify(root, st) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const hits = [];
  for (let n; (n = walker.nextNode());) if (n.data.includes('⟦lq') && !n.parentElement.closest('textarea')) hits.push(n);
  for (const n of hits) {
    const frag = document.createDocumentFragment();
    let last = 0;
    n.data.replace(TOK_RE, (m, i, off) => {
      if (off > last) frag.append(n.data.slice(last, off));
      const raw = st.liquid[+i] ?? '';
      const block = raw.includes('\n');
      const c = document.createElement(block ? 'div' : 'span');
      c.className = 'lq'; c.contentEditable = 'false'; c.dataset.t = m; c.title = raw;
      c.textContent = raw.replace(/\s+/g, ' ').slice(0, block ? 140 : 70) + (raw.length > (block ? 140 : 70) ? ' …' : '');
      frag.append(c);
      last = off + m.length;
    });
    if (last < n.data.length) frag.append(n.data.slice(last));
    n.replaceWith(frag);
  }
}

// ---------- Images ----------
function fixImgs(root) {
  for (const img of root.querySelectorAll('img')) {
    const s = img.getAttribute('src') || '';
    if (s.startsWith('/') && !s.startsWith('//')) { img.dataset.o = s; img.setAttribute('src', s.slice(1)); }
  }
}

// ---------- Markdown ----------
let ST = null; // open-file state
const md = new marked.Marked({
  gfm: true,
  renderer: {
    html(t) {
      if (!t.block) return false;
      const i = ST.raws.push(t.raw.replace(/\s+$/, '')) - 1;
      return `<div class="rawblock" data-r="${i}"></div>\n`;
    },
  },
});
const td = new TurndownService({ headingStyle: 'atx', hr: '---', bulletListMarker: '-', codeBlockStyle: 'fenced', emDelimiter: '*', strongDelimiter: '**' });
td.use(turndownPluginGfm.gfm);
td.keep(['mark', 'u', 'small', 'sub', 'sup', 'ins', 'cite', 'var', 'abbr', 'kbd', 'samp']);
td.escape = s => s.replace(/(\S)\u00a0(?=\S)/g, '$1 ').replace(/\\/g, '\\\\').replace(/^(\s*)(#{1,6} |> |[-+*] |\d+\. )/gm, '$1\\$2');
td.addRule('raw', { filter: n => n.classList?.contains('rawblock'), replacement: (_, n) => '\n\n' + ST.raws[+n.dataset.r] + '\n\n' });
td.addRule('liquid', { filter: n => n.classList?.contains('lq'), replacement: (_, n) => n.dataset.t });
td.addRule('img', {
  filter: 'img',
  replacement: (_, n) => {
    const src = n.dataset.o || n.getAttribute('src') || '';
    const alt = (n.getAttribute('alt') || '').replace(/]/g, '\\]');
    return `![${alt}](${src})`;
  },
});
td.addRule('li', {
  filter: 'li',
  replacement: (c, n, o) => {
    c = c.replace(/^\n+/, '').replace(/\n+$/, '\n');
    const p = n.parentNode;
    let pre = o.bulletListMarker + ' ';
    if (p.nodeName === 'OL') { const st = +(p.getAttribute('start') || 1); pre = (st + [...p.children].indexOf(n)) + '. '; }
    c = c.replace(/\n/gm, '\n' + ' '.repeat(pre.length));
    return pre + c + (n.nextSibling && !/\n$/.test(c) ? '\n' : '');
  },
});
td.addRule('prePlain', {
  filter: n => n.nodeName === 'PRE' && !n.querySelector('code'),
  replacement: (_, n) => '\n\n```\n' + n.textContent.replace(/\n$/, '') + '\n```\n\n',
});

function pylonPreview(html) {
  const tags = 'list|vstack|hstack|row|view';
  const re = new RegExp(`(<(${tags})\\b[^>]*>)((?:(?!<\\/?(?:${tags})\\b)[\\s\\S])*?)(<\\/\\2>)`);
  const parts = [];
  for (let m; (m = html.match(re));) {
    const inner = m[3].split('\n').map(l => {
      const s = l.trim();
      return !s || s.startsWith('<') || s.startsWith('\x01') ? l : `<text>${md.parseInline(s)}</text>`;
    }).join('\n');
    html = html.replace(m[0], `\x01${parts.push(m[1] + inner + m[4]) - 1}\x01`);
  }
  const expand = s => s.replace(/\x01(\d+)\x01/g, (_, i) => expand(parts[+i]));
  return expand(html);
}
function mtgPreview(s) {
  s = s.replace(/(!)?\[\[([^\]]+)\]\]/g, (_, img, body) => `<a data-card>${esc(body.split('|')[0].trim())}</a>`);
  return s.replace(/\{([WUBRGTQXYZCSE]|\d+|[WUBRG2C]\/[WUBRGP])\}/gi, (_, sym) => {
    const k = sym.toUpperCase(); const c = { T: 'tap', Q: 'untap' }[k] || k.toLowerCase().replace('/', '');
    return `<i class="ms ms-cost ms-${c}"></i>`;
  });
}
function fillRaw(el) {
  const i = +el.dataset.r;
  const raw = restore(ST.raws[i], ST);
  el.contentEditable = 'false';
  const tag = (raw.match(/^<([a-zA-Z][\w-]*)/) || [, 'html'])[1];
  let prev = raw;
  const mdIn = raw.match(/^(<[^>]*\bmarkdown="1"[^>]*>)([\s\S]*)(<\/[^>]+>)\s*$/);
  if (mdIn) prev = mdIn[1] + md.parse(mdIn[2]) + mdIn[3];
  prev = mtgPreview(pylonPreview(prev));
  const t = document.createElement('template');
  t.innerHTML = prev;
  t.content.querySelectorAll('script,style').forEach(n => n.remove());
  fixImgs(t.content);
  el.innerHTML = `<span class="rb-tag">&lt;${esc(tag)}&gt;</span><button type="button" class="rb-edit">Edit HTML</button><div class="rb-prev"></div><textarea spellcheck="false" aria-label="HTML source"></textarea>`;
  el.querySelector('.rb-prev').append(t.content);
  el.querySelector('textarea').value = raw;
}

function renderMD(body) {
  const lead = body.match(/^\s*/)[0];
  const text = body.slice(lead.length);
  const toks = md.lexer(text);
  ST.blocks = []; ST.ghost = [];
  ST.trail = text.match(/\s*$/)[0] || '\n';
  let html = '', pos = 0, prevEnd = 0;
  toks.forEach(tok => {
    const at = pos; pos += tok.raw.length;
    if (tok.type === 'space') return;
    const b = ST.blocks.length;
    const t = document.createElement('template');
    t.innerHTML = md.parser([tok]);
    const els = [...t.content.children];
    if (!els.length) { ST.ghost.push(tok.raw.replace(/\s+$/, '')); return; }
    els.forEach(e => e.dataset.b = b);
    const raw = tok.raw.replace(/^\n+|\s+$/g, '');
    const start = at + tok.raw.match(/^\n*/)[0].length;
    const sep = text.slice(prevEnd, start);
    prevEnd = start + raw.length;
    ST.blocks.push({ raw, n: els.length, sep: /^\s*$/.test(sep) && sep.includes('\n') ? sep : '\n\n' });
    html += els.map(e => e.outerHTML).join('\n');
  });
  ST.lead = lead;
  return html;
}
function serMD(doc) {
  const kids = [...doc.childNodes];
  const out = [];
  let loose = [];
  const BLOCK = /^(P|DIV|H[1-6]|UL|OL|LI|BLOCKQUOTE|PRE|TABLE|HR|FIGURE|SECTION|ARTICLE|LIST|VSTACK|HSTACK|ROW|VIEW)$/;
  const toMD = (nodes, b) => {
    const box = document.createElement('div');
    let para = null;
    for (const n of nodes) {
      if (n.nodeType === 1 && (BLOCK.test(n.nodeName) || n.classList.contains('rawblock') || n.matches('div.lq'))) { para = null; box.append(n.cloneNode(true)); }
      else { if (!para) box.append(para = document.createElement('p')); para.append(n.cloneNode(true)); }
    }
    const s = td.turndown(box).trim();
    if (s) out.push({ s, b });
  };
  const flushLoose = () => { if (loose.length) toMD(loose); loose = []; };
  for (let i = 0; i < kids.length;) {
    const n = kids[i];
    if (n.nodeType === 3 && !n.data.trim()) { i++; continue; }
    const b = n.nodeType === 1 ? n.dataset.b : undefined;
    if (b === undefined) { loose.push(n); i++; continue; }
    const run = [];
    while (i < kids.length && (kids[i].nodeType === 3 && !kids[i].data.trim() || kids[i].dataset?.b === b)) { if (kids[i].nodeType === 1) run.push(kids[i]); i++; }
    const blk = ST.blocks[+b];
    flushLoose();
    if (run.length === blk.n && run.every(e => ST.init.get(e) === oh(e))) out.push({ s: blk.raw, b: +b });
    else toMD(run, +b);
  }
  flushLoose();
  out.push(...ST.ghost.map(s => ({ s })));
  let res = out.map((o, i) => (i ? (o.b != null && out[i - 1].b === o.b - 1 ? ST.blocks[o.b].sep : '\n\n') : '') + o.s).join('');
  for (const p of ST.rel) res = res.split(`](${p})`).join(`]({{ "${p}" | relative_url }})`);
  return ST.lead + res + ST.trail;
}

// ---------- HTML pages ----------
const VOID = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
function scanHTML(src) {
  const re = /<!--[\s\S]*?-->|<\/([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
  const stack = [], out = [];
  for (let m; (m = re.exec(src));) {
    if (m[0].startsWith('<!--')) continue;
    if (m[1]) {
      const name = m[1].toLowerCase();
      while (stack.length) { const r = stack.pop(); r.end = m.index + m[0].length; r.endTag = r.name === name ? m[0] : ''; if (r.name === name) break; r.end = m.index; }
      continue;
    }
    const r = { name: m[2].toLowerCase(), start: m.index, startTag: m[0] };
    out.push(r);
    if (VOID.has(r.name) || m[4]) { r.end = re.lastIndex; r.endTag = ''; } else stack.push(r);
  }
  return out;
}
const attrsOf = el => [...el.attributes].filter(a => a.name !== 'data-k' && a.name !== 'data-o' && !(a.name === 'style' && !a.value)).map(a => [a.name, a.name === 'src' && el.dataset.o ? el.dataset.o : a.value]);
function indexHTML(doc, src) {
  const recs = scanHTML(src);
  const els = [...doc.querySelectorAll('*')];
  ST.meta = null;
  if (els.length !== recs.length || els.some((e, i) => e.localName.toLowerCase() !== recs[i].name)) return;
  ST.meta = recs;
  els.forEach((e, i) => { e.dataset.k = i; recs[i].attrs = JSON.stringify(attrsOf(e)); recs[i].src = src.slice(recs[i].start, recs[i].end); });
}
const escText = s => s.replace(/(\S)\u00a0(?=\S)/g, '$1 ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/ /g, '&nbsp;');
function serNode(n) {
  if (n.nodeType === 3) return escText(n.data);
  if (n.nodeType === 8) return `<!--${n.data}-->`;
  if (n.nodeType !== 1) return '';
  if (n.classList.contains('lq')) return n.dataset.t;
  const r = ST.meta && n.dataset.k !== undefined ? ST.meta[+n.dataset.k] : null;
  if (r && ST.init.get(n) === oh(n)) return r.src;
  const name = n.localName;
  const attrs = attrsOf(n);
  const start = r && r.attrs === JSON.stringify(attrs) ? r.startTag
    : `<${name}${attrs.map(([k, v]) => v === '' ? ` ${k}` : ` ${k}="${v.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join('')}>`;
  if (VOID.has(name)) return start;
  return start + [...n.childNodes].map(serNode).join('') + (r?.endTag || `</${name}>`);
}

// ---------- Canvas ----------
const site = $('#site');
function fmtDate(s, p) {
  const m = (s || '').match(/(\d{4})-(\d{2})-(\d{2})/) || (p || '').match(/(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '';
  return new Date(+m[1], m[2] - 1, +m[3]).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}
function includeHTML(name, f) {
  return DATA.includes[name].replace(/\{\{\s*page\.path\s*\}\}/g, esc(f.path)).replace(/\{\{[\s\S]*?\}\}|\{%[\s\S]*?%\}/g, '');
}
function layoutOf(f, fm) {
  const m = (fm || '').match(/^layout:\s*(\S+)/m);
  if (m) return m[1];
  return f.path.startsWith('_posts/') || f.path.startsWith('_drafts/') ? 'post' : 'page';
}

function openFile(f) {
  if (ST) commit();
  const { fm, body } = splitFM(f.cur);
  ST = { file: f, kind: f.kind, fm: parseFM(fm), fmRaw: fm, liquid: [], rel: new Set(), raws: [], init: new Map(), layout: layoutOf(f, fm), src: f.cur };
  const pb = protect(body, ST);
  let inner = '';
  if (ST.kind === 'md') inner = renderMD(pb);
  else inner = pb;

  const lay = ST.layout;
  let shell;
  if (lay === 'post' || lay === 'page') {
    shell = `<main class="wrap"><article class="prose">${lay === 'post' ? '<p class="eyebrow"><a href="#" style="text-decoration:none">Writing</a></p>' : ''}<h1 id="ttl" contenteditable="plaintext-only" spellcheck="true"></h1>${lay === 'post' ? '<time id="tm"></time>' : ''}<div id="doc" contenteditable="true" spellcheck="true"></div></article></main>`;
  } else {
    shell = `<main class="wrap"><div id="doc" class="html-page" contenteditable="true" spellcheck="true"></div></main>`;
  }
  site.innerHTML = `<div class="inert">${includeHTML('header', f)}</div>${shell}<div class="inert">${includeHTML('footer', f)}</div>`;
  const doc = $('#doc');
  const t = document.createElement('template');
  t.innerHTML = inner;
  t.content.querySelectorAll('script').forEach(n => n.remove());
  doc.append(t.content);
  if (ST.kind === 'html') indexHTML(doc, pb);
  fixImgs(doc);
  doc.querySelectorAll('.rawblock').forEach(fillRaw);
  chipify(doc, ST);
  if (!doc.textContent.trim() && !doc.querySelector('img,.rawblock,.lq')) doc.innerHTML = '<p><br></p>';
  for (const e of doc.querySelectorAll('*')) ST.init.set(e, oh(e));
  syncTitle();
  fillFM();
  ST.base = bodyNow();
  $('#src').value = f.cur;
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); document.execCommand('styleWithCSS', false, false); } catch {}
  renderList();
  updateStatus();
  $('#scroller').scrollTop = 0;
  LS.set('last', f.path);
}
function syncTitle() {
  const h = $('#ttl'); if (h && h.textContent !== ST.fm.title) h.textContent = ST.fm.title;
  const tm = $('#tm'); if (tm) tm.textContent = fmtDate(ST.fm.date, ST.file.path);
}
function fillFM() {
  $('#fmTitle').value = ST.fm.title; $('#fmDate').value = ST.fm.date; $('#fmPath').value = ST.file.path;
  $('#fmRest').value = ST.fm.rest.join('\n');
}
function bodyNow() {
  const doc = $('#doc');
  if (ST.kind === 'md') return restore(serMD(doc), ST);
  return restore([...doc.childNodes].map(serNode).join(''), ST);
}
function current() {
  if (srcMode) return $('#src').value;
  const body = bodyNow();
  const fmText = ST.fm.has || ST.fm.title || ST.fm.date ? buildFM(ST.fm) : null;
  if (body === ST.base && fmText === (ST.fmRaw ?? null)) return ST.src;
  return (fmText != null ? `---\n${fmText}\n---\n` : '') + body;
}
function commit() {
  const f = ST.file;
  f.cur = current();
  LS.set('draft:' + f.path, f.cur === (f.saved ?? f.orig) ? null : f.cur);
}

// ---------- Status / list ----------
const stateOf = f => f.cur !== (f.saved ?? f.orig) ? 'mod' : f.saved != null ? 'saved' : f.isNew ? 'new' : '';
const label = { mod: 'Edited', saved: 'Saved', new: 'New' };
const titleOf = f => parseFM(splitFM(f.cur).fm).title || f.path.split('/').pop();
function renderList() {
  const groups = ['Posts', 'Drafts', 'Pages'];
  $('#files').innerHTML = groups.map(g => {
    const fs = files.filter(f => f.group === g);
    if (!fs.length) return '';
    return `<div class="grp">${g}</div><ul class="fl">${fs.map(f => {
      const s = stateOf(f);
      return `<li><button type="button" data-p="${esc(f.path)}" aria-current="${ST && ST.file === f}"><span class="t">${esc(titleOf(f))}</span><span class="p">${esc(f.path)}</span>${s ? `<span class="st ${s}">${label[s]}</span>` : ''}</button></li>`;
    }).join('')}</ul>`;
  }).join('');
  $('#pickSel').innerHTML = files.map(f => `<option value="${esc(f.path)}"${ST && ST.file === f ? ' selected' : ''}>${esc(f.group)} · ${esc(titleOf(f))}${stateOf(f) ? ' •' : ''}</option>`).join('');
  const n = files.filter(f => f.saved != null).length;
  $('#foot').innerHTML = !db ? (dbTried ? 'Saving works in this browser only here. Use <b>Copy</b> to take a file\'s contents.' : 'Connecting…')
    : n ? `<b>${n} saved edit${n > 1 ? 's' : ''}</b> waiting. Ask Claude to “commit my site edits” to publish them.`
      : 'Edits you save wait here until you ask Claude to commit them to the site.';
}
let statusT;
function updateStatus() {
  const f = ST.file;
  const now = current();
  const s = now !== (f.saved ?? f.orig) ? 'mod' : f.saved != null ? 'saved' : f.isNew ? 'new' : '';
  $('#saveBtn').disabled = !(s === 'mod' || (f.isNew && f.saved == null));
  $('#status').textContent = s === 'mod' ? 'Unsaved changes' : s === 'saved' ? 'Saved' : s === 'new' ? 'New file' : 'No changes';
  $('#revertBtn').disabled = !(s || f.saved != null);
}
function changed() {
  clearTimeout(statusT);
  statusT = setTimeout(() => {
    const was = stateOf(ST.file);
    commit();
    updateStatus();
    if (stateOf(ST.file) !== was) renderList();
  }, 350);
}

// ---------- Saving ----------
let db = null, dbTried = false;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2400); }
function info(title, text, pre) {
  $('#infoT').textContent = title; $('#infoP').textContent = text;
  const p = $('#infoPre'); p.hidden = !pre; p.textContent = pre || '';
  $('#infoDlg').hidden = false; $('#infoOk').focus();
}
async function save() {
  commit();
  const f = ST.file;
  const content = f.cur;
  $('#saveBtn').disabled = true; $('#status').textContent = 'Saving…';
  try {
    if (!db) throw new Error('offline');
    await db.doc('edits/' + docId(f.path)).set({ path: f.path, content, isNew: f.isNew, savedAt: Date.now() });
    f.saved = content;
    LS.set('draft:' + f.path, null);
    toast('Saved. Ask Claude to commit it when ready.');
  } catch (e) {
    LS.set('draft:' + f.path, content);
    info('Saved in this browser only', 'Your edit is kept in this browser, but could not be stored for Claude to commit. Copy the file below and paste it to Claude, or try again later.', content);
  }
  renderList(); updateStatus();
}
async function revert() {
  const f = ST.file;
  if (f.saved != null && db) { try { await db.doc('edits/' + docId(f.path)).delete(); } catch { return toast('Could not remove the saved edit.'); } }
  f.saved = null; f.cur = f.orig; LS.set('draft:' + f.path, null);
  if (f.isNew) {
    files.splice(files.indexOf(f), 1); saveNewList(); ST = null;
    return openFile(files[0]);
  }
  ST = null; openFile(f); toast('Reverted to the published version.');
}
function saveNewList() { LS.set('newfiles', JSON.stringify(files.filter(f => f.isNew).map(f => ({ path: f.path, group: f.group, raw: f.cur })))); }

(async () => {
  let h;
  try {
    h = setTimeout(() => { dbTried = true; renderList(); }, 10000);
    for (let i = 0; i < 50 && !window.claude?.use; i++) await new Promise(r => setTimeout(r, 200));
    db = window.claude?.use ? await window.claude.use('db') : null;
  } catch { db = null; }
  clearTimeout(h); dbTried = true;
  if (db) {
    try {
      const snap = await db.collection('edits').get();
      for (const d of snap.docs) {
        const v = d.data();
        if (!v || typeof v.path !== 'string' || typeof v.content !== 'string') continue;
        let f = byPath(v.path);
        if (!f) { f = { path: v.path, group: v.path.startsWith('_drafts/') ? 'Drafts' : v.path.startsWith('_posts/') ? 'Posts' : 'Pages', kind: v.path.endsWith('.md') ? 'md' : 'html', orig: '', cur: v.content, saved: null, isNew: true }; files.push(f); }
        f.saved = v.content;
        if (LS.get('draft:' + f.path) == null && !(ST && ST.file === f && stateOf(f) === 'mod')) f.cur = v.content;
      }
      sortFiles();
      if (ST && stateOf(ST.file) !== 'mod') { const f = ST.file; ST = null; openFile(f); }
    } catch {}
  }
  renderList(); if (ST) updateStatus();
})();
function sortFiles() {
  files.sort((a, b) => (a.group === 'Pages') - (b.group === 'Pages') || (a.group === 'Drafts') - (b.group === 'Drafts') || (a.group === 'Pages' ? 0 : b.path.localeCompare(a.path)));
}

// ---------- Toolbar ----------
let saved = null;
const keepSel = () => { const s = getSelection(); if (s.rangeCount && $('#doc')?.contains(s.anchorNode)) saved = s.getRangeAt(0).cloneRange(); };
const backSel = () => { const cs = getSelection(); if (cs.rangeCount && $('#doc')?.contains(cs.anchorNode)) { $('#doc').focus(); return; } if (!saved) return; $('#doc').focus(); const s = getSelection(); s.removeAllRanges(); s.addRange(saved); };
document.addEventListener('selectionchange', () => {
  keepSel();
  const s = getSelection(); const doc = $('#doc');
  if (!s.rangeCount || !doc?.contains(s.anchorNode)) return;
  let el = s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement;
  const blk = el.closest('h2,h3,h4,blockquote,pre,p,li');
  const v = blk && ['h2', 'h3', 'h4', 'blockquote', 'pre'].includes(blk.localName) ? blk.localName : 'p';
  $('#block').value = v;
  for (const b of document.querySelectorAll('.bar [data-cmd]')) {
    if (['bold', 'italic', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList'].includes(b.dataset.cmd)) {
      try { b.setAttribute('aria-pressed', document.queryCommandState(b.dataset.cmd)); } catch {}
    }
  }
});
document.querySelector('.bar').addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
document.querySelector('.bar').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || srcMode && (b.dataset.cmd || b.dataset.act)) return;
  if (b.dataset.cmd) { backSel(); document.execCommand(b.dataset.cmd, false, null); changed(); }
  else if (b.dataset.act === 'code') codeToggle();
  else if (b.dataset.act === 'link') openLink(b);
  else if (b.dataset.act === 'image') openImg(b);
});
$('#block').addEventListener('change', e => { backSel(); document.execCommand('formatBlock', false, e.target.value); changed(); });
function codeToggle() {
  backSel();
  const s = getSelection(); if (!s.rangeCount) return;
  const el = (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement).closest('code');
  if (el && !el.closest('pre')) el.replaceWith(...el.childNodes);
  else if (!s.isCollapsed) document.execCommand('insertHTML', false, `<code>${esc(s.toString())}</code>`);
  changed();
}
function place(pop, anchor) {
  pop.hidden = false;
  const r = anchor.getBoundingClientRect(), w = pop.offsetWidth;
  pop.style.top = r.bottom + 8 + 'px';
  pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
}
function openLink(btn) {
  if (!saved) return toast('Select some text first.');
  const a = (saved.startContainer.nodeType === 1 ? saved.startContainer : saved.startContainer.parentElement).closest('a');
  $('#linkUrl').value = a ? a.getAttribute('href') : '';
  place($('#linkPop'), btn); $('#linkUrl').focus();
}
function applyLink() {
  const url = $('#linkUrl').value.trim(); $('#linkPop').hidden = true; backSel();
  if (url) document.execCommand('createLink', false, url); else document.execCommand('unlink');
  changed();
}
$('#linkOk').onclick = applyLink;
$('#linkRm').onclick = () => { $('#linkPop').hidden = true; backSel(); document.execCommand('unlink'); changed(); };
$('#linkUrl').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); applyLink(); } if (e.key === 'Escape') $('#linkPop').hidden = true; });
function openImg(btn) {
  $('#imgs').innerHTML = DATA.images.map(p => `<button type="button" data-p="${esc(p)}"><img src="${esc(p)}" alt="" loading="lazy"><span>${esc(p.split('/').pop())}</span></button>`).join('');
  place($('#imgPop'), btn);
}
$('#imgs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  $('#imgPop').hidden = true; backSel();
  const p = b.dataset.p;
  if (ST.kind === 'md') ST.rel.add('/' + p);
  const img = `<img src="${esc(p)}" data-o="/${esc(p)}" alt="">`;
  document.execCommand('insertHTML', false, ST.kind === 'md' ? `<p>${img}</p>` : img);
  changed();
});
document.addEventListener('mousedown', e => {
  for (const p of ['#linkPop', '#imgPop']) if (!$(p).hidden && !e.target.closest(p) && !e.target.closest('.bar')) $(p).hidden = true;
});

// ---------- Canvas events ----------
site.addEventListener('click', e => {
  if (e.target.closest('a')) e.preventDefault();
  const edit = e.target.closest('.rb-edit');
  if (edit) {
    const rb = edit.closest('.rawblock');
    const on = rb.classList.toggle('editing');
    edit.textContent = on ? 'Done' : 'Edit HTML';
    if (on) rb.querySelector('textarea').focus();
    else { fillRaw(rb); changed(); }
  }
});
site.addEventListener('input', e => {
  if (e.target.matches('.rawblock textarea')) {
    const rb = e.target.closest('.rawblock');
    ST.raws[+rb.dataset.r] = e.target.value;
    rb.dataset.edited = '1';
  }
  if (e.target.id === 'ttl') { ST.fm.title = e.target.textContent.replace(/\s+/g, ' ').trim(); $('#fmTitle').value = ST.fm.title; }
  changed();
});
site.addEventListener('keydown', e => {
  if (e.target.id === 'ttl' && e.key === 'Enter') { e.preventDefault(); $('#doc').focus(); }
});
site.addEventListener('paste', e => {
  if (!e.target.closest('#doc') || e.target.closest('textarea')) return;
  e.preventDefault();
  const html = e.clipboardData.getData('text/html');
  const text = e.clipboardData.getData('text/plain');
  if (!html) { document.execCommand('insertText', false, text); return; }
  const ok = new Set(['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'A', 'UL', 'OL', 'LI', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'CODE', 'PRE', 'S', 'DEL']);
  const src = new DOMParser().parseFromString(html, 'text/html').body;
  const clean = n => {
    if (n.nodeType === 3) return document.createTextNode(n.data);
    if (n.nodeType !== 1) return document.createDocumentFragment();
    const kids = [...n.childNodes].map(clean);
    if (!ok.has(n.nodeName)) { const f = document.createDocumentFragment(); f.append(...kids); return f; }
    const el = document.createElement(n.nodeName === 'B' ? 'strong' : n.nodeName === 'I' ? 'em' : n.localName);
    const href = n.getAttribute('href');
    if (el.localName === 'a' && href && /^(https?:|mailto:|\/|#)/.test(href)) el.setAttribute('href', href);
    el.append(...kids);
    return el;
  };
  const box = document.createElement('div'); box.append(clean(src));
  document.execCommand('insertHTML', false, box.innerHTML);
});
document.addEventListener('keydown', e => {
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key === 's') { e.preventDefault(); if (!$('#saveBtn').disabled) save(); }
  if (mod && e.key === 'k' && $('#doc')?.contains(document.activeElement)) { e.preventDefault(); openLink(document.querySelector('[data-act=link]')); }
  if (e.key === 'Escape') { $('#linkPop').hidden = true; $('#imgPop').hidden = true; $('#newDlg').hidden = true; $('#infoDlg').hidden = true; }
});

// ---------- Front matter panel ----------
$('#fmBtn').onclick = () => { const o = $('#fm').classList.toggle('open'); $('#fmBtn').setAttribute('aria-pressed', o); };
$('#fmTitle').addEventListener('input', e => { ST.fm.title = e.target.value; syncTitle(); changed(); });
$('#fmDate').addEventListener('input', e => { ST.fm.date = e.target.value; syncTitle(); changed(); });
$('#fmRest').addEventListener('input', e => { ST.fm.rest = e.target.value.split('\n'); changed(); });

// ---------- Source mode ----------
let srcMode = false;
function setMode(src) {
  if (src === srcMode) return;
  if (src) { commit(); $('#src').value = ST.file.cur; srcMode = true; }
  else { srcMode = false; ST.file.cur = $('#src').value; const f = ST.file; ST = null; openFile(f); }
  $('#work').classList.toggle('mode-src', srcMode);
  $('#visBtn').setAttribute('aria-pressed', !srcMode); $('#srcBtn').setAttribute('aria-pressed', srcMode);
  for (const b of document.querySelectorAll('.bar [data-cmd],.bar [data-act],#block')) b.disabled = srcMode;
}
$('#visBtn').onclick = () => setMode(false);
$('#srcBtn').onclick = () => setMode(true);
$('#src').addEventListener('input', () => {
  clearTimeout(statusT);
  statusT = setTimeout(() => { const f = ST.file, was = stateOf(f); f.cur = $('#src').value; LS.set('draft:' + f.path, f.cur === (f.saved ?? f.orig) ? null : f.cur); updateStatus(); if (stateOf(f) !== was) renderList(); }, 350);
});

// ---------- Buttons ----------
$('#saveBtn').onclick = save;
$('#copyBtn').onclick = async () => {
  const s = current();
  try { await navigator.clipboard.writeText(s); toast(`Copied ${ST.file.path}`); }
  catch { info('Copy this file', ST.file.path, s); }
};
const go = p => { if (srcMode) setMode(false); openFile(byPath(p)); };
$('#files').addEventListener('click', e => { const b = e.target.closest('button[data-p]'); if (b) go(b.dataset.p); });
$('#pickSel').addEventListener('change', e => go(e.target.value));
$('#infoOk').onclick = () => { $('#infoDlg').hidden = true; };

// Revert button lives beside Copy.
const rv = document.createElement('button');
rv.type = 'button'; rv.id = 'revertBtn'; rv.textContent = 'Revert'; rv.title = 'Discard edits and go back to the published version';
$('#copyBtn').after(rv);
rv.onclick = () => {
  $('#infoT').textContent = 'Revert this file?';
  $('#infoP').textContent = `Discard all edits to ${ST.file.path}, including any saved for Claude, and go back to the published version.`;
  $('#infoPre').hidden = true;
  const row = $('#infoDlg .row');
  row.innerHTML = '<button type="button" id="rvNo">Cancel</button><button type="button" class="go" id="rvYes">Revert</button>';
  const close = () => { $('#infoDlg').hidden = true; row.innerHTML = '<button type="button" class="go" id="infoOk">OK</button>'; $('#infoOk').onclick = () => { $('#infoDlg').hidden = true; }; };
  $('#rvNo').onclick = close;
  $('#rvYes').onclick = () => { close(); revert(); };
  $('#infoDlg').hidden = false;
};

// ---------- New post ----------
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'untitled';
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const newPath = () => `${$('#newKind').value}/${today()}-${slug($('#newTitle').value)}.md`;
const showNew = () => { $('#newTitle').value = ''; $('#newPath').textContent = newPath(); $('#newDlg').hidden = false; $('#newTitle').focus(); };
$('#newBtn').onclick = showNew; $('#newBtn2').onclick = showNew;
$('#newCancel').onclick = () => { $('#newDlg').hidden = true; };
$('#newTitle').addEventListener('input', () => { $('#newPath').textContent = newPath(); });
$('#newKind').addEventListener('change', () => { $('#newPath').textContent = newPath(); });
$('#newForm').addEventListener('submit', e => {
  e.preventDefault();
  const title = $('#newTitle').value.trim(); if (!title) return;
  let p = newPath(), i = 2;
  while (byPath(p)) p = newPath().replace(/\.md$/, `-${i++}.md`);
  const d = new Date();
  const h = d.getHours() % 12 || 12, ap = d.getHours() < 12 ? 'AM' : 'PM';
  const raw = `---\ntitle: ${yq(title)}\ndate: ${today()} ${h}:${String(d.getMinutes()).padStart(2, '0')} ${ap}\n---\n\n`;
  const f = { path: p, group: p.startsWith('_drafts/') ? 'Drafts' : 'Posts', kind: 'md', orig: '', cur: raw, saved: null, isNew: true };
  files.push(f); sortFiles(); saveNewList();
  $('#newDlg').hidden = true;
  if (srcMode) setMode(false);
  openFile(f);
  $('#doc').focus();
});

// ---------- Start ----------
if (location.hash === '#debug') window.__ed = { get ST() { return ST; }, files, serMD, td };
sortFiles();
openFile(byPath(LS.get('last')) || files[0]);
}
