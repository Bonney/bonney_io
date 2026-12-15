// Phone post editor for bonney.cc.
// Writes a Markdown post, previews it inside the real post layout
// (/editor/preview.html, rendered by Jekyll), and publishes the post and its
// images to GitHub as one commit. No server: the token stays on this device.

'use strict';

const REPO = { owner: 'Bonney', name: 'bonneycc', branch: 'main' };
const SITE = 'https://bonney.cc';
const TIME_ZONE = 'America/New_York';
const IMAGE_DIR = 'src/images/assets';
const IMAGE_MAX_EDGE = 2000;
const IMAGE_QUALITY = 0.82;
const IMAGE_SCHEME = 'draft-image:';

const $ = (sel) => document.querySelector(sel);
const els = {
    title: $('#title'),
    slug: $('#slug'),
    slugYM: $('#slug-ym'),
    body: $('#body'),
    frame: $('#preview'),
    status: $('#status'),
    attachments: $('#attachments'),
    imageInput: $('#image-input'),
    publish: $('#publish-button'),
};

// ---------------------------------------------------------------------------
// Storage: one small IndexedDB key-value store (draft with image blobs, token)

const db = (() => {
    let opening;
    const open = () => opening ??= new Promise((resolve, reject) => {
        const req = indexedDB.open('bonney-editor', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('kv');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
    const run = async (mode, fn) => {
        const conn = await open();
        return new Promise((resolve, reject) => {
            const tx = conn.transaction('kv', mode);
            const req = fn(tx.objectStore('kv'));
            tx.oncomplete = () => resolve(req?.result);
            tx.onerror = () => reject(tx.error);
        });
    };
    return {
        get: (key) => run('readonly', (s) => s.get(key)),
        set: (key, value) => run('readwrite', (s) => s.put(value, key)),
        del: (key) => run('readwrite', (s) => s.delete(key)),
        clear: () => run('readwrite', (s) => s.clear()),
    };
})();

// ---------------------------------------------------------------------------
// Draft state

const emptyDraft = () => ({ title: '', slug: '', slugEdited: false, body: '', images: {}, nextImage: 1 });
let draft = emptyDraft();
const objectURLs = new Map(); // image id -> object URL

function urlFor(id) {
    const image = draft.images[id];
    if (!image) return null;
    if (!objectURLs.has(id)) objectURLs.set(id, URL.createObjectURL(image.blob));
    return objectURLs.get(id);
}

function revokeAll() {
    objectURLs.forEach((url) => URL.revokeObjectURL(url));
    objectURLs.clear();
}

let saveTimer;
function scheduleSave() {
    clearTimeout(saveTimer);
    setStatus('Editing…');
    saveTimer = setTimeout(saveNow, 400);
}

async function saveNow() {
    clearTimeout(saveTimer);
    try {
        await db.set('draft', draft);
        setStatus(navigator.onLine ? 'Draft saved' : 'Draft saved · offline');
    } catch (err) {
        setStatus('Could not save draft');
        console.error(err);
    }
}

function setStatus(text) { els.status.textContent = text; }

// ---------------------------------------------------------------------------
// Dates (always America/New_York, to match the site's timezone)

function nyParts(date = new Date()) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
        timeZone: TIME_ZONE, hourCycle: 'h23', timeZoneName: 'longOffset',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(date).map((p) => [p.type, p.value]));
    const m = /GMT([+-])(\d{2}):(\d{2})/.exec(parts.timeZoneName);
    const offset = m ? `${m[1]}${m[2]}${m[3]}` : '+0000';
    return { y: parts.year, mo: parts.month, d: parts.day, h: parts.hour, mi: parts.minute, s: parts.second, offset };
}

function displayDate(date = new Date()) {
    return new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

// ---------------------------------------------------------------------------
// Slugs

function slugify(text) {
    return text
        .normalize('NFKD').replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/['’]/g, '')
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60)
        .replace(/-+$/, '');
}

const validSlug = (slug) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);

// ---------------------------------------------------------------------------
// Markdown, configured to match kramdown's GFM parser as this site uses it:
// hard line breaks, smart quotes and dashes, raw HTML, GFM tables and
// strikethrough, no bare-URL autolinking, GFM-style heading ids.

const md = window.markdownit({ html: true, linkify: false, typographer: true, breaks: true });

md.core.ruler.push('kramdown_heading_ids', (state) => {
    const used = new Map();
    state.tokens.forEach((token, i) => {
        if (token.type !== 'heading_open') return;
        const text = (state.tokens[i + 1].children || [])
            .filter((c) => c.type === 'text' || c.type === 'code_inline')
            .map((c) => c.content).join('');
        let id = text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- \t]/gu, '').replace(/[ \t]/g, '-') || 'section';
        if (used.has(id)) {
            const n = used.get(id) + 1;
            used.set(id, n);
            id = `${id}-${n}`;
        } else {
            used.set(id, 0);
        }
        token.attrSet('id', id);
    });
});

