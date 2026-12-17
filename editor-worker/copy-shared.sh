#!/bin/sh
# Copies the site's shared colors, controls and icons into public/src/, at the
# same paths they have on bonney.cc. Wrangler runs this before each dev run and
# deploy. The copies aren't in git, so change the originals in /src/.
set -e
cd "$(dirname "$0")"
for file in src/styles/colors.css src/styles/system-ui.css src/web-components/system-ui.js src/images/icons.svg; do
    mkdir -p "public/$(dirname "$file")"
    cp "../$file" "public/$file"
done
