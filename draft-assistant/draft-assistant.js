---
# Front matter so Jekyll stamps the imports with the build time.
# Browsers cache files for hours, and a stale import breaks this script.
---
import { refresh, toast } from '/src/web-components/system-ui.js?v={{ site.time | date: '%s' }}';
import { MEAN, SD, CARDS, NEW_CARDS, DECKS } from './data.js?v={{ site.time | date: '%s' }}';

const $ = (id) => document.getElementById(id);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// Lowercase letters and digits only, so "Lórien" matches "Lorien" and punctuation doesn't matter.
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const pct = (x) => x == null ? '–' : `${x.toFixed(1)}%`;

const COLOR_NAMES = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
const GUILDS = { WU: 'Azorius', UB: 'Dimir', BR: 'Rakdos', RG: 'Gruul', WG: 'Selesnya', WB: 'Orzhov', BG: 'Golgari', UG: 'Simic', UR: 'Izzet', WR: 'Boros' };

// C is the cube average, and each step is a third of a standard deviation.
const BANDS = ['F', 'D-', 'D', 'D+', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+'];
const grade = (wr) => wr == null ? null : BANDS[clamp(Math.floor(((wr - MEAN) / SD + 1 / 6) / (1 / 3)) + 5, 0, 12)];

const cards = CARDS.map(([name, colors, type, alsa, ata, taken, gih, games, gp, iwd]) =>
    ({ name, colors, type, alsa, ata, taken, gih, games, gp, iwd, grade: grade(gih), key: norm(name) }));
const byName = new Map(cards.map((c) => [c.name, c]));
const byKey = new Map(cards.map((c) => [c.key, c]));

// Markup ------------------------------------------------------------------------

const symbols = (colors) => [...(colors || 'C')].map((l) => `<i class="ms ms-cost ms-${l.toLowerCase()}" aria-hidden="true"></i>`).join('');
const gradeBadge = (g) => `<span class="grade" data-grade="${g ? g[0] : ''}">${g ?? '–'}</span>`;
const scryfall = (name) => `https://scryfall.com/search?q=${encodeURIComponent(`!"${name}"`)}`;
// mtg-tooltip.js shows the card image when the pointer is over the link.
const cardLink = (c) => `<a class="card-name" href="${scryfall(c.name)}" data-card="${esc(c.name)}">${esc(c.name)}</a>`;
const chip = (c, { colors = false } = {}) => `<li class="chip">${gradeBadge(c.grade)}${colors ? symbols(c.colors) : ''} ${cardLink(c)} <b>${pct(c.gih)}</b></li>`;

// Saved state -------------------------------------------------------------------

const STORE = 'draft-assistant:v1';
const state = {
    pack: [], picks: [], packNumber: 1, pickNumber: 1,
    query: '', colors: [], type: '', sort: 'gih', ascending: false, format: 'bo1',
};
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* Private mode. */ } };
function load() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch { /* Private mode or a bad save. */ }
    if (saved && typeof saved === 'object') {
        for (const key of Object.keys(state)) {
            if (key in saved && typeof saved[key] === typeof state[key] && Array.isArray(saved[key]) === Array.isArray(state[key])) state[key] = saved[key];
        }
    }
    state.pack = state.pack.filter((n) => byName.has(n));
    state.picks = state.picks.filter((n) => byName.has(n));
    state.packNumber = clamp(Math.round(state.packNumber) || 1, 1, 3);
    state.pickNumber = clamp(Math.round(state.pickNumber) || 1, 1, 15);
    if (!SORTS[state.sort]) state.sort = 'gih';
    if (!DECKS[state.format]) state.format = 'bo1';
}

// Color pairs -------------------------------------------------------------------

function renderPairs() {
    const decks = DECKS[state.format];
    const [allWins, allGames] = decks.All;
    const average = 100 * allWins / allGames;
    const rows = Object.keys(GUILDS)
        .map((k) => ({ k, wr: 100 * decks[k][0] / decks[k][1], games: decks[k][1] }))
        .sort((a, b) => b.wr - a.wr);
    // The bars start at 46% so the differences show. The dashed line is the average.
    const lo = 46, hi = state.format === 'bo3' ? 67 : 61;
    const x = (v) => clamp((v - lo) / (hi - lo) * 100, 2, 100);
    $('pairs').innerHTML = rows.map((r, i) => `<li class="pair${i === 0 ? ' top' : ''}">
        <span class="pair-name">${symbols(r.k)} ${GUILDS[r.k]}</span>
        <span class="pair-track" aria-hidden="true"><i style="width:${x(r.wr)}%"></i><b class="pair-avg" style="left:${x(average)}%"></b></span>
        <span class="pair-value">${r.wr.toFixed(1)}%<small>${(100 * r.games / allGames).toFixed(1)}% of games</small></span>
    </li>`).join('');
    const games = state.format === 'bo1' ? 'best-of-one' : 'best-of-three';
    $('pairs-note').textContent = `Dashed line: all decks, ${average.toFixed(1)}% over ${allGames.toLocaleString()} ${games} games. Two-color decks include splashes.` +
        (state.format === 'bo3' ? ' A small sample: some pairs have fewer than 300 games.' : '');
    for (const radio of document.querySelectorAll('#format input')) radio.checked = radio.value === state.format;
}

