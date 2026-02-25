---
title: "We all went too far with client-side rendering and now we're walking it back"
date: 2026-02-05
---

# We all went too far with client-side rendering and now we're walking it back

Around 2015, the conventional wisdom shifted: server-rendered HTML was old-fashioned, single-page applications were the future, and anyone still rendering HTML on the server was probably doing something wrong. A decade later, the pendulum has swung so hard in the other direction that the frameworks that pioneered client-side rendering are now competing on how much HTML they can move back to the server.

We were wrong. The question is how wrong, and what we learned.

---

## What client-side rendering got right

Before writing off the whole era, it's worth acknowledging what SPAs actually solved.

The desktop-app-like interaction model is real. A page that never fully reloads *does* feel faster for complex applications — not because JavaScript is fast, but because you can maintain application state across navigation and respond to user interactions without waiting for a full document load. Google Maps, Figma, Notion — these applications benefit genuinely from the SPA model.

The component model for organizing UI code is also real. Before React and its contemporaries, large JavaScript applications were a mess of jQuery event handlers and shared mutable DOM state. Components with local state and one-way data flow improved how we structured complex UI code, regardless of how that HTML gets to the browser.

```jsx
// This kind of component composition is genuinely better than what came before
function ArticleList({ articles }) {
  return (
    <ul>
      {articles.map(article => (
        <ArticleCard key={article.id} article={article} />
      ))}
    </ul>
  );
}
```

What went wrong is that we applied the SPA model to things that didn't need it. Blogs. Marketing sites. Documentation. E-commerce product pages. Content that users come to read, not to interact with.

### The actual costs

An SPA sends the user an empty HTML document and a large JavaScript bundle. The browser has to download the bundle, parse it, execute it, fetch the data, and render the HTML before the user sees anything meaningful. On a fast connection and a fast device this takes a few hundred milliseconds. On a slow connection or a low-end device, it takes several seconds.

Worse, the JavaScript you're shipping to do the rendering is the *same logic* you'd run on the server — it's just running in the wrong place. The user's device is executing work that your server could have done once and cached.

The industry spent a decade optimizing around this problem: code splitting, lazy loading, prefetching, streaming — all of which add complexity and restore, imperfectly, the performance characteristics that server rendering provides for free.

## What the return to SSR looks like

The current generation of frameworks doesn't reject the component model — they keep it and move the execution to the server. React Server Components, SvelteKit, Astro, Next.js App Router: the common thread is components that render on the server and send HTML to the client, with client-side JavaScript reserved for the parts of the interface that actually need interactivity.

This is roughly what PHP was doing in 2005, but the component model and the data fetching patterns are meaningfully better. It's not a regression — it's an evolution that borrowed the good parts of the SPA era and discarded the bad ones.

The mental model that seems to be winning:

1. **Render HTML on the server** by default. It's fast, cacheable, and works without JavaScript.
2. **Hydrate specific components** on the client when they need interactivity.
3. **Use client-side navigation** for in-app transitions where you control both the source and destination.
4. **Don't use client-side navigation** for navigating between sites or for content pages where a full load is fine.

### The things that don't change

Some hard-won knowledge from the SPA era transfers directly:

- Component composition is still the right way to structure UI code
- State management still needs to be explicit and traceable
- Client-server data contracts still need to be versioned and validated
- Accessibility still requires deliberate effort regardless of rendering strategy

The rendering model changes. The discipline required to build good interfaces doesn't.

## The honest summary

Server-side rendering is better than client-side rendering for most sites and most use cases. Client-side rendering is better for application-like experiences where maintaining state across interactions justifies the cost. We overcorrected toward client-side rendering because the tooling was exciting and the costs weren't immediately visible. We're now overcorrecting back, and the right answer is probably somewhere in the middle.

What's different this time is that the middle ground has actual tools. Astro's island architecture, partial hydration, server components — these are production-tested patterns for mixing rendering strategies intentionally rather than accidentally. We're not going back to 2005. We're applying 2005's insight with 2026's tooling, and the result is better than either.
