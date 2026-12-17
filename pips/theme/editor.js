---
# Front matter so Jekyll stamps the import with the build time, as in pips.js.
---
import { HUE, STRENGTH, LIGHT, DARK, fitChroma, mix, toHex } from '/pips/tint.js?v={{ site.time | date: '%s' }}';
import { refresh, toast } from '/src/web-components/system-ui.js?v={{ site.time | date: '%s' }}';

const $ = id => document.getElementById(id);
const STORE = 'pips:theme-editor';
const RAD = Math.PI / 180;

const COLORS = ['W', 'U', 'B', 'R', 'G'];
const ALL = [...COLORS, 'C'];
const PAIRS = { WU: 'Azorius', UB: 'Dimir', BR: 'Rakdos', RG: 'Gruul', GW: 'Selesnya', WB: 'Orzhov', UR: 'Izzet', BG: 'Golgari', RW: 'Boros', GU: 'Simic' };
const KEYS = [...COLORS, ...Object.keys(PAIRS), 'M']; // M is three or more colors.
const NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green', C: 'Colorless', M: 'Three or more colors', ...PAIRS };
const LANDS = { W: 'Plains', U: 'Islands', B: 'Swamps', R: 'Mountains', G: 'Forests', C: 'Wastes' };

// Reset goes back to what the site uses now.
const DEFAULTS = {
    pips: { W: 9, U: 7, B: 0, R: 0, G: 0, C: 0 },
    hue: HUE, str: STRENGTH,
    lightL: LIGHT['--background'][0], lightC: LIGHT['--background'][1],
    darkL: DARK['--background'][0], darkC: DARK['--background'][1],
    accent: 'mix', view: 'site',
};

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const pairOf = (a, b) => (a + b in PAIRS ? a + b : b + a);
const symbol = c => `<i class="ms ms-cost ms-${c.toLowerCase()}" aria-hidden="true"></i>`;

let state = structuredClone(DEFAULTS);
let past = [];
let last = '';

// ---------------------------------------------------------------- State

/** Saved settings, with the default for anything missing or of the wrong type. */
function clean(saved) {
    const s = structuredClone(DEFAULTS);
    for (const key in s) {
        const value = saved?.[key];
        if (typeof value !== typeof s[key]) continue;
        if (typeof value !== 'object') s[key] = value;
        else for (const k in s[key]) if (Number.isFinite(value?.[k])) s[key][k] = value[k];
    }
    return s;
}

function store() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* Private mode or full. */ }
}

/** Saves a finished change and adds an undo step. */
function commit() {
    const now = JSON.stringify(state);
    if (now !== last) {
        past.push(last);
        if (past.length > 100) past.shift();
        last = now;
    }
    store();
    render();
}

function undo() {
    if (!past.length) return;
    last = past.pop();
    state = JSON.parse(last);
    store();
    render();
}

/** An even split of a color, a pair, or all five for M. */
const even = key => Object.fromEntries(ALL.map(c => [c, c !== 'C' && (key === 'M' || key.includes(c)) ? 6 : 0]));

/** Which tint the deck uses most directly: its color, its pair, or M. */
function active() {
    const used = COLORS.filter(c => state.pips[c]);
    return used.length > 2 ? 'M' : used.length === 2 ? pairOf(...used) : used[0] ?? '';
}

/** Sets each pair to the average of its two colors. */
function averagePairs() {
    for (const pair in PAIRS) {
        let x = 0, y = 0, total = 0;
        for (const c of pair) {
            const s = state.str[c] / 2;
            x += s * Math.cos(state.hue[c] * RAD);
            y += s * Math.sin(state.hue[c] * RAD);
            total += s;
        }
        const length = Math.hypot(x, y);
        state.hue[pair] = length < 1e-6 ? state.hue[pair[0]] : Math.round(Math.atan2(y, x) / RAD + 360) % 360;
        state.str[pair] = Math.round(10 * (length + total)) / 20; // To the nearest 0.05.
    }
}

// ---------------------------------------------------------------- Colors

// The variables in theme.css that have no tint. The preview shows both modes at
// once, so it can't use that file.
const FIXED = {
    light: {
        '--surface': 'rgb(0 0 0 / 0.03)', '--line': 'rgb(0 0 0 / 0.13)', '--line-strong': 'rgb(0 0 0 / 0.2)',
        '--pill-bg': 'rgb(0 0 0 / 0.06)', '--field': '#ffffff', '--seg-on': '#ffffff', '--ruby': '#c62f2f',
    },
    dark: {
        '--surface': 'rgb(0 0 0 / 0.2)', '--line': 'rgb(255 255 255 / 0.16)', '--line-strong': 'rgb(255 255 255 / 0.26)',
        '--pill-bg': 'rgb(255 255 255 / 0.12)', '--field': 'rgb(0 0 0 / 0.25)', '--seg-on': 'rgb(255 255 255 / 0.2)',
        '--primary-text': '#ffffff', '--ruby': '#ffd27a',
    },
};
const SITE_BLUE = { light: '#2550a4', dark: '#9fc2ff' };

