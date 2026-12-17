---
# Front matter so Jekyll stamps the imports with the build time, as in pips.js.
---
import { analyze, analyzePips, parseCost, formatCost, suggestLands, turnFor, deckSize, librarySize, FORMATS, MIN_CARDS, MAX_CARDS, BASICS, COLOR_NAMES, COLORS } from '/pips/mana.js?v={{ site.time | date: '%s' }}';
import { EXAMPLE, LOW, blank, clean, encode, importDeck, load, pct, plural, store } from '/pips/deck.js?v={{ site.time | date: '%s' }}';
import { el, symbol, symbols } from '/pips/dom.js?v={{ site.time | date: '%s' }}';
import { applyTint } from '/pips/tint.js?v={{ site.time | date: '%s' }}';

const $ = id => document.getElementById(id);
const wide = matchMedia('(min-width: 640px)'); // Matches app.css: results sit beside the other tabs.
const calm = matchMedia('(prefers-reduced-motion: reduce)');

let state = null;
let result = null;

const icon = name => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `#i-${name}`);
    svg.append(use);
    return svg;
};
const landName = (color, n) => BASICS[color][n === 1 ? 0 : 1];

// ---------------------------------------------------------------- State

let saveTimer;
function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => store(state), 300);
}

let frame;
function changed() {
    save();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(update);
}

/** Replaces the whole deck. The web page keeps an empty row; the app doesn't. */
function setState(next) {
    state = next;
    state.spells = state.spells.filter(s => s.cost || s.name);
    selectedBar = null;
    changed();
}

const suggestion = () => suggestLands(state.format, result.avgMV, state.ramp, state.cards);

function setCards(n) {
    state.cards = deckSize(state.format, n);
    state.lands = Math.min(state.lands, librarySize(state.format, state.cards));
    changed();
}

function setLands(n) {
    state.lands = n;
    state.landsAuto = false;
    changed();
}

function update() {
    if (state.mode === 'pips') {
        result = analyzePips(state);
    } else {
        result = analyze(state);
        if (state.landsAuto && result.spellCount && suggestion() !== state.lands) {
            state.lands = suggestion();
            result = analyze(state);
        }
    }
    applyTint(result.weights);
    document.body.dataset.mode = state.mode;
    for (const sync of syncs) sync();
    renderSpells();
    renderPips();
    renderDeck();
    renderNonbasics();
    renderResults();
    renderCurve();
    renderSummary();
    if ($('spell-sheet').open) renderSpellSheet();
    if ($('land-sheet').open) renderLandSheet();
}

// ---------------------------------------------------------------- Controls

const syncs = []; // Called after each update, to show the current values.

