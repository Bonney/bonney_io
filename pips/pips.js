---
# Front matter so Jekyll stamps the mana.js import with the build time.
# Browsers cache files for hours, and a stale mana.js breaks this script.
---
import { analyze, analyzePips, parseCost, formatCost, suggestLands, turnFor, deckSize, librarySize, FORMATS, MIN_CARDS, MAX_CARDS, BASICS, COLOR_NAMES, COLORS } from './mana.js?v={{ site.time | date: '%s' }}';

const STORE = 'pips:v1';
const $ = id => document.getElementById(id);

const EXAMPLE = {
    format: 'limited', cards: 40, lands: 17, landsAuto: true, ramp: 0, onDraw: false, method: 'curve',
    spells: [
        [2, 'W'], [3, '1W'], [2, '1U'], [1, 'WU'], [2, '2W'], [1, '1WW'], [2, '2U'],
        [2, '3W'], [1, '2UU'], [2, '3U'], [1, '3WU'], [1, '4W'], [1, '5U'], [2, '2'],
    ].map(([qty, cost]) => ({ qty, cost, name: '' })),
    nonbasics: [],
};

const blank = () => ({
    mode: state?.mode, pips: {},
    format: state?.format ?? 'limited', cards: state?.cards, lands: 0, landsAuto: true, ramp: 0,
    onDraw: state?.onDraw ?? false, method: state?.method ?? 'curve',
    spells: [{ qty: 1, cost: '', name: '' }], nonbasics: [],
});

let state = null;
let result = null;

// ---------------------------------------------------------------- State

function clean(s) {
    const int = (v, d = 0, max = 99) => {
        const n = Math.floor(Number(v));
        return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : d;
    };
    const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
    const format = FORMATS[s?.format] ? s.format : 'limited';
    const out = {
        format,
        cards: deckSize(format, s?.cards),
        lands: int(s?.lands, 17, MAX_CARDS),
        landsAuto: s?.landsAuto !== false,
        ramp: int(s?.ramp),
        onDraw: !!s?.onDraw,
        method: s?.method === 'pips' ? 'pips' : 'curve',
        mode: s?.mode === 'pips' ? 'pips' : 'spells',
        pips: Object.fromEntries(COLORS.map(c => [c, int(s?.pips?.[c], 0, 999)])),
        spells: (Array.isArray(s?.spells) ? s.spells : []).slice(0, 250).map(r => ({
            qty: int(r?.qty, 1), cost: str(r?.cost, 40), name: str(r?.name, 80),
        })),
        nonbasics: (Array.isArray(s?.nonbasics) ? s.nonbasics : []).slice(0, 100).map(r => ({
            qty: int(r?.qty, 1), name: str(r?.name, 80),
            colors: (Array.isArray(r?.colors) ? r.colors : []).filter(c => COLORS.includes(c)),
        })),
    };
    if (!out.spells.length) out.spells.push({ qty: 1, cost: '', name: '' });
    return out;
}

// Share links: the deck as base64url JSON in the hash.
function encode(s) {
    const compact = {
        q: s.mode === 'pips' ? 1 : 0, p: COLORS.map(c => s.pips[c]),
        f: s.format, c: s.cards, l: s.lands, a: s.landsAuto ? 1 : 0, r: s.ramp, d: s.onDraw ? 1 : 0, m: s.method,
        s: s.spells.filter(r => r.cost || r.name).map(r => [r.qty, r.cost, r.name]),
        n: s.nonbasics.map(r => [r.qty, r.name, r.colors.join('')]),
    };
    const bytes = new TextEncoder().encode(JSON.stringify(compact));
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decode(text) {
    const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    const json = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
    return clean({
        mode: json.q === 1 ? 'pips' : 'spells',
        pips: Object.fromEntries(COLORS.map((c, i) => [c, Array.isArray(json.p) ? json.p[i] : 0])),
        format: json.f, cards: json.c, lands: json.l, landsAuto: json.a !== 0, ramp: json.r, onDraw: json.d === 1, method: json.m,
        spells: (json.s || []).map(r => ({ qty: r?.[0], cost: r?.[1], name: r?.[2] })),
        nonbasics: (json.n || []).map(r => ({ qty: r?.[0], name: r?.[1], colors: String(r?.[2] ?? '').split('') })),
    });
}

function load() {
    const m = location.hash.match(/^#d=([\w-]+)$/);
    if (m) {
        try {
            const s = decode(m[1]);
            history.replaceState(null, '', location.pathname + location.search);
            return s;
        } catch { /* Fall through to the saved deck. */ }
    }
    try {
        const saved = localStorage.getItem(STORE);
        if (saved) return clean(JSON.parse(saved));
    } catch { /* Private mode or bad data. */ }
    return clean(EXAMPLE);
}

let saveTimer;
function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
        try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* Ignore. */ }
    }, 300);
}

