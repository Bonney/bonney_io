// The math behind Pips. No DOM, so it also runs under Node for testing.
//
// For each spell, Pips asks: if you hit your land drops, what's the chance
// that the lands in your hand can pay its colored pips on the turn that
// matches its mana value? That's an exact (multivariate) hypergeometric
// sum, the same model behind Frank Karsten's colored-source tables.
// Basics are then handed out one at a time to whichever color raises the
// expected number of spells you can cast on curve the most.

export const COLORS = ['W', 'U', 'B', 'R', 'G', 'C'];
export const BIT = { W: 1, U: 2, B: 4, R: 8, G: 16, C: 32 };
export const COLOR_NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green', C: 'Colorless' };
export const BASICS = {
    W: ['Plains', 'Plains'],
    U: ['Island', 'Islands'],
    B: ['Swamp', 'Swamps'],
    R: ['Mountain', 'Mountains'],
    G: ['Forest', 'Forests'],
    C: ['Wastes', 'Wastes'],
};

// Presets: each sets a starting deck size, and any size works.
export const FORMATS = {
    limited: { label: 'Limited', cards: 40 },
    constructed: { label: 'Constructed', cards: 60 },
    commander: { label: 'Commander', cards: 100 },
};
export const MIN_CARDS = 20;
export const MAX_CARDS = 250;

/** Deck size for a format, or the preset's size when none is given. */
export function deckSize(format, cards) {
    const n = Math.floor(Number(cards));
    if (!Number.isFinite(n) || n <= 0) return FORMATS[format]?.cards ?? 60;
    return Math.max(MIN_CARDS, Math.min(MAX_CARDS, n));
}

/** Cards you draw from: a commander starts in the command zone. */
export function librarySize(format, cards) {
    return deckSize(format, cards) - (format === 'commander' ? 1 : 0);
}

// ---------------------------------------------------------------- Costs

// {W}, {2/W}, {W/U}, {W/P}, or bare 1WW, W/U, 10.
const TOKEN = /\{([^}]*)\}|([WUBRGC2])\/([WUBRGP])|(\d+)|([A-Z])|(\S)/gi;

/**
 * Parses a mana cost such as "1WW", "{2}{W}{U}" or "{W/U}{W/U}".
 * Returns the mana value, the colored pips (each a bitmask of the colors
 * that can pay it), pip weights per color, and the symbols to draw.
 */
export function parseCost(text) {
    const out = { symbols: [], mv: 0, x: 0, pips: [], weights: {}, valid: true, empty: true };
    const s = String(text ?? '').trim();
    TOKEN.lastIndex = 0;
    let m;
    while ((m = TOKEN.exec(s))) {
        let sym;
        if (m[1] !== undefined) sym = m[1].replace(/\s+/g, '').toUpperCase();
        else if (m[2]) sym = `${m[2]}/${m[3]}`.toUpperCase();
        else if (m[4]) sym = m[4];
        else if (m[5]) sym = m[5].toUpperCase();
        else { out.valid = false; continue; }
        if (!addSymbol(out, sym)) out.valid = false;
    }
    out.empty = out.symbols.length === 0;
    out.mask = out.pips.reduce((a, b) => a | b, 0);
    return out;
}

function weigh(out, color, w) {
    out.weights[color] = (out.weights[color] || 0) + w;
}

function addSymbol(out, sym) {
    const one = sym.length === 1;
    if (/^\d+$/.test(sym)) {
        out.mv += Number(sym);
    } else if (one && 'WUBRGC'.includes(sym)) {
        out.mv += 1;
        out.pips.push(BIT[sym]);
        weigh(out, sym, 1);
    } else if (one && 'XYZ'.includes(sym)) {
        out.x += 1;
    } else if (sym === 'S') {
        out.mv += 1; // Snow: any snow permanent pays it, so no color.
    } else if (/^[WUBRGC]\/[WUBRG]$/.test(sym) && sym[0] !== sym[2]) {
        // Hybrid: either color pays it.
        out.mv += 1;
        out.pips.push(BIT[sym[0]] | BIT[sym[2]]);
        weigh(out, sym[0], 0.5);
        weigh(out, sym[2], 0.5);
    } else if (/^2\/[WUBRG]$/.test(sym)) {
        // Two generic or one colored: always payable with two lands.
        out.mv += 2;
        weigh(out, sym[2], 0.5);
    } else if (/^[WUBRG]\/P$/.test(sym)) {
        // Phyrexian: payable with life.
        out.mv += 1;
        weigh(out, sym[0], 0.5);
    } else {
        return false;
    }
    out.symbols.push({ sym, cls: sym.toLowerCase().replace('/', '') });
    return true;
}