/** A number with − and + buttons. Hold a button to repeat, or tap the number to type. */
function stepper({ id, label, get, set, min = () => 0, max = () => 99 }) {
    const input = el('input', { type: 'text', id, inputmode: 'numeric', pattern: '[0-9]*', autocomplete: 'off', enterkeyhint: 'done', 'aria-label': label });
    const button = (d, text, name) => {
        const b = el('button', { type: 'button', 'aria-label': `${name} ${label.toLowerCase()}`, text });
        let timer, held = false;
        const step = () => {
            const n = Math.max(min(), Math.min(max(), get() + d));
            if (n === get()) return stop();
            set(n);
            input.value = n;
        };
        const stop = () => clearTimeout(timer);
        b.addEventListener('pointerdown', e => {
            if (e.button) return;
            held = false;
            stop();
            const repeat = () => { held = true; timer = setTimeout(repeat, 80); step(); };
            timer = setTimeout(repeat, 420);
        });
        for (const type of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(type, stop);
        b.addEventListener('click', () => { if (!held) step(); held = false; });
        return b;
    };
    const less = button(-1, '−', 'Fewer');
    const more = button(1, '+', 'More');

    input.addEventListener('focus', () => input.select());
    input.addEventListener('input', () => {
        const digits = input.value.replace(/\D/g, '').slice(0, 3);
        if (digits !== input.value) input.value = digits;
        // Wait for a whole number in range: typing 41 passes through 4.
        if (digits && Number(digits) >= min() && Number(digits) <= max()) set(Number(digits));
    });
    input.addEventListener('blur', () => {
        if (input.value) {
            const n = Math.max(min(), Math.min(max(), Number(input.value)));
            if (n !== get()) set(n);
        }
        input.value = get();
    });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') input.blur(); });

    syncs.push(() => {
        const n = get();
        if (document.activeElement !== input) input.value = n;
        less.disabled = n <= min();
        more.disabled = n >= max();
    });
    return el('div', { class: 'stepper' }, less, input, more);
}

function wireSegment(key, get, set) {
    const inputs = document.querySelectorAll(`[data-key="${key}"] input`);
    for (const input of inputs) input.addEventListener('change', () => { set(input.value); changed(); });
    syncs.push(() => { for (const input of inputs) input.checked = input.value === get(); });
}

/** A list row: tap it to edit, or swipe left to delete. */
function swipeRow({ content, label, onTap, onDelete }) {
    const row = el('li', { class: 'swipe' },
        el('button', { type: 'button', class: 'cell', 'aria-label': label, onclick: () => (row.scrollLeft > 4 ? closeSwipes() : onTap()) }, content),
        // The edit sheet has a delete button too, for VoiceOver and keyboards.
        el('button', { type: 'button', class: 'swipe-delete', tabindex: '-1', 'aria-hidden': 'true', text: 'Delete', onclick: onDelete }));
    return row;
}

function closeSwipes(except) {
    for (const row of document.querySelectorAll('.swipe')) {
        if (row !== except && row.scrollLeft > 0) row.scrollTo({ left: 0, behavior: 'smooth' });
    }
}

let toastTimer;
function toast(text, action) {
    const box = $('toast');
    box.replaceChildren(el('span', { text }));
    if (action) box.append(el('button', { type: 'button', text: action.label, onclick: () => { box.classList.remove('shown'); action.run(); } }));
    box.classList.add('shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('shown'), action ? 5000 : 2800);
}

// ---------------------------------------------------------------- Sheets

const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

/** Resolves when an animation ends, or soon after it should have. */
async function play(node, frames, duration) {
    if (calm.matches) return;
    const animation = node.animate(frames, { duration, easing: EASE, fill: 'forwards' });
    await Promise.race([animation.finished.catch(() => {}), new Promise(r => setTimeout(r, duration + 60))]);
    animation.cancel();
}

function openSheet(sheet) {
    closeSwipes();
    sheet.style.transform = '';
    sheet.showModal();
    sheet.querySelector('.sheet-body').scrollTop = 0;
    sheet.classList.add('shown');
    play(sheet, [{ transform: 'translateY(100%)' }, { transform: 'none' }], 420);
}

async function closeSheet(sheet) {
    if (!sheet.open || !sheet.classList.contains('shown')) return;
    sheet.classList.remove('shown');
    document.activeElement?.blur();
    await play(sheet, [{ transform: sheet.style.transform || 'none' }, { transform: 'translateY(100vh)' }], 320);
    sheet.style.transform = '';
    sheet.close();
}

/** Drag the top of a sheet down to close it. */
function wireSheet(sheet) {
    const head = sheet.querySelector('.sheet-head');
    let start = null;
    head.addEventListener('pointerdown', e => {
        if (e.button || e.target.closest('button')) return;
        start = { y: e.clientY, t: e.timeStamp };
        head.setPointerCapture(e.pointerId);
    });
    head.addEventListener('pointermove', e => {
        if (start) sheet.style.transform = `translateY(${Math.max(0, e.clientY - start.y)}px)`;
    });
    const end = e => {
        if (!start) return;
        const dy = e.clientY - start.y;
        const speed = dy / Math.max(1, e.timeStamp - start.t);
        start = null;
        if (e.type === 'pointerup' && (dy > 120 || (dy > 24 && speed > 0.5))) { closeSheet(sheet); return; }
        const from = sheet.style.transform;
        sheet.style.transform = '';
        if (from) play(sheet, [{ transform: from }, { transform: 'none' }], 260);
    };
    head.addEventListener('pointerup', end);
    head.addEventListener('pointercancel', end);

    sheet.addEventListener('cancel', e => { e.preventDefault(); closeSheet(sheet); });
    // Only the area outside the sheet's content targets the dialog itself.
    sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(sheet); });
    for (const b of sheet.querySelectorAll('[data-close]')) b.addEventListener('click', () => closeSheet(sheet));
}

