---
title: "Ten years of static site generators: a retrospective"
date: 2026-02-17
---

# Ten years of static site generators: a retrospective

I have built personal sites with Jekyll, Hugo, Gatsby, Next.js, Astro, and now Eleventy. Each one taught me something. Most of the lessons were about what I didn't need.

Static site generators occupy a strange position in the ecosystem — powerful enough for serious content sites, simple enough that a weekend project doesn't require architecture. They've also been one of the more volatile categories of tools, with the dominant approach changing roughly every three years.

---

## The Jekyll era (and why it ended)

Jekyll was the first static site generator that felt like a complete tool rather than a collection of scripts. You wrote Markdown, you got HTML, you could deploy to GitHub Pages with no server to manage. For its moment — circa 2012 — it was transformative.

Jekyll's problems accumulated slowly:

- Ruby dependency management was a recurring source of pain for developers not primarily working in Ruby
- Build times grew linearly with site size, and a large site could take minutes to build
- The plugin ecosystem was limited and the plugin API was awkward
- Liquid templating is fine but not particularly expressive

By the time the JavaScript ecosystem caught up, Jekyll's advantages were mostly gone. Easier tooling, faster builds, and better JavaScript integration drove most people to Hugo or one of the JavaScript-based alternatives.

### Hugo was right about one thing

Hugo made a strong architectural bet: compile-time performance matters, and the way to get it is to not use a scripting language for build-critical paths. Hugo is written in Go and builds large sites in milliseconds. The tradeoff is a custom template language that is powerful but dense, and an extension model that discourages heavy customization.

The core insight — that a static site generator should be *fast*, not just *eventually correct* — was right. Build feedback loops matter. When you're writing content and iterating on design, waiting 10 seconds for every change to be visible is friction that affects how you work.

Hugo also demonstrated that you could have strong opinions about project structure and build something that a lot of people found useful anyway. Not every tool needs to be endlessly configurable.

## The Gatsby mistake

Gatsby was React applied to static sites, which sounds good and turned out to be complicated.

The pitch was compelling: use React components for everything, pull data from any source through GraphQL, deploy as static HTML with client-side hydration. The output would be fast and the developer experience would use familiar tools.

The problems:

- GraphQL for content querying is significant overhead for most static sites, where the data is just files in a directory
- Build times were slow because the build process ran through Node.js and had no meaningful caching
- Hydrating a React application on a content site added JavaScript weight with no user benefit
- The plugin ecosystem was where all the complexity lived, and it broke constantly between major versions

The community learned a lesson that took a while to articulate: the development model of a static site generator and the runtime model of a JavaScript application are different, and confusing them produces tools that are bad at both.

### Astro got the architecture right

Astro's "islands architecture" — server rendering everything by default, hydrating specific components only when they require interactivity — is probably the cleanest solution to the static-site-with-some-interactivity problem that anyone has produced.

The key insight: most of a content site is static. The header, the article text, the footer — none of this needs JavaScript. The comment form, the search box, the cookie banner — these might need JavaScript. Astro lets you express this explicitly:

```astro
---
// This component runs at build time only
import Header from './Header.astro';
import ArticleContent from './ArticleContent.astro';

// This component hydrates on the client
import SearchBox from './SearchBox.jsx';
---

<Header />
<ArticleContent content={content} />
<SearchBox client:load />
```

The `client:load` directive is doing a lot of work there. It says: ship the JavaScript for this component and hydrate it when it loads. Without it, the component renders to static HTML and ships no JavaScript.

## What Eleventy understood from the beginning

Eleventy entered the scene with a different philosophy: do less, but do it well. Support many template languages. Have no strong opinions about data structure. Add JavaScript APIs for things that templating can't do. Get out of the way.

This sounds unambitious. In practice it's liberating. A site that grows from a personal blog to a professional publication doesn't hit Eleventy's limitations because Eleventy mostly doesn't have them. You can use whatever templating language you prefer, process data however you need to, and integrate external tools without fighting the framework.

```js
// .eleventy.js — straightforward, explicit, readable
module.exports = function(eleventyConfig) {
  eleventyConfig.addPassthroughCopy('src/fonts');
  eleventyConfig.addPassthroughCopy('src/images');
  eleventyConfig.addFilter('readableDate', dateObj => {
    return dateObj.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  });
  return {
    dir: { input: '.', output: '_site' }
  };
};
```

Configuration that does exactly what it says and nothing more.

## What I'd tell myself in 2016

Pick the boring tool. The exciting new tool will be exciting for a year and then become a maintenance burden. The boring tool that does the job without drama will still be doing the job in five years.

Static site generators are infrastructure. Infrastructure should be stable, fast, and understandable. Those qualities matter more than any feature list.

The site that matters is the one your readers see. Everything else is incidental.