const defaultImage = md.renderer.rules.image;
md.renderer.rules.image = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const src = token.attrGet('src') || '';
    if (src.startsWith(IMAGE_SCHEME)) {
        const url = urlFor(src.slice(IMAGE_SCHEME.length));
        if (url) token.attrSet('src', url);
    }
    return defaultImage(tokens, idx, options, env, self);
};

// Liquid doesn't run in the preview. The one common pattern, an image path
// through relative_url, is unwrapped; anything else is shown as plain text.
const unwrapRelativeURL = (text) => text.replace(/\{\{\s*["']([^"']+)["']\s*\|\s*relative_url\s*\}\}/g, '$1');

function renderMarkdown(text) {
    return md.render(unwrapRelativeURL(text));
}

// ---------------------------------------------------------------------------
// Preview: the iframe holds /editor/preview.html, rendered by the post layout

let frameReady;
function setupFrame() {
    frameReady = new Promise((resolve) => {
        els.frame.addEventListener('load', () => {
            const win = els.frame.contentWindow;
            const doc = els.frame.contentDocument;
            if (!doc || !doc.getElementById('post-body')) return resolve(null);

            // Links shouldn't navigate the preview away.
            doc.addEventListener('click', (e) => {
                const a = e.target.closest('a[href]');
                if (!a || a.getAttribute('href').startsWith('#')) return;
                e.preventDefault();
                if (a.closest('#post-body')) window.open(a.href, '_blank', 'noopener');
            });

            // The frame is sandboxed without scripts, so the table of
            // contents is built from here; one scroll listener highlights it.
            win.addEventListener('scroll', () => highlightToc(doc), { passive: true });
            resolve(doc);
        }, { once: true });
    });
}

let renderTimer;
function scheduleRender(delay = 120) {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(renderPreview, delay);
}

async function renderPreview() {
    const doc = await frameReady;
    if (!doc) return;
    const html = renderMarkdown(draft.body);
    const title = draft.title.trim() || 'Untitled post';

    doc.title = title;
    const h1 = doc.querySelector('.post-header h1');
    if (h1) h1.textContent = title;

    const time = doc.querySelector('.byline time');
    if (time) {
        const p = nyParts();
        time.dateTime = `${p.y}-${p.mo}-${p.d}`;
        time.textContent = displayDate();
    }

    const body = doc.getElementById('post-body');
    body.innerHTML = html;

    // Reading time, same formula as _layouts/post.html
    const words = (body.textContent.match(/\S+/g) || []).length;
    const byline = doc.querySelector('.byline');
    const last = byline?.lastChild;
    if (last && last.nodeType === Node.TEXT_NODE) last.textContent = `${Math.max(1, Math.floor(words / 220))} min`;

    updateToc(doc, body);
}

// Same markup and behaviour as /src/web-components/toc.js, which can't run
// inside the sandboxed preview.
function updateToc(doc, body) {
    const layout = doc.querySelector('.post-layout');
    const toc = doc.querySelector('nav.toc');
    const list = doc.getElementById('toc-list');
    const hasToc = !!body.querySelector('h2');
    layout?.classList.toggle('has-toc', hasToc);
    if (toc) toc.hidden = !hasToc;
    if (!list) return;
    list.replaceChildren();
    if (!hasToc) return;

    for (const h of body.querySelectorAll('h2[id], h3[id]')) {
        const label = h.textContent.trim();
        const anchor = doc.createElement('a');
        anchor.className = 'anchor';
        anchor.href = `#${h.id}`;
        anchor.textContent = '#';
        anchor.setAttribute('aria-hidden', 'true');
        h.append(anchor);

        const li = doc.createElement('li');
        if (h.tagName === 'H3') li.className = 'sub';
        const a = doc.createElement('a');
        a.href = `#${h.id}`;
        a.textContent = label;
        li.append(a);
        list.append(li);
    }
    highlightToc(doc);
}