/** An alert. Resolves to true if they chose the action. With no action, it only has an OK button. */
function ask(title, text, action) {
    const box = $('alert');
    box.classList.toggle('notice', !action);
    $('alert-title').textContent = title;
    $('alert-text').textContent = text;
    $('alert-ok').textContent = action ?? 'OK';
    box.returnValue = '';
    box.showModal();
    return new Promise(resolve => box.addEventListener('close', () => resolve(box.returnValue === 'ok'), { once: true }));
}

// ---------------------------------------------------------------- Spells

function chanceLabel(i) {
    const p = result.rowChance[i];
    const cost = parseCost(state.spells[i]?.cost);
    if (p == null) return { text: cost.valid && !cost.empty ? '—' : '', low: false, long: cost.valid && !cost.empty ? 'No colored pips, so any lands cast it.' : '' };
    return { text: pct(p), low: p < LOW, long: `${pct(p)} to have the colors on turn ${turnFor(cost.mv, cost.x)}, if you hit your land drops.` };
}

function renderSpells() {
    const n = result.spellCount;
    const pips = COLORS.reduce((a, c) => a + state.pips[c], 0);
    $('spells-summary').textContent = state.mode === 'pips' ? plural(pips, 'pip', 'pips') : plural(n, 'spell', 'spells');
    $('spells-empty').hidden = state.spells.length > 0;
    $('spell-list').hidden = !state.spells.length;
    if (state.mode === 'pips') return;
    $('spell-list').replaceChildren(...state.spells.map((s, i) => {
        const cost = parseCost(s.cost);
        const chance = chanceLabel(i);
        const costLine = el('span', { class: 'symbols' }, cost.valid && !cost.empty ? symbols(cost) : el('span', { class: 'muted', text: s.cost || 'No cost' }));
        return swipeRow({
            label: `${s.qty} ${s.name || formatCost(cost) || 'spell'}${chance.long ? `. ${chance.long}` : ''}`,
            content: [
                el('span', { class: 'qty', text: String(s.qty) }),
                el('span', { class: 'what' }, s.name ? el('span', { class: 'name', text: s.name }) : null, costLine),
                el('span', { class: `chance${chance.low ? ' low' : ''}`, text: chance.text }),
                icon('chevron'),
            ],
            onTap: () => editSpell(i),
            onDelete: () => removeFrom('spells', i, s.name || 'Spell'),
        });
    }));
}

function removeFrom(key, i, name) {
    const deck = state;
    const [item] = state[key].splice(i, 1);
    changed();
    toast(`${name} deleted`, {
        label: 'Undo',
        run: () => { if (state === deck) { state[key].splice(i, 0, item); changed(); } },
    });
}

let spell = null; // The spell in the sheet. Edits apply as you make them.

function editSpell(i) {
    const isNew = i === undefined;
    if (isNew) state.spells.push({ qty: 1, cost: '', name: '' });
    spell = isNew ? state.spells.at(-1) : state.spells[i];
    $('spell-sheet-title').textContent = isNew ? 'New spell' : 'Edit spell';
    $('spell-next').hidden = !isNew;
    $('spell-delete').hidden = isNew;
    $('spell-name').value = spell.name;
    document.querySelector('input[name="keys"][value="basic"]').checked = true;
    renderKeys();
    if (!$('spell-sheet').open) openSheet($('spell-sheet'));
    changed();
    renderSpellSheet();
}

