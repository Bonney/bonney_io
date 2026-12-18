# System UI

The part of the design system for controls: buttons, fields, pickers, lists, menus,
dialogs and messages. The page is at bonney.cc/system-ui/. It's `noindex`, and only
`/design.html` links to it.

| File | What it is |
| --- | --- |
| `/src/styles/system-ui.css` | The controls. Change them here |
| `/src/web-components/system-ui.js` | Steppers, sliders, tabs, menus, `icon()` and `toast()` |
| `/src/images/icons.svg` | The icons |
| `index.html` | The rules, showcase and demos |
| `page.css` | Layout for this page only |
| `demos.js` | The color picker at the top, and the demos |
| `/_includes/specimen.html` | Shows an example, then its markup |

## Rules

- Plain elements are styled inside `:where()`, which has no specificity, so any class
  can override them. Keep new element styles inside it.
- The CSS can only depend on `colors.css`, because standalone tools load it without
  `base.css`.
- Don't style a control in `page.css`. If an example looks wrong, fix `system-ui.css`.
- Each example in the showcase is inside `{% capture code %}` and is written once. The
  include shows it and prints its markup. Start its markup at the left margin.
- `demos.js` has front matter so Jekyll can add the build time to its import. Don't write
  `{{` or `{%` anywhere else in it.
- The color picker uses the real theme files from `acadia/`, `wotter/` and `pips/`, so
  there are no copies of their colors here.
- When you add, change or remove a control, update its rules and example on this page. If
  it's a new kind of control, add it to "Which control to use" too.

## Checking changes

At 375px and 1280px, in light and dark mode, with each of the four color themes:

- Open a menu, a popover and both dialogs, and show a toast.
- Use each demo, including Undo.
- Go through a demo with only the keyboard.

Also check it in Safari. Date, time and color inputs look different in each browser.

Then check the other pages that use the same files: `/design.html`, `/pips/`,
`/pips/app/`, `/pips/theme/`, `/spindown/`, `/commander/`, `/mockups/`, `/draft-assistant/` and the
post editor. The editor
has its own copies, made when it's deployed. See `/editor-worker/CLAUDE.md`.