function highlightToc(doc) {
    const body = doc.getElementById('post-body');
    const list = doc.getElementById('toc-list');
    if (!body || !list) return;
    const headings = [...body.querySelectorAll('h2[id], h3[id]')];
    let current = headings[0];
    for (const h of headings) if (h.getBoundingClientRect().top < 120) current = h;
    list.querySelectorAll('a').forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${current?.id}`));
}

// ---------------------------------------------------------------------------
// Editing

function updateSlugUI() {
    const p = nyParts();
    els.slugYM.textContent = `${p.y}/${p.mo}`;
    if (!draft.slugEdited) draft.slug = slugify(draft.title);
    if (els.slug.value !== draft.slug) els.slug.value = draft.slug;
    els.slug.setCustomValidity(draft.slug && !validSlug(draft.slug) ? 'Use lowercase letters, numbers and dashes' : '');
}

function loadIntoUI() {
    els.title.value = draft.title;
    els.body.value = draft.body;
    updateSlugUI();
    renderAttachments();
    scheduleRender(0);
}

els.title.addEventListener('input', () => {
    draft.title = els.title.value;
    updateSlugUI();
    scheduleSave();
    scheduleRender();
});

els.title.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); els.body.focus(); }
});

els.slug.addEventListener('input', () => {
    const value = els.slug.value.trim();
    draft.slugEdited = value !== '';
    draft.slug = value || slugify(draft.title);
    updateSlugUI();
    scheduleSave();
});

els.body.addEventListener('input', () => {
    draft.body = els.body.value;
    scheduleSave();
    scheduleRender();
    syncAttachmentsToBody();
});

// Insert text at the cursor, keeping the browser's undo history where possible.
function insert(text, selectFrom, selectTo) {
    const ta = els.body;
    ta.focus();
    const start = ta.selectionStart;
    if (!document.execCommand('insertText', false, text)) {
        ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end');
        ta.dispatchEvent(new Event('input'));
    }
    if (selectFrom != null) ta.setSelectionRange(start + selectFrom, start + (selectTo ?? selectFrom));
}

function wrap(marker, placeholder) {
    const ta = els.body;
    const selected = ta.value.slice(ta.selectionStart, ta.selectionEnd) || placeholder;
    insert(`${marker}${selected}${marker}`, marker.length, marker.length + selected.length);
}

function prefixLines(prefix) {
    const ta = els.body;
    const lineStart = ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1;
    let lineEnd = ta.value.indexOf('\n', ta.selectionEnd);
    if (lineEnd === -1) lineEnd = ta.value.length;
    ta.setSelectionRange(lineStart, lineEnd);
    const lines = ta.value.slice(lineStart, lineEnd).split('\n');
    const all = lines.every((l) => l.startsWith(prefix));
    const out = lines.map((l) => (all ? l.slice(prefix.length) : prefix + l)).join('\n');
    insert(out, out.length);
}

const commands = {
    bold: () => wrap('**', 'bold'),
    italic: () => wrap('*', 'italic'),
    quote: () => prefixLines('> '),
    heading: () => prefixLines('## '),
    link: () => {
        const ta = els.body;
        const start = ta.selectionStart, end = ta.selectionEnd;
        const text = ta.value.slice(start, end) || 'link';
        const url = prompt('Link URL', 'https://');
        if (!url || url === 'https://') { ta.focus(); return; }
        ta.focus();
        ta.setSelectionRange(start, end);
        insert(`[${text}](${url.trim()})`, 1, 1 + text.length);
    },
};

document.querySelector('.toolbar').addEventListener('click', (e) => {
    const button = e.target.closest('button[data-cmd]');
    if (button) commands[button.dataset.cmd]();
});

// Keep the toolbar from stealing focus (and the keyboard) from the textarea.
document.querySelector('.toolbar').addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) e.preventDefault();
});

// ---------------------------------------------------------------------------
// Images: resized and re-encoded on the device (which also drops all EXIF,
// including location), kept as blobs in the draft until publish.

async function processImage(file) {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, IMAGE_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // JPEG has no alpha
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    const blob = await new Promise((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode image'))), 'image/jpeg', IMAGE_QUALITY));
    return { blob, width: w, height: h };
}

els.imageInput.addEventListener('change', async () => {
    const files = [...els.imageInput.files];
    els.imageInput.value = '';
    for (const file of files) {
        setStatus('Preparing image…');
        try {
            const { blob, width, height } = await processImage(file);
            const id = String(draft.nextImage++);
            draft.images[id] = { blob, width, height, alt: '' };
            const ta = els.body;
            const before = ta.value.slice(0, ta.selectionStart);
            const lead = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
            insert(`${lead}![](${IMAGE_SCHEME}${id})\n\n`);
            renderAttachments();
            await saveNow();
        } catch (err) {
            console.error(err);
            showResult('Image not added', `<p>${escapeHTML(file.name)} couldn't be read as an image.</p>`);
        }
    }
});

