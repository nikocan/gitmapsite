#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ANDROID_DIR="$ROOT_DIR/android/agent-shell"
BUILD_TOOLS="${ANDROID_BUILD_TOOLS:-/opt/android-sdk/build-tools/35.0.0}"
PLATFORM_JAR="${ANDROID_PLATFORM_JAR:-/opt/android-sdk/platforms/android-35/android.jar}"
OUT_APK="$ROOT_DIR/server/assets/agent-shell-template.apk"

WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT

mkdir -p "$WORK_DIR/res/mipmap-xxhdpi" "$WORK_DIR/res/mipmap-xxxhdpi" "$WORK_DIR/compiled" "$WORK_DIR/gen" "$WORK_DIR/classes" "$WORK_DIR/dex" "$ROOT_DIR/server/assets"

# Generate base PNG app icons so @mipmap/ic_launcher compiles and can be patched per agent
node --input-type=module -e '
import fs from "node:fs";
import zlib from "node:zlib";
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const t = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crcBuf]);
}
function makePng(size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const half = size / 2;
  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const p = rowStart + 1 + x * 4;
      const dx = Math.abs(x - half) / half;
      const dy = Math.abs(y - half) / half;
      const sparkle = (Math.pow(dx, 0.45) + Math.pow(dy, 0.45)) < 0.72;
      raw[p] = sparkle ? 138 : 19;
      raw[p + 1] = sparkle ? 180 : 19;
      raw[p + 2] = sparkle ? 248 : 20;
      raw[p + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0))
  ]);
}
fs.writeFileSync(process.argv[1], makePng(144));
fs.writeFileSync(process.argv[2], makePng(192));
' "$WORK_DIR/res/mipmap-xxhdpi/ic_launcher.png" "$WORK_DIR/res/mipmap-xxxhdpi/ic_launcher.png"

"$BUILD_TOOLS/aapt2" compile --dir "$WORK_DIR/res" -o "$WORK_DIR/compiled/res.zip"
"$BUILD_TOOLS/aapt2" link \
  -o "$WORK_DIR/base.apk" \
  -I "$PLATFORM_JAR" \
  --manifest "$ANDROID_DIR/AndroidManifest.xml" \
  -A "$ANDROID_DIR/assets" \
  --java "$WORK_DIR/gen" \
  --min-sdk-version 24 \
  --target-sdk-version 35 \
  --version-code 1 \
  --version-name 1.0.0 \
  "$WORK_DIR/compiled/res.zip"

find "$ANDROID_DIR/src" "$WORK_DIR/gen" -name "*.java" > "$WORK_DIR/sources.txt"
javac --release 11 -encoding UTF-8 -cp "$PLATFORM_JAR" -d "$WORK_DIR/classes" @"$WORK_DIR/sources.txt"

"$BUILD_TOOLS/d8" --min-api 24 --lib "$PLATFORM_JAR" --output "$WORK_DIR/dex" $(find "$WORK_DIR/classes" -name "*.class")

cp "$WORK_DIR/base.apk" "$OUT_APK"
(cd "$WORK_DIR/dex" && zip -q "$OUT_APK" classes.dex)
"$BUILD_TOOLS/zipalign" -f 4 "$OUT_APK" "$WORK_DIR/aligned.apk"
mv "$WORK_DIR/aligned.apk" "$OUT_APK"

echo "Built $OUT_APK ($(wc -c < "$OUT_APK") bytes)"
