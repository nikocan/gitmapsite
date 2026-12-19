// Browser copy of server/qr-svg.mjs. Parity checked in mobile-lab.test.mjs
(function(){
// Sıfır bağımlılıklı ISO/IEC 18004 QR Kod SVG üreticisi (Byte modu, ECC-M, Sürüm 1–12).
// Ödeme bağlantıları ve FAST/IBAN referansları dış servise çıkmadan sunucuda/cihazda SVG olarak üretilir.

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
}

function gfMul(a, b) {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[ecLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecLen; j++) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return res;
}

// Sürüm 1–12, ECC Seviyesi M (ISO/IEC 18004 Tablo 9)
// [totalCodewords, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data, alignCoords]
const VERSION_M = [
  null,
  [26, 10, 1, 16, 0, 0, []],
  [44, 16, 1, 28, 0, 0, [6, 18]],
  [70, 26, 1, 44, 0, 0, [6, 22]],
  [100, 18, 2, 32, 0, 0, [6, 26]],
  [134, 24, 2, 43, 0, 0, [6, 30]],
  [172, 16, 4, 27, 0, 0, [6, 34]],
  [196, 18, 4, 31, 0, 0, [6, 22, 38]],
  [242, 22, 2, 38, 2, 39, [6, 24, 42]],
  [292, 22, 3, 36, 2, 37, [6, 26, 46]],
  [346, 26, 4, 43, 1, 44, [6, 28, 50]],
  [404, 30, 1, 50, 4, 51, [6, 30, 54]],
  [466, 22, 6, 36, 2, 37, [6, 32, 58]],
];

function chooseVersion(byteLen) {
  for (let v = 1; v < VERSION_M.length; v++) {
    const [, , g1b, g1d, g2b, g2d] = VERSION_M[v];
    const dataCw = g1b * g1d + g2b * g2d;
    const countBits = v < 10 ? 8 : 16;
    const availBits = dataCw * 8 - 4 - countBits;
    if (byteLen * 8 <= availBits) return v;
  }
  throw new Error("QR metni çok uzun (en fazla ~285 bayt desteklenir)");
}

function encodeDataCodewords(bytes, version) {
  const [, , g1b, g1d, g2b, g2d] = VERSION_M[version];
  const dataCw = g1b * g1d + g2b * g2d;
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, version < 10 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);
  const maxBits = dataCw * 8;
  const term = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < term; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const out = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    out.push(byte);
  }
  const pad = [0xec, 0x11];
  let pi = 0;
  while (out.length < dataCw) out.push(pad[pi++ & 1]);
  return new Uint8Array(out);
}

function interleaveBlocks(dataCw, version) {
  const [, ecPerBlock, g1b, g1d, g2b, g2d] = VERSION_M[version];
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let i = 0; i < g1b; i++) {
    const slice = dataCw.subarray(offset, offset + g1d);
    offset += g1d;
    dataBlocks.push(slice);
    ecBlocks.push(rsRemainder(slice, ecPerBlock));
  }
  for (let i = 0; i < g2b; i++) {
    const slice = dataCw.subarray(offset, offset + g2d);
    offset += g2d;
    dataBlocks.push(slice);
    ecBlocks.push(rsRemainder(slice, ecPerBlock));
  }
  const maxDataLen = Math.max(g1d, g2d);
  const out = [];
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) if (i < blk.length) out.push(blk[i]);
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const blk of ecBlocks) out.push(blk[i]);
  }
  return new Uint8Array(out);
}

function formatBits(mask) {
  // ECC M = 00
  const data = (0b00 << 3) | (mask & 7);
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function versionBits(version) {
  let rem = version << 12;
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) rem ^= 0x1f25 << (i - 12);
  }
  return (version << 12) | rem;
}

