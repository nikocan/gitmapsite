// Excel (.xlsx), CSV/TSV ve herkese açık Google E-Tablo verisinden
// 0 krediyle tam çalışan GitmappDB + GitmappAuth uygulaması üreten motor (Faz 2 · Paket 2A).
// Yalnız Node yerleşik modülleri kullanır (dış paket yok).
import zlib from "node:zlib";
import { auditOriginality } from "./design-originality.mjs";

const MAX_XLSX_BYTES = 2_500_000;
const MAX_ENTRY_BYTES = 10_000_000;
const MAX_CSV_CHARS = 2_500_000;
const DEFAULT_MAX_ROWS = 500;
const DEFAULT_MAX_COLS = 30;
const VALID_TYPES = new Set(["currency", "number", "date", "email", "phone", "status", "boolean", "url", "text"]);

const TR_MAP = {
  ç: "c", Ç: "c", ğ: "g", Ğ: "g", ı: "i", İ: "i",
  ö: "o", Ö: "o", ş: "s", Ş: "s", ü: "u", Ü: "u"
};

export function slugKey(label, fallback = "alan") {
  const mapped = String(label ?? "")
    .replace(/[çÇğĞıİöÖşŞüÜ]/g, ch => TR_MAP[ch] || ch)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  let base = mapped || fallback;
  if (!/^[a-z]/.test(base)) base = "c_" + base;
  return base.slice(0, 40).replace(/_+$/g, "") || fallback;
}

export function parseLocaleNumber(raw) {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  const s0 = String(raw ?? "").trim();
  if (!s0) return null;
  const cleaned = s0
    .replace(/\u00a0|\s/g, "")
    .replace(/^(?:₺|tl|try|\$|usd|€|eur|£|gbp)/i, "")
    .replace(/(?:₺|tl|try|\$|usd|€|eur|£|gbp)$/i, "")
    .trim();
  if (!cleaned || !/^[+-]?[\d.,]+$/.test(cleaned)) return null;
  const hasComma = cleaned.includes(",");
  const hasDot = cleaned.includes(".");
  let normalized = cleaned;
  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")) {
      normalized = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      normalized = cleaned.replace(/,/g, "");
    }
  } else if (hasComma) {
    const parts = cleaned.split(",");
    if (parts.length === 2 && parts[1].length <= 2) normalized = parts[0] + "." + parts[1];
    else if (parts.every((p, i) => i === 0 || p.length === 3)) normalized = cleaned.replace(/,/g, "");
    else normalized = cleaned.replace(",", ".");
  } else if (hasDot) {
    const parts = cleaned.split(".");
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0].replace(/^[+-]/, "").length <= 3)) {
      normalized = cleaned.replace(/\./g, "");
    }
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

function detectDelimiter(text) {
  const sample = [];
  let inQuotes = false;
  let line = "";
  for (let i = 0; i < text.length && sample.length < 5; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') { line += '""'; i++; continue; }
      inQuotes = !inQuotes;
      line += ch;
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      if (line.trim()) sample.push(line);
      line = "";
    } else {
      line += ch;
    }
  }
  if (line.trim() && sample.length < 5) sample.push(line);
  const candidates = [",", ";", "\t"];
  let best = ",", bestScore = -1;
  for (const delim of candidates) {
    let total = 0, consistent = 0, firstCount = null;
    for (const row of sample) {
      let count = 0, q = false;
      for (let i = 0; i < row.length; i++) {
        if (row[i] === '"') { if (q && row[i + 1] === '"') i++; else q = !q; }
        else if (row[i] === delim && !q) count++;
      }
      total += count;
      if (firstCount === null) firstCount = count;
      else if (count === firstCount && count > 0) consistent++;
    }
    const score = total > 0 ? total * 2 + consistent * 5 : 0;
    if (score > bestScore) { bestScore = score; best = delim; }
  }
  return best;
}

export function parseCsvText(rawText, { maxRows = DEFAULT_MAX_ROWS, maxCols = DEFAULT_MAX_COLS } = {}) {
  const text = String(rawText ?? "").replace(/^\uFEFF/, "");
  if (text.length > MAX_CSV_CHARS) {
    throw new Error("Tablo metni çok büyük (en fazla 2,5 MB).");
  }
  if (!text.trim()) return { headers: [], rows: [], totalRows: 0, delimiter: "," };

  const delimiter = detectDelimiter(text);
  const parsedRows = [];
  let row = [], cell = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') { cell += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      row.push(cell.trim());
      cell = "";
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());
      cell = "";
      if (row.some(c => c !== "")) parsedRows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some(c => c !== "")) parsedRows.push(row);
  if (!parsedRows.length) return { headers: [], rows: [], totalRows: 0, delimiter };

  const colCount = Math.min(maxCols, Math.max(1, parsedRows[0].length));
  const headers = parsedRows[0].slice(0, colCount).map((h, i) => h || `Sütun ${i + 1}`);
  const dataRows = parsedRows.slice(1);
  return {
    headers,
    rows: dataRows.slice(0, maxRows).map(r => Array.from({ length: colCount }, (_, i) => String(r[i] ?? ""))),
    totalRows: dataRows.length,
    delimiter
  };
}