$('format').addEventListener('change', ({ target }) => { state.format = target.value; renderPairs(); save(); });

// All cards ---------------------------------------------------------------------

// Columns that start in ascending order when picked.
const SORTS = {
    name: { key: (c) => c.name, ascending: true },
    gih: { key: (c) => c.gih ?? -1 },
    ata: { key: (c) => c.ata, ascending: true },
    alsa: { key: (c) => c.alsa, ascending: true },
    taken: { key: (c) => c.taken ?? -1 },
    iwd: { key: (c) => c.iwd ?? -99 },
    games: { key: (c) => c.games },
};
const category = (c) => !c.colors ? 'C' : c.colors.length > 1 ? 'M' : c.colors;

function renderTable() {
    const query = norm(state.query);
    const shown = cards.filter((c) => {
        if (query && !c.key.includes(query)) return false;
        if (state.colors.length) {
            const k = category(c);
            if (!state.colors.includes(k) && !(k === 'M' && [...c.colors].some((l) => state.colors.includes(l)))) return false;
        }
        if (state.type && ![...state.type].some((t) => c.type.includes(t))) return false;
        return true;
    });
    const { key } = SORTS[state.sort];
    const dir = state.ascending ? 1 : -1;
    shown.sort((a, b) => {
        const x = key(a), y = key(b);
        return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir;
    });
    const iwd = (v) => v == null ? '–' : (v > 0 ? '+' : '') + v.toFixed(1);
    $('tier-rows').innerHTML = shown.map((c) => `<tr>
        <th scope="row"><span class="card-cell">${symbols(c.colors)}${cardLink(c)}</span></th>
        <td class="grade-cell">${gradeBadge(c.grade)}</td>
        <td class="num">${pct(c.gih)}</td>
        <td class="num">${c.ata.toFixed(1)}</td>
        <td class="num">${c.alsa.toFixed(1)}</td>
        <td class="num">${c.taken == null ? '–' : `${c.taken}%`}</td>
        <td class="num">${iwd(c.iwd)}</td>
        <td class="num">${c.games.toLocaleString()}</td>
    </tr>`).join('');
    $('count').textContent = `${shown.length} of ${cards.length} cards`;

    for (const th of document.querySelectorAll('.tier-table [data-sort]')) {
        if (th.dataset.sort === state.sort) th.setAttribute('aria-sort', state.ascending ? 'ascending' : 'descending');
        else th.removeAttribute('aria-sort');
    }
    for (const button of $('color-filter').children) button.setAttribute('aria-pressed', state.colors.includes(button.dataset.color));
    $('search').value = state.query;
    $('type-filter').value = state.type;
}

$('search').addEventListener('input', ({ target }) => { state.query = target.value; renderTable(); save(); });
$('type-filter').addEventListener('change', ({ target }) => { state.type = target.value; renderTable(); save(); });
$('color-filter').addEventListener('click', ({ target }) => {
    const k = target.closest('button')?.dataset.color;
    if (!k) return;
    state.colors = state.colors.includes(k) ? state.colors.filter((x) => x !== k) : [...state.colors, k];
    renderTable();
    save();
});
document.querySelector('.tier-table thead').addEventListener('click', ({ target }) => {
    const sort = target.closest('[data-sort]')?.dataset.sort;
    if (!sort) return;
    state.ascending = sort === state.sort ? !state.ascending : !!SORTS[sort].ascending;
    state.sort = sort;
    renderTable();
    save();
});

// The rest of the guide ---------------------------------------------------------