/** Writes a parsed cost back out in braces, e.g. "{1}{W}{W}". */
export function formatCost(parsed) {
    return parsed.symbols.map(s => `{${s.sym}}`).join('');
}

// ---------------------------------------------------------------- Land count

/**
 * Frank Karsten's land-count regression (2022): 19.59 + 1.90 x average
 * mana value - 0.28 per cheap card draw or ramp spell, for 60 cards;
 * 31.42 + 3.13 x average mana value for a 99-card Commander library.
 * Other deck sizes scale the base in proportion, so 40 cards comes out at
 * the usual 17 lands and 41 or 42 cards a little more.
 */
export function suggestLands(format, avgMV, ramp = 0, cards) {
    const r = Math.max(0, ramp || 0);
    const size = deckSize(format, cards);
    const library = librarySize(format, cards);
    const n = format === 'commander'
        ? (31.42 + 3.13 * avgMV) * (library / 99) - 0.28 * r
        : (19.59 + 1.9 * avgMV) * (size / 60) - 0.28 * r;
    return Math.max(0, Math.min(library, Math.round(n)));
}

// ---------------------------------------------------------------- Probability

const LF = [0];
for (let i = 1; i <= 512; i++) LF[i] = LF[i - 1] + Math.log(i);
function choose(n, k) {
    if (k < 0 || n < 0 || k > n) return 0;
    return Math.exp(LF[n] - LF[k] - LF[n - k]);
}

/**
 * The turn a spell should come down: its mana value, with each X worth at
 * least one (an X spell is rarely cast for zero).
 */
export function turnFor(mv, x = 0) {
    return Math.max(1, mv + x);
}
function cardsSeen(turn, onDraw, library) {
    return Math.min(library, 7 + turn - 1 + (onDraw ? 1 : 0));
}

/**
 * Precomputes what a spell needs, by Hall's theorem: the lands in hand can
 * pay every colored pip exactly when, for every set of colors Q, the lands
 * that make any color in Q are at least as many as the pips payable only
 * from Q.
 */
export function spellModel(pips, mv, x = 0) {
    const R = pips.reduce((a, b) => a | b, 0);
    const conds = [];
    for (let Q = R; Q; Q = (Q - 1) & R) {
        let need = 0;
        for (const p of pips) if ((p & ~Q) === 0) need++;
        if (need) conds.push({ Q, need });
    }
    // Drop conditions implied by a narrower one with the same need.
    const kept = conds.filter(a => !conds.some(b => b !== a && (b.Q & ~a.Q) === 0 && b.Q !== a.Q && b.need >= a.need));
    const sig = [...pips].sort((a, b) => a - b).join('.');
    return { R, conds: kept, turn: turnFor(mv, x), sig, npips: pips.length };
}

const memo = new Map();

/**
 * P(the lands seen can pay the spell's colored pips | at least `turn`
 * lands seen). `landTypes` is a list of { count, mask } where mask is the
 * colors that land makes.
 */