function decodeXmlEntities(str) {
  return String(str ?? "")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function colRefToIndex(ref) {
  const letters = /^([A-Z]+)/i.exec(String(ref || ""))?.[1];
  if (!letters) return -1;
  let idx = 0;
  for (const ch of letters.toUpperCase()) {
    idx = idx * 26 + (ch.charCodeAt(0) - 64);
  }
  return idx - 1;
}

function readZipEntries(buf, wantedPredicate) {
  // End of Central Directory (0x06054b50) imzasını sondan ara (maks. 64 KB yorum).
  const minPos = Math.max(0, buf.length - 65557);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= minPos; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocdOffset = i; break; }
  }
  if (eocdOffset < 0) throw new Error("Geçerli bir .xlsx arşivi değil (ZIP dizini bulunamadı).");
  const entryCount = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  if (cdOffset + entryCount * 46 > buf.length + 1024) {
    throw new Error("Bozuk .xlsx dizin yapısı.");
  }

  const out = new Map();
  let pos = cdOffset;
  for (let i = 0; i < entryCount && pos + 46 <= buf.length; i++) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const uncompSize = buf.readUInt32LE(pos + 24);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOffset = buf.readUInt32LE(pos + 42);
    const name = buf.toString("utf8", pos + 46, pos + 46 + nameLen).replace(/\\/g, "/");
    pos += 46 + nameLen + extraLen + commentLen;

    if (!wantedPredicate(name)) continue;
    if (uncompSize > MAX_ENTRY_BYTES) {
      throw new Error("Çalışma sayfası açılmış boyutu sınırı (10 MB) aşıyor.");
    }
    if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== 0x04034b50) continue;
    const lNameLen = buf.readUInt16LE(localOffset + 26);
    const lExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const dataEnd = dataStart + compSize;
    if (dataEnd > buf.length) continue;
    const raw = buf.subarray(dataStart, dataEnd);
    let data;
    if (method === 0) data = raw;
    else if (method === 8) data = zlib.inflateRawSync(raw, { maxOutputLength: MAX_ENTRY_BYTES });
    else continue;
    out.set(name, data.toString("utf8"));
  }
  return out;
}

function parseSharedStrings(xml) {
  if (!xml) return [];
  const items = [];
  const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/gi;
  let m;
  while ((m = siRe.exec(xml))) {
    const parts = [];
    const tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/gi;
    let tm;
    while ((tm = tRe.exec(m[1]))) parts.push(decodeXmlEntities(tm[1]));
    items.push(parts.join(""));
  }
  return items;
}

function parseWorksheetRows(xml, sharedStrings) {
  const rows = [];
  const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/gi;
  let rm;
  while ((rm = rowRe.exec(xml))) {
    const cells = [];
    const cellRe = /<c\b([^>]*)>([\s\S]*?)<\/c>|<c\b([^>]*)\/>/gi;
    let cm;
    let autoCol = 0;
    while ((cm = cellRe.exec(rm[1]))) {
      const attrStr = cm[1] ?? cm[3] ?? "";
      const body = cm[2] ?? "";
      const ref = /\br="([^"]+)"/i.exec(attrStr)?.[1];
      const type = /\bt="([^"]+)"/i.exec(attrStr)?.[1] || "";
      const colIdx = ref ? colRefToIndex(ref) : autoCol;
      if (colIdx < 0) continue;
      autoCol = colIdx + 1;
      let val = "";
      if (type === "s") {
        const sIdx = parseInt(/<v[^>]*>([\s\S]*?)<\/v>/i.exec(body)?.[1] || "", 10);
        val = Number.isInteger(sIdx) && sharedStrings[sIdx] !== undefined ? sharedStrings[sIdx] : "";
      } else if (type === "inlineStr") {
        const parts = [];
        const tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/gi;
        let tm;
        while ((tm = tRe.exec(body))) parts.push(decodeXmlEntities(tm[1]));
        val = parts.join("");
      } else if (type === "b") {
        const rawB = (/<v[^>]*>([\s\S]*?)<\/v>/i.exec(body)?.[1] || "").trim();
        val = rawB === "1" ? "Evet" : rawB === "0" ? "Hayır" : rawB;
      } else {
        const vMatch = /<v[^>]*>([\s\S]*?)<\/v>/i.exec(body);
        val = vMatch ? decodeXmlEntities(vMatch[1]).trim() : "";
      }
      cells[colIdx] = String(val).trim();
    }
    const dense = Array.from({ length: cells.length }, (_, i) => cells[i] ?? "");
    if (dense.some(c => c !== "")) rows.push(dense);
  }
  return rows;
}

export function parseXlsxBuffer(buf, { maxRows = DEFAULT_MAX_ROWS, maxCols = DEFAULT_MAX_COLS } = {}) {
  if (!Buffer.isBuffer(buf) || buf.length < 22) {
    throw new Error("Geçersiz Excel (.xlsx) dosyası.");
  }
  if (buf.length > MAX_XLSX_BYTES) {
    throw new Error("Excel dosyası çok büyük (en fazla 2,5 MB).");
  }
  if (buf.readUInt32LE(0) !== 0x04034b50) {
    throw new Error("Dosya geçerli bir .xlsx (ZIP) biçiminde değil. Eski .xls dosyalarını CSV olarak kaydedin.");
  }
  const entries = readZipEntries(buf, name =>
    name === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/i.test(name)
  );
  const sheetNames = [...entries.keys()].filter(n => /^xl\/worksheets\/sheet\d+\.xml$/i.test(n)).sort();
  if (!sheetNames.length) {
    throw new Error("Excel dosyasında okunabilir çalışma sayfası bulunamadı.");
  }
  const sheetKey = entries.has("xl/worksheets/sheet1.xml") ? "xl/worksheets/sheet1.xml" : sheetNames[0];
  const sharedStrings = parseSharedStrings(entries.get("xl/sharedStrings.xml") || "");
  const parsedRows = parseWorksheetRows(entries.get(sheetKey), sharedStrings);
  if (!parsedRows.length) return { headers: [], rows: [], totalRows: 0, sheetName: sheetKey };

  const colCount = Math.min(maxCols, Math.max(1, ...parsedRows.map(r => r.length)));
  const headers = Array.from({ length: colCount }, (_, i) => parsedRows[0][i] || `Sütun ${i + 1}`);
  const dataRows = parsedRows.slice(1);
  return {
    headers,
    rows: dataRows.slice(0, maxRows).map(r => Array.from({ length: colCount }, (_, i) => String(r[i] ?? ""))),
    totalRows: dataRows.length,
    sheetName: sheetKey
  };
}