function renderGuide() {
    // Win big but still around mid-pack, and taken early but winning less.
    const score = (c) => (c.gih - MEAN) + 0.6 * (c.alsa - 5);
    const steals = cards.filter((c) => c.gih != null && c.gih >= 58 && c.alsa >= 6.5).sort((a, b) => score(b) - score(a)).slice(0, 12);
    const traps = cards.filter((c) => c.gih != null && c.ata <= 6 && c.gih < 56).sort((a, b) => a.gih - b.gih).slice(0, 12);
    const row = (c) => `<li>
        <span class="value-name">${symbols(c.colors)}${cardLink(c)}</span>${gradeBadge(c.grade)}
        <div class="value-bars">
            <span>Wins ${pct(c.gih)}</span><span class="mini" style="--g: var(--grade-${c.grade[0].toLowerCase()})"><i style="width:${clamp((c.gih - 48) / 20 * 100, 3, 100)}%"></i></span>
            <span>Pick ${c.ata.toFixed(1)}</span><span class="mini"><i style="width:${clamp(c.ata / 14 * 100, 3, 100)}%"></i></span>
        </div>
    </li>`;
    $('steals').innerHTML = steals.map(row).join('');
    $('traps').innerHTML = traps.map(row).join('');

    const added = NEW_CARDS.map((n) => byName.get(n)).filter(Boolean).sort((a, b) => (b.gih ?? 0) - (a.gih ?? 0));
    $('new-cards').innerHTML = added.map((c) => chip(c, { colors: true })).join('');

    for (const list of document.querySelectorAll('[data-cards]')) {
        list.innerHTML = list.dataset.cards.split('|').map((n) => byName.get(n)).filter(Boolean).map((c) => chip(c)).join('');
    }
    for (const el of document.querySelectorAll('[data-symbols]')) el.innerHTML = symbols(el.dataset.symbols);
    const pairRate = (format, k) => (100 * DECKS[format][k][0] / DECKS[format][k][1]).toFixed(1);
    for (const el of document.querySelectorAll('[data-pair]')) {
        el.textContent = `· best of one ${pairRate('bo1', el.dataset.pair)}%, best of three ${pairRate('bo3', el.dataset.pair)}%`;
    }
}

// Ranking the pack --------------------------------------------------------------

// A card's win rate, pulled toward the average when it has few games.
const adjusted = (c) => c.gih == null ? (c.gp ?? MEAN) - 1 : (c.gih * c.games + MEAN * 300) / (c.games + 300);

// How much of each color is in your picks, and your two main colors after three picks.
function lane() {
    const weight = { W: 0, U: 0, B: 0, R: 0, G: 0 };
    for (const name of state.picks) {
        const c = byName.get(name);
        if (!c?.colors) continue;
        const v = Math.max(0.5, adjusted(c) - MEAN + 2) / c.colors.length;
        for (const l of c.colors) weight[l] += v;
    }
    const order = Object.entries(weight).sort((a, b) => b[1] - a[1]);
    const total = order.reduce((sum, [, v]) => sum + v, 0);
    const top = state.picks.length >= 3 && total > 0 ? order.slice(0, 2).filter(([, v]) => v > 0).map(([l]) => l) : [];
    return { weight, order, total, top };
}

// Off-color cards lose more the deeper into the draft you are.
function score(c, L) {
    const depth = Math.min(1, state.picks.length / 18);
    let s = adjusted(c), off = 0;
    if (L.top.length && c.colors) {
        off = [...c.colors].filter((l) => !L.top.includes(l)).length;
        s += off ? -off * (0.8 + 2.7 * depth) : 0.6 * depth;
    }
    return { s, off };
}

function ranked() {
    const L = lane();
    return state.pack.map((n) => byName.get(n)).filter(Boolean).map((c) => ({ c, ...score(c, L) })).sort((a, b) => b.s - a.s);
}

function renderRank() {
    const rows = ranked();
    $('rank').innerHTML = rows.map(({ c, off }, i) => {
        const signal = state.pickNumber > c.alsa + 3
            ? `<span class="rank-signal">Usually gone by pick ${Math.round(c.alsa)}. Its colors may be open.</span>` : '';
        return `<li${i === 0 ? ' class="best"' : ''}>
            ${gradeBadge(c.grade)}
            <div class="rank-text">
                <span class="rank-name">${i === 0 ? 'Best pick: ' : ''}${esc(c.name)} ${symbols(c.colors)}</span>
                <span class="rank-meta">Wins ${pct(c.gih)} · usually pick ${c.ata.toFixed(1)}${off ? ' · off your colors' : ''}</span>
                ${signal}
            </div>
            <div class="rank-actions">
                <button type="button" class="small" data-take="${esc(c.name)}">Take</button>
                <button type="button" class="small quiet icon-only" data-remove="${esc(c.name)}" aria-label="Remove ${esc(c.name)}" data-tip="Remove"><svg class="icon" aria-hidden="true"><use href="/src/images/icons.svg#close"/></svg></button>
            </div>
        </li>`;
    }).join('');
    $('rank-empty').hidden = rows.length > 0;
    $('clear-pack').disabled = !rows.length;

    const L = lane();
    $('lane').innerHTML = L.order.filter(([, v]) => v > 0)
        .map(([l, v]) => `<i style="width:${100 * v / L.total}%; background: var(--mana-${l.toLowerCase()})"></i>`).join('');
    const shares = L.order.filter(([, v]) => v > 0).map(([l, v]) => `${COLOR_NAMES[l]} ${Math.round(100 * v / L.total)}%`).join(', ');
    let text = 'Make a few picks and the ranking starts to favor your colors.';
    if (state.picks.length && !L.total) text = 'Your picks so far are colorless.';
    else if (L.top.length) text = `Your picks: ${shares}. The ranking now favors ${L.top.map((l) => COLOR_NAMES[l]).join(' and ')}, and off-color cards drop further as the draft goes on.`;
    else if (L.total) text = `Your picks: ${shares}. After three picks, the ranking starts to favor your two main colors.`;
    $('lane-text').textContent = text;
    $('pick-count').textContent = state.picks.length ? `${state.picks.length} card${state.picks.length === 1 ? '' : 's'}` : '';
    $('picks').innerHTML = state.picks.map((n) => byName.get(n)).filter(Boolean)
        .map((c) => `<li class="chip">${gradeBadge(c.grade)} ${esc(c.name)}</li>`).join('');
    $('undo-pick').disabled = !state.picks.length;
    $('new-draft').disabled = !state.picks.length && !state.pack.length;
    drawOverlay();
}