export function castChance(model, landTypes, library, onDraw) {
    if (!model.npips) return 1;
    const turn = model.turn;
    const seen = cardsSeen(turn, onDraw, library);

    // Group lands by the relevant colors they make.
    const groups = new Map();
    let other = 0, lands = 0;
    for (const t of landTypes) {
        if (!t.count) continue;
        lands += t.count;
        const k = t.mask & model.R;
        if (!k) other += t.count;
        else groups.set(k, (groups.get(k) || 0) + t.count);
    }
    const keys = [...groups.keys()].sort((a, b) => a - b);
    const counts = keys.map(k => groups.get(k));
    const non = Math.max(0, library - lands);

    const key = `${model.sig}|${turn}|${seen}|${library}|${other}|${keys.map((k, i) => `${k}:${counts[i]}`).join(',')}`;
    const hit = memo.get(key);
    if (hit !== undefined) return hit;

    // Weight of drawing exactly ℓ lands of `lands` total, with ℓ >= turn.
    let den = 0;
    for (let l = turn; l <= Math.min(lands, seen); l++) den += choose(lands, l) * choose(non, seen - l);
    if (den === 0) { memo.set(key, 0); return 0; }

    // For s lands drawn from the colored groups, the weight of the rest:
    // other lands and spells, keeping the total lands at or above `turn`.
    const leaf = new Array(seen + 1).fill(0);
    for (let s = 0; s <= seen; s++) {
        const m = seen - s;
        let w = 0;
        for (let o = Math.max(0, turn - s); o <= Math.min(other, m); o++) w += choose(other, o) * choose(non, m - o);
        leaf[s] = w;
    }

    const conds = model.conds.map(c => ({ need: c.need, idx: keys.map((k, i) => ((k & c.Q) ? i : -1)).filter(i => i >= 0) }));
    const ks = new Array(keys.length).fill(0);
    let num = 0;
    const walk = (i, s, w) => {
        if (i === keys.length) {
            for (const c of conds) {
                let have = 0;
                for (const j of c.idx) have += ks[j];
                if (have < c.need) return;
            }
            num += w * leaf[s];
            return;
        }
        const max = Math.min(counts[i], seen - s);
        for (let k = 0; k <= max; k++) {
            ks[i] = k;
            walk(i + 1, s + k, w * choose(counts[i], k));
        }
        ks[i] = 0;
    };
    walk(0, 0, 1);

    const p = Math.min(1, num / den);
    if (memo.size > 200000) memo.clear();
    memo.set(key, p);
    return p;
}

/** Sources of one color needed to reach `target` for `pips` pips by `turn`. */
export function sourcesNeeded(pips, turn, lands, library, onDraw, target = 0.9) {
    const model = { R: 1, conds: [{ Q: 1, need: pips }], turn, sig: `n${pips}`, npips: pips };
    for (let s = pips; s <= lands; s++) {
        if (castChance(model, [{ count: s, mask: 1 }, { count: lands - s, mask: 0 }], library, onDraw) >= target) return s;
    }
    return null;
}

// ---------------------------------------------------------------- Analysis

function int(v, max = 999) {
    const n = Math.floor(Number(v));
    return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0;
}

/**
 * Works out the basics for a deck.
 *   format:    'limited' | 'constructed' | 'commander'
 *   cards:     deck size (defaults to the format's)
 *   lands:     total lands, basics and nonbasics
 *   onDraw:    assume you're on the draw
 *   method:    'curve' (default) or 'pips' (proportional to pip counts)
 *   spells:    [{ qty, cost }]
 *   nonbasics: [{ qty, colors: ['W', 'U'] }]
 */