export function extractGoogleSheetRef(rawInput) {
  const input = String(rawInput ?? "").trim();
  if (!input) return { ok: false, error: "Google E-Tablo bağlantısı veya kimliği girin." };
  if (/^[a-zA-Z0-9_-]{15,80}$/.test(input)) return { ok: true, id: input, gid: "" };
  let url;
  try {
    url = new URL(input);
  } catch {
    return { ok: false, error: "Geçersiz Google E-Tablo adresi." };
  }
  if (url.protocol !== "https:" || url.hostname.toLowerCase() !== "docs.google.com") {
    return { ok: false, error: "Yalnız docs.google.com/spreadsheets bağlantıları kabul edilir." };
  }
  const idMatch = /^\/spreadsheets\/d\/([a-zA-Z0-9_-]{15,80})(?:\/|$)/.exec(url.pathname);
  if (!idMatch) {
    return { ok: false, error: "Google E-Tablo kimliği URL içinde bulunamadı." };
  }
  const gidRaw = url.searchParams.get("gid") || /(?:^|&)gid=(\d{1,15})(?:&|$)/.exec(url.hash.replace(/^#/, ""))?.[1] || "";
  const gid = /^\d{1,15}$/.test(gidRaw) ? gidRaw : "";
  return { ok: true, id: idMatch[1], gid };
}

export async function fetchPublicGoogleSheetCsv(rawInput, { fetcher = fetch } = {}) {
  const ref = extractGoogleSheetRef(rawInput);
  if (!ref.ok) throw new Error(ref.error);
  const exportUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(ref.id)}/export?format=csv${ref.gid ? "&gid=" + encodeURIComponent(ref.gid) : ""}`;
  const res = await fetcher(exportUrl, {
    method: "GET",
    redirect: "follow",
    signal: AbortSignal.timeout(12000),
    headers: { Accept: "text/csv,text/plain;q=0.9,*/*;q=0.1" }
  });
  if (res.status === 401 || res.status === 403 || res.status === 404) {
    throw new Error("Bu Google E-Tablo herkese açık değil. 'Bağlantıya sahip herkes görüntüleyebilir' yapın ya da Dosya → İndir → CSV/XLSX ile yükleyin.");
  }
  if (!res.ok) {
    throw new Error(`Google E-Tablo alınamadı (HTTP ${res.status}).`);
  }
  const text = await res.text();
  if (/^\s*(?:<!doctype\s+html|<html\b)/i.test(text)) {
    throw new Error("Bu Google E-Tablo herkese açık değil. 'Bağlantıya sahip herkes görüntüleyebilir' yapın ya da Dosya → İndir → CSV/XLSX ile yükleyin.");
  }
  return { ...ref, csvText: text };
}

function detectColumnType(label, values) {
  const nonEmpty = values.map(v => String(v ?? "").trim()).filter(Boolean);
  const l = String(label || "").toLocaleLowerCase("tr");

  if (/(?:e-?posta|email|mail)/i.test(l)) return "email";
  if (/(?:telefon|\btel\b|gsm|phone|cep)/i.test(l)) return "phone";
  if (/(?:tutar|fiyat|ücret|ucret|bakiye|gelir|gider|ciro|maliyet|borç|alacak|miktar\s*\(|₺|\btl\b|\btry\b|\busd\b|\beur\b|price|amount|budget)/i.test(l)) {
    const numHits = nonEmpty.filter(v => parseLocaleNumber(v) !== null).length;
    if (!nonEmpty.length || numHits / nonEmpty.length >= 0.6) return "currency";
  }
  if (/(?:tarih|vade|termin|başlangıç|bitiş|date|created)/i.test(l)) {
    const dateHits = nonEmpty.filter(isDateLike).length;
    if (!nonEmpty.length || dateHits / nonEmpty.length >= 0.6) return "date";
  }
  if (/(?:web|site|url|link|bağlantı|adres\s*\(url\))/i.test(l)) {
    const urlHits = nonEmpty.filter(v => /^https?:\/\//i.test(v)).length;
    if (nonEmpty.length && urlHits / nonEmpty.length >= 0.6) return "url";
  }

  if (!nonEmpty.length) {
    if (/(?:durum|statü|statu|aşama|asama|öncelik|oncelik|kategori|tür|departman|şehir|sehir|status)/i.test(l)) return "status";
    return "text";
  }

  const boolHits = nonEmpty.filter(v => /^(evet|hayır|hayir|true|false|aktif|pasif|var|yok)$/i.test(v)).length;
  if (boolHits / nonEmpty.length >= 0.8) return "boolean";

  const emailHits = nonEmpty.filter(v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)).length;
  if (emailHits / nonEmpty.length >= 0.7) return "email";

  const urlHits = nonEmpty.filter(v => /^https?:\/\/\S+$/i.test(v)).length;
  if (urlHits / nonEmpty.length >= 0.7) return "url";

  const dateHits = nonEmpty.filter(isDateLike).length;
  if (dateHits / nonEmpty.length >= 0.7) return "date";

  const phoneHits = nonEmpty.filter(v => /^\+?[\d\s()-]{8,18}$/.test(v) && (v.match(/\d/g) || []).length >= 9).length;
  if (phoneHits / nonEmpty.length >= 0.7) return "phone";

  const numHits = nonEmpty.filter(v => parseLocaleNumber(v) !== null).length;
  if (numHits / nonEmpty.length >= 0.8) return "number";

  const unique = new Set(nonEmpty);
  if (/(?:durum|statü|statu|aşama|asama|öncelik|oncelik|kategori|tür|departman|şehir|sehir|status)/i.test(l) && unique.size <= 12) {
    return "status";
  }
  if (nonEmpty.length >= 4 && unique.size >= 2 && unique.size <= 6 && unique.size < nonEmpty.length * 0.7) {
    return "status";
  }
  return "text";
}

function isDateLike(val) {
  const s = String(val ?? "").trim();
  return /^\d{4}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2})?$/.test(s)
    || /^\d{1,2}[./-]\d{1,2}[./-]\d{4}$/.test(s);
}

function normalizeDate(val) {
  const s = String(val ?? "").trim();
  if (!s) return "";
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const tr = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(s);
  if (tr) return `${tr[3]}-${tr[2].padStart(2, "0")}-${tr[1].padStart(2, "0")}`;
  return s;
}

function normalizeValue(raw, type) {
  const s = String(raw ?? "").trim();
  if (!s) return type === "number" || type === "currency" ? 0 : "";
  if (type === "number" || type === "currency") {
    const n = parseLocaleNumber(s);
    return n === null ? 0 : n;
  }
  if (type === "date") return normalizeDate(s);
  if (type === "boolean") return /^(evet|true|aktif|var|1)$/i.test(s) ? "Evet" : "Hayır";
  return s;
}

export function inferSheetSchema(headers, rawRows, opts = {}) {
  const title = String(opts.title || "Tablo Uygulaması").trim().slice(0, 80) || "Tablo Uygulaması";
  const requireAuth = opts.requireAuth !== false;
  const overrides = Array.isArray(opts.overrideColumns) ? opts.overrideColumns : [];
  const usedKeys = new Set();

  const columns = headers.map((rawLabel, i) => {
    const ov = overrides.find(o => o && (o.index === i || (o.key && o.key === slugKey(rawLabel, `alan_${i + 1}`)))) || {};
    const label = String(ov.label || rawLabel || `Sütun ${i + 1}`).trim().slice(0, 48) || `Sütun ${i + 1}`;
    let key = slugKey(ov.key || rawLabel, `alan_${i + 1}`);
    if (usedKeys.has(key)) {
      let n = 2;
      while (usedKeys.has(`${key}_${n}`)) n++;
      key = `${key}_${n}`;
    }
    usedKeys.add(key);

    const colValues = rawRows.map(r => r?.[i] ?? "");
    const detected = detectColumnType(label, colValues);
    const type = VALID_TYPES.has(ov.type) ? ov.type : detected;
    const options = type === "status"
      ? [...new Set(colValues.map(v => String(v ?? "").trim()).filter(Boolean))].slice(0, 16)
      : [];
    return { index: i, key, label, type, options };
  });

  const records = rawRows.map((row, rIdx) => {
    const rec = { id: `row_${rIdx + 1}` };
    for (const col of columns) {
      rec[col.key] = normalizeValue(row?.[col.index] ?? "", col.type);
    }
    return rec;
  });

  const metricCol = columns.find(c => c.type === "currency") || columns.find(c => c.type === "number") || null;
  let metricSummary = null;
  if (metricCol && records.length) {
    const nums = records.map(r => Number(r[metricCol.key]) || 0);
    const sum = nums.reduce((a, b) => a + b, 0);
    metricSummary = {
      key: metricCol.key,
      label: metricCol.label,
      type: metricCol.type,
      sum: Math.round(sum * 100) / 100,
      avg: Math.round((sum / nums.length) * 100) / 100
    };
  }

  const statusCol = columns.find(c => c.type === "status") || null;
  let statusSummary = null;
  if (statusCol) {
    const counts = {};
    for (const r of records) {
      const k = String(r[statusCol.key] || "Belirtilmedi");
      counts[k] = (counts[k] || 0) + 1;
    }
    const topEntry = Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || null;
    statusSummary = {
      key: statusCol.key,
      label: statusCol.label,
      counts,
      top: topEntry ? { label: topEntry[0], count: topEntry[1] } : null
    };
  }

  const rawColSlug = slugKey(opts.collectionName || title, "kayitlar");
  const cleanBase = rawColSlug.replace(/^(?:my_|private_)/i, "").slice(0, 36) || "kayitlar";
  const collectionName = requireAuth ? `my_${cleanBase}` : cleanBase;

  return {
    title,
    collectionName,
    requireAuth,
    columns: columns.map(({ key, label, type, options }) => ({ key, label, type, options })),
    records,
    rowCount: records.length,
    kpis: {
      totalCount: records.length,
      metric: metricSummary,
      status: statusSummary
    }
  };
}

function safeJsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function escapeHtmlText(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildSheetAppHtml(schema, records = [], opts = {}) {
  const title = String(schema?.title || opts.title || "Tablo Uygulaması").slice(0, 80);
  const collectionName = String(schema?.collectionName || "my_kayitlar");
  const requireAuth = schema?.requireAuth !== false;
  const columns = Array.isArray(schema?.columns) ? schema.columns : [];
  const seedRows = Array.isArray(records) ? records.slice(0, DEFAULT_MAX_ROWS) : [];
  const safeTitle = escapeHtmlText(title);
  const configJson = safeJsonForScript({ title, collectionName, requireAuth, columns });
  const seedJson = safeJsonForScript(seedRows);

  return `<!doctype html>
<html lang="tr" data-theme="light">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${safeTitle}</title>
<style>
:root{
  --bg:#f4f6f5;--surface:#ffffff;--surface-2:#f0f3f1;--ink:#13201b;--muted:#52635d;
  --line:#d8e0dc;--accent:#0f766e;--accent-ink:#ffffff;--danger:#b42318;--ok:#067647;--warn:#b54708;
}
[data-theme="dark"]{
  --bg:#0e1412;--surface:#151e1b;--surface-2:#1c2824;--ink:#eef3f1;--muted:#9ab0a7;
  --line:#283732;--accent:#14b8a6;--accent-ink:#071b18;--danger:#f97066;--ok:#32d583;--warn:#fdb022;
}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;min-height:100vh}
button,input,select,textarea{font:inherit;color:inherit}
button{cursor:pointer}
.app{max-width:1240px;margin:0 auto;padding:20px clamp(14px,3vw,28px) 48px}
.topbar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding-bottom:16px;border-bottom:1px solid var(--line)}
.brand{display:grid;gap:2px}
.brand h1{margin:0;font-size:clamp(20px,2.4vw,26px);letter-spacing:-.02em;font-weight:750}
.brand small{color:var(--muted);font-size:12.5px}
.actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;padding:0 14px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);font-weight:600;font-size:13px}
.btn:hover{background:var(--surface-2)}
.btn-primary{background:var(--accent);border-color:transparent;color:var(--accent-ink)}
.btn-primary:hover{filter:brightness(1.06)}
.btn-danger{color:var(--danger)}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin:18px 0}
.kpi{padding:16px 18px;border:1px solid var(--line);border-radius:12px;background:var(--surface);display:grid;gap:4px}
.kpi span{font-size:12px;color:var(--muted);font-weight:600}
.kpi strong{font-size:clamp(20px,2.6vw,26px);letter-spacing:-.02em;font-weight:750}
.kpi small{font-size:12px;color:var(--muted)}
.toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:14px 0}
.toolbar input,.toolbar select{min-height:38px;padding:0 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface)}
.toolbar .search{flex:1 1 220px;min-width:180px}
.card{border:1px solid var(--line);border-radius:14px;background:var(--surface);overflow:hidden}
.table-wrap{overflow:auto;width:100%}
table{width:100%;border-collapse:collapse;font-size:13px;min-width:620px}
th,td{padding:11px 14px;text-align:left;border-bottom:1px solid var(--line);vertical-align:middle}
th{background:var(--surface-2);color:var(--muted);font-weight:650;font-size:12px;white-space:nowrap;user-select:none}
th button{background:none;border:0;padding:0;color:inherit;font-weight:inherit;display:inline-flex;align-items:center;gap:4px}
tr:last-child td{border-bottom:0}
tbody tr:hover{background:color-mix(in srgb,var(--accent) 4%,transparent)}
.pill{display:inline-flex;align-items:center;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:600;background:var(--surface-2);border:1px solid var(--line)}
.row-ops{display:flex;gap:6px;white-space:nowrap}
.row-ops button{min-height:30px;padding:0 10px;font-size:12px;border-radius:8px;border:1px solid var(--line);background:var(--surface)}
.row-ops button:hover{background:var(--surface-2)}
.empty{padding:40px 20px;text-align:center;color:var(--muted)}
.auth-wrap{min-height:100vh;display:grid;place-items:center;padding:20px}
.auth-card{width:100%;max-width:400px;padding:28px;border:1px solid var(--line);border-radius:16px;background:var(--surface);display:grid;gap:14px}
.auth-card h1{margin:0;font-size:22px;font-weight:750}
.auth-card p{margin:0;color:var(--muted);font-size:13px}
.field{display:grid;gap:6px;font-size:12.5px;font-weight:600}
.field input,.field select,.field textarea{width:100%;min-height:40px;padding:8px 11px;border:1px solid var(--line);border-radius:10px;background:var(--surface);font-weight:400}
.err{color:var(--danger);font-size:12.5px;min-height:16px}
.backdrop{position:fixed;inset:0;background:rgb(0 0 0 / .48);display:grid;place-items:center;padding:16px;z-index:40}
.backdrop[hidden]{display:none}
.modal{width:100%;max-width:540px;max-height:90vh;overflow:auto;padding:22px;border:1px solid var(--line);border-radius:16px;background:var(--surface);display:grid;gap:14px}
.modal-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
.modal-head h2{margin:0;font-size:17px}
.modal-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}
.modal-foot{display:flex;justify-content:flex-end;gap:8px;padding-top:6px;border-top:1px solid var(--line)}
.toast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);padding:9px 16px;border-radius:999px;background:var(--ink);color:var(--bg);font-size:13px;font-weight:600;z-index:60}
.toast[hidden]{display:none}
.lnk{color:var(--accent);text-decoration:none}
.lnk:hover{text-decoration:underline}
.mode-tag{font-size:11.5px;color:var(--muted)}
@media (max-width:640px){.btn,.toolbar input,.toolbar select,.field input,.field select{min-height:44px}.row-ops button{min-height:36px}}
</style>
</head>
<body>
<div id="authView" class="auth-wrap" hidden>
  <form id="authForm" class="auth-card">
    <h1 id="authTitle">${safeTitle}</h1>
    <p id="authDesc">Verilerinize güvenle erişmek için giriş yapın veya yeni hesap oluşturun.</p>
    <label class="field" id="nameField" hidden><span>Ad soyad</span><input id="authName" type="text" autocomplete="name" aria-label="Ad soyad"/></label>
    <label class="field"><span>E-posta</span><input id="authEmail" type="email" required autocomplete="email" aria-label="E-posta"/></label>
    <label class="field"><span>Şifre</span><input id="authPass" type="password" required minlength="6" autocomplete="current-password" aria-label="Şifre"/></label>
    <div id="authErr" class="err" role="alert"></div>
    <button type="submit" id="authSubmit" class="btn btn-primary">Giriş yap</button>
    <button type="button" id="authToggle" class="btn">Hesabım yok, kayıt ol</button>
  </form>