const tintOf = pips => mix(pips, state.hue, state.str);

/** Every color variable for a mode, as hex or rgb(). */
function theme(mode, { hue, strength }) {
    const light = mode === 'light';
    const [L, C] = light ? [state.lightL, state.lightC] : [state.darkL, state.darkC];
    const tinted = {
        ...(light ? LIGHT : DARK),
        '--background': [L, C],
        '--surface-solid': light ? [L - 0.025, C * 1.1] : [L - 0.05, C * 0.9],
    };
    const colors = { ...FIXED[mode] };
    for (const [name, [l, c]] of Object.entries(tinted)) colors[name] = toHex(l, c * strength, hue);
    if (state.accent === 'site') colors['--accent'] = colors['--bar'] = SITE_BLUE[mode];
    return colors;
}

function luminance(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
    const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (light + 0.05) / (dark + 0.05);
}

// ---------------------------------------------------------------- Preview

/** Lands in proportion to pips, with at least one of each color. */
function splitLands(pips, count) {
    const used = ALL.filter(c => pips[c]);
    const total = used.reduce((n, c) => n + pips[c], 0);
    const exact = c => count * pips[c] / total;
    const lands = Object.fromEntries(used.map(c => [c, Math.max(1, Math.floor(exact(c)))]));
    let left = count - used.reduce((n, c) => n + lands[c], 0);
    const byRemainder = [...used].sort((a, b) => exact(b) % 1 - exact(a) % 1);
    for (let i = 0; used.length && left > 0; i++, left--) lands[byRemainder[i % used.length]]++;
    for (; left < 0; left++) lands[used.reduce((a, b) => (lands[b] > lands[a] ? b : a))]--;
    return used.map(c => ({ color: c, count: lands[c], share: Math.round(100 * pips[c] / total) }));
}

function websiteMock(lands) {
    const basics = lands.map(l => `<div class="bs">${symbol(l.color)}<strong>${l.count}</strong>${LANDS[l.color]}<span class="s">${l.share}% of pips</span></div>`).join('');
    const bars = [30, 85, 100, 70, 45, 20].map(h => `<i style="height: ${h}%"></i>`).join('');
    return `<div class="site">
        <div class="hd"><img src="/src/images/Pips-iOS.png" alt=""><div><h4>Pips</h4><span class="s">For Magic: The Gathering</span></div></div>
        <div class="card">
            <div class="ph"><h4>Basic lands</h4><div class="sg"><i>By curve</i><i>By pips</i></div></div>
            ${basics || '<span class="s">Add spells with colored mana costs to see your basics.</span>'}
            <div class="bt"><span>Copy basics</span><span>Copy link</span></div>
        </div>
        <div class="card"><div class="ph"><h4>Mana curve</h4><span class="s">Average 2.84</span></div><div class="cv">${bars}</div></div>
        <div class="card"><div class="ph"><h4>Spells</h4><span class="a">Import a decklist</span></div><div class="in">Card name</div><span class="w">38% to cast on curve</span></div>
    </div>`;
}

function appMock(lands) {
    const [a = 'C', b = a, c = a] = lands.map(l => l.color);
    const spells = lands.length
        ? [[2, ['1', a], '91%'], [3, ['2', b], '84%'], [1, [a, b], '78%'], [2, ['3', c], '88%'], [1, ['2', a, a], '71%'], [2, ['4', b], '93%'], [1, ['3', c, c], '74%'], [1, ['5', a], '95%']]
        : [[2, ['2'], ''], [1, ['4'], '']];
    const rows = spells.map(([qty, cost, chance]) => `<div class="rw"><span class="s">${qty}</span><span>${cost.map(symbol).join('')}</span><span class="s">${chance}</span></div>`).join('');
    const summary = lands.map(l => `<span>${symbol(l.color)}${l.count}</span>`).join('');
    return `<div class="app">
        <div><h4>Spells</h4><span class="s">23 spells, 17 lands</span></div>
        <div class="sg"><i>Spell list</i><i>Pip totals</i></div>
        <div class="grp">${rows}</div>
    </div>
    <div class="dock">
        ${summary && `<div class="gl sum">${summary}</div>`}
        <div class="gl tb"><i>Spells</i><i>Deck</i><i>Results</i></div><div class="gl ad">+</div>
    </div>`;
}