// The pack and pick steppers. system-ui.js handles the buttons and sends input.
function showPickNumber() {
    $('pack-number').value = state.packNumber;
    $('pick-number').value = state.pickNumber;
    refresh();
}
for (const [id, key, max] of [['pack-number', 'packNumber', 3], ['pick-number', 'pickNumber', 15]]) {
    $(id).addEventListener('input', ({ target }) => {
        const n = Number(target.value);
        if (!Number.isInteger(n) || n < 1 || n > max) return;
        state[key] = n;
        renderRank();
        save();
    });
}

function nextPick() {
    if (++state.pickNumber > 15) { state.pickNumber = 1; state.packNumber = Math.min(3, state.packNumber + 1); }
}
function previousPick() {
    if (--state.pickNumber < 1) {
        if (state.packNumber > 1) { state.packNumber--; state.pickNumber = 15; } else state.pickNumber = 1;
    }
}

$('rank').addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    if (button.dataset.take) {
        state.picks.push(button.dataset.take);
        state.pack = [];
        nextPick();
        showPickNumber();
        clearStill();
        setStatus('');
    } else if (button.dataset.remove) {
        state.pack = state.pack.filter((n) => n !== button.dataset.remove);
        scan.matches = scan.matches.filter((m) => m.name !== button.dataset.remove);
    }
    renderRank();
    save();
});

function addByName() {
    const input = $('add-name');
    const value = input.value.trim();
    const c = byName.get(value) || byKey.get(norm(value));
    if (!c) {
        $('add-error').textContent = value ? `No card named “${value}” in this cube.` : '';
        input.setAttribute('aria-invalid', !!value);
        return;
    }
    if (!state.pack.includes(c.name)) state.pack.push(c.name);
    input.value = '';
    input.removeAttribute('aria-invalid');
    $('add-error').textContent = '';
    renderRank();
    save();
}
$('card-names').innerHTML = cards.map((c) => `<option value="${esc(c.name)}">`).join('');
$('add-card').addEventListener('click', addByName);
$('add-name').addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); addByName(); } });
// Picking from the list of names adds the card right away.
$('add-name').addEventListener('input', ({ target, inputType }) => {
    if (!inputType || inputType === 'insertReplacementText') { if (byName.has(target.value)) addByName(); }
});

$('clear-pack').addEventListener('click', () => {
    state.pack = [];
    scan.matches = [];
    renderRank();
    save();
});
$('undo-pick').addEventListener('click', () => {
    if (!state.picks.length) return;
    state.picks.pop();
    previousPick();
    showPickNumber();
    renderRank();
    save();
});
$('new-draft').addEventListener('click', () => {
    const before = JSON.stringify(state);
    Object.assign(state, { picks: [], pack: [], packNumber: 1, pickNumber: 1 });
    scan.matches = [];
    clearStill();
    showPickNumber();
    renderRank();
    save();
    toast('Started a new draft', {
        action: 'Undo',
        onAction: () => {
            Object.assign(state, JSON.parse(before));
            showPickNumber();
            renderRank();
            save();
        },
    });
});

// Reading card names ------------------------------------------------------------

// Card names are matched on runs of three letters, then by edit distance.
const trigrams = (s) => { const r = []; for (let i = 0; i + 3 <= s.length; i++) r.push(s.slice(i, i + 3)); return r; };
const TRIGRAMS = new Map();
cards.forEach((c, i) => {
    for (const t of new Set(trigrams(c.key))) {
        if (!TRIGRAMS.has(t)) TRIGRAMS.set(t, []);
        TRIGRAMS.get(t).push(i);
    }
});