</div>

<main id="appView" class="app" hidden>
  <header class="topbar">
    <div class="brand">
      <h1 id="appTitle">${safeTitle}</h1>
      <small id="appMeta">Kayıtlar yükleniyor…</small>
    </div>
    <div class="actions">
      <button type="button" id="themeBtn" class="btn" aria-label="Temayı değiştir">Koyu tema</button>
      <button type="button" id="csvBtn" class="btn">CSV indir</button>
      <button type="button" id="addBtn" class="btn btn-primary">+ Yeni kayıt</button>
      <button type="button" id="logoutBtn" class="btn" hidden>Çıkış</button>
    </div>
  </header>
  <section id="kpiGrid" class="kpis" aria-label="Özet göstergeler"></section>
  <section class="toolbar" aria-label="Arama ve filtreleme">
    <input id="searchInput" class="search" type="search" placeholder="Kayıtlarda ara…" aria-label="Kayıtlarda ara"/>
    <select id="statusFilter" aria-label="Duruma göre filtrele" hidden><option value="">Tüm durumlar</option></select>
    <span id="storeMode" class="mode-tag"></span>
  </section>
  <section class="card">
    <div class="table-wrap">
      <table>
        <thead id="tblHead"></thead>
        <tbody id="tblBody"></tbody>
      </table>
    </div>
    <div id="emptyState" class="empty" hidden>Eşleşen kayıt bulunamadı.</div>
  </section>
