---
# Front matter so Jekyll stamps the mana.js import with the build time.
---
// The deck itself, shared by /pips/ and /pips/app/: cleaning, saving, share
// links and deck list import. No page elements here.
import { parseCost, formatCost, deckSize, FORMATS, MAX_CARDS, COLORS } from './mana.js?v={{ site.time | date: '%s' }}';

const STORE = 'pips:v1';

export const EXAMPLE = {
    format: 'limited', cards: 40, lands: 17, landsAuto: true, ramp: 0, onDraw: false, method: 'curve',
    spells: [
        [2, 'W'], [3, '1W'], [2, '1U'], [1, 'WU'], [2, '2W'], [1, '1WW'], [2, '2U'],
        [2, '3W'], [1, '2UU'], [2, '3U'], [1, '3WU'], [1, '4W'], [1, '5U'], [2, '2'],
    ].map(([qty, cost]) => ({ qty, cost, name: '' })),
    nonbasics: [],
};

/** An empty deck that keeps the settings of the one it replaces. */
export const blank = state => ({
    mode: state?.mode, pips: {},
    format: state?.format ?? 'limited', cards: state?.cards, lands: 0, landsAuto: true, ramp: 0,
    onDraw: state?.onDraw ?? false, method: state?.method ?? 'curve',
    spells: [{ qty: 1, cost: '', name: '' }], nonbasics: [],
});

export const pct = p => `${Math.round(p * 100)}%`;
export const LOW = 0.7; // Below this, a chance shows in red.
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// ---------------------------------------------------------------- State

export function clean(s) {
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
export function encode(s) {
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

export function decode(text) {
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

/** The deck from a share link, or the saved one. `first` is the deck for a first visit. */
export function load(first = EXAMPLE) {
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
    return clean(first);
}

export function store(state) {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* Private mode or full. */ }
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

/**
 * Reads a pasted deck list. Returns the fields to put in the deck (or null if
 * there's nothing to import) and a message to show.
 */
export async function importDeck(text) {
    const { entries, hasCommander } = parseList(text);
    if (!entries.length) return { deck: null, message: 'Paste a list with one card per line, like “4 Lightning Bolt”.' };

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
            return { deck: null, message: 'None of those cards turned up on Scryfall.' };
        }
        const nbCount = nbList.reduce((a, n) => a + n.qty, 0);
        const landCount = basicCount + nbCount;
        // Every line counts toward the deck size, even cards Scryfall didn't find.
        const total = entries.reduce((a, e) => a + e.qty, 0);

        const format = hasCommander || total >= 90 ? 'commander' : total <= 50 ? 'limited' : 'constructed';
        const deck = {
            spells: spellList.length ? spellList : [{ qty: 1, cost: '', name: '' }],
            nonbasics: nbList,
            format,
            cards: deckSize(format, total),
            landsAuto: !landCount,
        };
        if (landCount) deck.lands = landCount;

        const bits = [plural(spellList.reduce((a, s) => a + s.qty, 0), 'spell', 'spells')];
        if (landCount) bits.push(`${plural(landCount, 'land', 'lands')}${nbCount ? ` (${nbCount} nonbasic)` : ''}`);
        let msg = `Imported ${bits.join(' and ')}.`;
        if (unknown.size) {
            const list = [...unknown];
            msg += ` Couldn’t find ${list.slice(0, 5).join(', ')}${list.length > 5 ? ` and ${list.length - 5} more` : ''}.`;
        }
        return { deck, message: msg };
    } catch (err) {
        console.error(err);
        return { deck: null, message: 'Couldn’t reach Scryfall. Check your connection and try again.' };
    }
}