// ---------------------------------------------------------------- Helpers

function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
        else if (v === true) node.setAttribute(k, '');
        else if (v !== false && v != null) node.setAttribute(k, v);
    }
    for (const c of children.flat()) if (c != null) node.append(c);
    return node;
}

function symbol(cls, label) {
    return el('i', { class: `ms ms-cost ms-${cls}`, ...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' }) });
}

function symbols(parsed) {
    return parsed.symbols.map(s => symbol(s.cls));
}

function focusQty(row) {
    const input = row?.querySelector('.qty');
    input?.focus();
    input?.select();
}

const pct = p => `${Math.round(p * 100)}%`;
const LOW = 0.7; // Below this, a chance shows in red.
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// ---------------------------------------------------------------- Deck panel

function renderDeck() {
    document.querySelector(`input[name="mode"][value="${state.mode}"]`).checked = true;
    $('pips').dataset.mode = state.mode;
    $('mode-hint').textContent = state.mode === 'pips'
        ? 'Quick: type the total pips for each color.'
        : 'Most accurate: enter each spell’s mana cost.';
    for (const c of COLORS) { const i = $(`pip-${c}`); if (i) i.value = state.pips[c] || ''; }
    document.querySelector(`input[name="format"][value="${state.format}"]`).checked = true;
    document.querySelector(`input[name="draw"][value="${state.onDraw ? 'draw' : 'play'}"]`).checked = true;
    document.querySelector(`input[name="method"][value="${state.method}"]`).checked = true;
    $('ramp').value = state.ramp;
    $('lands').value = state.lands;
    $('cards').value = state.cards;
    $('lands').max = librarySize(state.format, state.cards);
}

function suggestion() {
    return suggestLands(state.format, result?.avgMV ?? 0, state.ramp, state.cards);
}

function renderDeckHints() {
    const sug = suggestion();
    const hint = $('lands-hint');
    hint.replaceChildren();
    if (state.mode === 'pips') {
        hint.textContent = 'Enter your land count. Pip totals don’t include a curve, so Pips can’t suggest one.';
        $('deck-summary').textContent = `${state.lands} lands in ${state.cards} cards`;
        return;
    }
    if (!result.spellCount) {
        hint.textContent = 'Add spells and Pips suggests a land count from your curve.';
    } else if (state.landsAuto) {
        hint.textContent = `Following your curve: an average mana value of ${result.avgMV.toFixed(2)} suggests ${sug} lands.`;
    } else if (state.lands !== sug) {
        hint.append(`Your curve suggests ${sug} lands. `,
            el('button', { type: 'button', class: 'link', text: `Use ${sug}`, onclick: () => setLands(sug, true) }));
    } else {
        hint.textContent = `Matches the ${sug} lands your curve suggests.`;
    }

    const cards = state.cards;
    const total = result.spellCount + state.lands;
    const diff = total - cards;
    $('deck-summary').textContent = `${result.spellCount} spells + ${state.lands} lands = ${total}`
        + (diff === 0 ? '' : diff < 0 ? ` (${-diff} short of ${cards})` : ` (${diff} over ${cards})`);
}

function setCards(n) {
    state.cards = deckSize(state.format, n);
    $('cards').value = state.cards;
    const library = librarySize(state.format, state.cards);
    $('lands').max = library;
    if (state.lands > library) { state.lands = library; $('lands').value = library; }
    changed();
}

function setLands(n, auto = false) {
    state.landsAuto = auto;
    state.lands = Math.max(0, Math.min(librarySize(state.format, state.cards), n));
    $('lands').value = state.lands;
    changed();
}

// ---------------------------------------------------------------- Spell rows

function spellRow(spell, i) {
    const cost = el('input', {
        type: 'text', class: 'cost-input', value: spell.cost, placeholder: '1WW',
        autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-label': 'Mana cost',
    });
    const overlay = el('span', { class: 'cost-symbols', 'aria-hidden': 'true' });
    const wrap = el('div', { class: 'cost', role: 'cell' }, cost, overlay);
    const qty = el('input', { type: 'number', class: 'qty', inputmode: 'numeric', min: 0, max: 99, value: spell.qty, 'aria-label': 'Quantity' });
    const name = el('input', { type: 'text', class: 'name', value: spell.name, placeholder: 'Name (optional)', autocomplete: 'off', 'aria-label': 'Card name' });
    const chance = el('span', { class: 'chance r', role: 'cell' });
    const remove = el('button', { type: 'button', class: 'remove', 'aria-label': 'Remove spell', title: 'Remove', text: '×' });

    const showCost = () => {
        const p = parseCost(cost.value);
        overlay.replaceChildren(...symbols(p));
        wrap.classList.toggle('has-symbols', p.valid && !p.empty);
        wrap.classList.toggle('invalid', !p.valid);
        cost.setAttribute('aria-invalid', String(!p.valid));
        cost.title = p.valid ? '' : 'Use W, U, B, R, G, C, numbers, X, or braces like {W/U}';
    };
    showCost();

    qty.addEventListener('input', () => { state.spells[i].qty = qty.value === '' ? 0 : Number(qty.value); changed(); });
    cost.addEventListener('input', () => { state.spells[i].cost = cost.value; showCost(); changed(); });
    name.addEventListener('input', () => { state.spells[i].name = name.value; save(); });
    remove.addEventListener('click', () => {
        state.spells.splice(i, 1);
        if (!state.spells.length) state.spells.push({ qty: 1, cost: '', name: '' });
        renderSpells();
        changed();
        const rows = $('spell-rows').children;
        rows[Math.min(i, rows.length - 1)]?.querySelector('.cost-input')?.focus();
    });
    for (const input of [qty, cost, name]) {
        input.addEventListener('keydown', e => {
            if (e.key !== 'Enter' || e.isComposing) return;
            e.preventDefault();
            state.spells.splice(i + 1, 0, { qty: 1, cost: '', name: '' });
            renderSpells();
            changed();
            focusQty($('spell-rows').children[i + 1]);
        });
    }

    return el('div', { class: 'row', role: 'row' },
        el('span', { role: 'cell' }, qty), wrap, el('span', { role: 'cell' }, name), chance,
        el('span', { role: 'cell' }, remove));
}

function renderSpells() {
    $('spell-rows').replaceChildren(...state.spells.map(spellRow));
}

function renderChances() {
    const rows = $('spell-rows').children;
    state.spells.forEach((s, i) => {
        const cell = rows[i]?.querySelector('.chance');
        if (!cell) return;
        const p = result.rowChance[i];
        const parsed = parseCost(s.cost);
        cell.classList.toggle('low', p != null && p < LOW);
        if (p == null) {
            cell.textContent = parsed.valid && !parsed.empty && s.qty > 0 ? '—' : '';
            cell.title = parsed.valid && !parsed.empty ? 'No colored pips' : '';
        } else {
            cell.textContent = pct(p);
            cell.title = `${pct(p)} to have the colors on turn ${turnFor(parsed.mv, parsed.x)}, if you hit your land drops`;
        }
    });
}

// ---------------------------------------------------------------- Nonbasic rows

function nonbasicRow(land, i) {
    const qty = el('input', { type: 'number', class: 'qty', inputmode: 'numeric', min: 0, max: 99, value: land.qty, 'aria-label': 'Quantity' });
    const name = el('input', { type: 'text', class: 'name', value: land.name, placeholder: 'Name (optional)', autocomplete: 'off', 'aria-label': 'Land name' });
    const toggles = el('div', { class: 'toggles', role: 'group', 'aria-label': 'Colors it makes' },
        COLORS.map(c => {
            const b = el('button', {
                type: 'button', class: 'toggle', 'aria-pressed': String(land.colors.includes(c)),
                title: COLOR_NAMES[c], 'aria-label': COLOR_NAMES[c],
            }, symbol(c.toLowerCase()));
            b.addEventListener('click', () => {
                const on = land.colors.includes(c);
                land.colors = on ? land.colors.filter(x => x !== c) : COLORS.filter(x => x === c || land.colors.includes(x));
                b.setAttribute('aria-pressed', String(!on));
                changed();
            });
            return b;
        }));
    const remove = el('button', { type: 'button', class: 'remove', 'aria-label': 'Remove land', title: 'Remove', text: '×' });

    qty.addEventListener('input', () => { land.qty = qty.value === '' ? 0 : Number(qty.value); changed(); });
    name.addEventListener('input', () => { land.name = name.value; save(); });
    remove.addEventListener('click', () => {
        state.nonbasics.splice(i, 1);
        renderNonbasics();
        changed();
    });

    return el('div', { class: 'row', role: 'row' },
        el('span', { role: 'cell' }, qty), el('span', { role: 'cell' }, name),
        el('span', { role: 'cell' }, toggles), el('span', { role: 'cell' }, remove));
}

function renderNonbasics() {
    $('nonbasic-rows').replaceChildren(...state.nonbasics.map(nonbasicRow));
}

// ---------------------------------------------------------------- Pip totals

function renderPipRows() {
    const inputs = [];
    $('pip-rows').replaceChildren(...COLORS.map((c, i) => {
        const input = el('input', {
            type: 'text', id: `pip-${c}`, inputmode: 'numeric', pattern: '[0-9]*', autocomplete: 'off',
            value: state.pips[c] || '', placeholder: '0', 'aria-label': `${COLOR_NAMES[c]} pips`,
        });
        inputs.push(input);
        input.addEventListener('focus', () => input.select());
        input.addEventListener('input', () => {
            const digits = input.value.replace(/\D/g, '').slice(0, 3);
            if (digits !== input.value) input.value = digits;
            state.pips[c] = digits ? Number(digits) : 0;
            changed();
        });
        // Return and the arrow keys move between colors, like Tab.
        input.addEventListener('keydown', e => {
            const go = d => { e.preventDefault(); inputs[(i + d + inputs.length) % inputs.length].focus(); };
            if (e.key === 'Enter' || e.key === 'ArrowDown') go(e.shiftKey ? -1 : 1);
            else if (e.key === 'ArrowUp') go(-1);
        });
        return el('label', { class: 'pip-row', for: `pip-${c}` },
            symbol(c.toLowerCase()), el('span', { class: 'label', text: COLOR_NAMES[c] }), input,
            el('span', { class: 'out', id: `pip-out-${c}` }));
    }));
}

function renderPipOutputs() {
    const total = COLORS.reduce((a, c) => a + (state.pips[c] || 0), 0);
    $('pips-summary').textContent = total ? plural(total, 'pip', 'pips') : '';
    for (const c of COLORS) {
        const n = result.basics?.[c];
        $(`pip-out-${c}`).textContent = state.pips[c] && n != null ? `${n} ${n === 1 ? BASICS[c][0] : BASICS[c][1]}` : '';
    }
}

// ---------------------------------------------------------------- Results

function renderResults() {
    const list = $('basics');
    const r = result;
    $('basics-empty').hidden = r.colors.length > 0;
    $('basics-empty').textContent = state.mode === 'pips'
        ? 'Enter pip totals to see your basics.'
        : 'Add spells with colored mana costs to see your basics.';
    list.replaceChildren(...r.perColor.map(pc => {
        const [one, many] = BASICS[pc.color];
        const meta = [];
        if (pc.weight) meta.push(plural(+pc.weight.toFixed(1), 'pip', 'pips'));
        if (pc.share != null) meta.push(`${pct(pc.share)} of pips`);
        if (pc.sources !== pc.basics) meta.push(plural(pc.sources, 'source', 'sources'));
        const lines = [
            el('p', { class: 'basic-count' }, el('strong', { text: String(pc.basics) }), ` ${pc.basics === 1 ? one : many}`),
        ];
        if (meta.length) lines.push(el('p', { class: 'basic-meta', text: meta.join(' · ') }));
        const h = pc.hardest;
        if (h) {
            const cost = parseCost(state.spells[h.row].cost);
            const need = Number.isFinite(h.need) ? `${h.need} sources for 90%` : `more than ${r.lands} sources for 90%`;
            lines.push(el('p', { class: 'basic-hard' + (h.chance < LOW ? ' low' : '') },
                el('span', { class: 'cost-inline', title: 'Hardest to cast in this color' }, symbols(cost)),
                el('span', { class: 'nowrap', text: ` ${pct(h.chance)} on turn ${h.turn}` }),
                el('span', { class: 'muted nowrap', text: ` · ${need}` })));
        }
        return el('li', { class: 'basic' },
            el('span', { class: 'basic-symbol' }, symbol(pc.color.toLowerCase(), COLOR_NAMES[pc.color])),
            el('div', { class: 'basic-main' }, lines));
    }));

    const stats = $('stats');
    stats.replaceChildren();
    const stat = (label, value, note) => stats.append(
        el('div', {}, el('dt', { text: label }), el('dd', {}, el('strong', { text: value }), note ? el('span', { class: 'muted', text: ` ${note}` }) : null)));
    if (r.colors.length) {
        stat('Basics', String(r.basicsTotal), r.nonbasics ? `+ ${r.nonbasics} nonbasic` : '');
        if (r.onCurve != null) stat('On curve', pct(r.onCurve), 'of colored spells');
    }

    $('warnings').replaceChildren(...r.warnings.map(w => el('li', { text: w })));
    $('copy-list').disabled = !r.colors.length;

    const bar = $('pips-bar');
    const parts = r.perColor.filter(pc => pc.basics > 0).map(pc => `${pc.basics} ${pc.basics === 1 ? BASICS[pc.color][0] : BASICS[pc.color][1]}`);
    bar.textContent = parts.length ? parts.join(' · ') : '';
    bar.classList.toggle('none', !parts.length);
}

// ---------------------------------------------------------------- Curve

const IDENTITY_NAMES = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green', M: 'multicolor', A: 'colorless' };

function renderCurve() {
    const r = result;
    const cols = r.curve.filter(c => c.mv > 0 || c.count > 0);
    const max = Math.max(1, ...cols.map(c => c.count));
    $('curve-summary').textContent = r.spellCount ? `Average ${r.avgMV.toFixed(2)}` : '';
    $('curve').replaceChildren(...cols.map(c => {
        const label = c.mv === 7 ? '7+' : String(c.mv);
        const parts = Object.entries(c.by).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${n} ${IDENTITY_NAMES[id]}`);
        const col = el('div', {
            class: 'col', role: 'listitem', tabindex: '0',
            'aria-label': `Mana value ${label}: ${plural(c.count, 'spell', 'spells')}${parts.length ? ` (${parts.join(', ')})` : ''}`,
        },
        el('span', { class: 'n', text: c.count ? String(c.count) : '' }),
        el('span', { class: 'bar', style: `height: ${(c.count / max) * 100}%` }),
        el('span', { class: 'mv', text: label }));
        col.dataset.tip = JSON.stringify({ label, count: c.count, parts });
        return col;
    }));
}

function showTip(col) {
    const tip = $('curve-tip');
    const data = JSON.parse(col.dataset.tip);
    tip.replaceChildren(
        el('p', {}, el('strong', { text: plural(data.count, 'spell', 'spells') }), el('span', { class: 'muted', text: ` at ${data.label}` })),
        ...data.parts.map(p => el('p', { class: 'muted', text: p })));
    tip.hidden = false;
    // Beside the column, level with its count, so it never covers the bar.
    const bar = col.querySelector('.bar').getBoundingClientRect();
    const n = col.querySelector('.n').getBoundingClientRect();
    const host = tip.offsetParent.getBoundingClientRect();
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = bar.right - host.left + 8;
    if (x + w > host.width - 8) x = bar.left - host.left - w - 8;
    const y = n.top - host.top + n.height / 2 - h / 2;
    tip.style.left = `${Math.max(8, x)}px`;
    const top = $('curve').getBoundingClientRect().top - host.top;
    tip.style.top = `${Math.max(top, Math.min(host.height - h - 8, y))}px`;
}

function wireCurve() {
    const curve = $('curve');
    const hide = () => { $('curve-tip').hidden = true; };
    curve.addEventListener('pointerover', e => { const col = e.target.closest('.col'); if (col) showTip(col); });
    curve.addEventListener('pointerleave', hide);
    curve.addEventListener('focusin', e => { const col = e.target.closest('.col'); if (col) showTip(col); });
    curve.addEventListener('focusout', hide);
}

// ---------------------------------------------------------------- Update loop

function compute() {
    if (state.mode === 'pips') {
        result = analyzePips(state);
        renderDeckHints();
        renderResults();
        renderPipOutputs();
        return;
    }
    result = analyze(state);
    if (state.landsAuto) {
        const sug = suggestion();
        if (sug !== state.lands && result.spellCount) {
            state.lands = sug;
            $('lands').value = sug;
            result = analyze(state);
        }
    }
    renderDeckHints();
    renderChances();
    renderResults();
    renderCurve();
    $('spells-summary').textContent = result.spellCount ? plural(result.spellCount, 'spell', 'spells') : '';
}

let frame;
function changed() {
    save();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(compute);
}

// ---------------------------------------------------------------- Import

function parseList(text) {
    const entries = [];
    let skip = false, hasCommander = false;
    for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith('//') || line.startsWith('#')) continue;
        if (!/^\d/.test(line)) {
            const header = line.replace(/:$/, '').trim().toLowerCase();
            if (/^(deck|main ?deck|mainboard|main|commanders?)$/.test(header)) {
                skip = false;
                if (header.startsWith('commander')) hasCommander = true;
                continue;
            }
            if (/^(sideboard|side|maybeboard|considering|tokens?|companion)$/.test(header)) { skip = true; continue; }
            if (header === 'about' || header.startsWith('name ')) continue;
        }
        if (skip) continue;
        const m = line.match(/^(\d+)\s*x?\s+(.+)$/i);
        const qty = m ? Number(m[1]) : 1;
        const rest = (m ? m[2] : line)
            .replace(/\s+\*[A-Z]+\*\s*$/i, '')
            .replace(/\s+\^[^^]*\^\s*$/, '')
            .replace(/\s+\[[^\]]*\]\s*$/, '')
            .replace(/\s+\([A-Z0-9]{2,8}\)(\s+\S+)?\s*$/i, '')
            .trim();
        if (!rest || !qty) continue;
        if (/^[\d{}/\sWUBRGCXSP]+$/i.test(rest)) {
            const p = parseCost(rest);
            if (p.valid && !p.empty) { entries.push({ qty, cost: formatCost(p) }); continue; }
        }
        entries.push({ qty, name: rest });
    }
    return { entries, hasCommander };
}

async function fetchCards(names) {
    const found = new Map();
    const missing = [];
    for (let i = 0; i < names.length; i += 75) {
        if (i) await new Promise(r => setTimeout(r, 120));
        const chunk = names.slice(i, i + 75);
        const res = await fetch('https://api.scryfall.com/cards/collection', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            // Scryfall matches a split or double-faced card by its front face.
            body: JSON.stringify({ identifiers: chunk.map(name => ({ name: name.split(/\s*\/\/?\s*/)[0] })) }),
        });
        if (!res.ok) throw new Error(`Scryfall answered ${res.status}`);
        const json = await res.json();
        for (const card of json.data || []) {
            const keys = [card.name, card.name.split(' // ')[0], ...(card.card_faces || []).map(f => f.name)];
            for (const k of keys) if (k) found.set(k.toLowerCase(), card);
        }
        for (const nf of json.not_found || []) if (nf?.name) missing.push(nf.name);
    }
    return { found, missing };
}

function describe(card) {
    const face = card.card_faces?.[0];
    const faceFirst = ['transform', 'modal_dfc', 'reversible_card', 'flip', 'meld'].includes(card.layout);
    const type = (faceFirst && face?.type_line) || (card.type_line || '').split(' // ')[0];
    let cost = card.mana_cost ?? '';
    if (!cost && face) cost = face.mana_cost ?? '';
    return {
        name: (card.layout !== 'split' && face?.name) || card.name,
        isLand: /\bLand\b/.test(type),
        isBasic: /\bBasic\b/.test(type),
        cost: cost.split(' // ')[0],
        colors: (card.produced_mana || []).filter(c => COLORS.includes(c)),
    };
}

async function runImport() {
    const status = $('import-status');
    const go = $('import-go');
    const { entries, hasCommander } = parseList($('import-text').value);
    if (!entries.length) { status.textContent = 'Paste a list with one card per line, like “4 Lightning Bolt”.'; return; }

    go.disabled = true;
    status.textContent = 'Looking up cards on Scryfall…';
    try {
        const names = [...new Set(entries.filter(e => e.name).map(e => e.name))];
        const { found, missing } = names.length ? await fetchCards(names) : { found: new Map(), missing: [] };

        const spells = new Map();
        const nonbasics = new Map();
        let basicCount = 0;
        const unknown = new Set(missing);
        for (const e of entries) {
            if (e.cost) { spells.set(`cost:${e.cost}:${spells.size}`, { qty: e.qty, cost: e.cost, name: '' }); continue; }
            const card = found.get(e.name.toLowerCase()) || found.get(e.name.split(/\s*\/\/?\s*/)[0].toLowerCase());
            if (!card) { unknown.add(e.name); continue; }
            const d = describe(card);
            if (d.isLand && d.isBasic) basicCount += e.qty;
            else if (d.isLand) {
                const prev = nonbasics.get(d.name);
                if (prev) prev.qty += e.qty;
                else nonbasics.set(d.name, { qty: e.qty, name: d.name, colors: d.colors });
            } else {
                const prev = spells.get(d.name);
                if (prev) prev.qty += e.qty;
                else spells.set(d.name, { qty: e.qty, cost: d.cost, name: d.name });
            }
        }

        const spellList = [...spells.values()];
        const nbList = [...nonbasics.values()];
        if (!spellList.length && !nbList.length && !basicCount) {
            status.textContent = 'None of those cards turned up on Scryfall.';
            return;
        }
        const nbCount = nbList.reduce((a, n) => a + n.qty, 0);
        const landCount = basicCount + nbCount;
        // Every line counts toward the deck size, even cards Scryfall didn't find.
        const total = entries.reduce((a, e) => a + e.qty, 0);

        state.spells = spellList.length ? spellList : [{ qty: 1, cost: '', name: '' }];
        state.nonbasics = nbList;
        state.format = hasCommander || total >= 90 ? 'commander' : total <= 50 ? 'limited' : 'constructed';
        state.cards = deckSize(state.format, total);
        if (landCount) { state.lands = landCount; state.landsAuto = false; } else state.landsAuto = true;

        renderDeck();
        renderSpells();
        renderNonbasics();
        changed();

        const bits = [plural(spellList.reduce((a, s) => a + s.qty, 0), 'spell', 'spells')];
        if (landCount) bits.push(`${plural(landCount, 'land', 'lands')}${nbCount ? ` (${nbCount} nonbasic)` : ''}`);
        let msg = `Imported ${bits.join(' and ')}.`;
        if (unknown.size) {
            const list = [...unknown];
            msg += ` Couldn’t find ${list.slice(0, 5).join(', ')}${list.length > 5 ? ` and ${list.length - 5} more` : ''}.`;
        }
        status.textContent = msg;
    } catch (err) {
        status.textContent = 'Couldn’t reach Scryfall. Check your connection and try again.';
        console.error(err);
    } finally {
        go.disabled = false;
    }
}

// ---------------------------------------------------------------- Copy

async function copy(text, done) {
    const status = $('copy-status');
    try {
        await navigator.clipboard.writeText(text);
        status.textContent = done;
    } catch {
        status.textContent = 'Couldn’t copy. Your browser blocked the clipboard.';
    }
    clearTimeout(copy.timer);
    copy.timer = setTimeout(() => { status.textContent = ''; }, 2500);
}

// ---------------------------------------------------------------- Wiring

function wire() {
    for (const input of document.querySelectorAll('input[name="format"]')) {
        input.addEventListener('change', () => {
            state.format = input.value;
            setCards(FORMATS[input.value].cards);
        });
    }
    for (const input of document.querySelectorAll('input[name="mode"]')) {
        input.addEventListener('change', () => {
            state.mode = input.value;
            renderDeck();
            changed();
            if (state.mode === 'pips') $('pip-W').focus();
        });
    }
    for (const input of document.querySelectorAll('input[name="draw"]')) {
        input.addEventListener('change', () => { state.onDraw = input.value === 'draw'; changed(); });
    }
    for (const input of document.querySelectorAll('input[name="method"]')) {
        input.addEventListener('change', () => { state.method = input.value; changed(); });
    }
    // Wait for a whole size: typing 41 passes through 4.
    $('cards').addEventListener('input', () => {
        const n = Math.floor(Number($('cards').value));
        if (n >= MIN_CARDS && n <= MAX_CARDS) setCards(n);
    });
    $('cards').addEventListener('blur', () => {
        if ($('cards').value !== '') setCards($('cards').value);
        $('cards').value = state.cards;
    });
    $('lands').addEventListener('input', () => {
        if ($('lands').value === '') return;
        state.lands = Math.max(0, Math.min(librarySize(state.format, state.cards), Math.floor(Number($('lands').value)) || 0));
        state.landsAuto = false;
        changed();
    });
    $('lands').addEventListener('blur', () => { $('lands').value = state.lands; });
    $('ramp').addEventListener('input', () => {
        state.ramp = Math.max(0, Math.min(99, Math.floor(Number($('ramp').value)) || 0));
        changed();
    });
    $('ramp').addEventListener('blur', () => { $('ramp').value = state.ramp; });
    for (const b of document.querySelectorAll('.stepper button')) {
        b.addEventListener('click', () => {
            const input = b.parentElement.querySelector('input');
            const next = Math.max(0, (Number(input.value) || 0) + Number(b.dataset.step));
            if (input.id === 'cards') setCards(next);
            else if (input.id === 'lands') setLands(next);
            else { state.ramp = Math.min(99, next); input.value = state.ramp; changed(); }
        });
    }

    $('add-spell').addEventListener('click', () => {
        state.spells.push({ qty: 1, cost: '', name: '' });
        renderSpells();
        changed();
        focusQty($('spell-rows').lastElementChild);
    });
    $('add-nonbasic').addEventListener('click', () => {
        state.nonbasics.push({ qty: 1, name: '', colors: [] });
        renderNonbasics();
        changed();
        $('nonbasic-rows').lastElementChild?.querySelector('.name')?.focus();
    });
    $('load-example').addEventListener('click', () => {
        const hasWork = state.spells.some(s => s.cost || s.name);
        if (hasWork && !confirm('Replace your spells with the example deck?')) return;
        state = clean(EXAMPLE);
        renderAll();
    });
    $('clear').addEventListener('click', () => {
        if (!confirm('Clear all spells and nonbasic lands?')) return;
        state = clean(blank());
        renderAll();
        focusQty($('spell-rows').firstElementChild);
    });

    $('import-go').addEventListener('click', runImport);
    $('import-text').addEventListener('keydown', e => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); runImport(); }
    });

    $('copy-list').addEventListener('click', () => {
        const lines = result.perColor.filter(pc => pc.basics > 0).map(pc => `${pc.basics} ${BASICS[pc.color][0]}`);
        copy(lines.join('\n'), 'Copied as a decklist.');
    });
    $('copy-link').addEventListener('click', () => {
        const url = `${location.origin}${location.pathname}#d=${encode(state)}`;
        copy(url, 'Link copied.');
    });

    wireCurve();

    // On small screens, keep the basics in view while you edit.
    const bar = $('pips-bar');
    new IntersectionObserver(([entry]) => {
        bar.hidden = entry.isIntersecting || entry.boundingClientRect.top < 0;
    }).observe($('results'));
}

function renderAll() {
    renderPipRows();
    renderDeck();
    renderSpells();
    renderNonbasics();
    save();
    compute();
}

// Match the browser's dark-mode chrome to the red ground.
document.querySelector('meta[name="theme-color"][media*="dark"]')?.setAttribute('content', '#a51d34');
document.querySelector('meta[name="theme-color"][media*="light"]')?.setAttribute('content', '#fcf4ef');

state = load();
wire();
renderAll();
