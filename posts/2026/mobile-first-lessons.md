---
title: "Mobile-first development: what it actually means vs. what we do"
date: 2026-02-15
---

# Mobile-first development: what it actually means vs. what we do

The term "mobile-first" has been in the web development lexicon for fifteen years. Everyone says they do it. Very few people do what Ethan Marcotte and Luke Wroblewski actually meant when they coined the concept. Most of the time, "mobile-first" means "we have a media query at 768px."

This is not mobile-first development. This is desktop development with a responsive breakpoint.

---

## What mobile-first actually means

The original idea was to start the design and development process with the smallest, most constrained version of the experience and add complexity for larger screens. This has implications for how you write CSS, how you prioritize features, and how you think about performance.

In CSS terms, mobile-first means your default styles target small screens, and `min-width` media queries add styling for larger screens:

```css
/* Default: small screens */
.grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1rem;
}

/* Larger screens get more columns */
@media (min-width: 640px) {
  .grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 1024px) {
  .grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
```

Versus desktop-first with `max-width` queries:

```css
/* Default: large screens */
.grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
}

/* Override for smaller screens — undoing defaults */
@media (max-width: 1024px) {
  .grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 640px) {
  .grid {
    grid-template-columns: 1fr;
  }
}
```

The second approach requires more overrides. You're writing default styles and then undoing them. The amount of CSS grows. More importantly, you're thinking in the wrong direction.

### The feature prioritization problem

The deeper version of mobile-first is about deciding what matters enough to be on the small screen. A desktop screen has room for secondary navigation, related content panels, promotional banners, sidebar widgets, and still-comfortable reading. A phone screen has room for the thing the user came to do.

If you design desktop-first, the mobile view becomes an exercise in removing things. If you design mobile-first, the mobile view is intentional — you've decided those features are worth the space. The desktop view then adds secondary features around the primary content.

This is not a CSS question. It's a product design question. What does the user need? If you can answer that for the small-screen case, the desktop case is usually easier to answer.

## The things that make phone performance terrible

True mobile-first development includes performance for mobile networks and devices, not just responsive layout. The two are consistently conflated and separately neglected.

**Large images served at desktop resolution.** A phone doesn't need a 2400px wide image. The `srcset` attribute exists for this reason:

```html
<img
  src="photo-800.jpg"
  srcset="photo-400.jpg 400w, photo-800.jpg 800w, photo-1600.jpg 1600w"
  sizes="(max-width: 600px) 100vw, 50vw"
  alt="..."
  width="800"
  height="600"
/>
```

The browser picks the right source for the current screen. A phone on a slow connection gets a smaller file. A retina display on a fast connection gets the larger one. This is automatic once you set it up.

**Tap targets that are too small.** The W3C recommends a minimum tap target of 44×44 pixels. Buttons and links smaller than this cause missed taps, which causes frustration, which causes people to leave. Check your interactive elements at actual phone size, not in the browser's device emulation mode.

**Hover states that don't work on touch.** CSS `:hover` states don't translate meaningfully to touchscreen interaction. An interactive element that only reveals its interactivity on hover — a button that changes color, a card that shows a "View" overlay — is invisible on touch devices. The interactive state needs to be visible without hover.

### Testing on actual devices

Device emulation in browser devtools is useful. It is not a substitute for testing on an actual phone with an actual thumb.

The things you don't notice in emulation:

- Tap accuracy with a finger versus a cursor
- How the site behaves when the keyboard appears and the viewport shrinks
- The real impact of suboptimal scrolling performance
- Font sizes that look fine on a 27-inch monitor and require a magnifying glass on a phone

If you have an Android device in a drawer, use it. If you don't, most cloud testing services let you run real-device tests for free at low volume. Test on a device from three years ago, not a current flagship — that's closer to what most of your users are carrying.

## The honest question to ask

Before adding a feature, before designing a layout, before writing a line of CSS: does this work on a phone?

Not "can we make it work on a phone" — that's the desktop-first question. "Does this work on a phone" means: is it legible, is it tappable, is it fast enough, is it complete?

If the answer to any of those is no, fix it before scaling up to larger screens. That's mobile-first development. It takes more upfront thought and less cleanup later.
