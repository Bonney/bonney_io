// Phone post editor for bonney.cc, served from its own origin so that
// nothing on the main site can reach the GitHub token.
//
// Writes a Markdown post, previews it inside the real post layout (fetched
// from bonney.cc and shown in a frame sandboxed with scripts off), and
// publishes the post and its images to GitHub as one commit. The only
// server part is GitHub sign-in (src/worker.js), which hands this page a
// short-lived token.

'use strict';

const REPO = { owner: 'Bonney', name: 'bonneycc', branch: 'main' };
const SITE = 'https://bonney.cc';
const PREVIEW_LAYOUT = `${SITE}/editor/preview.html`;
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

// Errors whose message is written for the person using the editor.
class PublishError extends Error {}

// ---------------------------------------------------------------------------
// Trusted Types. The CSP requires them, so a string can't become HTML or a
// script URL anywhere except through this one policy. HTML is only parsed
// for the sandboxed preview, never inserted into this page.

const tt = window.trustedTypes?.createPolicy('editor', {
    createHTML: (html) => html,
    createScriptURL: (url) => {
        if (url === '/sw.js') return url;
        throw new TypeError(`Blocked script URL: ${url}`);
    },
}) ?? { createHTML: (html) => html, createScriptURL: (url) => url };

const parseHTML = (html) => new DOMParser().parseFromString(tt.createHTML(html), 'text/html');

// ---------------------------------------------------------------------------
// Storage: one small IndexedDB key-value store (the draft, with its image
// blobs)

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
// Preview. The frame holds /preview, an empty page on this origin that
// is sandboxed with scripts off and has its own strict CSP. The post layout
// is fetched from bonney.cc, stripped of scripts, and copied into it under a
// <base>, so the site's CSS, fonts and image paths load from bonney.cc.

let frameReady;
function setupFrame() {
    frameReady = new Promise((resolve) => {
        const init = async () => {
            const doc = els.frame.contentDocument;
            if (!doc) return resolve(null);
            await loadLayout(doc);
            const win = els.frame.contentWindow;

            // Links open outside the preview; in-page links scroll.
            doc.addEventListener('click', (e) => {
                const a = e.target.closest?.('a[href]');
                if (!a) return;
                e.preventDefault();
                const href = a.getAttribute('href');
                if (href.startsWith('#')) {
                    doc.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView({ block: 'start' });
                    return;
                }
                if (a.closest('#post-body') && /^https?:$/.test(new URL(a.href).protocol)) {
                    window.open(a.href, '_blank', 'noopener,noreferrer');
                }
            });

            // The table of contents is built from here (toc.js can't run in
            // the sandbox); one scroll listener highlights it.
            win.addEventListener('scroll', () => highlightToc(doc), { passive: true });
            resolve(doc);
        };
        const doc = els.frame.contentDocument;
        if (doc?.readyState === 'complete' && doc.location.pathname === '/preview') init();
        else els.frame.addEventListener('load', init, { once: true });
    });
}

async function loadLayout(doc) {
    try {
        const res = await fetch(PREVIEW_LAYOUT, { mode: 'cors', credentials: 'omit', cache: 'no-cache' });
        if (!res.ok) throw new Error(`${res.status}`);
        const shell = parseHTML(await res.text());
        shell.querySelectorAll('script, noscript, base, meta[http-equiv], link:not([rel~="stylesheet"]), iframe, object, embed')
            .forEach((n) => n.remove());
        const base = doc.createElement('base');
        base.href = `${SITE}/`;
        doc.head.replaceChildren(base, ...importAll(doc, shell.head));
        doc.body.replaceChildren(...importAll(doc, shell.body));
        copyAttributes(shell.documentElement, doc.documentElement);
        copyAttributes(shell.body, doc.body);
    } catch (err) {
        console.error(err);
        const note = doc.createElement('p');
        note.textContent = "Couldn't load the post layout from bonney.cc, so this preview is unstyled.";
        const h1 = doc.createElement('h1');
        const body = doc.createElement('div');
        body.id = 'post-body';
        const header = doc.createElement('header');
        header.className = 'post-header';
        header.append(h1);
        doc.body.replaceChildren(note, header, body);
    }
}

const importAll = (doc, parent) => [...parent.childNodes].map((n) => doc.importNode(n, true));

