#!/bin/bash
# Double-click: builds tiza calculator for this Mac and opens it.
cd "$(dirname "$0")" || exit 1
./build.sh || { echo; read -n 1 -s -r -p "Build failed. Press a key to close."; exit 1; }
APP="$(pwd)/build/tiza calculator.app"
pkill -x tiza 2>/dev/null && sleep 1
open "$APP"
sleep 2
if pgrep -x tiza >/dev/null; then
  echo "tiza calculator is running: look for the √ icon in the menu bar."
else
  echo "open did not start the app; launching it directly."
  nohup "$APP/Contents/MacOS/tiza" >/dev/null 2>&1 &
  disown
  sleep 1
  pgrep -x tiza >/dev/null && echo "tiza calculator is running." || echo "The app did not start. Run \"$APP/Contents/MacOS/tiza\" in Terminal to see the error."
fi