function renderSpellSheet() {
    const cost = parseCost(spell.cost);
    $('cost').replaceChildren(...(cost.empty ? [el('span', { class: 'muted', text: 'Mana cost' })] : symbols(cost)));
    $('cost').setAttribute('aria-label', cost.empty ? 'No mana cost' : `Mana cost ${formatCost(cost)}`);
    $('cost-delete').disabled = cost.empty;
    $('spell-next').disabled = !spell.cost && !spell.name;
    const chance = chanceLabel(state.spells.indexOf(spell));
    $('spell-chance').textContent = chance.long || 'Tap symbols to enter the cost.';
    $('spell-chance').classList.toggle('low', chance.low);
}

const KEYS = {
    basic: ['W', 'U', 'B', 'R', 'G', 'C', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '+1', 'X'],
    hybrid: ['W/U', 'U/B', 'B/R', 'R/G', 'G/W', 'W/B', 'U/R', 'B/G', 'R/W', 'G/U', '2/W', '2/U', '2/B', '2/R', '2/G', 'W/P', 'U/P', 'B/P', 'R/P', 'G/P', 'S'],
};

function keyName(key) {
    if (key === '+1') return 'One more generic mana';
    if (key === 'S') return 'Snow';
    return key.split('/').map(k => (k === 'P' ? 'Phyrexian' : COLOR_NAMES[k] || k)).join(' or ').replace(/(\w+) or Phyrexian/, 'Phyrexian $1');
}

function renderKeys() {
    const page = document.querySelector('input[name="keys"]:checked').value;
    $('keys').classList.toggle('hybrid', page === 'hybrid');
    $('keys').replaceChildren(...KEYS[page].map(key => el('button', { type: 'button', 'aria-label': keyName(key), onclick: () => press(key) },
        key === '+1' ? el('b', { text: '+1' }) : symbol(key.toLowerCase().replace('/', '')))));
}

/**
 * Applies a key to the cost. A number replaces the generic mana, +1 adds to
 * it, and everything else goes on the end. Costs stay in printed order: X,
 * then generic, then colors.
 */
function press(key) {
    const syms = parseCost(spell.cost).symbols.map(s => s.sym);
    const isX = s => 'XYZ'.includes(s);
    const isNumber = s => /^\d+$/.test(s);
    const xs = syms.filter(isX);
    const rest = syms.filter(s => !isX(s) && !isNumber(s));
    const numbers = syms.filter(isNumber);
    let generic = numbers.length ? numbers.reduce((a, n) => a + Number(n), 0) : null;

    if (key === 'delete') {
        if (rest.length) rest.pop();
        else if (generic !== null) generic = null;
        else xs.pop();
    } else if (key === '+1') generic = (generic ?? 0) + 1;
    else if (isNumber(key)) generic = Number(key);
    else if (isX(key)) xs.push(key);
    else rest.push(key);
    if (generic === 0 && (rest.length || xs.length)) generic = null;

    const next = [...xs, ...(generic === null ? [] : [String(generic)]), ...rest];
    const cost = next.every(s => !s.includes('/')) ? next.join('') : next.map(s => `{${s}}`).join('');
    if (cost.length > 40) return; // The most a saved deck holds.
    spell.cost = cost;
    changed();
}