export function analyze({ format = 'constructed', cards, lands = 0, onDraw = false, method = 'curve', spells = [], nonbasics = [] }) {
    const library = librarySize(format, cards);
    const L = int(lands, library);
    const warnings = [];

    const rows = spells.map(s => ({ qty: int(s.qty, 99), p: parseCost(s.cost) }));
    const live = rows.filter(r => r.qty > 0 && r.p.valid && !r.p.empty);

    const nb = nonbasics
        .map(n => ({ qty: int(n.qty, 99), mask: (n.colors || []).reduce((m, c) => m | (BIT[c] || 0), 0) }))
        .filter(n => n.qty > 0);
    const nbTypes = nb.map(n => ({ count: n.qty, mask: n.mask }));
    const nbCount = nb.reduce((a, n) => a + n.qty, 0);
    if (nbCount > L) warnings.push(`You have ${nbCount} nonbasic lands but only ${L} lands in total.`);
    const B = Math.max(0, L - nbCount);

    // Curve and averages.
    const spellCount = live.reduce((a, r) => a + r.qty, 0);
    const avgMV = spellCount ? live.reduce((a, r) => a + r.qty * r.p.mv, 0) / spellCount : 0;
    const curve = Array.from({ length: 8 }, (_, mv) => ({ mv, count: 0, by: {} }));
    for (const r of live) {
        const b = curve[Math.min(7, r.p.mv)];
        b.count += r.qty;
        const id = identity(r.p.mask);
        b.by[id] = (b.by[id] || 0) + r.qty;
    }

    // Colors in play, and pip weights.
    const mask = live.reduce((a, r) => a | r.p.mask, 0);
    const colors = COLORS.filter(c => mask & BIT[c]);
    const weights = {};
    for (const c of COLORS) weights[c] = 0;
    for (const r of live) for (const [c, w] of Object.entries(r.p.weights)) weights[c] += w * r.qty;

    // Distinct requirements.
    const bySig = new Map();
    const rowModel = rows.map(r => {
        if (!(r.qty > 0 && r.p.valid && !r.p.empty) || !r.p.pips.length) return null;
        const m = spellModel(r.p.pips, r.p.mv, r.p.x);
        const k = `${m.sig}@${m.turn}`;
        if (!bySig.has(k)) bySig.set(k, { model: m, qty: 0 });
        bySig.get(k).qty += r.qty;
        return k;
    });
    const groups = [...bySig.values()];

    const types = alloc => [...colors.map(c => ({ count: alloc[c] || 0, mask: BIT[c] })), ...nbTypes];
    const zero = () => Object.fromEntries(colors.map(c => [c, 0]));

    // Every color you play gets a few sources, even a splash the on-curve
    // math would rather skip: three in 40 and 60 cards, five in Commander.
    const minSources = Math.max(3, Math.round(library / 20));
    const floors = Object.fromEntries(colors.map(c => {
        const fromNonbasics = nb.reduce((a, n) => a + ((n.mask & BIT[c]) ? n.qty : 0), 0);
        return [c, Math.max(0, Math.min(minSources - fromNonbasics, Math.floor(B / colors.length)))];
    }));

    let basics = zero();
    if (colors.length && B > 0) {
        if (method === 'pips') basics = proportional(colors, weights, B, floors);
        else basics = optimize(colors, weights, B, floors, groups, types, library, onDraw);
    }

    // Report.
    const final = types(basics);
    const chanceOf = k => (k ? castChance(bySig.get(k).model, final, library, onDraw) : null);
    const rowChance = rowModel.map(chanceOf);
    let colored = 0, castable = 0;
    for (const g of groups) {
        colored += g.qty;
        castable += g.qty * castChance(g.model, final, library, onDraw);
    }

    const perColor = colors.map(c => {
        const sources = (basics[c] || 0) + nb.reduce((a, n) => a + ((n.mask & BIT[c]) ? n.qty : 0), 0);
        // The most demanding spell for this color alone.
        let hardest = null;
        rows.forEach((r, i) => {
            if (!rowModel[i]) return;
            const pips = r.p.pips.filter(p => p === BIT[c]).length;
            if (!pips) return;
            const turn = turnFor(r.p.mv, r.p.x);
            const need = sourcesNeeded(pips, turn, L, library, onDraw) ?? Infinity;
            const chance = castChance(
                { R: 1, conds: [{ Q: 1, need: pips }], turn, sig: `n${pips}`, npips: pips },
                [{ count: sources, mask: 1 }, { count: L - sources, mask: 0 }], library, onDraw);
            if (!hardest || need > hardest.need || (need === hardest.need && chance < hardest.chance)) {
                hardest = { row: i, pips, turn, need, chance };
            }
        });
        return { color: c, basics: basics[c] || 0, sources, weight: weights[c], hardest };
    });

    return {
        library, lands: L, basicsTotal: B, nonbasics: nbCount,
        colors, basics, perColor, weights,
        spellCount, avgMV, curve,
        onCurve: colored ? castable / colored : null,
        rowChance,
        warnings,
    };
}