function buildMatrix(codewords, version) {
  const size = version * 4 + 17;
  const grid = Array.from({ length: size }, () => new Int8Array(size)); // 0 empty, 1 dark, -1 light
  const fn = Array.from({ length: size }, () => new Uint8Array(size));

  const setFn = (r, c, dark) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    grid[r][c] = dark ? 1 : -1;
    fn[r][c] = 1;
  };

  // Finder patterns + separators
  const drawFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr, c = left + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFn(r, c, inOuter && (onBorder || inCore));
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment patterns
  const aligns = VERSION_M[version][6];
  for (const r of aligns) {
    for (const c of aligns) {
      if ((r <= 8 && c <= 8) || (r <= 8 && c >= size - 9) || (r >= size - 9 && c <= 8)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFn(r + dr, c + dc, dark);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    if (!fn[6][i]) setFn(6, i, (i & 1) === 0);
    if (!fn[i][6]) setFn(i, 6, (i & 1) === 0);
  }

  // Dark module
  setFn(4 * version + 9, 8, true);

  // Reserve format info
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      if (!fn[8][i]) { fn[8][i] = 1; grid[8][i] = -1; }
      if (!fn[i][8]) { fn[i][8] = 1; grid[i][8] = -1; }
    }
  }
  for (let i = 0; i < 8; i++) {
    if (!fn[8][size - 1 - i]) { fn[8][size - 1 - i] = 1; grid[8][size - 1 - i] = -1; }
    if (i < 7 && !fn[size - 1 - i][8]) { fn[size - 1 - i][8] = 1; grid[size - 1 - i][8] = -1; }
  }

  // Version info for v >= 7
  if (version >= 7) {
    const vb = versionBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = ((vb >>> i) & 1) === 1;
      const a = Math.floor(i / 3), b = size - 11 + (i % 3);
      setFn(a, b, bit);
      setFn(b, a, bit);
    }
  }

  // Place data bits (zigzag)
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5;
    for (let step = 0; step < size; step++) {
      const row = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (fn[row][c]) continue;
        let dark = false;
        if (bitIdx < totalBits) {
          dark = ((codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) === 1;
          bitIdx++;
        }
        grid[row][c] = dark ? 1 : -1;
      }
    }
    upward = !upward;
  }

  // Choose best mask (0..7)
  const maskFns = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  const applyFormat = (m, mask) => {
    const fb = formatBits(mask);
    const bit = (i) => (((fb >>> i) & 1) === 1 ? 1 : -1);
    for (let i = 0; i <= 5; i++) m[8][i] = bit(14 - i);
    m[8][7] = bit(8);
    m[8][8] = bit(7);
    m[7][8] = bit(6);
    for (let i = 0; i <= 5; i++) m[5 - i][8] = bit(5 - i);
    for (let i = 0; i < 8; i++) m[8][size - 1 - i] = bit(i);
    for (let i = 0; i < 7; i++) m[size - 7 + i][8] = bit(14 - i);
  };

  const penalty = (m) => {
    let score = 0;
    // Rule 1: runs in rows & cols
    for (let r = 0; r < size; r++) {
      let run = 1;
      for (let c = 1; c < size; c++) {
        if (m[r][c] === m[r][c - 1]) {
          run++;
          if (run === 5) score += 3;
          else if (run > 5) score += 1;
        } else run = 1;
      }
    }
    for (let c = 0; c < size; c++) {
      let run = 1;
      for (let r = 1; r < size; r++) {
        if (m[r][c] === m[r - 1][c]) {
          run++;
          if (run === 5) score += 3;
          else if (run > 5) score += 1;
        } else run = 1;
      }
    }
    // Rule 2: 2x2 blocks
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = m[r][c];
        if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) score += 3;
      }
    }
    // Rule 4: dark ratio balance
    let dark = 0;
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (m[r][c] === 1) dark++;
    const pct = (dark * 100) / (size * size);
    score += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return score;
  };

  let best = null, bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const m = grid.map((row) => new Int8Array(row));
    const mf = maskFns[mask];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!fn[r][c] && mf(r, c)) m[r][c] = -m[r][c];
      }
    }
    applyFormat(m, mask);
    const sc = penalty(m);
    if (sc < bestScore) { bestScore = sc; best = m; }
  }
  return best;
}

function encodeQrMatrix(text) {
  const bytes = new TextEncoder().encode(String(text || ""));
  if (!bytes.length) throw new Error("QR içeriği boş olamaz");
  const version = chooseVersion(bytes.length);
  const dataCw = encodeDataCodewords(bytes, version);
  const fullCw = interleaveBlocks(dataCw, version);
  const matrix = buildMatrix(fullCw, version);
  return { version, size: matrix.length, matrix };
}

function renderQrSvg(text, { size = 240, quiet = 4, dark = "#0f172a", light = "#ffffff", label = "Ödeme QR Kodu" } = {}) {
  const { size: n, matrix } = encodeQrMatrix(text);
  const view = n + quiet * 2;
  const parts = [];
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      if (matrix[r][c] !== 1) { c++; continue; }
      const start = c;
      while (c < n && matrix[r][c] === 1) c++;
      parts.push(`M${start + quiet},${r + quiet}h${c - start}v1h-${c - start}z`);
    }
  }
  const safeLabel = String(label || "QR Kod").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${view} ${view}" width="${size}" height="${size}" role="img" aria-label="${safeLabel}" shape-rendering="crispEdges"><rect width="${view}" height="${view}" fill="${light}"/><path d="${parts.join("")}" fill="${dark}"/></svg>`;
}

window.GMProjectQR=renderQrSvg;
})();
