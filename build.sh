#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

OUT="${1:-$HOME/potd@dmachard.dev.shell-extension.zip}"

rm -f "$OUT"
zip -r "$OUT" \
    extension.js \
    prefs.js \
    bing.js \
    wikimedia.js \
    spotlight.js \
    overlay.js \
    provider.js \
    metadata.json \
    icons \
    schemas/org.gnome.shell.extensions.potd.gschema.xml

echo "[+] Built $OUT"
