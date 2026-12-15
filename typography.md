---
layout: page
title: A Typographic Kitchen Sink
permalink: /typography.html
---

*(This content is AI-generated.)*

Every so often it's worth checking that the plumbing still works. This page has no point other than to run every tag in `typography.css` through its paces at once — headings, lists, tables, code, and all the little inline elements nobody thinks about until they're missing.

Let's start with a sentence that's doing too much: this is <strong>strong</strong>, this is <em>emphasis</em>, and this is <strong><em>both at once</em></strong>. Here's <u>an underline</u>, here's some <mark>highlighted text</mark>, and here's <small>a small aside</small> trailing off after it. Chemistry gets <sub>subscripts</sub> like H<sub>2</sub>O, and math gets <sup>superscripts</sup> like x<sup>2</sup>. Editing marks show up as <del>deleted text</del> and <ins>inserted text</ins> side by side. A citation might read <cite>The Elements of Typographic Style</cite>, and a variable in a sentence might read <var>n</var> items remaining. Hovering over <abbr title="Cascading Style Sheets">CSS</abbr> should surface a dotted underline and a tooltip.

## Heading Two Sets the Scene

Section headings use `IBM Plex Sans`, balanced line wrapping, and a slightly tightened letter-spacing. Body copy underneath just wants to be read.

### Heading Three Narrows the Focus

Some paragraphs are just paragraphs. This one exists to prove that line-height, margin resets, and paragraph flow behave the way the parent container expects — no surprise margins sneaking in from the browser defaults.

#### Heading Four Gets Practical

Here's a mixed list to check bullets, numbering, and nesting all at once.

- Unordered items get a disc
- Including this one
  - And a nested item, still a disc
- Order doesn't matter here

1. Ordered lists count normally
2. Second item
   1. Nested ordered items switch to lower-alpha
   2. Second nested item
      1. And a third level drops to lower-roman
      2. Just to see how deep this goes
3. Back out to the top level

##### Heading Five Holds Its Own

> Blockquotes get a left border and a touch of reduced opacity, so a quoted paragraph reads as clearly separate from the surrounding text without shouting about it.

###### Heading Six Is the Quiet One

By the time you're at `h6`, the size has flattened out and the weight is inherited rather than forced — useful for labels more than section titles.

Code shows up two ways. Inline, like `const rhythm = "gap, not margin"`, sits on a tinted background sized to the surrounding text. A full block looks like this:

```js
function setSpacing(el, value) {
  el.style.gap = value;
  return el;
}
```

Tables get borders, a tinted header row, and a caption pinned to the top:

<table>
<caption>Elements covered on this page</caption>
<thead>
<tr><th>Category</th><th>Tags</th><th>Notes</th></tr>
</thead>
<tbody>
<tr><td>Headings</td><td>h1–h6</td><td>h1 comes from the layout, not this page</td></tr>
<tr><td>Inline</td><td>strong, em, u, mark, small</td><td>All stacked in the opening paragraph</td></tr>
<tr><td>Code</td><td>code, pre</td><td>Inline and block, both JetBrains Mono</td></tr>
<tr><td>Structure</td><td>ul, ol, blockquote</td><td>Three levels of nested ordered lists</td></tr>
</tbody>
</table>

And finally, an image with a caption, to check that figures center themselves and figcaption drops to the secondary text color underneath:

<figure markdown="1">
![Otter avatar](/src/images/avatar-200x200.png)

<figcaption>The avatar, doing figure/figcaption duty.</figcaption>
</figure>

There is also support for inline *Magic: the Gathering* mana symbols, so I can put {W}{U}{B}{R}{G} inline with other text when referring to Magic.

I can even do native Scryfall links, using the square-bracket `[[]]` syntax that feels familiar from Discord and Reddit, allowing me to link to cards like [[Bonny Pall, Clearcutter]] just by typing `[​[Bonny Pall, Clearcutter]​]` in my Markdown file.

That's the whole sink. If everything above looks right, `typography.css` is behaving.
