# The Commander Code

Puts the weekly Commander sign-up QR code in a card frame, then downloads, copies,
shares or prints the result. It's at bonney.cc/commander/. The page is `noindex`
and nothing on the site links to it. Leave it that way unless asked.

| File | What it is |
| --- | --- |
| `index.html` | The whole tool: CSS, markup and JavaScript in one file |
| `frame.webp` | The card frame, 2010 × 2814, with a transparent window for the art |
| `vendor/qrcode.js` | Draws QR codes |
| `vendor/jsQR.min.js` | Reads the QR code in an image |

Jekyll copies this folder as is. There's no front matter, so Liquid doesn't work
here. The page is always dark and doesn't use the site's layout or `/design.md`.

Buttons, tabs, fields, the zoom slider, messages and icons come from
`/src/styles/system-ui.css`, `/src/web-components/system-ui.js` and
`/src/images/icons.svg`. `:root` in `index.html` sets the shared color variables to this
page's own colors. After setting the zoom slider from the script, call `refresh()`.

## Rules

- If you replace `frame.webp`, update `W`, `H` and `ART` (the window's position
  and size) in the script, the canvas's `width` and `height`, and the
  `aspect-ratio` in the CSS.
- Don't edit the files in `vendor/`. Replace them with a newer release instead.
- Everything happens in the browser. Images and links are never uploaded.
- The last link is saved in localStorage under `commander-code-link`.
- In the Copy button's handler, pass `ClipboardItem` the promise from `toBlob()`.
  Safari refuses the copy if you `await` it first.

## Checking changes

Try a link and a screenshot of a QR code, then Download, Copy and Print. Scan the
exported image with a phone to make sure the code still works.