</main>

<div id="modalBackdrop" class="backdrop" hidden>
  <form id="recordForm" class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
    <div class="modal-head">
      <h2 id="modalTitle">Yeni kayıt</h2>
      <button type="button" id="modalClose" class="btn" aria-label="Kapat">Kapat</button>
    </div>
    <div id="modalFields" class="modal-grid"></div>
    <div id="modalErr" class="err" role="alert"></div>
    <div class="modal-foot">
      <button type="button" id="modalCancel" class="btn">Vazgeç</button>
      <button type="submit" class="btn btn-primary">Kaydet</button>
    </div>
  </form>
</div>
<div id="toast" class="toast" role="status" aria-live="polite" hidden></div>

<script>
(function(){
  const CFG = ${configJson};
  const INITIAL_ROWS = ${seedJson};
  const LS_KEY = "gm_sheet_app:" + CFG.collectionName;
  const SEED_KEY = "gm_sheet_seeded:" + CFG.collectionName;
  const state = { rows: [], query: "", status: "", sortKey: "", sortDir: "asc", editId: null, authMode: "login", user: null, usingCloud: false };
  const statusCol = CFG.columns.find(c => c.type === "status") || null;
  const metricCol = CFG.columns.find(c => c.type === "currency") || CFG.columns.find(c => c.type === "number") || null;

  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  const safeUrl = v => /^(https?:\\/\\/|mailto:|tel:)/i.test(String(v || "").trim()) ? String(v).trim() : "";
  const fmtMoney = n => Number(n || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
  const fmtNum = n => Number(n || 0).toLocaleString("tr-TR", { maximumFractionDigits: 2 });

  function notify(msg){
    const el = $("toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(notify._t);
    notify._t = setTimeout(() => { el.hidden = true; }, 2600);
  }

  function getStore(){
    const hasCloud = Boolean(window.GitmappDB && typeof window.GitmappDB.collection === "function");
    if (hasCloud) {
      const col = CFG.requireAuth && typeof window.GitmappDB.privateCollection === "function"
        ? window.GitmappDB.privateCollection(CFG.collectionName)
        : window.GitmappDB.collection(CFG.collectionName);
      return {
        cloud: true,
        list: () => col.list({ limit: 500 }),
        create: d => col.create(d),
        update: (id, p) => col.update(id, p),
        remove: id => col.remove(id)
      };
    }
    const read = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || "[]"); } catch { return []; } };
    const write = arr => { try { localStorage.setItem(LS_KEY, JSON.stringify(arr)); } catch {} };
    return {
      cloud: false,
      list: async () => read(),
      create: async d => { const arr = read(); const item = { ...d, id: d.id || ("id_" + Math.random().toString(36).slice(2, 10)) }; arr.unshift(item); write(arr); return item; },
      update: async (id, p) => { const arr = read(); const i = arr.findIndex(x => x.id === id); if (i < 0) throw new Error("Kayıt bulunamadı"); arr[i] = { ...arr[i], ...p, id }; write(arr); return arr[i]; },
      remove: async id => { write(read().filter(x => x.id !== id)); return true; }
    };
  }

  async function loadRows(){
    const store = getStore();
    state.usingCloud = store.cloud;
    let items = [];
    try {
      const res = await store.list();
      items = Array.isArray(res) ? res : (Array.isArray(res?.items) ? res.items : []);
    } catch {
      items = [];
    }
    if (!items.length && INITIAL_ROWS.length && !localStorage.getItem(SEED_KEY)) {
      localStorage.setItem(SEED_KEY, "1");
      const created = [];
      for (const row of INITIAL_ROWS) {
        const clean = {};
        for (const c of CFG.columns) clean[c.key] = row[c.key] ?? "";
        try { created.push(await store.create(clean)); } catch {}
      }
      if (created.length) items = created;
    }
    state.rows = items;
    $("storeMode").textContent = store.cloud ? (CFG.requireAuth ? "GitmappDB · Kişisel" : "GitmappDB") : "Yerel kayıt";
    populateStatusFilter();
    render();
  }

  function populateStatusFilter(){
    const sel = $("statusFilter");
    if (!statusCol) { sel.hidden = true; return; }
    const opts = new Set(statusCol.options || []);
    for (const r of state.rows) { const v = String(r[statusCol.key] || "").trim(); if (v) opts.add(v); }
    const prev = state.status;
    sel.innerHTML = '<option value="">Tüm durumlar (' + esc(statusCol.label) + ')</option>' +
      [...opts].map(v => '<option value="' + esc(v) + '">' + esc(v) + '</option>').join("");
    sel.value = prev;
    sel.hidden = opts.size === 0;
  }

  function filteredRows(){
    const q = state.query.trim().toLocaleLowerCase("tr");
    let list = state.rows.filter(r => {
      if (statusCol && state.status && String(r[statusCol.key] || "") !== state.status) return false;
      if (!q) return true;
      return CFG.columns.some(c => String(r[c.key] ?? "").toLocaleLowerCase("tr").includes(q));
    });
    if (state.sortKey) {
      const col = CFG.columns.find(c => c.key === state.sortKey);
      const dir = state.sortDir === "desc" ? -1 : 1;
      list = list.slice().sort((a, b) => {
        if (col && (col.type === "number" || col.type === "currency")) {
          return ((Number(a[state.sortKey]) || 0) - (Number(b[state.sortKey]) || 0)) * dir;
        }
        return String(a[state.sortKey] ?? "").localeCompare(String(b[state.sortKey] ?? ""), "tr") * dir;
      });
    }
    return list;
  }

  function formatCell(col, value){
    if (value === null || value === undefined || value === "") return "—";
    if (col.type === "currency") return esc(fmtMoney(value));
    if (col.type === "number") return esc(fmtNum(value));
    if (col.type === "status") return '<span class="pill">' + esc(value) + '</span>';
    if (col.type === "email") {
      const href = safeUrl("mailto:" + value);
      return href ? '<a class="lnk" href="' + esc(href) + '">' + esc(value) + '</a>' : esc(value);
    }
    if (col.type === "phone") {
      const href = safeUrl("tel:" + String(value).replace(/[^+\\d]/g, ""));
      return href ? '<a class="lnk" href="' + esc(href) + '">' + esc(value) + '</a>' : esc(value);
    }
    if (col.type === "url") {
      const href = safeUrl(value);
      return href ? '<a class="lnk" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">Bağlantı</a>' : esc(value);
    }
    return esc(value);
  }

  function renderKpis(list){
    const cards = [
      { label: "Toplam kayıt", value: String(list.length), sub: list.length === state.rows.length ? "Tüm kayıtlar" : state.rows.length + " kayıttan filtrelendi" }
    ];
    if (metricCol) {
      const sum = list.reduce((a, r) => a + (Number(r[metricCol.key]) || 0), 0);
      const avg = list.length ? sum / list.length : 0;
      const fmt = metricCol.type === "currency" ? fmtMoney : fmtNum;
      cards.push({ label: "Toplam · " + metricCol.label, value: fmt(sum), sub: "Ortalama: " + fmt(avg) });
    }
    if (statusCol) {
      const counts = {};
      for (const r of list) { const k = String(r[statusCol.key] || "Belirtilmedi"); counts[k] = (counts[k] || 0) + 1; }
      const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
      cards.push({ label: "Öne çıkan · " + statusCol.label, value: top ? top[0] : "—", sub: top ? top[1] + " kayıt" : "Veri yok" });
    }
    $("kpiGrid").innerHTML = cards.map(c => '<div class="kpi"><span>' + esc(c.label) + '</span><strong>' + esc(c.value) + '</strong><small>' + esc(c.sub) + '</small></div>').join("");
  }

  function render(){
    const list = filteredRows();
    $("appMeta").textContent = state.rows.length + " kayıt · " + CFG.columns.length + " sütun" + (state.user ? " · " + (state.user.name || state.user.email) : "");
    renderKpis(list);
    $("tblHead").innerHTML = "<tr>" + CFG.columns.map(c => {
      const arrow = state.sortKey === c.key ? (state.sortDir === "asc" ? " ▲" : " ▼") : "";
      return '<th><button type="button" data-sort="' + esc(c.key) + '">' + esc(c.label) + arrow + '</button></th>';
    }).join("") + "<th>İşlem</th></tr>";

    $("tblBody").innerHTML = list.map(r => "<tr>" + CFG.columns.map(c => "<td>" + formatCell(c, r[c.key]) + "</td>").join("") +
      '<td><div class="row-ops"><button type="button" data-edit="' + esc(r.id) + '">Düzenle</button><button type="button" class="btn-danger" data-del="' + esc(r.id) + '">Sil</button></div></td></tr>').join("");
    $("emptyState").hidden = list.length > 0;
  }

  function openModal(record){
    state.editId = record ? record.id : null;
    $("modalTitle").textContent = record ? "Kaydı düzenle" : "Yeni kayıt";
    $("modalErr").textContent = "";
    $("modalFields").innerHTML = CFG.columns.map(c => {
      const val = record ? (record[c.key] ?? "") : "";
      if (c.type === "status") {
        const opts = [...new Set([...(c.options || []), ...(val ? [String(val)] : [])])];
        if (opts.length) {
          return '<label class="field"><span>' + esc(c.label) + '</span><select name="' + esc(c.key) + '">' +
            opts.map(o => '<option value="' + esc(o) + '"' + (String(val) === o ? " selected" : "") + '>' + esc(o) + '</option>').join("") + '</select></label>';
        }
      }
      if (c.type === "boolean") {
        return '<label class="field"><span>' + esc(c.label) + '</span><select name="' + esc(c.key) + '"><option value="Evet"' + (val === "Evet" ? " selected" : "") + '>Evet</option><option value="Hayır"' + (val === "Hayır" ? " selected" : "") + '>Hayır</option></select></label>';
      }
      const typeMap = { currency: "number", number: "number", date: "date", email: "email", phone: "tel", url: "url" };
      const inputType = typeMap[c.type] || "text";
      const step = inputType === "number" ? ' step="any"' : "";
      return '<label class="field"><span>' + esc(c.label) + '</span><input name="' + esc(c.key) + '" type="' + inputType + '"' + step + ' value="' + esc(val) + '"/></label>';
    }).join("");
    $("modalBackdrop").hidden = false;
  }

  function closeModal(){ $("modalBackdrop").hidden = true; state.editId = null; }

  function exportCsv(){
    const list = filteredRows();
    const q = v => '"' + String(v ?? "").replace(/"/g, '""') + '"';
    const lines = [CFG.columns.map(c => q(c.label)).join(";")];
    for (const r of list) lines.push(CFG.columns.map(c => q(r[c.key])).join(";"));
    const blob = new Blob(["\\uFEFF" + lines.join("\\r\\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = CFG.collectionName + ".csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    notify("CSV dosyası indirildi");
  }

  function wireEvents(){
    $("themeBtn").addEventListener("click", () => {
      const root = document.documentElement;
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      $("themeBtn").textContent = next === "dark" ? "Açık tema" : "Koyu tema";
    });
    $("csvBtn").addEventListener("click", exportCsv);
    $("addBtn").addEventListener("click", () => openModal(null));
    $("modalClose").addEventListener("click", closeModal);
    $("modalCancel").addEventListener("click", closeModal);
    $("searchInput").addEventListener("input", e => { state.query = e.target.value; render(); });
    $("statusFilter").addEventListener("change", e => { state.status = e.target.value; render(); });
    $("tblHead").addEventListener("click", e => {
      const btn = e.target.closest("button[data-sort]");
      if (!btn) return;
      const k = btn.getAttribute("data-sort");
      if (state.sortKey === k) state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
      else { state.sortKey = k; state.sortDir = "asc"; }
      render();
    });
    $("tblBody").addEventListener("click", async e => {
      const editBtn = e.target.closest("button[data-edit]");
      if (editBtn) {
        const id = editBtn.getAttribute("data-edit");
        const rec = state.rows.find(x => x.id === id);
        if (rec) openModal(rec);
        return;
      }
      const delBtn = e.target.closest("button[data-del]");
      if (delBtn) {
        const id = delBtn.getAttribute("data-del");
        if (!confirm("Bu kaydı silmek istediğinize emin misiniz?")) return;
        try {
          await getStore().remove(id);
          state.rows = state.rows.filter(x => x.id !== id);
          populateStatusFilter();
          render();
          notify("Kayıt silindi");
        } catch (err) {
          notify(err?.message || "Silinemedi");
        }
      }
    });
    $("recordForm").addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = {};
      for (const c of CFG.columns) {
        const raw = String(fd.get(c.key) ?? "").trim();
        data[c.key] = (c.type === "number" || c.type === "currency") ? (Number(raw) || 0) : raw;
      }
      try {
        const store = getStore();
        if (state.editId) {
          const updated = await store.update(state.editId, data);
          state.rows = state.rows.map(x => x.id === state.editId ? (updated || { ...x, ...data }) : x);
          notify("Kayıt güncellendi");
        } else {
          const created = await store.create(data);
          state.rows.unshift(created);
          notify("Kayıt eklendi");
        }
        closeModal();
        populateStatusFilter();
        render();
      } catch (err) {
        $("modalErr").textContent = err?.message || "Kayıt kaydedilemedi";
      }
    });
    $("logoutBtn").addEventListener("click", async () => {
      try { await window.GitmappAuth?.logout(); } catch {}
      state.user = null;
      state.rows = [];
      showAuth();
    });
    $("authToggle").addEventListener("click", () => {
      state.authMode = state.authMode === "login" ? "register" : "login";
      const reg = state.authMode === "register";
      $("nameField").hidden = !reg;
      $("authSubmit").textContent = reg ? "Hesap oluştur" : "Giriş yap";
      $("authToggle").textContent = reg ? "Zaten hesabım var, giriş yap" : "Hesabım yok, kayıt ol";
      $("authErr").textContent = "";
    });
    $("authForm").addEventListener("submit", async e => {
      e.preventDefault();
      $("authErr").textContent = "";
      const email = $("authEmail").value.trim();
      const password = $("authPass").value;
      const name = $("authName").value.trim();
      try {
        const res = state.authMode === "register"
          ? await window.GitmappAuth.register({ email, password, name })
          : await window.GitmappAuth.login({ email, password });
        state.user = res?.user || { email, name };
        showApp();
        await loadRows();
      } catch (err) {
        $("authErr").textContent = err?.message || "Giriş başarısız";
      }
    });
  }

  function showAuth(){
    $("appView").hidden = true;
    $("authView").hidden = false;
  }
  function showApp(){
    $("authView").hidden = true;
    $("appView").hidden = false;
    $("logoutBtn").hidden = !(CFG.requireAuth && window.GitmappAuth);
  }

  async function boot(){
    wireEvents();
    if (CFG.requireAuth && window.GitmappAuth && typeof window.GitmappAuth.me === "function") {
      try {
        const me = await window.GitmappAuth.me();
        if (me) { state.user = me; showApp(); await loadRows(); return; }
        showAuth(); return;
      } catch {
        showAuth(); return;
      }
    }
    showApp();
    await loadRows();
  }

  boot();
})();
</script>
</body>
</html>`;
}

async function resolveSheetInput(body, { fetcher = fetch } = {}) {
  const csvText = typeof body?.csvText === "string" ? body.csvText : "";
  const xlsxBase64 = typeof body?.xlsxBase64 === "string" ? body.xlsxBase64 : "";
  const googleSheetUrl = typeof body?.googleSheetUrl === "string" ? body.googleSheetUrl.trim() : "";
  const fileName = String(body?.fileName || "").trim();
  const inferredTitle = fileName ? fileName.replace(/\.(?:csv|tsv|xlsx)$/i, "").replace(/[_-]+/g, " ").trim() : "";

  if (xlsxBase64) {
    const cleanB64 = xlsxBase64.replace(/^data:[^;]+;base64,/i, "").trim();
    const buf = Buffer.from(cleanB64, "base64");
    const parsed = parseXlsxBuffer(buf);
    return { ...parsed, sourceKind: "xlsx", defaultTitle: inferredTitle || "Excel Uygulaması" };
  }
  if (googleSheetUrl) {
    const fetched = await fetchPublicGoogleSheetCsv(googleSheetUrl, { fetcher });
    const parsed = parseCsvText(fetched.csvText);
    return { ...parsed, sourceKind: "google-sheets", defaultTitle: "Google E-Tablo Uygulaması" };
  }
  if (csvText.trim()) {
    const parsed = parseCsvText(csvText);
    return { ...parsed, sourceKind: "csv", defaultTitle: inferredTitle || "CSV Uygulaması" };
  }
  throw new Error("CSV metni, .xlsx dosyası veya herkese açık Google E-Tablo bağlantısı sağlayın.");
}

export function registerSheetToApp({ route, need, str, HttpErr, fetcher = fetch }) {
  const fail = (code, msg) => {
    if (HttpErr) throw new HttpErr(code, msg);
    const e = new Error(msg);
    e.status = code;
    throw e;
  };
  const cleanStr = typeof str === "function" ? str : (v, max = 120) => String(v ?? "").trim().slice(0, max);

  route("POST", "/api/studio/sheet-app/analyze", async ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    let parsed;
    try {
      parsed = await resolveSheetInput(body || {}, { fetcher });
    } catch (err) {
      fail(400, err?.message || "Tablo okunamadı");
    }
    if (!parsed.headers.length) fail(400, "Tabloda başlık satırı bulunamadı.");
    const schema = inferSheetSchema(parsed.headers, parsed.rows, {
      title: cleanStr(body?.title || parsed.defaultTitle, 80),
      collectionName: cleanStr(body?.collectionName || "", 40),
      requireAuth: body?.requireAuth !== false,
      overrideColumns: Array.isArray(body?.columns) ? body.columns : undefined
    });
    return {
      title: schema.title,
      sourceKind: parsed.sourceKind,
      collectionName: schema.collectionName,
      requireAuth: schema.requireAuth,
      columns: schema.columns,
      previewRows: schema.records.slice(0, 8),
      rowCount: schema.rowCount,
      totalRows: parsed.totalRows,
      kpis: schema.kpis
    };
  });

  route("POST", "/api/studio/sheet-app/generate", async ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    let parsed;
    try {
      parsed = await resolveSheetInput(body || {}, { fetcher });
    } catch (err) {
      fail(400, err?.message || "Tablo okunamadı");
    }
    if (!parsed.headers.length) fail(400, "Tabloda başlık satırı bulunamadı.");
    const schema = inferSheetSchema(parsed.headers, parsed.rows, {
      title: cleanStr(body?.title || parsed.defaultTitle, 80),
      collectionName: cleanStr(body?.collectionName || "", 40),
      requireAuth: body?.requireAuth !== false,
      overrideColumns: Array.isArray(body?.columns) ? body.columns : undefined
    });
    const html = buildSheetAppHtml(schema, schema.records);
    const originality = auditOriginality(html);
    return {
      title: schema.title,
      sourceKind: parsed.sourceKind,
      collectionName: schema.collectionName,
      requireAuth: schema.requireAuth,
      columns: schema.columns,
      rowCount: schema.rowCount,
      totalRows: parsed.totalRows,
      kpis: schema.kpis,
      html,
      originality
    };
  });
}
