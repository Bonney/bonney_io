---
title: "The state of web fonts in 2026 is better than you think"
date: 2026-01-19
---

# The state of web fonts in 2026 is better than you think

For most of the web's history, using a custom font meant accepting a deal with the devil. You'd get beautiful typography in exchange for a jarring flash of invisible text, or a flash of unstyled text, or both, depending on the browser, the connection speed, and the alignment of the stars. The font loading experience was a disaster and everyone just kind of accepted it.

We don't have to accept it anymore. The tools are finally good.

---

## What changed

The shift happened gradually across a few different fronts:

**`font-display` swap arrived and stabilized.** Adding `font-display: optional` to your `@font-face` declaration tells the browser to only use the custom font if it loads immediately — otherwise fall back to the system font and never swap. This eliminates layout shift entirely at the cost of occasionally serving system fonts. For body text, that's usually a fine trade.

**Variable fonts became mainstream.** A single variable font file can replace an entire type family. Instead of loading separate files for regular, medium, bold, and italic, you load one file and use CSS to dial in exactly the weight and width you want. File sizes went down and expressive possibilities went up.

**`size-adjust` and metric overrides made fallbacks actually work.** This is the underappreciated one. You can now tell the browser to stretch or shrink a system fallback font so its metrics match your custom font. When the custom font loads (or doesn't), the layout doesn't shift because the fallback was already occupying the same space.

```css
@font-face {
  font-family: 'Fallback';
  src: local('Arial');
  size-adjust: 96%;
  ascent-override: 90%;
  descent-override: 25%;
  line-gap-override: 0%;
}
```

That `Fallback` family, positioned before your real font in the `font-family` stack, makes the swap invisible.

### The variable font syntax took some getting used to

The `font-variation-settings` property is how you access the fine-grained controls:

```css
.heading {
  font-family: 'InterVariable', sans-serif;
  font-weight: 600;
  font-variation-settings: 'opsz' 32;
}
```

`font-weight` still works the way it always did — the browser maps the numeric value to the variable axis. But some axes don't have standard CSS properties, so you drop into `font-variation-settings` for those. Optical size (`opsz`) is the most useful one: it lets the font make subtle adjustments for display vs. body sizes that typographers have always done by hand.

## What still doesn't work well

I don't want to be completely rosy about this. A few things are still genuinely annoying.

**Self-hosting is better than Google Fonts but setup is tedious.** The privacy and performance benefits of self-hosting your fonts are real — you eliminate a DNS lookup, you control caching headers, and you don't send your users' requests to a third party. But generating the right font subsets, in the right formats, with the right `@font-face` declarations, is still more work than it should be. Tools like `fonttools` exist but they're not exactly user-friendly.

**Subsetting is still manual.** If you're serving a blog that only uses Latin characters, you're wasting bandwidth loading Cyrillic, Greek, and CJK glyphs that will never appear. Unicode subsetting addresses this but requires knowing ahead of time which characters you'll use, which is a strange constraint for dynamic content.

**Fallback stacks require more thought than most developers give them.** I still see sites that specify a single custom font with no fallback:

```css
body {
  font-family: 'SomeFancyFont';
}
```

If that font fails to load, the browser picks something. On Mac it's probably Helvetica. On Windows it might be Arial. On Android it could be anything. You gave up control for no reason.

### A reasonable font stack in 2026

```css
body {
  font-family:
    'InterVariable',
    'Fallback',
    ui-sans-serif,
    system-ui,
    -apple-system,
    sans-serif;
}
```

This says: try the variable font, then the metric-adjusted fallback, then the system UI font, then whatever the OS thinks is a good sans-serif. Every browser has a reasonable answer for each of those last two. You're covered.

## The bottom line

Typography on the web is genuinely better than it was five years ago. The tooling is better, the browser APIs are better, and the performance story is better. Variable fonts give you typographic control that wasn't possible before at any size cost.

The remaining rough edges are real but they're the kind of rough edges you can learn to work around in an afternoon, not the kind that require making peace with a broken experience. That's progress worth acknowledging.