const imageRefRE = (id) => new RegExp(`!\\[([^\\]]*)\\]\\(${IMAGE_SCHEME}${id}\\)`, 'g');

function setAlt(id, alt) {
    const clean = alt.replace(/[\[\]\n]/g, '');
    draft.images[id].alt = clean;
    const ta = els.body;
    const pos = ta.selectionStart;
    ta.value = ta.value.replace(imageRefRE(id), `![${clean}](${IMAGE_SCHEME}${id})`);
    ta.setSelectionRange(pos, pos);
    draft.body = ta.value;
    scheduleSave();
    scheduleRender();
}

function removeImage(id) {
    els.body.value = els.body.value.replace(new RegExp(`\\n?${imageRefRE(id).source}\\n?`, 'g'), '\n');
    draft.body = els.body.value;
    delete draft.images[id];
    if (objectURLs.has(id)) { URL.revokeObjectURL(objectURLs.get(id)); objectURLs.delete(id); }
    renderAttachments();
    scheduleSave();
    scheduleRender();
}

// Keeps the image strip in step with the Markdown: alt text typed in the
// body shows up in the strip, and images whose Markdown was deleted are
// marked (not deleted, so an accidental cut can be undone or re-inserted).
let lastRefs = '';
function syncAttachmentsToBody() {
    const refs = referencedImages().join(',');
    let changed = refs !== lastRefs;
    lastRefs = refs;
    for (const id of Object.keys(draft.images)) {
        const m = imageRefRE(id).exec(draft.body);
        if (m && m[1] !== draft.images[id].alt) { draft.images[id].alt = m[1]; changed = true; }
    }
    if (changed) renderAttachments();
}

function referencedImages() {
    const ids = [];
    for (const m of draft.body.matchAll(new RegExp(`${IMAGE_SCHEME}(\\d+)`, 'g'))) {
        if (draft.images[m[1]] && !ids.includes(m[1])) ids.push(m[1]);
    }
    return ids;
}

function renderAttachments() {
    els.attachments.replaceChildren(...Object.entries(draft.images).map(([id, image]) => {
        const li = document.createElement('li');
        const img = document.createElement('img');
        img.src = urlFor(id);
        img.alt = '';
        const alt = document.createElement('input');
        alt.type = 'text';
        alt.placeholder = 'Alt text';
        alt.value = image.alt;
        alt.setAttribute('aria-label', `Alt text for image ${id}`);
        alt.addEventListener('input', () => setAlt(id, alt.value));
        const row = document.createElement('div');
        row.className = 'row';
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = 'Remove';
        remove.addEventListener('click', () => removeImage(id));
        if (!referencedImages().includes(id)) {
            const add = document.createElement('button');
            add.type = 'button';
            add.textContent = 'Insert';
            add.addEventListener('click', () => insert(`![${draft.images[id].alt}](${IMAGE_SCHEME}${id})\n\n`));
            row.append(add);
            li.classList.add('unused');
        }
        row.append(remove);
        li.append(img, alt, row);
        return li;
    }));
}