function wireSpells() {
    const sheet = $('spell-sheet');
    $('cell-qty').append(stepper({
        id: 'spell-qty', label: 'Copies',
        get: () => spell?.qty ?? 1, set: n => { spell.qty = n; changed(); },
    }));
    for (const id of ['add-spell', 'empty-add']) $(id).addEventListener('click', () => editSpell());
    $('cost-delete').addEventListener('click', () => press('delete'));
    $('keys-page').addEventListener('change', renderKeys);
    $('spell-name').addEventListener('input', e => { spell.name = e.target.value; changed(); });
    $('spell-name').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
    $('spell-next').addEventListener('click', () => {
        toast(`${spell.name || 'Spell'} added`);
        editSpell();
    });
    $('spell-delete').addEventListener('click', async () => {
        const target = spell;
        await closeSheet(sheet);
        const i = state.spells.indexOf(target); // Closing already dropped it if it was empty.
        if (i >= 0) removeFrom('spells', i, target.name || 'Spell');
    });
    // For an iPad with a keyboard.
    sheet.addEventListener('keydown', e => {
        if (e.target.matches('input') || e.metaKey || e.ctrlKey || e.altKey) return;
        const key = e.key.toUpperCase();
        if (e.key === 'Backspace') press('delete');
        else if (KEYS.basic.includes(key)) press(key);
        else return;
        e.preventDefault();
    });
    sheet.addEventListener('close', () => {
        const i = state.spells.indexOf(spell);
        state.spells = state.spells.filter(s => s.cost || s.name);
        changed();
        requestAnimationFrame(() => $('spell-list').children[i]?.firstElementChild.focus({ preventScroll: true, focusVisible: false }));
    });
}

// ---------------------------------------------------------------- Pip totals

function wirePips() {
    $('pip-rows').replaceChildren(...COLORS.map(c => el('div', { class: 'cell pip-row' },
        symbol(c.toLowerCase()),
        el('span', { class: 'label' }, COLOR_NAMES[c], el('span', { class: 'sub muted', id: `pip-out-${c}` })),
        stepper({
            id: `pip-${c}`, label: `${COLOR_NAMES[c]} pips`, max: () => 999,
            get: () => state.pips[c], set: n => { state.pips[c] = n; changed(); },
        }))));
}

function renderPips() {
    if (state.mode !== 'pips') return;
    for (const c of COLORS) {
        const n = result.basics[c];
        $(`pip-out-${c}`).textContent = n == null ? '' : `${n} ${landName(c, n)}`;
    }
}

// ---------------------------------------------------------------- Deck

function renderDeck() {
    const { cards, lands } = state;
    const auto = $('lands-auto');
    auto.checked = state.landsAuto;
    $('cards-hint').hidden = state.format !== 'commander';
    if (state.mode === 'pips') {
        $('deck-summary').textContent = `${lands} lands in ${cards} cards`;
        $('lands-hint').textContent = 'Pip totals don’t include a curve, so Pips can’t suggest a land count.';
        return;
    }
    const total = result.spellCount + lands;
    const diff = total - cards;
    $('deck-summary').textContent = `${result.spellCount} spells + ${lands} lands = ${total}`
        + (diff === 0 ? '' : diff < 0 ? ` (${-diff} short)` : ` (${diff} over)`);
    $('lands-hint').textContent = !result.spellCount
        ? 'Add spells and Pips suggests a land count from your curve.'
        : `Your average mana value of ${result.avgMV.toFixed(2)} suggests ${suggestion()} lands.`;
}

let land = null; // The nonbasic land in the sheet.

function renderNonbasics() {
    $('nonbasic-list').replaceChildren(...state.nonbasics.map((n, i) => swipeRow({
        label: `${n.qty} ${n.name || 'nonbasic land'}, ${n.colors.map(c => COLOR_NAMES[c]).join(', ') || 'no colors'}`,
        content: [
            el('span', { class: 'qty', text: String(n.qty) }),
            el('span', { class: 'what' }, el('span', { class: 'name', text: n.name || 'Nonbasic land' })),
            el('span', { class: 'symbols' }, n.colors.map(c => symbol(c.toLowerCase()))),
            icon('chevron'),
        ],
        onTap: () => editLand(i),
        onDelete: () => removeFrom('nonbasics', i, n.name || 'Land'),
    })));
}

function editLand(i) {
    if (i === undefined) state.nonbasics.push({ qty: 1, name: '', colors: [] });
    land = i === undefined ? state.nonbasics.at(-1) : state.nonbasics[i];
    $('land-name').value = land.name;
    openSheet($('land-sheet'));
    changed();
    renderLandSheet();
}

