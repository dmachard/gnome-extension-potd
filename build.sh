#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

OUT="${1:-$HOME/potd@dmachard.dev.shell-extension.zip}"

rm -f "$OUT"
zip -r "$OUT" \
    extension.js \
    prefs.js \
    overlay.js \
    stylesheet.css \
    metadata.json \
    providers \
    icons \
    schemas/org.gnome.shell.extensions.potd.gschema.xml

echo "[+] Built $OUT"