// ---------------------------------------------------------------------------
// Token: stored in IndexedDB on this device only, optionally encrypted with
// AES-GCM under a key derived (PBKDF2) from a passphrase.

let sessionToken = null;

async function deriveKey(passcode, salt) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(passcode), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
        { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
        base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function storeToken(token, passcode) {
    if (!passcode) {
        await db.set('token', { locked: false, token });
    } else {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const key = await deriveKey(passcode, salt);
        const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(token)));
        await db.set('token', { locked: true, salt, iv, data });
    }
    sessionToken = token;
}

async function getToken() {
    if (sessionToken) return sessionToken;
    const record = await db.get('token');
    if (!record) return null;
    if (!record.locked) return (sessionToken = record.token);
    return unlockToken(record);
}

function unlockToken(record) {
    const dialog = $('#unlock-dialog');
    const form = $('#unlock-form');
    const input = $('#unlock-input');
    const error = $('#unlock-error');
    input.value = '';
    error.textContent = '';
    return new Promise((resolve) => {
        const onSubmit = async (e) => {
            e.preventDefault();
            try {
                const key = await deriveKey(input.value, record.salt);
                const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: record.iv }, key, record.data);
                sessionToken = new TextDecoder().decode(plain);
                dialog.close('unlocked');
            } catch {
                error.textContent = 'Wrong passphrase.';
                input.select();
            }
        };
        form.addEventListener('submit', onSubmit);
        dialog.addEventListener('close', () => {
            form.removeEventListener('submit', onSubmit);
            resolve(sessionToken);
        }, { once: true });
        dialog.showModal();
    });
}

async function updateTokenState() {
    const record = await db.get('token');
    $('#token-state').textContent = !record
        ? 'No GitHub token on this device yet.'
        : record.locked ? 'Token saved on this device, locked with a passphrase.' : 'Token saved on this device.';
    $('#token-button').textContent = record ? 'Replace GitHub token…' : 'Set GitHub token…';
}

function askForToken() {
    const dialog = $('#token-dialog');
    const form = $('#token-form');
    const error = $('#token-error');
    $('#token-input').value = '';
    $('#passcode-input').value = '';
    error.textContent = '';
    return new Promise((resolve) => {
        let saved = false;
        const onSubmit = async (e) => {
            e.preventDefault();
            const token = $('#token-input').value.trim();
            const passcode = $('#passcode-input').value;
            if (passcode && passcode.length < 10) {
                error.textContent = 'Use a passphrase of at least 10 characters, or leave it empty.';
                return;
            }
            error.textContent = 'Checking token…';
            try {
                await checkToken(token);
                await storeToken(token, passcode);
                saved = true;
                dialog.close('save');
            } catch (err) {
                error.textContent = err.message;
            }
        };
        form.addEventListener('submit', onSubmit);
        dialog.addEventListener('close', () => {
            form.removeEventListener('submit', onSubmit);
            updateTokenState();
            resolve(saved ? sessionToken : null);
        }, { once: true });
        dialog.showModal();
    });
}

// ---------------------------------------------------------------------------
// GitHub REST API

class PublishError extends Error {}

