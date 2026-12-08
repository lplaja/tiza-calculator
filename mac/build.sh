#!/bin/bash
# Builds "tiza calculator.app". Usage: build.sh [universal]
# Without arguments: builds for this Mac only. With "universal": Apple silicon + Intel.
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd .. && pwd)"
VERSION="$(tr -d '[:space:]' < "$ROOT/VERSION")"
APP="build/tiza calculator.app"
MIN="12.0"

rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources/web"

if [ "${1:-}" = "universal" ]; then
  echo "Compiling (arm64 + x86_64)..."
  swiftc -O -target arm64-apple-macos$MIN  main.swift -o build/tiza-arm64
  swiftc -O -target x86_64-apple-macos$MIN main.swift -o build/tiza-x86_64
  lipo -create build/tiza-arm64 build/tiza-x86_64 -output "$APP/Contents/MacOS/tiza"
  rm -f build/tiza-arm64 build/tiza-x86_64
else
  echo "Compiling..."
  swiftc -O -target "$(uname -m)-apple-macos$MIN" main.swift -o "$APP/Contents/MacOS/tiza"
fi

sed "s/__VERSION__/$VERSION/g" Info.plist > "$APP/Contents/Info.plist"

# The VERSION file is the only version number: copy it into the offline cache of the web version
sed -i '' "s/^var VERSION = '.*';/var VERSION = 'tiza-$VERSION';/" "$ROOT/docs/sw.js"
sed -i '' "s|<span id=\"about-ver\">[^<]*</span>|<span id=\"about-ver\">$VERSION</span>|" "$ROOT/docs/index.html"

# The page, the same files that GitHub Pages serves (sw.js is only used on the web)
cp "$ROOT"/docs/index.html "$ROOT"/docs/style.css "$ROOT"/docs/texts.js "$ROOT"/docs/app.js "$ROOT"/docs/math.min.js \
   "$ROOT"/docs/*.png "$ROOT"/docs/icon.svg "$ROOT"/docs/manifest.webmanifest "$APP/Contents/Resources/web/"

# Icon
ICONSET="build/AppIcon.iconset"
rm -rf "$ICONSET"; mkdir -p "$ICONSET"
for s in 16 32 128 256 512; do
  sips -z $s $s AppIcon-1024.png --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
  d=$((s*2)); sips -z $d $d AppIcon-1024.png --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$APP/Contents/Resources/AppIcon.icns"
rm -rf "$ICONSET"

codesign --force --deep --sign - "$APP"

# Finder and the Dock cache icons: tell them the app (and its icon) has changed
touch "$APP"
LSREG=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister
[ -x "$LSREG" ] && "$LSREG" -f "$APP" || true
echo "Built: mac/$APP (version $VERSION)"
