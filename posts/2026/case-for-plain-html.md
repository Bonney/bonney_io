---
title: "In defense of writing plain HTML in 2026"
date: 2026-02-13
---

# In defense of writing plain HTML in 2026

My personal site is HTML, CSS, and a small amount of JavaScript. Not a framework. Not a build tool beyond a static site generator that handles templating and markdown. No virtual DOM, no hydration, no client-side routing. It loads fast, it works without JavaScript, it will still work in ten years without me doing anything, and it took me a weekend to build.

This is apparently a controversial position.

---

## What HTML is good at

HTML was designed to represent structured documents for display in a browser. It's very good at this. A well-structured HTML document with no CSS applied looks reasonable in every browser, on every device, at every viewport size. It's readable by screen readers, indexable by search engines, parseable by feed readers, and archivable by the Wayback Machine. This is not a bug — it's the core feature.

A blog is a structured document. A portfolio is a structured document. Documentation is a structured document. A marketing site is a structured document. These things are HTML's native environment. Using a JavaScript framework to render a structured document is like using a spreadsheet to write a letter — it technically works, but you're solving a problem that doesn't exist with a tool that wasn't made for it.

### What you get for free

When you write HTML that the server sends directly to the browser:

- **First contentful paint** happens as soon as the first bytes arrive. The browser renders HTML as it streams.
- **No JavaScript is required** to display the content. The page works on a phone with JavaScript disabled for battery reasons, in a text browser, in a screen reader's reading mode.
- **Caching works properly.** A static HTML file can be cached at the CDN edge and served in milliseconds to every visitor.
- **No framework updates** to deal with. The page you write in 2026 will still render correctly in 2036 because HTML doesn't have breaking changes.

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>My Blog Post</title>
  <link rel="stylesheet" href="/styles.css" />
</head>
<body>
  <article>
    <h1>My Blog Post</h1>
    <p>Here is my content.</p>
  </article>
</body>
</html>
```

This is a complete, functional webpage. It doesn't need anything added to it. The only reason to add something is if you have a specific need that this doesn't meet.

## The objections

**"But what about interactivity?"** Most content sites don't need interactivity beyond hyperlinks and form submission, which are built into HTML. If you need a search box, `<form action="/search">` works fine for most cases. If you need something genuinely interactive — a calendar, a drag-and-drop interface, an autocomplete — add the JavaScript for that specific component. You don't need to convert the entire site to a SPA to add a search box.

**"But what about reusable components?"** Static site generators solve this with templating and includes. Partials, layouts, and data files give you componentization at build time, with zero runtime cost. The output is just HTML.

**"But what about my team's productivity?"** The familiarity argument is real, but it cuts both ways. Every developer knows HTML. Not every developer knows React, or Svelte, or whatever framework the previous team chose. A codebase that requires specialized knowledge to make basic edits is a liability, not a feature.

### The framework where it makes sense

None of this argues against using frameworks for things that genuinely benefit from them. Interactive applications — where users create, edit, and collaborate on content in real time — have requirements that HTML alone doesn't serve well. State that spans multiple views, optimistic updates, real-time data — these are legitimately hard problems and frameworks exist to help with them.

The mistake is treating "we're building for the web" as synonymous with "we need a JavaScript application framework." They're not the same thing.

| Site type | Plain HTML appropriate? |
| --- | --- |
| Personal blog | Yes |
| Documentation site | Yes |
| Company marketing site | Yes |
| E-commerce catalog | Probably yes |
| E-commerce checkout | Debatable |
| Project management app | No |
| Real-time collaboration tool | No |

## The maintenance reality

The site I wrote three years ago is still running without any dependency updates. The `node_modules` folder for my static site generator doesn't need regular security patches because it's a build tool — it never runs in production. The only thing that runs in production is HTML and CSS.

The same cannot be said for any framework-dependent site I've maintained. Frameworks have major versions, breaking changes, and security advisories. Staying current requires active effort. Sometimes that effort is negligible; sometimes it's a full week of migration work.

Plain HTML doesn't have this problem. It accretes improvements — new elements, new attributes, new CSS capabilities — without removing the old ones. The web's backwards compatibility guarantee is one of the most remarkable engineering commitments in the history of software, and it only benefits you if you're writing HTML that depends on it.

Write the simplest thing that meets your requirements. For most websites, that's HTML.