async function gh(token, path, { method = 'GET', body } = {}) {
    let res;
    try {
        res = await fetch(`https://api.github.com/repos/${REPO.owner}/${REPO.name}${path}`, {
            method,
            cache: 'no-store',
            headers: {
                Accept: 'application/vnd.github+json',
                Authorization: `Bearer ${token}`,
                'X-GitHub-Api-Version': '2022-11-28',
                ...(body ? { 'Content-Type': 'application/json' } : {}),
            },
            body: body ? JSON.stringify(body) : undefined,
        });
    } catch {
        throw new PublishError("Couldn't reach GitHub. Check your connection and try again.");
    }
    if (res.status === 401) throw new PublishError('GitHub rejected the token. It may be wrong, revoked or expired: set a new one from the menu.');
    if (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0') throw new PublishError('GitHub rate limit reached. Try again in a few minutes.');
    if (res.status === 403) throw new PublishError(`The token can't do that (${method} ${path}). It needs Contents: read and write on ${REPO.owner}/${REPO.name}.`);
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    return { status: res.status, ok: res.ok, data };
}

async function checkToken(token) {
    if (!token) throw new PublishError('Paste a token first.');
    const { status } = await gh(token, '');
    if (status === 404) throw new PublishError(`This token can't see ${REPO.owner}/${REPO.name}. Give it access to that repository.`);
    if (status !== 200) throw new PublishError(`GitHub answered ${status} while checking the token.`);
}

const expect = (result, what) => {
    if (!result.ok) throw new PublishError(`GitHub couldn't ${what} (${result.status}${result.data?.message ? `: ${result.data.message}` : ''}).`);
    return result.data;
};

function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

const yamlString = (s) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

// Builds the files for the commit: the post plus each image it references,
// numbered in the order they appear.
function buildFiles(now = new Date()) {
    const p = nyParts(now);
    const slug = draft.slug;
    const images = referencedImages().map((id, i) => ({
        id,
        path: `${IMAGE_DIR}/${p.y}/${p.mo}/${slug}-${i + 1}.jpg`,
        blob: draft.images[id].blob,
    }));
    let body = draft.body;
    for (const image of images) body = body.split(`${IMAGE_SCHEME}${image.id})`).join(`/${image.path})`);
    body = body.replace(/\s+$/, '') + '\n';

    const frontMatter = [
        '---',
        `title: ${yamlString(draft.title.trim())}`,
        `date: ${p.y}-${p.mo}-${p.d} ${p.h}:${p.mi}:${p.s} ${p.offset}`,
        '---',
        '',
    ].join('\n');

    const fileName = `${p.y}-${p.mo}-${p.d}-${slug}.md`;
    return {
        postPath: `_posts/${fileName}`,
        fileName,
        content: `${frontMatter}\n${body}`,
        images,
        url: `${SITE}/posts/${p.y}/${p.mo}/${slug}.html`,
        ym: `${p.y}-${p.mo}`,
    };
}

async function publish() {
    if (!draft.title.trim()) return showResult('Add a title', '<p>The post needs a title before it can be published.</p>');
    if (!validSlug(draft.slug)) return showResult('Fix the slug', '<p>Use lowercase letters, numbers and dashes.</p>');
    if (!draft.body.trim()) return showResult('Nothing to publish', '<p>Write something first.</p>');
    if (!navigator.onLine) return showResult("You're offline", '<p>The draft is saved on this device. Publish once you\'re back online.</p>');

    let token = await getToken();
    if (!token) token = await askForToken();
    if (!token) return;

    const files = buildFiles();
    const go = confirm(`Publish “${draft.title.trim()}” to bonney.cc?\n\n${files.postPath}${files.images.length ? `\n+ ${files.images.length} image${files.images.length > 1 ? 's' : ''}` : ''}`);
    if (!go) return;

    els.publish.disabled = true;
    try {
        setStatus('Checking…');
        // Refuse to overwrite: same file name, or same slug in the same month
        // (which would give the same URL).
        const listing = expect(await gh(token, `/contents/_posts?ref=${REPO.branch}`), 'list _posts');
        const clash = listing.find((f) => f.name === files.fileName
            || (f.name.startsWith(files.ym) && f.name.slice(11) === `${draft.slug}.md`));
        if (clash) throw new PublishError(`A post named ${clash.name} already exists. Change the slug and try again.`);

        const blobs = [];
        for (const [i, image] of files.images.entries()) {
            setStatus(`Uploading image ${i + 1} of ${files.images.length}…`);
            const data = expect(await gh(token, '/git/blobs', {
                method: 'POST', body: { content: await blobToBase64(image.blob), encoding: 'base64' },
            }), 'upload an image');
            blobs.push({ path: image.path, mode: '100644', type: 'blob', sha: data.sha });
        }

        // Tree → commit → move the branch. Retry if the branch moved meanwhile.
        let commit;
        for (let attempt = 1; ; attempt++) {
            setStatus('Committing…');
            const ref = expect(await gh(token, `/git/ref/heads/${REPO.branch}`), 'read the branch');
            const head = expect(await gh(token, `/git/commits/${ref.object.sha}`), 'read the latest commit');
            const tree = expect(await gh(token, '/git/trees', {
                method: 'POST',
                body: { base_tree: head.tree.sha, tree: [...blobs, { path: files.postPath, mode: '100644', type: 'blob', content: files.content }] },
            }), 'create the tree');
            commit = expect(await gh(token, '/git/commits', {
                method: 'POST',
                body: { message: `Post: ${draft.title.trim()}`, tree: tree.sha, parents: [ref.object.sha] },
            }), 'create the commit');
            const update = await gh(token, `/git/refs/heads/${REPO.branch}`, { method: 'PATCH', body: { sha: commit.sha, force: false } });
            if (update.ok) break;
            if (update.status !== 422 || attempt >= 3) expect(update, 'update the branch');
        }

        const actions = `https://github.com/${REPO.owner}/${REPO.name}/actions/workflows/jekyll.yml`;
        const commitURL = `https://github.com/${REPO.owner}/${REPO.name}/commit/${commit.sha}`;
        await resetDraft();
        setStatus('Published');
        showResult('Published', `
            <p>The post will be live once the Pages build finishes, usually in a minute or two.</p>
            <p><a href="${files.url}" target="_blank" rel="noopener">${escapeHTML(files.url)}</a></p>
            <p><a href="${actions}" target="_blank" rel="noopener">Pages build status</a> · <a href="${commitURL}" target="_blank" rel="noopener">Commit</a></p>`);
    } catch (err) {
        console.error(err);
        setStatus('Not published');
        if (err instanceof PublishError && /rejected the token/.test(err.message)) sessionToken = null;
        showResult('Not published', `<p>${escapeHTML(err instanceof PublishError ? err.message : `Something went wrong: ${err.message}`)}</p><p>Your draft is still saved.</p>`);
    } finally {
        els.publish.disabled = false;
    }
}

els.publish.addEventListener('click', publish);

// ---------------------------------------------------------------------------
// Menu, dialogs, sign out

function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function showResult(title, html) {
    $('#result-title').textContent = title;
    $('#result-body').innerHTML = html;
    $('#result-dialog').showModal();
}

async function resetDraft() {
    revokeAll();
    draft = emptyDraft();
    await db.set('draft', draft);
    loadIntoUI();
}

$('#menu-button').addEventListener('click', async () => {
    await updateTokenState();
    $('#menu').showModal();
});

$('#token-button').addEventListener('click', () => {
    $('#menu').close();
    askForToken();
});

$('#new-draft-button').addEventListener('click', async () => {
    if ((draft.title || draft.body) && !confirm('Discard this draft and start a new one?')) return;
    $('#menu').close();
    await resetDraft();
});

$('#sign-out-button').addEventListener('click', async () => {
    if (!confirm('Sign out? This deletes the token and the draft from this device. It can\'t be undone.')) return;
    sessionToken = null;
    clearTimeout(saveTimer);
    await db.clear();
    revokeAll();
    draft = emptyDraft();
    loadIntoUI();
    $('#menu').close();
    setStatus('Signed out');
});

// Write / Preview tabs (narrow screens)
document.querySelector('.tabs').addEventListener('click', (e) => {
    const button = e.target.closest('button[data-show]');
    if (!button) return;
    document.body.dataset.view = button.dataset.show;
    document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b === button)));
    if (button.dataset.show === 'preview') renderPreview();
});

document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
addEventListener('online', () => setStatus('Back online'));
addEventListener('offline', () => setStatus('Offline · drafts still save'));

// ---------------------------------------------------------------------------
// Start

async function start() {
    setupFrame();
    // The iframe may have loaded before this script ran.
    if (els.frame.contentDocument?.readyState === 'complete' && els.frame.contentDocument.getElementById('post-body')) {
        els.frame.dispatchEvent(new Event('load'));
    }
    try {
        const saved = await db.get('draft');
        if (saved) draft = { ...emptyDraft(), ...saved };
    } catch (err) {
        console.error(err);
    }
    loadIntoUI();
    setStatus(navigator.onLine ? '' : 'Offline · drafts still save');

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/editor/sw.js', { scope: '/editor/' }).catch((err) => console.error(err));
    }
    if (navigator.storage?.persist) navigator.storage.persist();
}

start();