function distance(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j), cur = new Array(n + 1);
    for (let i = 1; i <= m; i++) {
        cur[0] = i;
        for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        [prev, cur] = [cur, prev];
    }
    return prev[n];
}

// The closest card name to a run of text, if it's close enough.
function lookup(s) {
    const ts = trigrams(s);
    if (!ts.length) return null;
    const counts = new Map();
    for (const t of new Set(ts)) for (const i of TRIGRAMS.get(t) || []) counts.set(i, (counts.get(i) || 0) + 1);
    const need = Math.max(1, Math.floor(ts.length * 0.34));
    let best = null;
    for (const [i] of [...counts].filter(([, k]) => k >= need).sort((a, b) => b[1] - a[1]).slice(0, 14)) {
        const c = cards[i];
        const sim = 1 - distance(s, c.key) / Math.max(s.length, c.key.length);
        if (!best || sim > best.sim) best = { c, sim };
    }
    if (!best) return null;
    const L = best.c.key.length;
    return best.sim >= (L <= 6 ? 0.84 : L <= 10 ? 0.78 : 0.74) ? best : null;
}

// Finds card names in recognized lines of text: runs of up to seven words.
// Long names go first. Short ones only count on short lines that are mostly name,
// and only if they're as tall as the long names, so rules text doesn't match.
function matchLines(lines) {
    const candidates = [];
    lines.forEach((line, li) => {
        const words = line.words.filter((w) => norm(w.text).length).sort((a, b) => a.box.x0 - b.box.x0);
        line.words = words;
        for (let i = 0; i < words.length; i++) {
            let s = '';
            for (let k = i; k < Math.min(words.length, i + 7); k++) {
                s += norm(words[k].text);
                if (s.length > 38) break;
                if (s.length < 3) continue;
                const m = lookup(s);
                if (m) candidates.push({ li, i, k, c: m.c, sim: m.sim, len: s.length });
            }
        }
    });
    candidates.sort((a, b) => b.sim - a.sim || b.len - a.len);

    const used = new Map(), names = new Set(), out = [];
    const isFree = (x) => { const u = used.get(x.li) || []; for (let j = x.i; j <= x.k; j++) if (u.includes(j)) return false; return true; };
    const span = (x) => {
        const ws = lines[x.li].words.slice(x.i, x.k + 1);
        return { x0: Math.min(...ws.map((w) => w.box.x0)), y0: Math.min(...ws.map((w) => w.box.y0)), x1: Math.max(...ws.map((w) => w.box.x1)), y1: Math.max(...ws.map((w) => w.box.y1)) };
    };
    const take = (x) => {
        const u = used.get(x.li) || [];
        for (let j = x.i; j <= x.k; j++) u.push(j);
        used.set(x.li, u);
        names.add(x.c.name);
        const box = span(x);
        out.push({ name: x.c.name, box, height: box.y1 - box.y0 });
    };
    const isLong = (x) => x.c.name.includes(' ') || x.c.key.length >= 9;
    for (const x of candidates) if (isLong(x) && !names.has(x.c.name) && isFree(x)) take(x);
    const heights = out.map((o) => o.height).sort((a, b) => a - b);
    const medianHeight = heights.length ? heights[heights.length >> 1] : 0;
    for (const x of candidates) {
        if (isLong(x) || names.has(x.c.name) || !isFree(x)) continue;
        const line = lines[x.li];
        const covered = (used.get(x.li) || []).length / line.words.length;
        const box = span(x);
        if ((line.words.length <= 3 || covered >= 0.4) && (!medianHeight || box.y1 - box.y0 >= 0.75 * medianHeight)) take(x);
    }
    return out;
}

// Text recognition --------------------------------------------------------------

const OCR = new URL('vendor/tesseract/', import.meta.url).href;
const scan = { image: null, width: 0, height: 0, matches: [], live: null, busy: false, worker: null, psm: null, loading: false };

function setStatus(text, isError = false) {
    $('status').textContent = text;
    $('status').classList.toggle('error', isError);
    $('status').classList.toggle('hint', !isError);
}
function setProgress(value) {
    const bar = $('progress');
    bar.hidden = value === false;
    if (value == null || value === false) bar.removeAttribute('value'); else bar.value = value;
}