function renderLandSheet() {
    for (const b of $('land-colors').children) b.setAttribute('aria-pressed', String(land.colors.includes(b.dataset.color)));
}

function wireDeck() {
    $('cell-cards').append(stepper({
        id: 'cards', label: 'Cards', min: () => MIN_CARDS, max: () => MAX_CARDS,
        get: () => state.cards, set: setCards,
    }));
    $('cell-lands').append(stepper({
        id: 'lands', label: 'Lands', max: () => librarySize(state.format, state.cards),
        get: () => state.lands, set: setLands,
    }));
    $('cell-ramp').append(stepper({
        id: 'ramp', label: 'Cheap draw and ramp',
        get: () => state.ramp, set: n => { state.ramp = n; changed(); },
    }));
    $('lands-auto').addEventListener('change', e => { state.landsAuto = e.target.checked; changed(); });

    const sheet = $('land-sheet');
    $('add-nonbasic').addEventListener('click', () => editLand());
    $('cell-land-qty').append(stepper({
        id: 'land-qty', label: 'Copies',
        get: () => land?.qty ?? 1, set: n => { land.qty = n; changed(); },
    }));
    $('land-name').addEventListener('input', e => { land.name = e.target.value; changed(); });
    $('land-name').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
    $('land-colors').replaceChildren(...COLORS.map(c => el('button', {
        type: 'button', 'data-color': c, 'aria-pressed': 'false', 'aria-label': COLOR_NAMES[c],
        onclick: () => {
            land.colors = COLORS.filter(x => (x === c) !== land.colors.includes(x));
            renderLandSheet();
            changed();
        },
    }, symbol(c.toLowerCase()))));
    $('land-delete').addEventListener('click', async () => {
        const target = land;
        await closeSheet(sheet);
        const i = state.nonbasics.indexOf(target);
        if (i >= 0) removeFrom('nonbasics', i, target.name || 'Land');
    });
    // A land with no name and no colors was never filled in.
    sheet.addEventListener('close', () => {
        state.nonbasics = state.nonbasics.filter(n => n !== land || n.name || n.colors.length);
        changed();
    });
}

// ---------------------------------------------------------------- Results

function renderResults() {
    const r = result;
    const has = r.colors.length > 0;
    $('results-summary').textContent = !has ? ''
        : `${plural(r.basicsTotal, 'basic', 'basics')}${r.nonbasics ? ` + ${r.nonbasics} nonbasic` : ''}`
            + (r.onCurve == null ? '' : ` · ${pct(r.onCurve)} on curve`);
    $('basics').hidden = !has;
    $('basics-empty').hidden = has;
    $('basics-empty').textContent = state.mode === 'pips'
        ? 'Enter pip totals to see your basics.'
        : 'Add spells with colored mana costs to see your basics.';
    $('basics').replaceChildren(...r.perColor.map(pc => {
        const meta = [];
        if (pc.weight) meta.push(plural(+pc.weight.toFixed(1), 'pip', 'pips'));
        if (pc.share != null) meta.push(`${pct(pc.share)} of pips`);
        if (pc.sources !== pc.basics) meta.push(plural(pc.sources, 'source', 'sources'));
        const h = pc.hardest;
        const hardest = h && el('span', { class: `sub hardest${h.chance < LOW ? ' low' : ''}` },
            el('span', { class: 'symbols' }, symbols(parseCost(state.spells[h.row].cost))),
            el('span', { text: `${pct(h.chance)} on turn ${h.turn}` }),
            el('span', { class: 'muted', text: Number.isFinite(h.need) ? `${h.need} sources for 90%` : `over ${r.lands} sources for 90%` }));
        return el('li', { class: 'cell basic' },
            symbol(pc.color.toLowerCase()),
            el('span', { class: 'what' },
                el('span', { class: 'name', text: landName(pc.color, pc.basics) }),
                meta.length ? el('span', { class: 'sub muted', text: meta.join(' · ') }) : null,
                hardest),
            el('strong', { class: 'count', text: String(pc.basics) }));
    }));
    $('warnings').replaceChildren(...r.warnings.map(w => el('li', { text: w })));
    $('copy-basics').disabled = !has;
}