function copyAttributes(from, to) {
    for (const { name, value } of from.attributes) {
        if (!name.startsWith('on')) to.setAttribute(name, value);
    }
}

let renderTimer;
function scheduleRender(delay = 120) {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(renderPreview, delay);
}

async function renderPreview() {
    const doc = await frameReady;
    if (!doc) return;
    const body = doc.getElementById('post-body');
    if (!body) return;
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

    // Parsed here, inert, then copied into the sandboxed frame.
    const rendered = parseHTML(renderMarkdown(draft.body));
    rendered.querySelectorAll('script').forEach((n) => n.remove());
    body.replaceChildren(...importAll(doc, rendered.body));

    // Reading time, same formula as _layouts/post.html
    const words = (body.textContent.match(/\S+/g) || []).length;
    const byline = doc.querySelector('.byline');
    const last = byline?.lastChild;
    if (last && last.nodeType === Node.TEXT_NODE) last.textContent = `${Math.max(1, Math.floor(words / 220))} min`;

    updateToc(doc, body);
}

// Same markup and behaviour as /src/web-components/toc.js on bonney.cc.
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
    const wrong = !!draft.slug && !validSlug(draft.slug);
    els.slug.setCustomValidity(wrong ? 'Use lowercase letters, numbers and dashes' : '');
    els.slug.setAttribute('aria-invalid', String(wrong));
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
            showResult('Image not added', `${file.name} couldn't be read as an image.`);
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
        remove.className = 'small';
        remove.textContent = 'Remove';
        remove.addEventListener('click', () => removeImage(id));
        if (!referencedImages().includes(id)) {
            const add = document.createElement('button');
            add.type = 'button';
            add.className = 'small';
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
// GitHub sign-in. The Worker at /auth/* runs the GitHub App sign-in and keeps
// the tokens in an HttpOnly cookie this page can't read. The page asks it for
// a current access token when it needs one and holds that only in memory.

let session = null; // { token, expiresAt, login }
let signedOut = false; // the Worker said there's no session

// A current session, or null if signed out. Offline or unreachable throws.
async function fetchSession() {
    let res;
    try {
        res = await fetch('/auth/token', { method: 'POST', cache: 'no-store', credentials: 'same-origin' });
    } catch (err) {
        throw new PublishError(`Couldn't reach the sign-in service (${err.message}). Check your connection and try again.`);
    }
    if (res.status === 401) {
        session = null;
        signedOut = true;
        return null;
    }
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.token) throw new PublishError(`The sign-in service answered ${res.status}. Try again in a moment.`);
    session = data;
    signedOut = false;
    return session;
}

const sessionFresh = () => session && (!session.expiresAt || session.expiresAt - Date.now() > 2 * 60 * 1000);

// The access token, or null after offering to sign in.
async function getToken() {
    if (sessionFresh()) return session.token;
    if (await fetchSession()) return session.token;
    if (confirm('Sign in with GitHub to publish? Your draft stays saved on this device.')) await signIn();
    return null;
}

async function signIn() {
    await saveNow();
    location.assign('/auth/login');
}

async function signOut() {
    try {
        await fetch('/auth/logout', { method: 'POST', cache: 'no-store', credentials: 'same-origin' });
    } catch (err) {
        console.error(err);
    }
    session = null;
    signedOut = true;
}

function updateAccountState() {
    $('#account-state').textContent = session
        ? `Signed in to GitHub as ${session.login}.`
        : signedOut ? 'Not signed in to GitHub.' : "Couldn't check the GitHub sign-in.";
    $('#account-button').textContent = session ? 'Sign out of GitHub' : 'Sign in with GitHub';
}

// The Worker sends the browser back here with ?signed-in or ?auth-error=…
const AUTH_ERRORS = {
    denied: 'Sign-in was cancelled on GitHub.',
    expired: 'The sign-in took too long or was started in another browser. Try again.',
    account: `That GitHub account isn't allowed to publish to ${REPO.owner}/${REPO.name}.`,
    github: 'GitHub refused the sign-in. Try again in a moment.',
    config: "Sign-in isn't set up on the server yet (missing GitHub App settings).",
};

