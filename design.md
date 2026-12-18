---
layout: page
title: Design system
description: "How bonney.cc is styled: colors, type, layout and components."
permalink: /design.html
noindex: true
---
<link rel="stylesheet" href="/src/styles/app-page.css?v={{ site.time | date: '%s' }}">
<link rel="stylesheet" href="/src/styles/system-ui.css?v={{ site.time | date: '%s' }}">
<style>
.page code { overflow-wrap: anywhere; }
.page pre code { overflow-wrap: normal; }
.swatches { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
.swatches div { font: 13px/1.4 var(--mono); }
.swatches div::before { content: ""; display: block; height: 48px; margin-bottom: 6px; border-radius: 8px; border: 1px solid var(--line); background: var(--c); }
.specimen { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.specimen-block { margin-inline: calc(-1 * var(--inset)); }
.specimen-block.app-head { padding-block: 20px; }
.specimen-block.app-head img { margin-inline: 0; }
</style>

How bonney.cc is styled, and how to add to it. Buttons, fields, lists and other controls are on their own page, [System UI](/system-ui/). If something isn't covered here, copy what the [home page](/) or [Pips](/pips/) does. The examples use the site's own CSS.

## Basics

- One accent color per page. No gradients or drop shadows behind content.
- Boxes are `.card`: a light tint with no border. Don't put a card inside a card.
- On wide screens, headings and loose text line up with the text inside full-width cards.
- Text elements have no margins. Space them with `gap` on the parent.
- Light mode is nearly white. Dark mode uses a strong color, not black.
- Every page gets the site header and footer, including app pages.

## Where things live

| File | What's in it |
| --- | --- |
| `src/styles/colors.css` | Color variables for light and dark mode |
| `src/styles/base.css` | Fonts, links, focus rings, `.wrap`, `--gutter`, `--inset` |
| `src/styles/typography.css` | Default styles for HTML elements. [Test page](/typography.html) |
| `src/styles/sections.css` | Header, footer, cards, pills, badges, and the home, archive and post pages |
| `src/styles/app-page.css` | Components for app pages. Only those pages load it |
| `src/styles/system-ui.css` | Buttons, fields, pickers, lists, menus and dialogs. Only pages with controls load it. [Showcase](/system-ui/) |
| `src/web-components/system-ui.js` | The script for steppers, sliders, tabs, menus and toasts |
| `src/images/icons.svg` | Line icons |
| `<app>/<app>.css` | An app's colors, plus anything only that page uses |

Check the CSS for exact color values. They aren't listed here because they'd get out of date.

## Color

Use these variables instead of hex values, or the color won't change in dark mode or on app pages.

<div class="swatches">
<div style="--c: var(--background)">--background</div>
<div style="--c: var(--surface)">--surface</div>
<div style="--c: var(--surface-hover)">--surface-hover</div>
<div style="--c: var(--surface-solid)">--surface-solid</div>
<div style="--c: var(--pill-bg)">--pill-bg</div>
<div style="--c: var(--code-bg)">--code-bg</div>
<div style="--c: var(--primary-text)">--primary-text</div>
<div style="--c: var(--subtitle-text)">--subtitle-text</div>
<div style="--c: var(--secondary-text)">--secondary-text</div>
<div style="--c: var(--tertiary-text)">--tertiary-text</div>
<div style="--c: var(--accent)">--accent</div>
<div style="--c: var(--accent-soft)">--accent-soft</div>
<div style="--c: var(--line)">--line</div>
<div style="--c: var(--line-strong)">--line-strong</div>
<div style="--c: var(--ruby)">--ruby</div>
<div style="--c: var(--emerald)">--emerald</div>
<div style="--c: var(--field)">--field</div>
<div style="--c: var(--seg-on)">--seg-on</div>
<div style="--c: var(--on-accent)">--on-accent</div>
<div style="--c: var(--danger)">--danger</div>
</div>

| Variable | Used for |
| --- | --- |
| `--background` | Page background |
| `--surface`, `--surface-hover` | Cards, and cards on hover |
| `--surface-solid` | Tooltips and anything else that sits on top of content, since `--surface` is see-through |
| `--pill-bg` | Pills, segmented controls, icon backgrounds |
| `--primary-text` | Headings and body text |
| `--subtitle-text` | Intro paragraphs, excerpts, text in cards |
| `--secondary-text` | Section titles, dates, captions, hints |
| `--tertiary-text` | Placeholders and decoration. Too light for real text |
| `--accent`, `--accent-soft` | Links and main buttons; badges and selected text |
| `--line`, `--line-strong` | Dividers; chart axes and blockquote bars |
| `--ruby`, `--emerald` | Errors and warnings; success |
| `--field`, `--seg-on` | Background of fields; the selected part of a segmented control |
| `--on-accent` | Text on a strong button. Follows `--background` |
| `--danger` | Errors and destructive actions in controls. Follows `--ruby` |

### App themes

App pages override the variables on `:root`, which also recolors the header and footer. Pick colors from the app's icon. Light mode only needs a few of them. The default `--secondary-text` is too light on a tinted background, so darken it. Dark mode needs the full list:

```css
@media (prefers-color-scheme: light) {
    :root:has([data-app="example"]) {
        --background: …;
        --secondary-text: …;
        --accent: …;
        --accent-soft: …;
        --code-bg: …;
    }
}

@media (prefers-color-scheme: dark) {
    :root:has([data-app="example"]) {
        --background: …;
        --surface: …;
        --surface-hover: …;
        --surface-solid: …;
        --primary-text: …;
        --subtitle-text: …;
        --secondary-text: …;
        --tertiary-text: …;
        --accent: …;
        --accent-soft: …;
        --code-bg: …;
        --pill-bg: …;
    }
}
```

- Text and accent colors need at least 4.5:1 contrast on the background and on cards.
- If red warnings are hard to read on the dark background, change `--ruby` too. Pips does this.
- Set `theme_light` and `theme_dark` in the front matter to the two background colors. They set the browser's toolbar color.

## Type

Headings use DM Sans. Everything else uses the system font, with system monospace for code. Sizes in pixels:

| Size | Used for | Class |
| --- | --- | --- |
| 52 | Page title (38 or 40 on a phone) | `h1` in `.intro`, `.app-head`, `.page` |
| 32 | Section title | `.section-title` |
| 20 to 26 | Card titles | `h2` or `h3` in a card |
| 22 | Subtitle under an app's name | `.subtitle` |
| 19 | Intro paragraph | `.lead` |
| 18 | Body text | |
| 16 | Text in cards | |
| 14 to 15 | Captions, dates, header and footer links | `.meta`, `.caption` |

Use Title Case for headings and titles, as in "Using a Title Case Like This". Capitalize
every word except articles (a, an, the), short conjunctions (and, but, or, nor) and
prepositions of three letters or fewer (to, of, in, on, at, by, for), unless it's the
first or last word. Don't use all caps, monospace labels, or a small label above a heading.

## Layout

| Name | Size | Used for |
| --- | --- | --- |
| `.wrap` | 730px plus gutters | Main column. `base.html` adds it |
| `.wide` | Up to 1120px | Screenshots and tools, not paragraphs |
| `--gutter` | 16px, or the safe area if larger | Space beside the cards |
| `--inset` | 30px, 4px on a phone | Side padding for text outside cards |

Leave 16px between cards and 64px between sections. Corner radius is 12px for cards, lists, menus and dialogs, and 8px for fields and code. Grids become one column at 640px.

## Components

### Links, pills and badges

<div class="specimen">
<a href="#links-pills-and-badges">Link</a>
<a class="pill strong" href="#links-pills-and-badges">Main action</a>
<a class="pill" href="#links-pills-and-badges">Other action &rarr;</a>
<span class="badge">In beta</span>
<span class="badge quiet">In progress</span>
</div>

Pills are links or buttons. Badges are only labels. Use `.pill.strong` for the main button on a page, and only once. Add an arrow to standalone links that go to another page.

### Card

<div class="projects specimen-block">
<a class="card project" href="#card">
<img src="/src/images/Pips-iOS.png" width="48" height="48" alt="">
<div><h3>Project <span class="badge">Free</span></h3><p>Short description.</p><span class="more">Visit the website &rarr;</span></div>
</a>
<div class="card"><p>A plain card. Cards only have a hover color if the whole card is a link.</p></div>
</div>

### Section

```html
<section class="section" id="apps">
    <h2 class="section-title">Apps</h2>
    <p class="section-intro">Optional intro.</p>
    <!-- cards -->
</section>
```

`.sub-head` labels a group of cards. `.section-foot` holds a link below them.

## System UI

<div class="specimen">
<button type="button" class="strong">Save</button>
<button type="button">Duplicate</button>
<div class="seg" role="radiogroup" aria-label="Example"><label><input type="radio" name="example" checked><span>Day</span></label><label><input type="radio" name="example"><span>Week</span></label></div>
<label class="choice"><input type="checkbox" role="switch" checked> Reminders</label>
</div>

[System UI](/system-ui/) has the default style for every control: buttons, text fields, pickers, checkboxes, switches, steppers, sliders, lists, tables, tabs, menus, dialogs and messages. It has rules, working examples with their markup, and five small demos.

- Use it for anything interactive on a new page or tool. Link `system-ui.css` after `base.css`, or after `colors.css` in a standalone tool.
- Plain HTML elements already have the right style. Classes are for variations.
- It uses the color variables, so an app's theme changes the controls too.

## App page components

These are in `app-page.css`.

### App header

<div class="app-head specimen-block">
<img src="/src/images/Pips-iOS.png" width="64" height="64" alt="">
<p style="font: 700 40px/1.06 var(--display); letter-spacing: -0.03em">App name</p>
<p class="subtitle">Short tagline</p>
<p class="lead">What the app does.</p>
<p class="app-status"><span class="badge">Coming soon</span> Requires iOS 27 or later.</p>
<nav class="app-nav" aria-label="Example"><a href="#app-header">Features</a><a href="#app-header">Privacy</a><a href="#app-header">Support</a></nav>
</div>

The app's name is the `h1`. `.app-nav` links to sections on the page.

### Screenshots

Use screenshots that already have a device frame. `.stage` shows three side by side and crops the bottoms. Phones only show the `.lead-shot` one, and hide the caption.

```html
<div class="stage wide">
    <img src="images/one.webp" width="750" height="1048" alt="…">
    <img class="lead-shot" src="images/two.webp" width="750" height="1048" alt="…">
    <img src="images/three.webp" width="750" height="1048" alt="…">
</div>
<p class="caption">…</p>
```

To change how much is cropped, set `--crop` on the stage to an aspect ratio.

### Feature

<div class="card feature specimen-block">
<ul class="points">
<li><b>Feature name.</b> What it does.</li>
<li><b>Another feature.</b> Three to five fit well beside one screenshot.</li>
</ul>
<img src="/wotter/images/today.webp" width="750" height="1048" loading="lazy" alt="A screenshot of Wotter's Today screen">
</div>

Put the text before the screenshot. Extra text can go after the list in a `<p class="note">`.

### Feature grid

<div class="feature-grid specimen-block">
<div class="card"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/></svg><h3>Feature name</h3><p>A sentence or two about it.</p></div>
<div class="card"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h9"/></svg><h3>Icons</h3><p>24 × 24 line icons. The CSS sets their color.</p></div>
</div>

### Spec and questions

<dl class="card spec specimen-block">
<div><dt>Label</dt><dd>Use this for short facts.</dd></div>
<div><dt>Markup</dt><dd>A <code>dl</code> with a <code>div</code> around each <code>dt</code> and <code>dd</code>.</dd></div>
</dl>

<div class="card qa specimen-block">
<div><h3>What is this for?</h3><p>FAQs and other questions with longer answers.</p></div>
<div><h3>Should the answers collapse?</h3><p>No, keep them open so people can search the page.</p></div>
</div>

### Flow

<div class="card flow specimen-block" role="img" aria-label="Example: the app talks to the service directly">
<div class="flow-node"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 5h3"/></svg><b>Your iPhone</b><span>Data stored here</span></div>
<div class="flow-link"><b>Sends and reads data</b><i></i><span>No server in between</span></div>
<div class="flow-node"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/></svg><b>Another service</b><span>Data stored here</span></div>
</div>

Shows where an app's data goes. Add `role="img"` and an `aria-label` that describes the diagram.

## Adding an app page

1. Create `<app>/index.html` with `layout: base`, a title, a description, `theme_light` and `theme_dark`.
2. Link `app-page.css`, then `<app>.css`, both with `?v={% raw %}{{ site.time | date: '%s' }}{% endraw %}` so browsers load the new version after a deploy.
3. Wrap the content in `<div data-app="<app>">`. `base.html` adds the header and footer.
4. Add the sections in this order, skipping any you don't need: header, screenshots, features, feature grid, privacy, missing features, FAQ, privacy policy, `.app-legal`.
5. Set the colors in `<app>.css`.
6. For a support page, use `<article class="page prose" data-app="<app>">`, so it gets the same colors.
7. Add a card for it to the home page.

## Making changes

- Check whether an existing class works before adding one.
- If only one page uses a style, put it in that page's CSS. If a second page needs it, move it to `app-page.css` or `sections.css` and add an example here. Controls go in `system-ui.css`, with an example on [its page](/system-ui/).
- Update this page when you add, change or remove a shared class.
- Check the home page, Pips, an app page and this page at 375px and 1280px, in light and dark mode.
- Don't rename `#privacy-policy` or `support.html` on app pages. Other sites may link to them.

### Exceptions

- Pips has its own versions of `.wide` and `.app-head`, called `.pips` and `.pips-head`. Its colors are in `pips/theme.css` instead of being set with `data-app`, and `pips/tint.js` tints them to match the deck's mana colors.
- The touch version of Pips, at `/pips/app/`, uses the same colors, type and controls, but is laid out like an iOS app.
- Spindown, Commander and the editor use the controls from [System UI](/system-ui/), but have their own layouts. Spindown and Commander also have their own colors.
