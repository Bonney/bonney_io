---
title: "The real cost of a JavaScript framework is the JavaScript"
date: 2026-02-10
---

# The real cost of a JavaScript framework is the JavaScript

The conversation about JavaScript framework costs usually focuses on bundle size. React is 45KB gzipped. Vue is 34KB. Svelte compiles away to nothing. These numbers are true and they matter, but they're not the expensive part.

The expensive part is the JavaScript you write using the framework. The framework runtime is a fixed cost. Your application code grows without bound.

---

## What "bundle size" actually measures

When someone says a framework is "45KB gzipped," they mean the framework itself. The empty shell before you've added a single component, a single route, or a single line of application logic.

Real applications ship framework code plus:

- Component definitions for every UI element
- Routing logic
- State management
- Data fetching and caching
- Utility functions and shared logic
- Third-party libraries for dates, charts, forms, animations, and whatever else
- The actual business logic of the application

The total is routinely many times larger than the framework runtime alone. A "lightweight" framework under a heavy application is not a lightweight application.

```
framework runtime:     45KB gzipped
routing library:       12KB gzipped
state management:      8KB gzipped
component library:     60KB gzipped
utility libraries:     25KB gzipped
application code:      150KB gzipped
─────────────────────────────────────
total:                 300KB gzipped
```

That `300KB` is the number that matters for your users. The framework's 45KB is a relatively minor contribution.

### The parsing cost is worse than the transfer cost

Gzip compression reduces what's sent over the wire, but the browser has to decompress it on the other end and then parse it. JavaScript parsing is expensive, and it scales with the amount of code, not the compressed size.

On a modern flagship phone this takes milliseconds. On a mid-range Android device — which is what most of the world's internet users are carrying — it can take seconds. This is not a hypothetical concern. Web performance statistics broken down by device class are consistently dire for low-end hardware.

The byte budget question isn't "what's small enough to transfer?" It's "what's small enough to transfer, decompress, parse, and execute in a time budget that doesn't make your users hate you?"

## The framework isn't the bottleneck; your code is

Given that application code dominates the total bundle, framework choice is less important than people think for bundle size. What matters more:

- **Are you loading code that the current page doesn't need?** Code splitting matters more than framework runtime size.
- **Are you importing entire libraries to use one function?** Tree shaking helps but requires libraries to support it and developers to verify it's working.
- **Are you loading third-party scripts that you didn't notice?** Analytics, chat widgets, A/B testing tools, and tag managers often add more JavaScript than your application framework.

```js
// This imports the entire lodash library (~71KB gzipped)
import _ from 'lodash';
const result = _.groupBy(items, 'category');

// This imports one function (~800 bytes)
import groupBy from 'lodash/groupBy';
const result = groupBy(items, 'category');
```

The second version is not hard to write. Most codebases don't bother.

### When frameworks are worth the cost

None of this is an argument that frameworks are bad. For complex, interactive applications — dashboards, editors, collaborative tools — the developer productivity and architectural benefits of a framework are worth significant JavaScript costs. State management, component reusability, and the ecosystem of tooling around major frameworks have real value.

The problem is applying that cost to things that don't justify it:

| Use case | Framework appropriate? |
| --- | --- |
| Marketing site | No |
| Blog | No |
| Documentation | No |
| E-commerce product page | Probably no |
| Shopping cart and checkout | Maybe |
| Account dashboard | Probably yes |
| Real-time collaborative tool | Yes |

The decision to use a framework should follow from the requirements of the application, not from whatever the team used on their last project.

## The developer experience trap

The argument for using a heavy framework on a simple site is usually developer experience. The team knows React. The component model is familiar. The tooling is excellent.

These are real benefits. They're not free benefits.

The cost of developer convenience is paid by users in bandwidth and parsing time, disproportionately by users on slower connections and less powerful devices. This is an ethical consideration, not just a technical one. The choice to prioritize the experience of building over the experience of using reflects a judgment about whose time matters more.

For a blog or a marketing site, the right developer experience optimization is a static site generator and zero client-side JavaScript — not a full SPA framework with client-side routing. The users are faster, the site is simpler, and the developer learns to distinguish between tools that are appropriate for the job and tools that are comfortable from habit.

That distinction is worth developing.
