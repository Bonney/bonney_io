/**
 * The page tint, from the mix of colored pips in the deck. Shared by /pips/ and
 * /pips/app/. No pips means no tint: the plain grays in theme.css. Pick new values
 * in the editor at /pips/theme/, which uses the math here.
 */

// OKLCH hue in degrees for each color, each pair, and M for three or more colors.
export const HUE = {
    W: 95, U: 243, B: 292, R: 28, G: 153, M: 67,
    WU: 225, UB: 266, BR: 25, RG: 123, GW: 134, WB: 113, UR: 304, BG: 119, RW: 75, GU: 188,
};
// How strong each tint is. Every chroma below is multiplied by this.
export const STRENGTH = {
    W: 2, U: 2, B: 0.55, R: 2, G: 2, M: 1.2,
    WU: 0.55, UB: 0.8, BR: 0.85, RG: 1.45, GW: 0.6, WB: 0.2, UR: 0.85, BG: 0.55, RW: 2, GU: 1.8,
};
// [lightness, chroma] for each variable. theme.css has the same lightness with no chroma.
export const LIGHT = {
    '--background': [0.955, 0.022], '--surface-solid': [0.93, 0.0242],
    '--primary-text': [0.32, 0.015], '--subtitle-text': [0.38, 0.02],
    '--secondary-text': [0.49, 0.03], '--tertiary-text': [0.6, 0.035],
    '--accent': [0.44, 0.13], '--bar': [0.52, 0.14],
};
export const DARK = {
    '--background': [0.28, 0.06], '--surface-solid': [0.23, 0.054],
    '--subtitle-text': [0.93, 0.02], '--secondary-text': [0.83, 0.04], '--tertiary-text': [0.7, 0.06],
    '--accent': [0.86, 0.09], '--bar': [0.74, 0.13],
};

const COLORED = ['W', 'U', 'B', 'R', 'G'];
const RAD = Math.PI / 180;
const CACHE = 'pips:tint'; // Read by the inline script in both pages.

// ---------------------------------------------------------------- Color

function toLinear(L, C, H) {
    const a = C * Math.cos(H * RAD), b = C * Math.sin(H * RAD);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
}

/**
 * The most chroma a color can have in sRGB, up to C. Lowering it keeps the hue and
 * lightness. Browsers clip oklch() instead, and that shifts both.
 */
export function fitChroma(L, C, H) {
    const fits = c => toLinear(L, c, H).every(x => x > -0.0005 && x < 1.0005);
    if (fits(C)) return C;
    let low = 0, high = C;
    for (let i = 0; i < 18; i++) {
        const mid = (low + high) / 2;
        if (fits(mid)) low = mid; else high = mid;
    }
    return low;
}

/** OKLCH to hex, with the chroma lowered to fit. */
export function toHex(L, C, H) {
    return '#' + toLinear(L, fitChroma(L, C, H), H).map(x => {
        const v = Math.min(1, Math.max(0, x));
        return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0');
    }).join('');
}

// ---------------------------------------------------------------- Mixing

/**
 * The hue and strength for a deck's pip weights, such as { W: 9, U: 7, C: 1 }.
 * The deck is split into one-color, two-color and three-or-more-color parts that
 * add up to 1, so an even split gets exactly its own tint and anything else is a
 * blend. Colorless pips weaken the tint. The editor passes its own hues and strengths.
 */
export function mix(weights, hues = HUE, strengths = STRENGTH) {
    const w = c => weights[c] || 0;
    const colored = COLORED.reduce((n, c) => n + w(c), 0);
    if (!colored) return { hue: 0, strength: 0 };
    const order = [...COLORED].sort((a, b) => w(b) - w(a));
    const q = order.map(c => w(c) / colored);
    const pair = order[0] + order[1];
    const parts = [
        [order[0], q[0] - q[1]],
        [pair in hues ? pair : order[1] + order[0], 2 * (q[1] - q[2])],
        ['M', 3 * q[2] + q[3] + q[4]],
    ];
    let x = 0, y = 0, total = 0;
    for (const [key, share] of parts) {
        const s = share * strengths[key];
        x += s * Math.cos(hues[key] * RAD);
        y += s * Math.sin(hues[key] * RAD);
        total += s;
    }
    // Keep the strength where hues differ, but fade to gray where they cancel out.
    const strength = total * Math.min(1, Math.hypot(x, y) / (0.25 * total));
    return {
        hue: (Math.atan2(y, x) / RAD + 360) % 360,
        strength: strength * colored / (colored + w('C')),
    };
}

/** The color variables for light and dark mode, as hex. */
export function tint(weights) {
    const { hue, strength } = mix(weights);
    const colors = set => Object.fromEntries(Object.entries(set).map(([name, [L, C]]) => [name, toHex(L, C * strength, hue)]));
    return { light: colors(LIGHT), dark: colors(DARK) };
}

// ---------------------------------------------------------------- Page

let last = '';

export function applyTint(weights) {
    const { light, dark } = tint(weights);
    const rule = colors => `html:root{${Object.entries(colors).map(([k, v]) => `${k}:${v}`).join(';')}}`;
    const css = `${rule(light)}@media (prefers-color-scheme:dark){${rule({ '--primary-text': '#ffffff', ...dark })}}`;
    if (css === last) return;
    last = css;
    let style = document.getElementById('tint');
    if (!style) {
        style = document.createElement('style');
        style.id = 'tint';
        document.head.append(style);
    }
    style.textContent = css;
    // The browser's toolbar.
    document.querySelector('meta[name="theme-color"][media*="light"]')?.setAttribute('content', light['--background']);
    document.querySelector('meta[name="theme-color"][media*="dark"]')?.setAttribute('content', dark['--background']);
    try { localStorage.setItem(CACHE, css); } catch { /* Private mode or full. */ }
}
