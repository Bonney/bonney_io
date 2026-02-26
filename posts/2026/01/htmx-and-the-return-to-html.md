---
title: "htmx and the quiet return to HTML-first thinking"
date: 2026-01-22
externalUrl: https://unplannedobsolescence.com/blog/hard-won-lessons-from-htmx/
---

Alex Petros, writing up lessons from a year of production htmx:

> The biggest adjustment isn't technical — it's conceptual. You have to stop thinking of HTML as a serialization format for your UI state and start thinking of it as your UI state. Once you make that shift, a lot of htmx's design decisions that seem strange or limiting become obviously correct. The server renders what the page looks like; the browser displays it. That's the whole model.

> Where teams run into trouble is when they try to use htmx like a lightweight React. They want component-level state, they want optimistic updates, they want the server to be a data API. htmx can do some of that, awkwardly. But it wasn't designed for it, and you'll spend the whole project fighting the grain of the tool.

I bounced off htmx hard the first time I tried it because I was doing exactly what he describes — treating it as a React with less JavaScript. It took a small project where that approach genuinely made no sense before I understood what the tool was actually for.

The shift isn't just htmx vs. React. It's a different theory of where application state should live. When the server is the source of truth for what the UI looks like — not just the data, but the rendered HTML — a certain class of bugs disappears entirely. You stop reconciling client state with server state because there's only one state. You stop writing loading spinners for data you could have just rendered on the server to begin with.

None of this is new. It's what web development looked like before 2012. The novelty is that the tooling has caught up to the point where choosing the simpler model doesn't mean sacrificing the user experience.
