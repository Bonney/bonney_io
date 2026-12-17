---
# Front matter so Jekyll stamps the imports with the build time.
# Browsers cache files for hours, and a stale import breaks this script.
---
import { analyze, analyzePips, parseCost, suggestLands, turnFor, deckSize, librarySize, FORMATS, MIN_CARDS, MAX_CARDS, BASICS, COLOR_NAMES, COLORS } from './mana.js?v={{ site.time | date: '%s' }}';
import { EXAMPLE, LOW, blank, clean, encode, importDeck, load, pct, plural, store } from './deck.js?v={{ site.time | date: '%s' }}';
import { el, symbol, symbols } from './dom.js?v={{ site.time | date: '%s' }}';

const $ = id => document.getElementById(id);

let state = null;
let result = null;

// ---------------------------------------------------------------- Saving

let saveTimer;
function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => store(state), 300);
}

// ---------------------------------------------------------------- Helpers

function focusQty(row) {
    const input = row?.querySelector('.qty');
    input?.focus();
    input?.select();
}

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
        // The bar and its count share the space above the axis: leave room for the count.
        el('span', { class: 'track' },
            el('span', { class: 'n', text: c.count ? String(c.count) : '' }),
            el('span', { class: 'bar', style: `height: calc((100% - 24px) * ${c.count / max})` })),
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

async function runImport() {
    const status = $('import-status');
    const go = $('import-go');
    go.disabled = true;
    status.textContent = 'Looking up cards on Scryfall…';
    try {
        const { deck, message } = await importDeck($('import-text').value);
        if (deck) {
            Object.assign(state, deck);
            renderDeck();
            renderSpells();
            renderNonbasics();
            changed();
        }
        status.textContent = message;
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
        state = clean(blank(state));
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