function handleAuthReturn() {
    const params = new URLSearchParams(location.search);
    if (!params.has('signed-in') && !params.has('auth-error')) return;
    history.replaceState(null, '', '/');
    if (params.has('signed-in')) {
        fetchSession()
            .then((s) => setStatus(s ? `Signed in as ${s.login}` : 'Not signed in'))
            .catch((err) => console.error(err));
    } else {
        showResult('Not signed in', AUTH_ERRORS[params.get('auth-error')] ?? 'Sign-in failed. Try again.');
    }
}

// Save the draft when the page goes to the background.
document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveNow();
});

// ---------------------------------------------------------------------------
// GitHub REST API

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
    } catch (err) {
        console.error(err);
        throw new PublishError(`Couldn't reach GitHub (${err.message}). Check your connection and try again.`);
    }
    if (res.status === 401) {
        session = null;
        throw new PublishError('GitHub rejected the sign-in. It may have been revoked: sign in again from the menu.');
    }
    if (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0') throw new PublishError('GitHub rate limit reached. Try again in a few minutes.');
    if (res.status === 403) throw new PublishError(`GitHub won't let the editor do that (${method} ${path}). The GitHub App needs Contents: read and write on ${REPO.owner}/${REPO.name}.`);
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    return { status: res.status, ok: res.ok, data };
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
    if (!draft.title.trim()) return showResult('Add a title', 'The post needs a title before it can be published.');
    if (!validSlug(draft.slug)) return showResult('Fix the slug', 'Use lowercase letters, numbers and dashes.');
    if (!draft.body.trim()) return showResult('Nothing to publish', 'Write something first.');
    if (!navigator.onLine) return showResult("You're offline", "The draft is saved on this device. Publish once you're back online.");

    let token;
    try {
        token = await getToken();
    } catch (err) {
        return showResult('Not published', err.message, 'Your draft is still saved.');
    }
    if (!token) return;

    const files = buildFiles();
    const go = confirm(`Publish “${draft.title.trim()}” to bonney.cc?\n\n${files.postPath}${files.images.length ? `\n+ ${files.images.length} image${files.images.length > 1 ? 's' : ''}` : ''}`);
    if (!go) return;

    els.publish.disabled = true;
    try {
        setStatus('Checking…');
        // Refuse to overwrite: same file name, or same slug in the same month
        // (which would give the same URL).
        const posts = await gh(token, `/contents/_posts?ref=${REPO.branch}`);
        if (posts.status === 404) throw new PublishError(`Your GitHub sign-in can't see ${REPO.owner}/${REPO.name}. Install the GitHub App on that repository.`);
        const listing = expect(posts, 'list _posts');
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
        showResult('Published',
            'The post will be live once the Pages build finishes, usually in a minute or two.',
            [{ href: files.url, text: files.url }],
            [{ href: actions, text: 'Pages build status' }, ' · ', { href: commitURL, text: 'Commit' }]);
    } catch (err) {
        console.error(err);
        setStatus('Not published');
        showResult('Not published', err instanceof PublishError ? err.message : `Something went wrong: ${err.message}`, 'Your draft is still saved.');
    } finally {
        els.publish.disabled = false;
    }
}

els.publish.addEventListener('click', publish);

// ---------------------------------------------------------------------------
// Menu, dialogs, import

// Each paragraph is a string, or a list of strings and { href, text } links.
// Built from DOM nodes: nothing here is ever parsed as HTML.
function showResult(title, ...paragraphs) {
    $('#result-title').textContent = title;
    $('#result-body').replaceChildren(...paragraphs.map((parts) => {
        const p = document.createElement('p');
        for (const part of [].concat(parts)) {
            if (typeof part === 'string') {
                p.append(part);
                continue;
            }
            const a = document.createElement('a');
            a.href = part.href;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.textContent = part.text;
            p.append(a);
        }
        return p;
    }));
    $('#result-dialog').showModal();
}

async function resetDraft() {
    revokeAll();
    draft = emptyDraft();
    await db.set('draft', draft);
    loadIntoUI();
}

const hasContent = (d) => !!(d.title.trim() || d.body.trim() || Object.keys(d.images).length);

const menu = $('#menu');
menu.addEventListener('beforetoggle', async (e) => {
    if (e.newState !== 'open') return;
    if (!sessionFresh()) {
        $('#account-state').textContent = 'Checking the GitHub sign-in…';
        await fetchSession().catch((err) => console.error(err));
    }
    updateAccountState();
});

