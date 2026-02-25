---
title: "OKLCH is the color model we should have been using all along"
date: 2026-02-20
---

# OKLCH is the color model we should have been using all along

For thirty years we've been writing colors in hexadecimal. `#3b82f6` for a blue. `#ef4444` for a red. `#22c55e` for a green. If you want a lighter version of that blue, you guess at another hex value, check it in the browser, adjust, repeat. If you want colors that feel perceptually balanced against each other, you rely on a designer's eye or buy a pre-made palette.

OKLCH changes how this works, and once you understand it, hex codes start to seem as primitive as they actually are.

---

## What OKLCH is

OKLCH is a polar coordinate representation of the OKLAB color space. What that means in practice: colors are described by three human-legible properties.

**L — Lightness.** How light or dark the color is, on a scale from 0 (black) to 1 (white). A lightness of 0.5 is always perceptually halfway between black and white, regardless of the hue. This is the property that HSL got wrong — in HSL, colors at the same "lightness" value look dramatically different in perceived brightness depending on the hue.

**C — Chroma.** How colorful or saturated the color is. A chroma of 0 is always a gray, regardless of hue. Higher values are more colorful.

**H — Hue.** The color angle, from 0 to 360 degrees. 0 is red, 120 is green, 240 is blue. This works the same as in HSL.

```css
/* A medium blue */
color: oklch(0.55 0.2 250);

/* A lighter version of the same blue — just change L */
color: oklch(0.75 0.2 250);

/* A darker version — just change L */
color: oklch(0.35 0.2 250);

/* The same blue, desaturated — just change C */
color: oklch(0.55 0.05 250);
```

The critical property: if you hold L and C constant and rotate the hue, the colors you get are perceptually similar in brightness and saturation. This does not hold in HSL or HSB.

### Why HSL lies to you

Here's the problem with HSL. Pick a green and a blue at the same HSL lightness and saturation:

```css
/* "Same" lightness and saturation in HSL */
color: hsl(120 70% 50%); /* green */
color: hsl(240 70% 50%); /* blue */
```

These colors are not the same perceived brightness. The green looks dramatically lighter than the blue, even though both are `50%` lightness. If you're building a color system — say, a set of semantic colors for a design system — colors at the "same" level in HSL will look unbalanced against each other.

OKLCH doesn't have this problem. Colors at the same L value look the same perceived brightness, because OKLCH was designed around human color perception, not around RGB mixing arithmetic.

## Building a color system with OKLCH

The payoff for using OKLCH isn't just accurate color — it's that you can *reason* about your color palette instead of guessing.

A perceptually uniform palette for a design system might look like:

```css
:root {
  /* Blue family — same hue, same chroma, varying lightness */
  --blue-100: oklch(0.95 0.04 250);
  --blue-200: oklch(0.85 0.08 250);
  --blue-300: oklch(0.70 0.14 250);
  --blue-400: oklch(0.55 0.20 250);
  --blue-500: oklch(0.45 0.22 250);
  --blue-600: oklch(0.35 0.20 250);
  --blue-700: oklch(0.25 0.16 250);

  /* Red family — same structure, different hue */
  --red-100: oklch(0.95 0.04 20);
  --red-400: oklch(0.55 0.20 20);
  --red-700: oklch(0.25 0.16 20);
}
```

The blue 400 and red 400 are perceptually similar in weight because they share the same L and C values. You can use them interchangeably in a UI component and the visual balance will be maintained. Try doing this with hex codes.

### Generating palettes programmatically

Because OKLCH properties map directly to human perception, you can generate color palettes mathematically:

```js
function generatePalette(hue, steps = 9) {
  return Array.from({ length: steps }, (_, i) => {
    const lightness = 0.95 - (i * 0.08);
    const chroma = 0.04 + (Math.sin((i / steps) * Math.PI) * 0.18);
    return `oklch(${lightness.toFixed(2)} ${chroma.toFixed(2)} ${hue})`;
  });
}
```

The chroma curve here peaks in the middle steps, where colors are most saturated, and tapers at the lightest and darkest ends, where high saturation looks unnatural. You can tune this for different aesthetics, but the point is that you're controlling perceptually meaningful properties, not guessing at hex values.

## Browser support is fine now

OKLCH and the rest of the CSS Color Level 4 specifications have had full support in all major browsers since 2023. The feature flag era is over. You can write OKLCH in production today without a build tool or a polyfill.

```css
/* This works in every modern browser */
.button {
  background-color: oklch(0.55 0.2 250);
  border: 1px solid oklch(0.45 0.22 250);
}

.button:hover {
  /* Lightness up by 0.05 — feels consistent regardless of hue */
  background-color: oklch(0.60 0.2 250);
}
```

The hover state here will look like a lighter version of the same color. In hex, you'd be guessing. In OKLCH, you're doing arithmetic on a value that maps directly to what you see.

The case for switching is simple: OKLCH is how colors actually work in human perception. Hex and HSL are how colors happen to be stored in computer memory. We've been working around the wrong abstraction for three decades. The right one has been available for two years. Use it.
