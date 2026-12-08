#!/bin/bash
# Double-click: builds the universal app and the zip to upload to GitHub Releases.
cd "$(dirname "$0")" || exit 1
./build.sh universal || { echo; read -n 1 -s -r -p "Build failed. Press a key to close."; exit 1; }
VERSION="$(tr -d '[:space:]' < ../VERSION)"
mkdir -p dist
ZIP="dist/tiza-calculator-mac-$VERSION.zip"
rm -f "$ZIP"
ditto -c -k --sequesterRsrc --keepParent "build/tiza calculator.app" "$ZIP"
echo "Release zip: mac/$ZIP"
open dist