/**
 * Quick mode: no spells, just the total colored pips per color. Lands are
 * split in proportion to pips, with at least one of each color entered.
 */
export function analyzePips({ format = 'constructed', cards, lands = 0, pips = {} }) {
    const library = librarySize(format, cards);
    const L = int(lands, library);
    const weights = Object.fromEntries(COLORS.map(c => [c, int(pips[c], 999)]));
    const colors = COLORS.filter(c => weights[c] > 0);
    const total = colors.reduce((a, c) => a + weights[c], 0);
    const floors = Object.fromEntries(colors.map(c => [c, L >= colors.length ? 1 : 0]));
    const basics = colors.length && L ? proportional(colors, weights, L, floors) : {};
    return {
        mode: 'pips', library, lands: L, basicsTotal: L, nonbasics: 0,
        colors, basics, weights, totalPips: total,
        perColor: colors.map(c => ({ color: c, basics: basics[c] || 0, sources: basics[c] || 0, weight: weights[c], share: weights[c] / total, hardest: null })),
        spellCount: 0, avgMV: 0, curve: [], onCurve: null, rowChance: [], warnings: [],
    };
}

function identity(mask) {
    const cs = COLORS.filter(c => c !== 'C' && (mask & BIT[c]));
    if (cs.length > 1) return 'M';
    if (cs.length === 1) return cs[0];
    return 'A'; // Artifacts and other colorless spells.
}

/** Basics in proportion to pips, largest remainder, then each color's floor. */
function proportional(colors, weights, B, floors) {
    const total = colors.reduce((a, c) => a + weights[c], 0);
    const raw = colors.map(c => ({ c, v: total ? (B * weights[c]) / total : B / colors.length }));
    const out = Object.fromEntries(raw.map(r => [r.c, Math.floor(r.v)]));
    let left = B - Object.values(out).reduce((a, b) => a + b, 0);
    for (const r of [...raw].sort((a, b) => (b.v - Math.floor(b.v)) - (a.v - Math.floor(a.v)) || weights[b.c] - weights[a.c])) {
        if (left <= 0) break;
        out[r.c]++;
        left--;
    }
    for (const c of colors) {
        while (out[c] < floors[c]) {
            const donor = colors.reduce((a, b) => (out[b] - floors[b] > out[a] - floors[a] ? b : a));
            if (donor === c || out[donor] <= floors[donor]) break;
            out[donor]--;
            out[c]++;
        }
    }
    return out;
}

/**
 * Greedy: add each basic where it most raises the expected number of spells
 * castable on curve, then move single lands between colors while that helps.
 */
function optimize(colors, weights, B, floors, groups, types, library, onDraw) {
    const alloc = { ...floors };
    const placed = colors.reduce((a, c) => a + alloc[c], 0);
    const score = a => {
        const t = types(a);
        let s = 0;
        for (const g of groups) s += g.qty * castChance(g.model, t, library, onDraw);
        return s;
    };
    const order = [...colors].sort((a, b) => weights[b] - weights[a] || COLORS.indexOf(a) - COLORS.indexOf(b));

    let current = score(alloc);
    for (let i = placed; i < B; i++) {
        let best = null, bestScore = -Infinity;
        for (const c of order) {
            alloc[c]++;
            const s = score(alloc);
            alloc[c]--;
            if (s > bestScore + 1e-9) { best = c; bestScore = s; }
        }
        alloc[best]++;
        current = bestScore;
    }

    for (let step = 0; step < 200; step++) {
        let move = null, moveScore = current + 1e-9;
        for (const a of order) {
            if (alloc[a] <= floors[a]) continue;
            for (const b of order) {
                if (a === b) continue;
                alloc[a]--; alloc[b]++;
                const s = score(alloc);
                alloc[a]++; alloc[b]--;
                if (s > moveScore) { move = [a, b]; moveScore = s; }
            }
        }
        if (!move) break;
        alloc[move[0]]--; alloc[move[1]]++;
        current = moveScore;
    }
    return alloc;
}