function renderPreview(mode, tint) {
    const colors = theme(mode, tint);
    const frame = $(`f-${mode}`);
    for (const [name, value] of Object.entries(colors)) frame.style.setProperty(name, value);
    const lands = splitLands(state.pips, 17);
    frame.innerHTML = `<div class="mock" inert>${state.view === 'site' ? websiteMock(lands) : appMock(lands)}</div>`;

    const background = colors['--background'];
    const [L, C] = mode === 'light' ? [state.lightL, state.lightC] : [state.darkL, state.darkC];
    const wanted = C * tint.strength, chroma = fitChroma(L, wanted, tint.hue);
    const low = Math.min(...['--primary-text', '--secondary-text', '--accent'].map(name => contrast(colors[name], background)));
    $(`c-${mode}`).innerHTML = `<b>${mode === 'light' ? 'Light' : 'Dark'}</b> ${background}
        <span class="x">oklch(${+L.toFixed(3)} ${+chroma.toFixed(4)} ${+tint.hue.toFixed(1)})${wanted - chroma > 0.0015 ? ', chroma limited by sRGB' : ''}</span>
        <span>Lowest text contrast ${low.toFixed(1)}${low < 4.5 ? ', under 4.5' : ''}</span>`;
    return colors;
}

/** The mock-ups have a fixed width, so scale them to fit. */
function fitFrames() {
    for (const frame of document.querySelectorAll('.frame')) {
        frame.firstElementChild.style.zoom = clamp(frame.clientWidth / (state.view === 'site' ? 400 : 375), 0.3, 1.15);
    }
}

// ---------------------------------------------------------------- Controls

const BACKGROUND = [
    ['lightL', 'Light lightness', 0.88, 1, 0.005], ['lightC', 'Light chroma', 0, 0.08, 0.002],
    ['darkL', 'Dark lightness', 0.12, 0.5, 0.005], ['darkC', 'Dark chroma', 0, 0.18, 0.005],
];

function buildControls() {
    const hues = `linear-gradient(90deg, ${Array.from({ length: 37 }, (_, i) => `oklch(0.76 0.12 ${i * 10})`).join()})`;
    const row = key => `<div class="row">
        <button type="button" class="sw" data-key="${key}" title="${NAMES[key]}" aria-label="Load ${NAMES[key]}">${key === 'M' ? '<span class="gold">3+</span>' : [...key].map(symbol).join('')}</button>
        <input type="range" class="hue" id="hue-${key}" min="0" max="360" step="1" aria-label="${NAMES[key]} hue" style="--t: ${hues}">
        <input type="number" id="num-${key}" min="0" max="360" inputmode="numeric" aria-label="${NAMES[key]} hue in degrees">
        <input type="range" id="str-${key}" min="0" max="2" step="0.05" aria-label="${NAMES[key]} strength"><output id="so-${key}"></output>
    </div>`;
    $('t1').innerHTML = COLORS.map(row).join('');
    $('t2').innerHTML = Object.keys(PAIRS).map(row).join('');
    $('t3').innerHTML = row('M');
    const button = (c, step, word) => `<button type="button" data-step="${step}" aria-label="One ${word} ${NAMES[c]} pip"><svg class="icon" aria-hidden="true"><use href="/src/images/icons.svg#${step < 0 ? 'minus' : 'plus'}"/></svg></button>`;
    $('pips').innerHTML = ALL.map(c => `<div class="pip">${symbol(c)}<div class="stepper">
        ${button(c, -1, 'fewer')}<input type="number" id="n-${c}" min="0" max="99" inputmode="numeric" aria-label="${NAMES[c]} pips">${button(c, 1, 'more')}
    </div></div>`).join('');
    $('bglines').innerHTML = BACKGROUND.map(([key, label, min, max, step]) => `<label class="line">
        <span>${label}</span><input type="range" id="${key}" min="${min}" max="${max}" step="${step}"><output id="o-${key}"></output>
    </label>`).join('');
}

function renderControls() {
    for (const key of KEYS) {
        const hue = state.hue[key], strength = state.str[key];
        $(`hue-${key}`).value = hue;
        $(`hue-${key}`).style.setProperty('--k', `oklch(0.62 0.15 ${hue})`);
        if (document.activeElement !== $(`num-${key}`)) $(`num-${key}`).value = hue;
        $(`str-${key}`).value = strength;
        $(`str-${key}`).style.setProperty('--accent', `oklch(0.62 ${0.075 * strength} ${hue})`);
        $(`so-${key}`).textContent = `${Math.round(strength * 100)}%`;
    }
    for (const [key] of BACKGROUND) {
        $(key).value = state[key];
        $(`o-${key}`).textContent = state[key].toFixed(3);
    }
    for (const c of ALL) if (document.activeElement !== $(`n-${c}`)) $(`n-${c}`).value = state.pips[c];
    for (const name of ['view', 'accent']) for (const r of document.getElementsByName(name)) r.checked = r.value === state[name];

    const now = active();
    for (const swatch of document.querySelectorAll('.sw')) {
        const tint = tintOf(even(swatch.dataset.key));
        const [light, dark] = ['light', 'dark'].map(mode => theme(mode, tint)['--background']);
        swatch.style.background = `linear-gradient(90deg, ${light} 50%, ${dark} 50%)`;
        swatch.setAttribute('aria-pressed', String(swatch.dataset.key === now));
    }
    $('undo').disabled = !past.length;
    refresh(document.querySelector('.controls'));
}

