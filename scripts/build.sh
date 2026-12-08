#!/usr/bin/env bash
set -euo pipefail

OUT=$(realpath -m "${1:-$HOME/potd@dmachard.dev.shell-extension.zip}")
cd "$(dirname "$0")/.."

glib-compile-schemas schemas/

rm -f "$OUT"
zip -r "$OUT" \
    extension.js \
    prefs.js \
    overlay.js \
    stylesheet.css \
    metadata.json \
    providers \
    icons \
    schemas/org.gnome.shell.extensions.potd.gschema.xml \
    schemas/gschemas.compiled

echo "[+] Built $OUT"