$('#account-button').addEventListener('click', async () => {
    menu.hidePopover();
    if (!session) return signIn();
    if (!confirm(`Sign out of GitHub (${session.login})? The draft stays on this device.`)) return;
    await signOut();
    setStatus('Signed out');
});

$('#new-draft-button').addEventListener('click', async () => {
    menu.hidePopover();
    if (hasContent(draft) && !confirm('Discard this draft and start a new one?')) return;
    await resetDraft();
});

// Import: a draft copied from the old editor at bonney.cc/editor, as JSON
// with images as base64 JPEG. Checked field by field; only text, numbers
// and JPEG blobs come through.
function base64ToBlob(b64, type) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type });
}

function parseImportedDraft(text) {
    let data;
    try {
        data = JSON.parse(text.trim());
    } catch {
        throw new PublishError("That isn't a copied draft. Copy it again from bonney.cc/editor.");
    }
    const str = (v, max) => typeof v === 'string' && v.length <= max;
    if (data?.type !== 'bonney-draft' || data.v !== 1 || !str(data.title, 500) || !str(data.slug, 200) || !str(data.body, 2_000_000)
        || typeof data.images !== 'object' || data.images === null) {
        throw new PublishError("That isn't a copied draft. Copy it again from bonney.cc/editor.");
    }
    const images = {};
    let maxId = 0;
    for (const [id, image] of Object.entries(data.images)) {
        const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(image?.data ?? '');
        if (!/^\d{1,6}$/.test(id) || !m || !str(image.alt ?? '', 1000)) throw new PublishError('One of the draft\'s images is damaged.');
        images[id] = {
            blob: base64ToBlob(m[1], 'image/jpeg'),
            width: Number(image.width) || 0,
            height: Number(image.height) || 0,
            alt: (image.alt ?? '').replace(/[\[\]\n]/g, ''),
        };
        maxId = Math.max(maxId, Number(id));
    }
    return {
        title: data.title,
        slug: validSlug(data.slug) ? data.slug : '',
        slugEdited: !!data.slugEdited && validSlug(data.slug),
        body: data.body,
        images,
        nextImage: Math.max(Number(data.nextImage) || 1, maxId + 1),
    };
}

$('#import-button').addEventListener('click', () => {
    menu.hidePopover();
    const dialog = $('#import-dialog');
    const form = $('#import-form');
    const input = $('#import-input');
    const error = $('#import-error');
    input.value = '';
    input.removeAttribute('aria-invalid');
    error.textContent = '';
    const onSubmit = async (e) => {
        e.preventDefault();
        try {
            const imported = parseImportedDraft(input.value);
            if (hasContent(draft) && !confirm('Replace the draft in the editor with the imported one?')) return;
            revokeAll();
            draft = imported;
            await saveNow();
            loadIntoUI();
            dialog.close('import');
            setStatus('Draft imported');
        } catch (err) {
            input.setAttribute('aria-invalid', 'true');
            error.textContent = err instanceof PublishError ? err.message : `Something went wrong: ${err.message}`;
        }
    };
    form.addEventListener('submit', onSubmit);
    dialog.addEventListener('close', () => {
        form.removeEventListener('submit', onSubmit);
        input.value = '';
    }, { once: true });
    dialog.showModal();
});

// Write / Preview tabs (narrow screens)
document.querySelector('.tabs').addEventListener('click', (e) => {
    const button = e.target.closest('button[data-show]');
    if (!button) return;
    document.body.dataset.view = button.dataset.show;
    document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b === button)));
    if (button.dataset.show === 'preview') renderPreview();
});

addEventListener('online', () => setStatus('Back online'));
addEventListener('offline', () => setStatus('Offline · drafts still save'));

// ---------------------------------------------------------------------------
// Start

async function start() {
    setupFrame();
    try {
        const saved = await db.get('draft');
        if (saved) draft = { ...emptyDraft(), ...saved };
    } catch (err) {
        console.error(err);
    }
    loadIntoUI();
    setStatus(navigator.onLine ? '' : 'Offline · drafts still save');
    handleAuthReturn();

    // The token used to be pasted in and kept here, encrypted. Sign-in
    // replaced that, so drop what's left of it.
    db.del('token').catch(() => {});
    db.del('deviceKey').catch(() => {});

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register(tt.createScriptURL('/sw.js'), { scope: '/' }).catch((err) => console.error(err));
    }
    if (navigator.storage?.persist) navigator.storage.persist();
}

start();
