import { createHash, createPrivateKey, createSign, generateKeyPairSync, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import zlib from "node:zlib";

const APK_SIG_MAGIC = Buffer.from("APK Sig Block 42", "ascii");
const APK_V2_SCHEME_ID = 0x7109871a;
const APK_RSA_SHA256_ALGO = 0x0103;
const CHUNK_SIZE_BYTES = 1048576; // 1 MiB APK Signature Scheme v2 chunk size

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function hexToRgb(hex, fallback = [19, 19, 20]) {
  const clean = String(hex || "").trim().replace(/^#/, "");
  if (!/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(clean)) return fallback;
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function clampByte(n) {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

function mixRgb(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    clampByte(a[0] + (b[0] - a[0]) * k),
    clampByte(a[1] + (b[1] - a[1]) * k),
    clampByte(a[2] + (b[2] - a[2]) * k),
  ];
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

export function generateAgentIconPng({
  size = 192,
  bgHex = "#061120",
  accentHex = "#06B6D4",
  accent2Hex = "#2563EB",
  accent3Hex = "#FF6B4A",
  light = false,
} = {}) {
  const s = Math.max(48, Math.min(512, Number(size) || 192));
  const bg = hexToRgb(bgHex, light ? [242, 247, 255] : [6, 17, 32]);
  const ac1 = hexToRgb(accentHex, [6, 182, 212]);
  const ac2 = hexToRgb(accent2Hex, [37, 99, 235]);
  const ac3 = hexToRgb(accent3Hex, [255, 107, 74]);
  const white = [255, 255, 255];

  const raw = Buffer.alloc(s * (1 + s * 4));
  const half = (s - 1) / 2;
  const sparkleRadius = s * 0.35;
  const miniRadius = s * 0.135;
  const miniCx = half + s * 0.245;
  const miniCy = half - s * 0.235;
  const ringR = s * 0.38;

  for (let y = 0; y < s; y++) {
    const rowOff = y * (1 + s * 4);
    raw[rowOff] = 0;
    const ny = (y - half) / half;
    for (let x = 0; x < s; x++) {
      const px = rowOff + 1 + x * 4;
      const nx = (x - half) / half;
      const dist = Math.hypot(x - half, y - half);

      // Rich multi-stop vivid diagonal canvas gradient (ac2 -> ac1 -> ac3)
      const diag = Math.max(0, Math.min(1, (nx * 0.72 + ny * 0.68 + 1.35) / 2.7));
      let baseGrad = diag < 0.56
        ? mixRgb(ac2, ac1, diag / 0.56)
        : mixRgb(ac1, ac3, (diag - 0.56) / 0.44);

      // Deepen edges subtly in dark mode or brighten into vivid pastel pearl in light mode
      const edgeFactor = Math.min(1, Math.hypot(nx, ny) * 0.72);
      let rgb = light
        ? mixRgb(mixRgb(baseGrad, white, 0.22), bg, edgeFactor * 0.18)
        : mixRgb(baseGrad, bg, 0.22 + edgeFactor * 0.26);

      // Top-left glossy studio specular sheen
      const sheenDist = Math.hypot(nx + 0.58, ny + 0.68);
      if (sheenDist < 1.05) {
        const sheen = Math.pow(1 - sheenDist / 1.05, 2.2) * (light ? 0.42 : 0.34);
        rgb = mixRgb(rgb, white, sheen);
      }

      // Warm tertiary ember glow at bottom-right
      const emberDist = Math.hypot(nx - 0.64, ny - 0.64);
      if (emberDist < 1.1) {
        const ember = Math.pow(1 - emberDist / 1.1, 2.0) * 0.48;
        rgb = mixRgb(rgb, ac3, ember);
      }

      // Subtle frosted inner squircle frame
      const sqDist = Math.pow(Math.abs(nx), 4.2) + Math.pow(Math.abs(ny), 4.2);
      if (sqDist > 0.50 && sqDist < 0.64) {
        const rimAlpha = 1 - Math.abs(sqDist - 0.57) / 0.07;
        rgb = mixRgb(rgb, white, rimAlpha * (light ? 0.38 : 0.22));
      }

      // Soft central luminous aura behind emblem
      const aura = Math.max(0, 1 - dist / (s * 0.48));
      if (aura > 0) {
        rgb = mixRgb(rgb, white, Math.pow(aura, 2.4) * (light ? 0.34 : 0.24));
      }

      // Subtle orbital halo ring
      const ringDiff = Math.abs(dist - ringR);
      if (ringDiff < s * 0.016) {
        const ringAlpha = (1 - ringDiff / (s * 0.016)) * (light ? 0.40 : 0.32);
        rgb = mixRgb(rgb, white, ringAlpha);
      }

      // Main crisp 4-point radiant emblem (white jewel with warm tinted core)
      const sx = Math.abs(x - half) / sparkleRadius;
      const sy = Math.abs(y - half) / sparkleRadius;
      const astroid = Math.pow(sx, 0.54) + Math.pow(sy, 0.54);
      if (astroid < 1.06) {
        const edgeAlpha = astroid <= 0.92 ? 1 : Math.max(0, (1.06 - astroid) / 0.14);
        const gradT = Math.max(0, Math.min(1, (nx - ny + 0.7) / 1.4));
        const tint = mixRgb(white, mixRgb(ac1, ac3, gradT), 0.16);
        const coreDist = Math.hypot(sx, sy);
        const emblemCol = coreDist < 0.38 ? mixRgb(tint, white, (0.38 - coreDist) * 2.1) : tint;
        rgb = mixRgb(rgb, emblemCol, edgeAlpha);
      }

      // Companion accent mini-spark at upper-right
      const mx = Math.abs(x - miniCx) / miniRadius;
      const my = Math.abs(y - miniCy) / miniRadius;
      const miniAst = Math.pow(mx, 0.56) + Math.pow(my, 0.56);
      if (miniAst < 1.06) {
        const mAlpha = miniAst <= 0.88 ? 0.96 : Math.max(0, (1.06 - miniAst) / 0.18);
        const miniCol = mixRgb(white, ac3, 0.28);
        rgb = mixRgb(rgb, miniCol, mAlpha);
      }

      raw[px] = rgb[0];
      raw[px + 1] = rgb[1];
      raw[px + 2] = rgb[2];
      raw[px + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(s, 0);
  ihdr.writeUInt32BE(s, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw, { level: 6 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function xmlEsc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function deterministicUuid(seed) {
  const h = createHash("sha256").update(String(seed || "gitmapp")).digest();
  const b = Buffer.from(h.subarray(0, 16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = b.toString("hex").toUpperCase();
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export function agentAndroidPackageId(agentId) {
  const clean = String(agentId || "default")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 24) || "default";
  const prefix = /^[a-z]/.test(clean) ? clean : "a" + clean;
  return `com.gitmapp.agent.${prefix}`;
}

export function buildIosMobileConfig({ agent, appUrl, iconPng, organization = "Gitmapp", packageId = "" }) {
  const safeName = String(agent?.name || "Kişisel Ajan").trim().slice(0, 42) || "Kişisel Ajan";
  const safeRole = String(agent?.roleTitle || "Sesli Kişisel Yapay Zekâ Asistanı").trim().slice(0, 120);
  const safeOrg = String(organization || "Gitmapp").trim().slice(0, 60) || "Gitmapp";
  const cleanId = String(agent?.id || "default").replace(/[^a-zA-Z0-9_-]/g, "") || "default";
  const pkgBase = packageId && /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(packageId) ? packageId : agentAndroidPackageId(cleanId);
  const clipUuid = deterministicUuid(`webclip:${cleanId}:${appUrl}`);
  const rootUuid = deterministicUuid(`profile:${cleanId}:${appUrl}`);

  const b64Raw = Buffer.isBuffer(iconPng) ? iconPng.toString("base64") : Buffer.from(iconPng || "").toString("base64");
  const wrappedB64 = b64Raw.replace(/(.{76})/g, "$1\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>
      <key>Icon</key>
      <data>
${wrappedB64}
      </data>
      <key>IgnoreManifestScope</key>
      <false/>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>${xmlEsc(safeName)}</string>
      <key>PayloadDescription</key>
      <string>${xmlEsc(safeName)} tam ekran ana ekran uygulaması kısayolu</string>
      <key>PayloadDisplayName</key>
      <string>${xmlEsc(safeName)}</string>
      <key>PayloadIdentifier</key>
      <string>${xmlEsc(pkgBase)}.webclip</string>
      <key>PayloadOrganization</key>
      <string>${xmlEsc(safeOrg)}</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>${clipUuid}</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${xmlEsc(appUrl)}</string>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>${xmlEsc(safeName)} · ${xmlEsc(safeRole)}. Safari araç çubuğu olmadan tam ekran ana ekran uygulaması olarak ekler.</string>
  <key>PayloadDisplayName</key>
  <string>${xmlEsc(safeName)} (iOS Uygulaması)</string>
  <key>PayloadIdentifier</key>
  <string>${xmlEsc(pkgBase)}.profile</string>
  <key>PayloadOrganization</key>
  <string>${xmlEsc(safeOrg)}</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>${rootUuid}</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;
}

// ==================== AXML & ARSC Binary Patchers ====================

function readUtf8VarLen(buf, pos) {
  const first = buf[pos];
  if ((first & 0x80) === 0) return { val: first, next: pos + 1 };
  const second = buf[pos + 1];
  return { val: ((first & 0x7f) << 8) | second, next: pos + 2 };
}

function writeUtf8VarLen(out, val) {
  if (val < 128) {
    out.push(val);
  } else {
    out.push(((val >> 8) & 0x7f) | 0x80, val & 0xff);
  }
}

function readUtf16VarLen(buf, pos) {
  const first = buf.readUInt16LE(pos);
  if ((first & 0x8000) === 0) return { val: first, next: pos + 2 };
  const low = buf.readUInt16LE(pos + 2);
  return { val: ((first & 0x7fff) << 16) | low, next: pos + 4 };
}

function writeUtf16VarLen(bufArr, val) {
  if (val < 0x8000) {
    const b = Buffer.alloc(2);
    b.writeUInt16LE(val, 0);
    bufArr.push(b);
  } else {
    const b = Buffer.alloc(4);
    b.writeUInt16LE(((val >>> 16) & 0x7fff) | 0x8000, 0);
    b.writeUInt16LE(val & 0xffff, 2);
    bufArr.push(b);
  }
}

export function patchBinaryXmlStrings(axmlBuf, replacements = {}) {
  if (!Buffer.isBuffer(axmlBuf) || axmlBuf.length < 36) {
    throw new Error("Geçersiz Android ikili XML dosyası");
  }
  const rootType = axmlBuf.readUInt16LE(0);
  if (rootType !== 0x0003) throw new Error("AXML başlığı bulunamadı");

  const poolStart = axmlBuf.readUInt16LE(2); // usually 8
  const poolType = axmlBuf.readUInt16LE(poolStart);
  if (poolType !== 0x0001) throw new Error("AXML ResStringPool bulunamadı");

  const poolHeaderSize = axmlBuf.readUInt16LE(poolStart + 2);
  const oldPoolSize = axmlBuf.readUInt32LE(poolStart + 4);
  const stringCount = axmlBuf.readUInt32LE(poolStart + 8);
  const styleCount = axmlBuf.readUInt32LE(poolStart + 12);
  const flags = axmlBuf.readUInt32LE(poolStart + 16);
  const oldStringsStart = axmlBuf.readUInt32LE(poolStart + 20);
  const oldStylesStart = axmlBuf.readUInt32LE(poolStart + 24);
  const isUtf8 = (flags & 0x00000100) !== 0;

  const offsetsPos = poolStart + poolHeaderSize;
  const stringsAbsStart = poolStart + oldStringsStart;
  const strings = [];

  for (let i = 0; i < stringCount; i++) {
    const rel = axmlBuf.readUInt32LE(offsetsPos + i * 4);
    const p = stringsAbsStart + rel;
    if (isUtf8) {
      const u16 = readUtf8VarLen(axmlBuf, p);
      const u8 = readUtf8VarLen(axmlBuf, u16.next);
      const str = axmlBuf.subarray(u8.next, u8.next + u8.val).toString("utf8");
      strings.push(str);
    } else {
      const u16 = readUtf16VarLen(axmlBuf, p);
      const str = axmlBuf.subarray(u16.next, u16.next + u16.val * 2).toString("utf16le");
      strings.push(str);
    }
  }

  const updatedStrings = strings.map((s) => (Object.hasOwn(replacements, s) ? String(replacements[s]) : s));

  const newOffsets = Buffer.alloc(stringCount * 4);
  const encodedParts = [];
  let cursor = 0;

  for (let i = 0; i < updatedStrings.length; i++) {
    newOffsets.writeUInt32LE(cursor, i * 4);
    const str = updatedStrings[i];
    if (isUtf8) {
      const bytes = Buffer.from(str, "utf8");
      const hdr = [];
      writeUtf8VarLen(hdr, str.length);
      writeUtf8VarLen(hdr, bytes.length);
      const entry = Buffer.concat([Buffer.from(hdr), bytes, Buffer.from([0])]);
      encodedParts.push(entry);
      cursor += entry.length;
    } else {
      const bytes = Buffer.from(str, "utf16le");
      const hdr = [];
      writeUtf16VarLen(hdr, str.length);
      const entry = Buffer.concat([...hdr, bytes, Buffer.from([0, 0])]);
      encodedParts.push(entry);
      cursor += entry.length;
    }
  }

  const stringsDataRaw = Buffer.concat(encodedParts);
  const padLen = (4 - (stringsDataRaw.length % 4)) % 4;
  const stringsData = padLen ? Buffer.concat([stringsDataRaw, Buffer.alloc(padLen)]) : stringsDataRaw;

  const styleOffsetsBytes = styleCount * 4;
  const styleDataRaw = styleCount > 0 && oldStylesStart > 0
    ? axmlBuf.subarray(poolStart + oldStylesStart, poolStart + oldPoolSize)
    : Buffer.alloc(0);

  const newPoolHeader = Buffer.from(axmlBuf.subarray(poolStart, offsetsPos));
  const newStringsStart = poolHeaderSize + stringCount * 4 + styleOffsetsBytes;
  const newStylesStart = styleCount > 0 ? newStringsStart + stringsData.length : 0;
  const newPoolSize = newStringsStart + stringsData.length + styleDataRaw.length;

  newPoolHeader.writeUInt32LE(newPoolSize, 4);
  newPoolHeader.writeUInt32LE(newStringsStart, 20);
  newPoolHeader.writeUInt32LE(newStylesStart, 24);

  const oldStyleOffsets = styleCount > 0
    ? axmlBuf.subarray(offsetsPos + stringCount * 4, offsetsPos + stringCount * 4 + styleOffsetsBytes)
    : Buffer.alloc(0);

  const newPoolBuf = Buffer.concat([newPoolHeader, newOffsets, oldStyleOffsets, stringsData, styleDataRaw]);
  const rootPrefix = Buffer.from(axmlBuf.subarray(0, poolStart));
  const restAfterPool = axmlBuf.subarray(poolStart + oldPoolSize);
  const out = Buffer.concat([rootPrefix, newPoolBuf, restAfterPool]);
  out.writeUInt32LE(out.length, 4);
  return out;
}

export function patchResourcesPackageName(arscBuf, oldPkg, newPkg) {
  if (!Buffer.isBuffer(arscBuf) || arscBuf.length < 12) return arscBuf;
  const out = Buffer.from(arscBuf);
  const tableType = out.readUInt16LE(0);
  if (tableType !== 0x0002) return out;
  const tableHeaderSize = out.readUInt16LE(2);
  let pos = tableHeaderSize;

  while (pos + 8 <= out.length) {
    const chunkType = out.readUInt16LE(pos);
    const chunkSize = out.readUInt32LE(pos + 4);
    if (chunkSize < 8 || pos + chunkSize > out.length) break;

    if (chunkType === 0x0200 && pos + 268 <= out.length) {
      // ResTable_package: header(8) + id(4) + name[128 UTF-16 chars = 256 bytes] at pos+12
      const nameSlice = out.subarray(pos + 12, pos + 268);
      const currentName = nameSlice.toString("utf16le").replace(/\0+$/, "");
      if (!oldPkg || currentName === oldPkg) {
        nameSlice.fill(0);
        const encoded = Buffer.from(String(newPkg).slice(0, 127), "utf16le");
        encoded.copy(nameSlice, 0);
      }
    }
    pos += chunkSize;
  }
  return out;
}

// ==================== Minimal ASN.1 DER Self-Signed X.509 & Signing ====================

function derLength(len) {
  if (len < 128) return Buffer.from([len]);
  const bytes = [];
  let v = len;
  while (v > 0) {
    bytes.unshift(v & 0xff);
    v >>>= 8;
  }
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}

function derWrap(tag, ...parts) {
  const body = Buffer.concat(parts);
  return Buffer.concat([Buffer.from([tag]), derLength(body.length), body]);
}

function derOid(oidNums) {
  const out = [40 * oidNums[0] + oidNums[1]];
  for (let i = 2; i < oidNums.length; i++) {
    let v = oidNums[i];
    const tmp = [v & 0x7f];
    v >>>= 7;
    while (v > 0) {
      tmp.unshift((v & 0x7f) | 0x80);
      v >>>= 7;
    }
    out.push(...tmp);
  }
  return derWrap(0x06, Buffer.from(out));
}

function derInt(numOrBuf) {
  let b = Buffer.isBuffer(numOrBuf) ? Buffer.from(numOrBuf) : Buffer.from([numOrBuf & 0xff]);
  while (b.length > 1 && b[0] === 0 && (b[1] & 0x80) === 0) b = b.subarray(1);
  if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b]);
  return derWrap(0x02, b);
}

function derName(cn = "Gitmapp Agent", org = "Gitmapp") {
  const atv = (oid, val) => derWrap(0x31, derWrap(0x30, derOid(oid), derWrap(0x0c, Buffer.from(val, "utf8"))));
  return derWrap(
    0x30,
    atv([2, 5, 4, 10], org),
    atv([2, 5, 4, 3], cn)
  );
}

export function createSelfSignedSigningMaterial(cn = "Gitmapp Agent") {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "der" },
    privateKeyEncoding: { type: "pkcs8", format: "der" },
  });

  const serial = randomBytes(16);
  serial[0] = (serial[0] & 0x7f) | 0x10;
  const sha256RsaAlg = derWrap(0x30, derOid([1, 2, 840, 113549, 1, 1, 11]), Buffer.from([0x05, 0x00]));
  const issuer = derName(cn, "Gitmapp");
  const validity = derWrap(
    0x30,
    derWrap(0x17, Buffer.from("250101000000Z", "ascii")),
    derWrap(0x17, Buffer.from("491231235959Z", "ascii"))
  );

  const tbs = derWrap(
    0x30,
    derWrap(0xa0, derInt(2)), // v3
    derInt(serial),
    sha256RsaAlg,
    issuer,
    validity,
    issuer,
    publicKey
  );

  const keyObj = createPrivateKey({ key: privateKey, format: "der", type: "pkcs8" });
  const signer = createSign("RSA-SHA256");
  signer.update(tbs);
  const sig = signer.sign(keyObj);

  const certDer = derWrap(
    0x30,
    tbs,
    sha256RsaAlg,
    derWrap(0x03, Buffer.concat([Buffer.from([0]), sig]))
  );

  return {
    privateKeyB64: privateKey.toString("base64"),
    publicKeyB64: publicKey.toString("base64"),
    certB64: certDer.toString("base64"),
  };
}

export function ensureApkSigningMaterial(db, encKey, decKey, settingKey = "apk_signing_key", commonName = "Gitmapp Personal Agent") {
  const safeKey = /^[a-z0-9_.-]{3,64}$/i.test(String(settingKey || "")) ? String(settingKey) : "apk_signing_key";
  if (db) {
    try {
      const row = db.prepare("SELECT v FROM server_settings WHERE k=?").get(safeKey);
      if (row?.v) {
        const raw = typeof decKey === "function" ? decKey(row.v) : row.v;
        const parsed = JSON.parse(raw);
        if (parsed?.privateKeyB64 && parsed?.publicKeyB64 && parsed?.certB64) {
          return parsed;
        }
      }
    } catch {}
  }

  const mat = createSelfSignedSigningMaterial(commonName);
  if (db) {
    try {
      const payload = JSON.stringify(mat);
      const stored = typeof encKey === "function" ? encKey(payload) : payload;
      db.prepare("INSERT INTO server_settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").run(safeKey, stored);
    } catch {}
  }
  return mat;
}

// ==================== ZIP Unpack / Align / APK v2 Sign ====================

export function unpackZip(buf) {
  let eocdPos = -1;
  for (let i = Math.max(0, buf.length - 65560); i <= buf.length - 22; i++) {
    if (buf.readUInt32LE(i) === 0x06054b50) eocdPos = i;
  }
  if (eocdPos < 0) throw new Error("ZIP EOCD bulunamadı");

  const entryCount = buf.readUInt16LE(eocdPos + 10);
  const cdOffset = buf.readUInt32LE(eocdPos + 16);
  const entries = [];
  let p = cdOffset;

  for (let i = 0; i < entryCount; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("Bozuk ZIP merkez dizini");
    const method = buf.readUInt16LE(p + 10);
    const modTime = buf.readUInt16LE(p + 12);
    const modDate = buf.readUInt16LE(p + 14);
    const compSize = buf.readUInt32LE(p + 20);
    const uncompSize = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOff = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString("utf8");

    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtraLen = buf.readUInt16LE(localOff + 28);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const rawData = buf.subarray(dataStart, dataStart + compSize);
    const data = method === 0 ? Buffer.from(rawData) : method === 8 ? zlib.inflateRawSync(rawData) : rawData;

    entries.push({ name, data, method, modTime, modDate, uncompSize });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function packZipAligned(entries) {
  const localParts = [];
  const cdParts = [];
  let offset = 0;

  for (const ent of entries) {
    const nameBuf = Buffer.from(ent.name, "utf8");
    const rawData = Buffer.isBuffer(ent.data) ? ent.data : Buffer.from(String(ent.data), "utf8");
    const storeUncompressed = ent.store === true;
    const method = storeUncompressed ? 0 : 8;
    const compData = storeUncompressed ? rawData : zlib.deflateRawSync(rawData, { level: 6 });
    const crc = crc32(rawData);

    // Android R+ requires uncompressed resources.arsc (& recommends native/png) to be 4-byte aligned
    const alignPad = storeUncompressed ? (4 - ((offset + 30 + nameBuf.length) % 4)) % 4 : 0;
    const extraBuf = alignPad ? Buffer.alloc(alignPad) : Buffer.alloc(0);

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(ent.modTime || 0, 10);
    lh.writeUInt16LE(ent.modDate || 0x5421, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(compData.length, 18);
    lh.writeUInt32LE(rawData.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(extraBuf.length, 28);

    localParts.push(lh, nameBuf, extraBuf, compData);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(method, 10);
    ch.writeUInt16LE(ent.modTime || 0, 12);
    ch.writeUInt16LE(ent.modDate || 0x5421, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(compData.length, 20);
    ch.writeUInt32LE(rawData.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt16LE(0, 30);
    ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34);
    ch.writeUInt16LE(0, 36);
    ch.writeUInt32LE(0, 38);
    ch.writeUInt32LE(offset, 42);
    cdParts.push(ch, nameBuf);

    offset += 30 + nameBuf.length + extraBuf.length + compData.length;
  }

  const contents = Buffer.concat(localParts);
  const centralDirectory = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirectory.length, 12);
  eocd.writeUInt32LE(contents.length, 16);

  return { contents, centralDirectory, eocd };
}

function lenPrefixed32(buf) {
  const len = Buffer.alloc(4);
  len.writeUInt32LE(buf.length, 0);
  return Buffer.concat([len, buf]);
}

function computeApkV2Digest(sections) {
  const chunkDigests = [];
  for (const sec of sections) {
    const len = sec.length;
    if (len === 0) {
      const h = createHash("sha256");
      h.update(Buffer.from([0xa5, 0, 0, 0, 0]));
      chunkDigests.push(h.digest());
      continue;
    }
    for (let off = 0; off < len; off += CHUNK_SIZE_BYTES) {
      const slice = sec.subarray(off, Math.min(len, off + CHUNK_SIZE_BYTES));
      const hdr = Buffer.alloc(5);
      hdr[0] = 0xa5;
      hdr.writeUInt32LE(slice.length, 1);
      const h = createHash("sha256");
      h.update(hdr);
      h.update(slice);
      chunkDigests.push(h.digest());
    }
  }
  const topHdr = Buffer.alloc(5);
  topHdr[0] = 0x5a;
  topHdr.writeUInt32LE(chunkDigests.length, 1);
  const topHash = createHash("sha256");
  topHash.update(topHdr);
  for (const d of chunkDigests) topHash.update(d);
  return topHash.digest();
}

export function signApkV2({ contents, centralDirectory, eocd }, signingMaterial) {
  const privDer = Buffer.from(signingMaterial.privateKeyB64, "base64");
  const pubDer = Buffer.from(signingMaterial.publicKeyB64, "base64");
  const certDer = Buffer.from(signingMaterial.certB64, "base64");
  const keyObj = createPrivateKey({ key: privDer, format: "der", type: "pkcs8" });

  // APK Signature Scheme v2 requires original EOCD (with pre-signing cdOffset) during digest
  const digest = computeApkV2Digest([contents, centralDirectory, eocd]);

  const algoBuf = Buffer.alloc(4);
  algoBuf.writeUInt32LE(APK_RSA_SHA256_ALGO, 0);

  const digestEntry = lenPrefixed32(Buffer.concat([algoBuf, lenPrefixed32(digest)]));
  const digestsList = lenPrefixed32(digestEntry);
  const certsList = lenPrefixed32(lenPrefixed32(certDer));
  const attrsList = lenPrefixed32(Buffer.alloc(0));

  const signedData = Buffer.concat([digestsList, certsList, attrsList]);

  const signerSign = createSign("RSA-SHA256");
  signerSign.update(signedData);
  const signatureBytes = signerSign.sign(keyObj);

  const sigEntry = lenPrefixed32(Buffer.concat([algoBuf, lenPrefixed32(signatureBytes)]));
  const signaturesList = lenPrefixed32(sigEntry);
  const signerBlock = Buffer.concat([
    lenPrefixed32(signedData),
    signaturesList,
    lenPrefixed32(pubDer),
  ]);
  const signersList = lenPrefixed32(lenPrefixed32(signerBlock));
  const v2SchemeBlock = signersList;

  const pairSize = BigInt(4 + v2SchemeBlock.length);
  const pairHdr = Buffer.alloc(12);
  pairHdr.writeBigUInt64LE(pairSize, 0);
  pairHdr.writeUInt32LE(APK_V2_SCHEME_ID, 8);
  const pairsBuf = Buffer.concat([pairHdr, v2SchemeBlock]);

  const sigBlockSizeField = BigInt(pairsBuf.length + 24); // suffix sizeOfBlock(8) + magic(16)
  const blockSizeBuf = Buffer.alloc(8);
  blockSizeBuf.writeBigUInt64LE(sigBlockSizeField, 0);

  const apkSigBlock = Buffer.concat([blockSizeBuf, pairsBuf, blockSizeBuf, APK_SIG_MAGIC]);

  const patchedEocd = Buffer.from(eocd);
  patchedEocd.writeUInt32LE(contents.length + apkSigBlock.length, 16);

  return Buffer.concat([contents, apkSigBlock, centralDirectory, patchedEocd]);
}

let cachedTemplateApk = null;
function loadDefaultTemplateApk() {
  if (!cachedTemplateApk) {
    cachedTemplateApk = readFileSync(new URL("./assets/agent-shell-template.apk", import.meta.url));
  }
  return cachedTemplateApk;
}

export function buildSignedAndroidApk({
  agent,
  appUrl,
  deviceToken = "",
  surfaceTheme = "dark",
  themeColor = "#8AB4F8",
  bgColor = "#131314",
  iconPng192 = null,
  iconPng144 = null,
  packageId = "",
  signingMaterial,
  templateApkBuf = null,
}) {
  const baseBuf = templateApkBuf || loadDefaultTemplateApk();
  const rawEntries = unpackZip(baseBuf);

  const pkgId = packageId && /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(packageId) ? packageId : agentAndroidPackageId(agent?.id);
  const appLabel = String(agent?.name || "Kişisel Ajan").trim().slice(0, 48) || "Kişisel Ajan";
  const isLight = surfaceTheme === "light";
  const resolvedBg = isLight ? "#FFFFFF" : (bgColor || "#131314");

  const customIcon192 = Buffer.isBuffer(iconPng192)
    ? iconPng192
    : generateAgentIconPng({ size: 192, bgHex: resolvedBg, accentHex: themeColor || "#4285F4", light: isLight });
  const customIcon144 = Buffer.isBuffer(iconPng144)
    ? iconPng144
    : (Buffer.isBuffer(iconPng192)
        ? iconPng192
        : generateAgentIconPng({ size: 144, bgHex: resolvedBg, accentHex: themeColor || "#4285F4", light: isLight }));

  const configJson = Buffer.from(JSON.stringify({
    agentId: agent?.id || "",
    appName: appLabel,
    startUrl: appUrl,
    surfaceTheme: isLight ? "light" : "dark",
    bgColor: resolvedBg,
    themeColor: themeColor || (isLight ? "#0B57D0" : "#8AB4F8"),
    deviceToken,
  }, null, 2), "utf8");

  const nextEntries = [];
  let sawConfig = false;

  for (const ent of rawEntries) {
    if (ent.name === "AndroidManifest.xml") {
      const patchedXml = patchBinaryXmlStrings(ent.data, {
        "com.gitmapp.agent.shell": pkgId,
        GitmappAgentApp: appLabel,
      });
      nextEntries.push({ ...ent, data: patchedXml, store: false });
    } else if (ent.name === "resources.arsc") {
      const patchedArsc = patchResourcesPackageName(ent.data, "com.gitmapp.agent.shell", pkgId);
      nextEntries.push({ ...ent, data: patchedArsc, store: true });
    } else if (ent.name === "assets/agent-config.json") {
      sawConfig = true;
      nextEntries.push({ ...ent, data: configJson, store: false });
    } else if (/^res\/mipmap-xxxhdpi[^/]*\/ic_launcher\.png$/i.test(ent.name)) {
      nextEntries.push({ ...ent, data: customIcon192, store: true });
    } else if (/^res\/mipmap[^/]*\/ic_launcher\.png$/i.test(ent.name)) {
      nextEntries.push({ ...ent, data: customIcon144, store: true });
    } else {
      nextEntries.push({ ...ent, store: ent.method === 0 });
    }
  }

  if (!sawConfig) {
    nextEntries.push({ name: "assets/agent-config.json", data: configJson, store: false });
  }

  const packed = packZipAligned(nextEntries);
  return signApkV2(packed, signingMaterial || createSelfSignedSigningMaterial());
}

// ==================== Capacitor Store Project ZIP Builder ====================

export function buildCapacitorMobileZip({
  agent,
  appUrl,
  manifestUrl = "",
  iconPng192,
  iconPng512,
  standaloneAppHtml,
  packageId = "",
  bgColor = "#131314",
  themeColor = "#8AB4F8",
}) {
  const cleanName = String(agent?.name || "Kişisel Ajan").trim().slice(0, 60) || "Kişisel Ajan";
  const pkgId = packageId && /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(packageId) ? packageId : agentAndroidPackageId(agent?.id);
  const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "kisisel-ajan";
  const png192 = Buffer.isBuffer(iconPng192) ? iconPng192 : generateAgentIconPng({ size: 192 });
  const png512 = Buffer.isBuffer(iconPng512) ? iconPng512 : generateAgentIconPng({ size: 512 });
  const appHost = new URL(appUrl).hostname;
  const rootHost = appHost.replace(/^www\./i, "");
  const allowNav = [...new Set([appHost, ...(rootHost.includes(".") ? [`*.${rootHost}`] : [])])];

  const capConfig = {
    appId: pkgId,
    appName: cleanName,
    webDir: "www",
    server: {
      url: appUrl,
      cleartext: false,
      allowNavigation: allowNav,
    },
    ios: {
      contentInset: "automatic",
      preferredContentMode: "mobile",
    },
    android: {
      allowMixedContent: false,
      captureInput: true,
      webContentsDebuggingEnabled: false,
    },
  };

  const pkgJson = {
    name: `${slug}-mobile`,
    version: "1.0.0",
    private: true,
    description: `${cleanName} — Capacitor Android ve iOS Mağaza Projesi`,
    scripts: {
      "sync:android": "npx cap sync android",
      "sync:ios": "npx cap sync ios",
    },
    dependencies: {
      "@capacitor/core": "^6.1.0",
    },
    devDependencies: {
      "@capacitor/cli": "^6.1.0",
      "@capacitor/android": "^6.1.0",
      "@capacitor/ios": "^6.1.0",
    },
  };

  const iosPlistSnippet = `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0">
<dict>
  <key>NSMicrophoneUsageDescription</key>
  <string>${xmlEsc(cleanName)} asistanıyla sesli konuşmak için mikrofon izni gerekir.</string>
  <key>NSSpeechRecognitionUsageDescription</key>
  <string>Sesli komutlarınızı metne çevirmek için konuşma tanıma izni gerekir.</string>
  <key>NSCameraUsageDescription</key>
  <string>${xmlEsc(cleanName)} içinde görsel veya belge yüklemek için kamera izni gerekir.</string>
  <key>NSPhotoLibraryUsageDescription</key>
  <string>${xmlEsc(cleanName)} projelerine görsel eklemek için fotoğraf arşivi izni gerekir.</string>
</dict>
</plist>
`;

  const androidManifestSnippet = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="${xmlEsc(pkgId)}">
  <uses-permission android:name="android.permission.INTERNET" />
  <uses-permission android:name="android.permission.RECORD_AUDIO" />
  <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
</manifest>
`;

  const webManifest = {
    name: cleanName,
    short_name: cleanName.slice(0, 12),
    start_url: appUrl,
    display: "standalone",
    background_color: bgColor,
    theme_color: themeColor,
    icons: [
      { src: "icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };

  const readmeTr = `# ${cleanName} — Yerel iOS & Android Mağaza Projesi

- **Paket Kimliği:** \`${pkgId}\`
- **Canlı Asistan Adresi:** ${appUrl}
${manifestUrl ? `- **Web Manifest:** ${manifestUrl}\n` : ""}
## Hızlı Derleme (Google Play & App Store)
1. \`npm install\`
2. \`npx cap add android && npx cap add ios\`
3. \`assets/icon-192.png\` ile \`assets/icon-512.png\` simgelerini ve \`ios/Info-permissions.plist\` / \`android/AndroidManifest-permissions.xml\` mikrofon izinlerini ekleyin.
4. Android Studio (\`npx cap open android\`) veya Xcode (\`npx cap open ios\`) üzerinden imzalı AAB / IPA alın.
`;

  const files = [
    { name: "capacitor.config.json", data: Buffer.from(JSON.stringify(capConfig, null, 2), "utf8"), store: false },
    { name: "package.json", data: Buffer.from(JSON.stringify(pkgJson, null, 2), "utf8"), store: false },
    { name: "www/index.html", data: Buffer.from(String(standaloneAppHtml || "<!doctype html><meta charset=utf-8><title>Agent</title>"), "utf8"), store: false },
    { name: "www/manifest.webmanifest", data: Buffer.from(JSON.stringify(webManifest, null, 2), "utf8"), store: false },
    { name: "www/icon-192.png", data: png192, store: true },
    { name: "www/icon-512.png", data: png512, store: true },
    { name: "assets/icon-192.png", data: png192, store: true },
    { name: "assets/icon-512.png", data: png512, store: true },
    { name: "ios/Info-permissions.plist", data: Buffer.from(iosPlistSnippet, "utf8"), store: false },
    { name: "android/AndroidManifest-permissions.xml", data: Buffer.from(androidManifestSnippet, "utf8"), store: false },
    { name: "KURULUM.md", data: Buffer.from(readmeTr, "utf8"), store: false },
  ];

  const { contents, centralDirectory, eocd } = packZipAligned(files);
  return Buffer.concat([contents, centralDirectory, eocd]);
}

// Only call with server-owned filenames, never user-supplied paths.
export function packDeliveryFiles(files) {
  const {contents, centralDirectory, eocd} = packZipAligned(
    Object.entries(files).map(([name, value]) => ({name, data:Buffer.from(value), store:false}))
  );
  return Buffer.concat([contents, centralDirectory, eocd]);
}
