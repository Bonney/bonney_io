---
title: "Dark mode is harder than it looks and most sites get it wrong"
date: 2026-01-26
---

# Dark mode is harder than it looks and most sites get it wrong

Adding dark mode sounds like a half-hour task. You add a media query, invert some colors, ship it. Then your designer sends you a screenshot of the dark mode version and asks why the shadows look like glowing rectangles, why the images look washed out, and why the brand color that looked great on white looks neon on dark gray. Now you have three days of work.

Dark mode is not "invert the colors." It is a completely different visual language that happens to use the same content.

---

## The colors you think will work, won't

The first thing that surprises people is that pure black and pure white are usually wrong choices for dark mode.

`#000000` as a background creates infinite contrast. Text on pure black looks harsh and causes eye strain in low-light environments, which is the primary use case for dark mode. Most dark mode designs use a dark gray — somewhere between `#121212` and `#1e1e1e` — as the base layer.

Similarly, `#ffffff` text on a dark background is too much contrast. Material Design recommends 87% opacity white (`rgba(255,255,255,0.87)`) for primary text. That sounds like a rounding error but it makes a visible difference in comfort over time.

```css
:root {
  --bg: #fff;
  --text: #111;
  --text-secondary: #555;
}

@media (prefers-color-scheme: dark) {
  :root {
    --bg: #1a1a1a;
    --text: rgba(255, 255, 255, 0.87);
    --text-secondary: rgba(255, 255, 255, 0.54);
  }
}
```

Notice that there are *two* text colors in both modes — one for primary content and one for secondary content. Without this distinction, dark mode interfaces feel flat and undifferentiated.

### Elevation is expressed with lightness, not shadows

In light mode, you express depth with shadows. A card sits above a surface, so it casts a shadow downward. This works because light comes from above and dark shadows are visible on a light background.

In dark mode, shadows disappear. You can't cast a dark shadow onto a dark background and expect anyone to see it. Instead, higher-elevation surfaces become *lighter*:

| Elevation | Background in dark mode |
| --- | --- |
| Base (0dp) | `#121212` |
| Card (1dp) | `#1e1e1e` |
| Dropdown (8dp) | `#2d2d2d` |
| Modal (24dp) | `#383838` |

This is the part almost every dark mode implementation gets wrong. You see it all the time — a card with a faint glow effect instead of a lighter background, or a modal that's the same color as the page it sits on.

## Images are a special problem

Your carefully chosen hero image was photographed against a white background. In dark mode, that white background is now a glaring rectangle on a dark page.

There's no perfect solution here. The options are:

- **Use images with transparent backgrounds** where possible (PNG or WebP with alpha)
- **Apply a slight dimming** to images in dark mode so they don't overwhelm the interface
- **Design with dark mode in mind** from the start, which means not relying on white-background images

The CSS for dimming is simple:

```css
@media (prefers-color-scheme: dark) {
  img {
    opacity: 0.9;
    filter: brightness(0.9);
  }
}
```

Subtle, but it reduces the jarring brightness difference between images and their surrounding content.

### Brand colors need dark mode variants

Your primary brand color — the one that looks great as a button on a white background — will probably look wrong in dark mode. Not because the color changed, but because the contrast relationship changed.

A medium blue that reads as a confident, trustworthy accent color on white can read as aggressively bright on dark gray. You need a slightly desaturated or lighter variant for dark backgrounds.

This means defining two sets of color tokens, not one:

```css
:root {
  --brand: hsl(220 70% 50%);
  --brand-subtle: hsl(220 70% 90%);
}

@media (prefers-color-scheme: dark) {
  :root {
    --brand: hsl(220 60% 65%);
    --brand-subtle: hsl(220 40% 25%);
  }
}
```

The hue stays the same. The saturation and lightness shift to work in the new context.

## Let the user override it

Respecting `prefers-color-scheme` is the minimum viable dark mode. It's a good start. But some users work in dark environments and prefer light mode for reading. Some users have their OS set to dark mode but want light mode for specific apps.

If your site has any significant amount of reading content, add a toggle. Store the preference somewhere that persists across visits. This is five minutes of JavaScript and users will thank you for it more than almost any other UX improvement.

The implementation is uninteresting but worth doing:

1. Read the saved preference from `localStorage`
2. Apply a `data-theme` attribute to `<html>`
3. Write your CSS variables to match both the `prefers-color-scheme` query and the `data-theme` attribute
4. When the user toggles, update `data-theme` and save to `localStorage`

Dark mode done badly is worse than no dark mode at all — it signals that you thought about the feature just enough to add it without actually using it.