/** Eleven steps between the deck's two biggest colors. */
function renderRamp() {
    const [a, b] = COLORS.filter(c => state.pips[c])
        .sort((x, y) => state.pips[y] - state.pips[x]).slice(0, 2)
        .sort((x, y) => COLORS.indexOf(x) - COLORS.indexOf(y));
    $('rampbox').hidden = !b;
    if (!b) return;
    $('ramptitle').textContent = `${NAMES[a]} to ${NAMES[b].toLowerCase()}, by share of pips`;
    $('r-a').textContent = `All ${NAMES[a].toLowerCase()}`;
    $('r-b').textContent = `All ${NAMES[b].toLowerCase()}`;
    const steps = Array.from({ length: 11 }, (_, i) => tintOf({ [a]: 10 - i, [b]: i }));
    for (const mode of ['light', 'dark']) {
        $(`r-${mode}`).innerHTML = steps.map(tint => `<i style="background: ${theme(mode, tint)['--background']}"></i>`).join('');
    }
}

function render() {
    const tint = tintOf(state.pips);
    const light = renderPreview('light', tint);
    const dark = renderPreview('dark', tint);
    fitFrames();
    $('mixnote').textContent = tint.strength < 0.001 ? 'No colored pips, no tint'
        : `Hue ${Math.round(tint.hue)}°, strength ${Math.round(tint.strength * 100)}%`;
    renderControls();
    renderRamp();
    const lines = (colors, indent) => Object.entries(colors).map(([name, value]) => `${indent}${name}: ${value};`).join('\n');
    $('css').textContent = `:root {\n${lines(light, '    ')}\n}\n\n@media (prefers-color-scheme: dark) {\n    :root {\n${lines(dark, '        ')}\n    }\n}`;
}

async function copy(text, done) {
    try {
        await navigator.clipboard.writeText(text);
        toast(done);
    } catch {
        toast('Couldn’t copy to the clipboard');
    }
}

function wire() {
    document.addEventListener('input', e => {
        const input = e.target;
        const [kind, key] = input.id.split('-');
        if (input.type === 'radio') state[input.name] = input.value;
        else if (['num', 'n'].includes(kind) && input.value === '') return;
        else if (kind === 'n') state.pips[key] = clamp(Math.round(input.value) || 0, 0, 99);
        else if (kind === 'hue' || kind === 'num') state.hue[key] = clamp(Math.round(input.value) || 0, 0, 360);
        else if (kind === 'str') state.str[key] = Number(input.value);
        else state[kind] = Number(input.value);
        // Show the tint being changed.
        if (kind !== 'n' && KEYS.includes(key) && active() !== key) state.pips = even(key);
        render();
    });
    document.addEventListener('change', e => {
        if (e.target.id.startsWith('num-')) e.target.value = state.hue[e.target.id.split('-')[1]];
        commit();
    });
    document.addEventListener('keydown', e => {
        if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key === 'z' && e.target.type !== 'number') { e.preventDefault(); undo(); }
    });
    for (const swatch of document.querySelectorAll('.sw')) {
        swatch.addEventListener('click', () => { state.pips = even(swatch.dataset.key); commit(); });
    }
    $('match').addEventListener('click', () => { averagePairs(); commit(); });
    $('clear').addEventListener('click', () => { state.pips = even(''); commit(); });
    $('reset').addEventListener('click', () => {
        state = { ...structuredClone(DEFAULTS), pips: state.pips, view: state.view };
        commit();
    });
    $('undo').addEventListener('click', undo);
    $('copy').addEventListener('click', () => {
        const { pips, view, ...settings } = state;
        copy(JSON.stringify(settings, null, 2), 'Settings copied');
    });
    $('copycss').addEventListener('click', () => copy($('css').textContent, 'CSS copied'));

    const observer = new ResizeObserver(fitFrames);
    for (const frame of document.querySelectorAll('.frame')) observer.observe(frame);
}

// ---------------------------------------------------------------- Start

let saved = null;
try { saved = JSON.parse(localStorage.getItem(STORE)); } catch { /* Private mode or bad data. */ }
state = clean(saved);
last = JSON.stringify(state);
buildControls();
render();
wire();
