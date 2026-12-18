# Mockups

Puts screenshots on a 3D iPhone Duo, folds and turns it, then downloads, copies or
shares a PNG. It's at bonney.cc/mockups/. The page is `noindex` and nothing on the
site links to it.

| File | What it is |
| --- | --- |
| `index.html` | The whole tool: CSS, markup and JavaScript in one file |
| `iphone-duo.glb` | The model, made by `tools/usd2glb.py`. Don't edit it by hand |
| `tools/usd2glb.py` | Converts Xcode's model to `iphone-duo.glb`. `_config.yml` keeps it off the site |
| `vendor/three/` | three.js 0.187.0: the core, `GLTFLoader` and `RoomEnvironment`, with its license |

Jekyll copies this folder as is. There's no front matter, so Liquid doesn't work
here. The page is always dark and doesn't use the site's layout or `/design.md`.

Buttons, sliders, switches, fields and the drop areas come from
`/src/styles/system-ui.css` and `/src/web-components/system-ui.js`. `:root` in
`index.html` sets the shared color variables to this page's own colors. After setting a
slider from the script, call `refresh()`.

## The model

It comes from Xcode, where DeviceHub uses it:

```
Xcode.app/Contents/SharedFrameworks/DeviceKit.framework/Versions/A/PlugIns/CoreDevicePopDeviceKitExtension.devicekitplugin/Contents/Resources/V68.usdz
```

It's Apple's model. It isn't ours to share, so ask before this folder is pushed.

To make the GLB again, for example after an Xcode update, install `usd-core`, `numpy` and
`pillow` in a virtual environment outside the repo, then run:

```bash
python -I mockups/tools/usd2glb.py /path/to/V68.usdz mockups/iphone-duo.glb
```

What the script does, so the page's assumptions stay true:

- Centimeters become meters, and the 31-joint skeleton becomes a glTF skin.
- Three fold animations, each from open flat to closed over 120 frames at 24 frames a
  second, 1.5° a frame: `book_close` (both halves), `l_over_r` (the left half moves) and
  `r_over_l` (the right half moves). The page turns the Open slider into a time in these.
- The Light finish is on the meshes. `scene.extras.finishes.Dark` maps mesh names to the
  Dark materials, and the page swaps them in.
- The screens are renamed `InnerDisplay` and `CoverDisplay` and get new UVs that cover
  each screen with the top of the image at the top. The page replaces their materials.

The model lies flat with the inner screen facing +Y and the top of both screens toward -Z.
`base` in the script stands it up.

## Rules

- `SCREENS` in the script has each screen's width and height in the model. If the model
  changes, use the sizes the converter prints.
- Don't edit the files in `vendor/`. Replace them with a newer release instead, keeping
  the folder layout, because the import map in `index.html` points at it.
- Everything happens in the browser. Screenshots are never uploaded or saved.
- Settings, but not screenshots, are saved in localStorage under `mockups:v1`. Old saves
  have to keep loading, so give new settings a default in `DEFAULTS`.
- Positive Tilt shows the phone from above. Positive Turn turns its front to the right.
- The Tabletop preset uses `roll: 90` so a portrait screenshot, turned 90° by the
  automatic rotation, reads upright on the standing half.
- In the Copy button's handler, pass `ClipboardItem` the promise from `exportBlob()`.
  Safari refuses the copy if you `await` it first.

## Checking changes

Load an inner and a cover screenshot, by dropping, pasting and choosing. Try every
preset and both finishes, and check that text on the screens reads the right way up.
Then Download and Copy with a transparent background and with a color, and open the PNG.
Check at 375px and 1280px wide, and in Safari.