/** The bar above the tabs, so the answer stays in view while you edit. */
function renderSummary() {
    const parts = result.perColor.filter(pc => pc.basics > 0);
    const bar = $('summary');
    bar.hidden = !parts.length;
    bar.setAttribute('aria-label', `Show results: ${parts.map(pc => `${pc.basics} ${landName(pc.color, pc.basics)}`).join(', ')}`);
    bar.replaceChildren(
        ...parts.map(pc => el('span', { class: 'part' }, symbol(pc.color.toLowerCase()), String(pc.basics))),
        el('span', { class: 'muted note', text: result.onCurve != null && parts.length < 4 ? `${pct(result.onCurve)} on curve` : '' }),
        icon('chevron'));
}

const IDENTITY_NAMES = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green', M: 'multicolor', A: 'colorless' };
let selectedBar = null;

function renderCurve() {
    const r = result;
    $('curve-block').hidden = !r.spellCount;
    if (!r.spellCount) return;
    const cols = r.curve.filter(c => c.mv > 0 || c.count > 0);
    const max = Math.max(1, ...cols.map(c => c.count));
    const text = c => {
        const parts = Object.entries(c.by).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${n} ${IDENTITY_NAMES[id]}`);
        return `${plural(c.count, 'spell', 'spells')} at ${c.mv === 7 ? '7+' : c.mv}${parts.length ? `: ${parts.join(', ')}` : ''}`;
    };
    $('curve-summary').textContent = `Average ${r.avgMV.toFixed(2)}`;
    $('curve').replaceChildren(...cols.map(c => el('button', {
        type: 'button', class: 'col', 'aria-label': text(c), 'aria-pressed': String(selectedBar === c.mv),
        onclick: e => {
            selectedBar = selectedBar === c.mv ? null : c.mv;
            const i = [...$('curve').children].indexOf(e.currentTarget);
            renderCurve();
            $('curve').children[i].focus({ preventScroll: true, focusVisible: false });
        },
    },
    // The bar and its number share the space above the axis: leave room for the number.
    el('span', { class: 'track' },
        el('span', { class: 'n', text: c.count ? String(c.count) : '' }),
        el('span', { class: 'bar', style: `height: calc((100% - 24px) * ${c.count / max})` })),
    el('span', { class: 'mv', text: c.mv === 7 ? '7+' : String(c.mv) }))));
    $('curve').classList.toggle('selecting', selectedBar !== null);
    const selected = cols.find(c => c.mv === selectedBar);
    $('curve-detail').textContent = selected ? text(selected) : 'Tap a bar to see its colors.';
}

// ---------------------------------------------------------------- Sharing and import

async function copy(text, done) {
    try {
        await navigator.clipboard.writeText(text);
        toast(done);
    } catch {
        toast('Couldn’t copy to the clipboard');
    }
}

async function share() {
    const url = `${location.origin}${location.pathname}#d=${encode(state)}`;
    if (!navigator.share) { copy(url, 'Link copied'); return; }
    try {
        await navigator.share({ title: 'Pips deck', url });
    } catch (err) {
        if (err.name !== 'AbortError') copy(url, 'Link copied');
    }
}

function openImport() {
    $('import-status').textContent = '';
    openSheet($('import-sheet'));
}

async function runImport() {
    const go = $('import-go');
    if (go.disabled) return;
    go.disabled = true;
    $('import-status').textContent = 'Looking up cards on Scryfall…';
    try {
        const { deck, message } = await importDeck($('import-text').value);
        if (!deck) { $('import-status').textContent = message; return; }
        setState(clean({ ...state, ...deck, mode: 'spells' }));
        $('import-text').value = '';
        setTab('spells');
        await closeSheet($('import-sheet'));
        // Names it couldn't find take longer to read than a toast allows.
        if (message.includes('Couldn’t find')) ask('Deck imported', message);
        else toast(message);
    } finally {
        go.disabled = false;
    }
}

function wireActions() {
    const menu = $('menu');
    const item = (id, run) => $(id).addEventListener('click', () => { menu.hidePopover(); run(); });
    item('menu-share', share);
    item('menu-import', openImport);
    item('menu-example', async () => {
        if (state.spells.length && !await ask('Open the example deck?', 'This replaces your spells and lands.', 'Replace')) return;
        setState(clean(EXAMPLE));
    });
    item('menu-clear', async () => {
        if (!await ask('Clear this deck?', 'This removes all your spells, pip totals and nonbasic lands.', 'Clear')) return;
        // Pip totals can't suggest a land count, so keep the one they have.
        setState(clean({ ...blank(state), lands: state.mode === 'pips' ? state.lands : 0 }));
    });

    $('share').addEventListener('click', share);
    $('copy-basics').addEventListener('click', () => {
        copy(result.perColor.filter(pc => pc.basics > 0).map(pc => `${pc.basics} ${BASICS[pc.color][0]}`).join('\n'), 'Basics copied');
    });

    $('empty-import').addEventListener('click', openImport);
    $('import-go').addEventListener('click', runImport);
    $('import-paste').hidden = !navigator.clipboard?.readText;
    $('import-paste').addEventListener('click', async () => {
        try {
            $('import-text').value = await navigator.clipboard.readText();
            $('import-status').textContent = '';
        } catch {
            $('import-status').textContent = 'Couldn’t read the clipboard. Touch and hold the box to paste instead.';
        }
    });

    const box = $('alert');
    $('alert-cancel').addEventListener('click', () => box.close(''));
    $('alert-ok').addEventListener('click', () => box.close('ok'));
}

// ---------------------------------------------------------------- Tabs

const scrolls = {};

function setTab(tab) {
    if (wide.matches && tab === 'results') tab = 'spells';
    const now = document.body.dataset.tab;
    if (tab === now) return;
    scrolls[now] = scrollY;
    document.body.dataset.tab = tab;
    for (const b of document.querySelectorAll('.tabs button')) {
        if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
    }
    $('nav-title').textContent = $(`title-${tab}`).textContent;
    closeSwipes();
    scrollTo({ top: scrolls[tab] ?? 0, behavior: 'instant' });
    onScroll();
}

const onScroll = () => $('nav').classList.toggle('scrolled', scrollY > 44);

function wireTabs() {
    for (const b of document.querySelectorAll('.tabs button')) {
        b.addEventListener('click', () => {
            if (b.dataset.tab === document.body.dataset.tab) scrollTo({ top: 0, behavior: calm.matches ? 'instant' : 'smooth' });
            else setTab(b.dataset.tab);
        });
    }
    $('summary').addEventListener('click', () => setTab('results'));
    wide.addEventListener('change', () => { if (document.body.dataset.tab === 'results') setTab('spells'); });
    addEventListener('scroll', onScroll, { passive: true });
}

// ---------------------------------------------------------------- Start

// A first visit starts with pip totals, all at zero.
state = load({ ...blank(), mode: 'pips', lands: 17 });
wireSegment('mode', () => state.mode, v => { state.mode = v; });
wireSegment('format', () => state.format, v => { state.format = v; setCards(FORMATS[v].cards); });
wireSegment('draw', () => (state.onDraw ? 'draw' : 'play'), v => { state.onDraw = v === 'draw'; });
wireSegment('method', () => state.method, v => { state.method = v; });
wireSpells();
wirePips();
wireDeck();
wireActions();
wireTabs();
for (const sheet of document.querySelectorAll('.sheet')) wireSheet(sheet);
document.addEventListener('pointerdown', e => closeSwipes(e.target.closest('.swipe')));
// iOS can stop the app soon after it's hidden, before the save timer runs.
document.addEventListener('visibilitychange', () => { if (document.hidden) store(state); });
setState(state);
update();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
