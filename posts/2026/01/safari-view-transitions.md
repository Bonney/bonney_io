---
title: "Safari finally ships View Transitions"
date: 2026-01-14
externalUrl: https://webkit.org/blog/16993/webkit-features-in-safari-19-2/
---

From the WebKit release notes for Safari 19.2:

> View Transitions are now enabled by default for cross-document navigations. This allows pages to define animated transitions between page loads using the CSS `@view-transition` rule and the `view-transition-name` property, without any JavaScript required.

> Sites using the View Transition API for same-document transitions since Safari 18 will find that cross-document transitions now work with the same set of properties and pseudo-elements, making it possible to build seamless animated navigations for multi-page apps.

Two years after Chrome shipped this, Safari crosses the finish line. That's the whole browser matrix covered.

I've been using View Transitions for same-document navigation on a couple of small projects and the API is genuinely pleasant — the defaults alone (a simple fade) already feel like an upgrade over the jarring cut between pages that the web has had forever. The cross-document version means multi-page apps, the ones built without a JavaScript router, get access to the same thing. No framework required.

The part I keep coming back to is how little code it takes. Opt in at the CSS level, name a few elements you want to animate between pages, and the browser handles interpolating between them. The mental model is simple enough that I've explained it to non-developers and they understood it immediately. That's rare for a browser API.

The remaining friction is progressive enhancement — you still want the page to be useful without transitions — but `@supports` handles that gracefully. There's no good reason to keep waiting on this one.
