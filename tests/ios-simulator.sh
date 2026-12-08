#!/usr/bin/env bash
# Mobile Safari in the iOS Simulator: open the site on an iPhone and check that the hero video
# moves (two screenshots two seconds apart must differ inside the hero). Needs Xcode and the
# site served at BASE_URL.
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:4173}"
OUT=test-results/ios
mkdir -p "$OUT"

DEVICE=$(xcrun simctl list devices available -j | python3 -c '
import json, sys
devices = json.load(sys.stdin)["devices"]
runtimes = sorted((r for r in devices if "iOS" in r), key=lambda r: [int(p) for p in r.split("iOS-")[1].split("-")])
for d in devices[runtimes[-1]]:
    if d["name"].startswith("iPhone"):
        print(d["udid"], d["name"], runtimes[-1].split(".")[-1], sep="|")
        break
')
UDID=${DEVICE%%|*}
echo "Simulator: ${DEVICE#*|}"

xcrun simctl boot "$UDID" 2>/dev/null || true
xcrun simctl bootstatus "$UDID" -b
xcrun simctl status_bar "$UDID" override --time 9:41 --batteryState charged --batteryLevel 100
xcrun simctl openurl "$UDID" "$BASE_URL/"

# First launch of Safari in a fresh simulator is slow.
sleep 20
xcrun simctl io "$UDID" screenshot "$OUT/hero-a.png"
sleep 2
xcrun simctl io "$UDID" screenshot "$OUT/hero-b.png"

python3 -m pip install --quiet --break-system-packages pillow
python3 - "$OUT/hero-a.png" "$OUT/hero-b.png" <<'EOF'
import sys
from PIL import Image, ImageChops, ImageStat

a, b = (Image.open(p).convert("L") for p in sys.argv[1:3])
w, h = a.size
band = (0, int(h * 0.15), w, int(h * 0.6))
diff = ImageStat.Stat(ImageChops.difference(a.crop(band), b.crop(band))).mean[0]
print(f"hero frame difference: {diff:.2f}")
if diff < 1.0:
    sys.exit("FAILED: hero video is not moving in Mobile Safari")
print("Mobile Safari: hero video plays")
EOF