const loadScript = (src) => new Promise((resolve, reject) => {
    const script = Object.assign(document.createElement('script'), { src });
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Couldn’t load ${src}`));
    document.head.append(script);
});

// Tesseract.js and its English data come from vendor/. The data is about 3 MB,
// and Tesseract keeps it in IndexedDB after the first visit.
function getWorker() {
    scan.worker ??= (async () => {
        scan.loading = true;
        setStatus('Getting the text reader ready. The first time, it downloads about 7 MB.');
        setProgress(null);
        if (!window.Tesseract) await loadScript(`${OCR}tesseract.min.js`);
        const worker = await window.Tesseract.createWorker('eng', 1, {
            workerPath: `${OCR}worker.min.js`,
            corePath: OCR,
            langPath: OCR.replace(/\/$/, ''),
            logger: (m) => {
                if (!scan.loading || !m.status) return;
                setStatus(`Getting the text reader ready: ${m.status}${m.progress ? ` ${Math.round(m.progress * 100)}%` : ''}`);
                setProgress(m.progress || null);
            },
        });
        await worker.setParameters({ tessedit_pageseg_mode: '11' });
        scan.psm = '11';
        scan.loading = false;
        return worker;
    })().catch((error) => {
        scan.worker = null;
        scan.loading = false;
        throw error;
    });
    return scan.worker;
}

// Gray, scaled and stretched to full contrast, which Tesseract reads best.
function prepare(source, w, h, targetWidth) {
    const scale = Math.min(2, targetWidth / w);
    const cw = Math.round(w * scale), ch = Math.round(h * scale);
    const canvas = Object.assign(document.createElement('canvas'), { width: cw, height: ch });
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, cw, ch);
    const data = ctx.getImageData(0, 0, cw, ch), p = data.data, hist = new Uint32Array(256);
    for (let i = 0; i < p.length; i += 4) { const g = (p[i] * 299 + p[i + 1] * 587 + p[i + 2] * 114) / 1000 | 0; p[i] = g; hist[g]++; }
    const n = cw * ch;
    let lo = 0, hi = 255, sum = 0;
    for (let i = 0; i < 256; i++) { sum += hist[i]; if (sum > n * 0.01) { lo = i; break; } }
    sum = 0;
    for (let i = 255; i >= 0; i--) { sum += hist[i]; if (sum > n * 0.01) { hi = i; break; } }
    const r = 255 / Math.max(1, hi - lo);
    for (let i = 0; i < p.length; i += 4) { const v = clamp((p[i] - lo) * r, 0, 255) | 0; p[i] = p[i + 1] = p[i + 2] = v; }
    ctx.putImageData(data, 0, 0);
    return { canvas, scale };
}

// Several passes with different layout modes and sizes catch names one pass
// misses. It stops once the pack looks complete.
const STILL_PASSES = [['11', 2600], ['11', 3400], ['3', 3000], ['11', 1800], ['3', 2000]];
const LIVE_PASSES = [['11', 2200]];
async function readImage(source, w, h, passes, want) {
    const worker = await getWorker();
    const out = [], seen = new Set();
    for (const [i, [psm, width]] of passes.entries()) {
        if (passes.length > 1) setStatus(`Reading card names, pass ${i + 1} of ${passes.length}…`);
        if (scan.psm !== psm) { await worker.setParameters({ tessedit_pageseg_mode: psm }); scan.psm = psm; }
        const { canvas, scale } = prepare(source, w, h, width);
        const { data } = await worker.recognize(canvas, {}, { text: false, blocks: true, hocr: false, tsv: false });
        const lines = [];
        for (const block of data.blocks || []) for (const para of block.paragraphs || []) for (const line of para.lines || []) {
            lines.push({ words: (line.words || []).map((word) => ({ text: word.text, box: word.bbox })) });
        }
        for (const m of matchLines(lines)) {
            if (seen.has(m.name)) continue;
            seen.add(m.name);
            out.push({ ...m, box: { x0: m.box.x0 / scale, y0: m.box.y0 / scale, x1: m.box.x1 / scale, y1: m.box.y1 / scale } });
        }
        if (want && out.length >= want) break;
    }
    return out;
}

async function scanStill(image, w, h) {
    stopLive();
    Object.assign(scan, { image, width: w, height: h, matches: [] });
    showStage('still');
    drawOverlay();
    try {
        await getWorker();
        setStatus('Reading card names…');
        setProgress(null);
        const start = performance.now();
        // A pack has 15 cards at pick 1, and one fewer each pick.
        const matches = await readImage(image, w, h, STILL_PASSES, 16 - state.pickNumber);
        scan.matches = matches;
        state.pack = [...new Set(matches.map((m) => m.name))];
        const seconds = ((performance.now() - start) / 1000).toFixed(1);
        if (matches.length) setStatus(`Found ${matches.length} card${matches.length === 1 ? '' : 's'} in ${seconds} seconds. Add any it missed by name.`);
        else setStatus('No card names found. Try a closer, straighter shot, or add cards by name.', true);
        renderRank();
        save();
    } catch (error) {
        setStatus(`The text reader couldn’t start (${error?.message || error}). You can still add cards by name.`, true);
    } finally {
        setProgress(false);
    }
}

// The drop area, a still image or live video.
function showStage(mode) {
    $('drop').hidden = mode !== 'empty';
    $('stage').hidden = mode === 'empty';
    $('still').hidden = mode !== 'still';
    $('video').hidden = mode !== 'live';
    $('overlay').hidden = mode !== 'live';
    $('live-stop').hidden = mode !== 'live';
}
function clearStill() {
    if (scan.live) return;
    scan.image = null;
    scan.matches = [];
    showStage('empty');
}

// Drawing grades over the cards -------------------------------------------------

// Canvas needs plain colors, so let the browser resolve the variables.
const probe = document.createElement('span');
probe.hidden = true;
document.body.append(probe);
const cssColor = (value) => { probe.style.color = value; return getComputedStyle(probe).color; };

function drawMarks(ctx, k, canvas, ox, oy) {
    const rows = ranked();
    const best = rows[0]?.c.name;
    const colors = {
        A: cssColor('var(--grade-a)'), B: cssColor('var(--grade-b)'), C: cssColor('var(--grade-c)'),
        D: cssColor('var(--grade-d)'), F: cssColor('var(--grade-f)'), ungraded: cssColor('var(--grade-c)'),
        best: cssColor('var(--accent)'), ink: cssColor('var(--on-accent)'),
    };
    const heights = scan.matches.map((m) => m.box.y1 - m.box.y0).sort((a, b) => a - b);
    const nameHeight = heights.length ? heights[heights.length >> 1] * k : 16;
    const ratio = canvas.width / (canvas.clientWidth || canvas.width);
    const size = Math.max(12 * ratio, Math.min(nameHeight * 1.1, 17 * ratio));
    for (const m of scan.matches) {
        if (!state.pack.includes(m.name)) continue;
        const c = byName.get(m.name);
        if (!c) continue;
        const isBest = m.name === best;
        const color = isBest ? colors.best : colors[c.grade?.[0] ?? 'ungraded'];
        const label = `${c.grade ?? '–'}  ${c.gih == null ? '' : `${c.gih.toFixed(1)}%`}${isBest ? '  Best pick' : ''}`;
        const b = { x0: (m.box.x0 - ox) * k, y0: (m.box.y0 - oy) * k, x1: (m.box.x1 - ox) * k, y1: (m.box.y1 - oy) * k };
        const pad = size * 0.3;
        ctx.lineWidth = isBest ? Math.max(3, size * 0.24) : Math.max(2, size * 0.13);
        ctx.strokeStyle = color;
        ctx.strokeRect(b.x0 - pad, b.y0 - pad, b.x1 - b.x0 + 2 * pad, b.y1 - b.y0 + 2 * pad);
        ctx.font = `700 ${size}px -apple-system, system-ui, sans-serif`;
        const tw = ctx.measureText(label).width + size * 0.9, th = size * 1.45;
        let by = b.y0 - pad - th - 2;
        if (by < 0) by = b.y1 + pad + 2;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(b.x0 - pad, by, tw, th, th / 2);
        ctx.fill();
        ctx.fillStyle = colors.ink;
        ctx.textBaseline = 'middle';
        ctx.fillText(label, b.x0 - pad + size * 0.45, by + th / 2);
    }
}

// Crops a still to the cards found, so the pack fills the frame.
function cropBox() {
    const found = scan.matches.filter((m) => state.pack.includes(m.name));
    if (!found.length) return { x: 0, y: 0, w: scan.width, h: scan.height };
    const heights = found.map((m) => m.box.y1 - m.box.y0).sort((a, b) => a - b);
    const mh = heights[heights.length >> 1];
    const x0 = Math.max(0, Math.min(...found.map((m) => m.box.x0)) - 3 * mh);
    const y0 = Math.max(0, Math.min(...found.map((m) => m.box.y0)) - 4 * mh);
    const x1 = Math.min(scan.width, Math.max(...found.map((m) => Math.max(m.box.x1 + 2 * mh, m.box.x0 + 14 * mh))));
    const y1 = Math.min(scan.height, Math.max(...found.map((m) => m.box.y1)) + 20 * mh);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

function drawOverlay() {
    if (scan.live) {
        const overlay = $('overlay'), video = $('video');
        overlay.width = video.clientWidth * devicePixelRatio;
        overlay.height = video.clientHeight * devicePixelRatio;
        const ctx = overlay.getContext('2d');
        ctx.clearRect(0, 0, overlay.width, overlay.height);
        if (scan.width) drawMarks(ctx, overlay.width / scan.width, overlay, 0, 0);
        return;
    }
    if (!scan.image) return;
    const canvas = $('still'), box = cropBox(), k = Math.min(1.5, 1800 / box.w);
    canvas.width = Math.round(box.w * k);
    canvas.height = Math.round(box.h * k);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(scan.image, box.x, box.y, box.w, box.h, 0, 0, canvas.width, canvas.height);
    drawMarks(ctx, k, canvas, box.x, box.y);
}

// Getting an image --------------------------------------------------------------

async function fromFile(file) {
    if (!file?.type.startsWith('image/')) return;
    setStatus('Opening the image…');
    try {
        const bitmap = await createImageBitmap(file);
        scanStill(bitmap, bitmap.width, bitmap.height);
    } catch {
        const img = new Image();
        img.onload = () => scanStill(img, img.naturalWidth, img.naturalHeight);
        img.onerror = () => setStatus('That image couldn’t be opened.', true);
        img.src = URL.createObjectURL(file);
    }
}

for (const id of ['snap', 'upload', 'drop-input']) {
    $(id).addEventListener('change', ({ target }) => { fromFile(target.files[0]); target.value = ''; });
}
addEventListener('paste', (event) => {
    const item = [...(event.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
    if (!item) return;
    event.preventDefault();
    fromFile(item.getAsFile());
    $('capture').scrollIntoView({ block: 'nearest' });
});
// Drops anywhere on the panel, whether it shows the drop area or an image.
const capture = $('capture');
capture.addEventListener('dragover', (event) => {
    event.preventDefault();
    $('drop').classList.add('over');
    $('stage').classList.add('over');
});
capture.addEventListener('dragleave', (event) => {
    if (capture.contains(event.relatedTarget)) return;
    $('drop').classList.remove('over');
    $('stage').classList.remove('over');
});
capture.addEventListener('drop', (event) => {
    event.preventDefault();
    $('drop').classList.remove('over');
    $('stage').classList.remove('over');
    fromFile(event.dataTransfer.files[0]);
});
new ResizeObserver(() => { if (scan.live) drawOverlay(); }).observe($('stage'));

// Live video --------------------------------------------------------------------

const media = navigator.mediaDevices;
const canCamera = isSecureContext && !!media?.getUserMedia;
const canScreen = isSecureContext && !!media?.getDisplayMedia;
$('live-camera').hidden = !canCamera;
$('live-screen').hidden = !canScreen;
$('live-tip').hidden = !canCamera && !canScreen;
if (!canScreen) $('live-tip').textContent = 'Live camera reads a frame every couple of seconds and redraws the grades over the video. Hold the phone steady over the pack.';

async function startLive(kind) {
    stopLive();
    try {
        const stream = kind === 'screen'
            ? await media.getDisplayMedia({ video: { frameRate: 5 } })
            : await media.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } });
        const video = $('video');
        video.srcObject = stream;
        await video.play();
        scan.live = { stream };
        scan.matches = [];
        showStage('live');
        stream.getVideoTracks()[0].addEventListener('ended', () => { stopLive(); setStatus(''); });
        await getWorker();
        setStatus('Live: reading the pack…');
        tick();
    } catch (error) {
        setStatus(`Live video couldn’t start: ${error?.message || error}`, true);
        stopLive();
    }
}

async function tick() {
    if (!scan.live) return;
    const video = $('video');
    if (!scan.busy && video.videoWidth) {
        scan.busy = true;
        const w = video.videoWidth, h = video.videoHeight;
        const frame = Object.assign(document.createElement('canvas'), { width: w, height: h });
        frame.getContext('2d').drawImage(video, 0, 0);
        try {
            const matches = await readImage(frame, w, h, LIVE_PASSES, 0);
            if (scan.live) {
                scan.width = w;
                scan.height = h;
                // Three or more names is a new view of the pack. Fewer only moves the marks.
                if (matches.length >= 3) {
                    const names = [...new Set(matches.map((m) => m.name))];
                    const same = names.length === state.pack.length && names.every((n) => state.pack.includes(n));
                    scan.matches = matches;
                    if (!same) { state.pack = names; save(); }
                    renderRank();
                } else {
                    scan.matches = matches.filter((m) => state.pack.includes(m.name));
                    drawOverlay();
                }
                setStatus(`Live: ${matches.length} card${matches.length === 1 ? '' : 's'} in view.`);
            }
        } catch (error) {
            setStatus(`Live reading failed: ${error?.message || error}`, true);
        }
        scan.busy = false;
    }
    if (scan.live) setTimeout(tick, 600);
}

function stopLive() {
    if (!scan.live) return;
    scan.live.stream.getTracks().forEach((t) => t.stop());
    scan.live = null;
    $('video').srcObject = null;
    if (scan.image) { showStage('still'); drawOverlay(); } else showStage('empty');
}

$('live-camera').addEventListener('click', () => startLive('camera'));
$('live-screen').addEventListener('click', () => startLive('screen'));
$('live-stop').addEventListener('click', () => { stopLive(); setStatus(''); });

// Start -------------------------------------------------------------------------

load();
renderPairs();
renderTable();
renderGuide();
showPickNumber();
renderRank();
