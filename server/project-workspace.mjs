// Gitmapp Faz 1+2 (v9.54.0): Çok dosyalı proje çalışma alanı (db/*.sql, server/routes/*.mjs,
// public/*, tests/*.test.mjs), cerrahi dosya düzenleme, hazır B2B ERP/CRM şablonları,
// izole sandbox testi ve AI çok dosyalı otomatik onarım döngüsü.
// K5 uyumu: yalnızca node:* yerleşik modülleri ve göreli ./fullstack-bundle.mjs kullanılır.
import { createHash } from "node:crypto";
import { buildFullstackProjectFiles, verifyFullstackSandbox } from "./fullstack-bundle.mjs";

export const MAX_FILES_PER_APP = 80;
export const MAX_FILE_BYTES = 512 * 1024;
export const MAX_WORKSPACE_BYTES = 4 * 1024 * 1024;

const RESERVED_ROOT_FILES = new Set([
  "server.mjs",
  "server.test.mjs",
  "package.json",
  "Dockerfile",
  "docker-compose.yml",
  ".env.example",
  ".dockerignore",
]);

const ALLOWED_ROOT_DOCS = new Set(["SPEC.md", "AGENTS.md", "README.md"]);

const BLOCKED_PATH_PATTERNS = [
  /(^|\/)\.env($|\.(?!example$))/i,
  /(^|\/)\.git(\/|$)/i,
  /(^|\/)node_modules(\/|$)/i,
  /(^|\/)data(\/|$)/i,
  /\.(sqlite|sqlite3|db|pem|key|p12|pfx)$/i,
];

export function normalizeWorkspacePath(raw) {
  const s = String(raw ?? "").trim().replace(/\\/g, "/");
  if (!s) throw new Error("Dosya yolu boş olamaz.");
  if (s.length > 140) throw new Error("Dosya yolu en fazla 140 karakter olabilir.");
  if (/[\0-\x1f\x7f]/.test(s)) throw new Error("Dosya yolunda geçersiz kontrol karakteri var.");
  if (s.startsWith("/")) throw new Error("Dosya yolu göreli olmalıdır.");
  if (/^[a-zA-Z]:/.test(s)) throw new Error("Mutlak sürücü yolu kabul edilmez.");
  const parts = s.split("/");
  if (parts.length > 5) throw new Error("Dosya yolu en fazla 5 klasör derinliğinde olabilir.");
  if (parts.some((p) => !p || p === "." || p === "..")) throw new Error("Geçersiz dosya yolu segmenti.");
  if (!/^[a-zA-Z0-9._/-]+$/.test(s)) throw new Error("Dosya yolu yalnızca harf, rakam, '.', '_', '-' ve '/' içerebilir.");
  if (RESERVED_ROOT_FILES.has(s)) throw new Error("Ayrılmış sistem dosyası doğrudan düzenlenemez: " + s);
  for (const re of BLOCKED_PATH_PATTERNS) {
    if (re.test(s)) throw new Error("Güvenlik nedeniyle bu dosya yoluna izin verilmiyor: " + s);
  }
  const okDb = /^db\/[a-zA-Z0-9._-]+\.sql$/i.test(s);
  const okRoute = /^server\/routes\/[a-zA-Z0-9._-]+\.mjs$/i.test(s);
  const okTest = /^tests\/[a-zA-Z0-9._-]+\.test\.mjs$/i.test(s);
  const okDoc = /^docs\/[a-zA-Z0-9._-]+\.md$/i.test(s);
  const okPublic = /^public\/[a-zA-Z0-9._/-]+$/i.test(s);
  const okRootDoc = ALLOWED_ROOT_DOCS.has(s);
  if (!okDb && !okRoute && !okTest && !okDoc && !okPublic && !okRootDoc) {
    throw new Error("İzin verilen alanlar: db/*.sql, server/routes/*.mjs, public/*, tests/*.test.mjs, docs/*.md, SPEC.md, AGENTS.md, README.md");
  }
  return s;
}

export function validateMigrationSql(sql) {
  const txt = String(sql ?? "");
  if (/\bATTACH\s+DATABASE\b/i.test(txt)) throw new Error("SQL migrasyonunda ATTACH DATABASE yasaktır.");
  if (/\bLOAD_EXTENSION\b/i.test(txt)) throw new Error("SQL migrasyonunda LOAD_EXTENSION yasaktır.");
  if (/\bPRAGMA\s+writable_schema\b/i.test(txt)) throw new Error("SQL migrasyonunda PRAGMA writable_schema yasaktır.");
  return txt;
}

export function classifyWorkspacePath(p) {
  if (/^db\/.+\.sql$/i.test(p)) return "migration";
  if (/^server\/routes\/.+\.mjs$/i.test(p)) return "route";
  if (/^tests\/.+\.test\.mjs$/i.test(p)) return "test";
  if (/^public\//i.test(p)) return "public";
  return "doc";
}

function sha256Hex(s) {
  return createHash("sha256").update(String(s ?? ""), "utf8").digest("hex");
}

export function parseWorkspaceAiOps(text) {
  const raw = String(text ?? "").trim();
  if (!raw) throw new Error("Yapay zekâ yanıtı boş döndü.");
  const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fence ? fence[1] : raw).trim();
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace < 0 || lastBrace <= firstBrace) throw new Error("Yapay zekâ yanıtında geçerli JSON bulunamadı.");
  let parsed;
  try {
    parsed = JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
  } catch (err) {
    throw new Error("Yapay zekâ JSON çıktısı çözümlenemedi: " + err.message);
  }
  const ops = Array.isArray(parsed?.ops) ? parsed.ops : [];
  if (!ops.length) throw new Error("Yapay zekâ uygulanabilir dosya işlemi (ops) döndürmedi.");
  const cleanOps = [];
  for (const op of ops.slice(0, 20)) {
    const kind = String(op?.op || "").trim().toLowerCase();
    const p = normalizeWorkspacePath(op?.path);
    if (kind === "write") {
      cleanOps.push({ op: "write", path: p, content: String(op?.content ?? "") });
    } else if (kind === "patch") {
      cleanOps.push({
        op: "patch",
        path: p,
        search: String(op?.search ?? ""),
        replace: String(op?.replace ?? ""),
        replaceAll: !!op?.replaceAll,
      });
    } else if (kind === "delete") {
      cleanOps.push({ op: "delete", path: p });
    } else {
      throw new Error("Desteklenmeyen dosya işlem türü: " + kind);
    }
  }
  return {
    summary: String(parsed?.summary || "").trim().slice(0, 400),
    ops: cleanOps,
  };
}

// ---------- Hazır Çok Dosyalı Başlangıç Şablonları ----------

const B2B_ERP_SQL = `-- B2B E-Ticaret & ERP İlişkisel Şeması (SQLite)
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tax_id TEXT DEFAULT '',
  credit_limit_cents INTEGER NOT NULL DEFAULT 0 CHECK (credit_limit_cents >= 0),
  balance_cents INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  sku TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  vat_rate INTEGER NOT NULL DEFAULT 20 CHECK (vat_rate >= 0 AND vat_rate <= 100),
  critical_stock INTEGER NOT NULL DEFAULT 5 CHECK (critical_stock >= 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  qty INTEGER NOT NULL,
  reason TEXT NOT NULL DEFAULT 'manual',
  ref_order_id TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_stock_movements_prod ON stock_movements(product_id);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_no TEXT UNIQUE NOT NULL,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  subtotal_cents INTEGER NOT NULL DEFAULT 0,
  vat_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'confirmed',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  vat_rate INTEGER NOT NULL DEFAULT 20,
  line_total_cents INTEGER NOT NULL CHECK (line_total_cents >= 0)
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  order_id TEXT DEFAULT '',
  entry_type TEXT NOT NULL CHECK (entry_type IN ('debit', 'credit')),
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  note TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ledger_customer ON ledger_entries(customer_id);
`;

const B2B_ERP_ROUTE = `export const prefix = "/api/erp";

function stockOf(q, productId) {
  const row = q("SELECT COALESCE(SUM(qty), 0) AS qty FROM stock_movements WHERE product_id=?").get(productId);
  return Number(row?.qty || 0);
}

export async function handle(ctx) {
  const { method, pathname, q, tx, readJson, sendJson, fail, randomUUID } = ctx;

  if (method === "GET" && pathname === "/api/erp/summary") {
    const customers = q("SELECT COUNT(*) AS n, COALESCE(SUM(balance_cents), 0) AS openBalanceCents FROM customers").get();
    const products = q(\`
      SELECT p.id, p.critical_stock, COALESCE(SUM(m.qty), 0) AS stock
      FROM products p LEFT JOIN stock_movements m ON m.product_id = p.id
      GROUP BY p.id
    \`).all();
    const orders = q("SELECT COUNT(*) AS n, COALESCE(SUM(total_cents), 0) AS revenueCents FROM orders").get();
    const lowStockCount = products.filter((p) => Number(p.stock) <= Number(p.critical_stock)).length;
    return sendJson(ctx.res, 200, {
      customerCount: Number(customers.n || 0),
      openReceivablesCents: Number(customers.openBalanceCents || 0),
      productCount: products.length,
      lowStockCount,
      orderCount: Number(orders.n || 0),
      revenueCents: Number(orders.revenueCents || 0),
    });
  }

  if (method === "GET" && pathname === "/api/erp/customers") {
    const items = q("SELECT * FROM customers ORDER BY created_at DESC").all();
    return sendJson(ctx.res, 200, { items });
  }

  if (method === "POST" && pathname === "/api/erp/customers") {
    const b = await readJson(ctx.req);
    const name = String(b.name || "").trim().slice(0, 120);
    if (name.length < 2) fail(400, "Müşteri/bayi adı en az 2 karakter olmalıdır.");
    const id = "cus_" + randomUUID().replace(/-/g, "").slice(0, 16);
    const taxId = String(b.taxId || "").trim().slice(0, 20);
    const limit = Math.max(0, Math.round(Number(b.creditLimitCents ?? 0) || 0));
    q("INSERT INTO customers(id, name, tax_id, credit_limit_cents, balance_cents) VALUES(?,?,?,?,0)").run(id, name, taxId, limit);
    return sendJson(ctx.res, 201, { item: q("SELECT * FROM customers WHERE id=?").get(id) });
  }

  if (method === "GET" && pathname === "/api/erp/products") {
    const items = q(\`
      SELECT p.*, COALESCE(SUM(m.qty), 0) AS stock
      FROM products p LEFT JOIN stock_movements m ON m.product_id = p.id
      GROUP BY p.id ORDER BY p.created_at DESC
    \`).all();
    return sendJson(ctx.res, 200, { items });
  }

  if (method === "POST" && pathname === "/api/erp/products") {
    const b = await readJson(ctx.req);
    const sku = String(b.sku || "").trim().toUpperCase().slice(0, 40);
    const name = String(b.name || "").trim().slice(0, 120);
    if (!sku || name.length < 2) fail(400, "SKU ve ürün adı zorunludur.");
    const unitPriceCents = Math.max(0, Math.round(Number(b.unitPriceCents ?? 0) || 0));
    const vatRate = Math.min(100, Math.max(0, Math.round(Number(b.vatRate ?? 20))));
    const criticalStock = Math.max(0, Math.round(Number(b.criticalStock ?? 5) || 0));
    const initialStock = Math.max(0, Math.round(Number(b.initialStock ?? 0) || 0));
    const id = "prd_" + randomUUID().replace(/-/g, "").slice(0, 16);
    const item = tx(() => {
      q("INSERT INTO products(id, sku, name, unit_price_cents, vat_rate, critical_stock) VALUES(?,?,?,?,?,?)")
        .run(id, sku, name, unitPriceCents, vatRate, criticalStock);
      if (initialStock > 0) {
        const mvId = "mv_" + randomUUID().replace(/-/g, "").slice(0, 16);
        q("INSERT INTO stock_movements(id, product_id, qty, reason) VALUES(?,?,?,'opening')")
          .run(mvId, id, initialStock);
      }
      return { ...q("SELECT * FROM products WHERE id=?").get(id), stock: initialStock };
    });
    return sendJson(ctx.res, 201, { item });
  }

  if (method === "GET" && pathname === "/api/erp/orders") {
    const orders = q(\`
      SELECT o.*, c.name AS customer_name
      FROM orders o JOIN customers c ON c.id = o.customer_id
      ORDER BY o.created_at DESC
    \`).all();
    return sendJson(ctx.res, 200, { items: orders });
  }

  if (method === "POST" && pathname === "/api/erp/orders") {
    const b = await readJson(ctx.req);
    const customerId = String(b.customerId || "").trim();
    const lines = Array.isArray(b.items) ? b.items : [];
    if (!customerId || !lines.length) fail(400, "Müşteri ve en az bir sipariş satırı gerekli.");
    const result = tx(() => {
      const customer = q("SELECT * FROM customers WHERE id=?").get(customerId);
      if (!customer) fail(404, "Müşteri bulunamadı.");
      let subtotal = 0;
      let vatTotal = 0;
      const resolved = [];
      for (const line of lines) {
        const productId = String(line?.productId || "").trim();
        const qty = Math.round(Number(line?.qty || 0));
        if (!productId || qty <= 0) fail(400, "Sipariş kalemi ve pozitif adet zorunludur.");
        const prod = q("SELECT * FROM products WHERE id=?").get(productId);
        if (!prod) fail(404, "Ürün bulunamadı: " + productId);
        const avail = stockOf(q, productId);
        if (avail < qty) fail(409, \`Yetersiz stok (\${prod.sku}): mevcut \${avail}, istenen \${qty}.\`);
        const lineSub = prod.unit_price_cents * qty;
        const lineVat = Math.round(lineSub * prod.vat_rate / 100);
        subtotal += lineSub;
        vatTotal += lineVat;
        resolved.push({ prod, qty, lineSub, lineVat });
      }
      const total = subtotal + vatTotal;
      if (customer.credit_limit_cents > 0 && customer.balance_cents + total > customer.credit_limit_cents) {
        fail(409, "Bayi kredi limiti aşıldı.");
      }
      const orderId = "ord_" + randomUUID().replace(/-/g, "").slice(0, 16);
      const orderNo = "SIP-" + Date.now().toString(36).toUpperCase() + "-" + randomUUID().slice(0, 4).toUpperCase();
      q("INSERT INTO orders(id, order_no, customer_id, subtotal_cents, vat_cents, total_cents, status) VALUES(?,?,?,?,?,?,'confirmed')")
        .run(orderId, orderNo, customerId, subtotal, vatTotal, total);
      for (const r of resolved) {
        const itemId = "oi_" + randomUUID().replace(/-/g, "").slice(0, 16);
        q("INSERT INTO order_items(id, order_id, product_id, qty, unit_price_cents, vat_rate, line_total_cents) VALUES(?,?,?,?,?,?,?)")
          .run(itemId, orderId, r.prod.id, r.qty, r.prod.unit_price_cents, r.prod.vat_rate, r.lineSub + r.lineVat);
        const mvId = "mv_" + randomUUID().replace(/-/g, "").slice(0, 16);
        q("INSERT INTO stock_movements(id, product_id, qty, reason, ref_order_id) VALUES(?, ?, ?, 'sale', ?)")
          .run(mvId, r.prod.id, -r.qty, orderId);
      }
      const ledId = "led_" + randomUUID().replace(/-/g, "").slice(0, 16);
      q("INSERT INTO ledger_entries(id, customer_id, order_id, entry_type, amount_cents, note) VALUES(?,?,?,'debit',?,?)")
        .run(ledId, customerId, orderId, total, "Sipariş " + orderNo);
      q("UPDATE customers SET balance_cents = balance_cents + ? WHERE id=?").run(total, customerId);
      return {
        order: q("SELECT * FROM orders WHERE id=?").get(orderId),
        customerBalanceCents: q("SELECT balance_cents FROM customers WHERE id=?").get(customerId).balance_cents,
      };
    });
    return sendJson(ctx.res, 201, result);
  }

  return false;
}
`;

const B2B_ERP_CLIENT = `// B2B ERP İstemci Modülü (/api/erp/*)
export async function erpRequest(path, opts = {}) {
  const res = await fetch("/api/erp" + path, {
    method: opts.method || "GET",
    headers: {
      ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(opts.token ? { Authorization: "Bearer " + opts.token } : {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "ERP isteği başarısız: " + res.status);
  return data;
}

export const erpClient = {
  summary: () => erpRequest("/summary"),
  listProducts: () => erpRequest("/products"),
  createProduct: (body) => erpRequest("/products", { method: "POST", body }),
  listCustomers: () => erpRequest("/customers"),
  createCustomer: (body) => erpRequest("/customers", { method: "POST", body }),
  listOrders: () => erpRequest("/orders"),
  createOrder: (body) => erpRequest("/orders", { method: "POST", body }),
};
`;

const B2B_ERP_TEST = `import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

test("B2B ERP: migrasyon, atomik stok düşümü, cari yevmiye ve yetersiz stok rollback", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-erp-test-"));
  const port = await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on("error", reject);
  });
  const child = spawn(process.execPath, ["--no-warnings", path.resolve("server.mjs")], {
    env: { ...process.env, PORT: String(port), DB_PATH: path.join(dir, "app.sqlite"), APP_SECRET: "erp-test-secret-0123456789" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(() => {
    child.kill("SIGTERM");
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  });
  await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("start timeout: " + out)), 8000);
    const on = (d) => { out += d.toString(); if (out.includes("listening on :" + port)) { clearTimeout(timer); resolve(); } };
    child.stdout.on("data", on); child.stderr.on("data", on);
    child.on("exit", (c) => { clearTimeout(timer); reject(new Error("exited " + c + ": " + out)); });
  });
  const base = "http://127.0.0.1:" + port;
  const req = async (m, p, body) => {
    const r = await fetch(base + p, {
      method: m,
      headers: body !== undefined ? { "Content-Type": "application/json" } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return { status: r.status, data: await r.json() };
  };

  const h = await req("GET", "/health");
  assert.equal(h.status, 200);
  assert.ok(h.data.migrations.includes("001_b2b_erp.sql"));
  assert.ok(h.data.customRoutes.includes("erp.mjs"));

  const c = await req("POST", "/api/erp/customers", { name: "Anadolu Bayi A.Ş.", taxId: "1234567890", creditLimitCents: 100000 });
  assert.equal(c.status, 201);
  const p = await req("POST", "/api/erp/products", { sku: "URUN-01", name: "Koli Ürün", unitPriceCents: 10000, vatRate: 20, initialStock: 5 });
  assert.equal(p.status, 201);
  assert.equal(p.data.item.stock, 5);

  const okOrder = await req("POST", "/api/erp/orders", { customerId: c.data.item.id, items: [{ productId: p.data.item.id, qty: 3 }] });
  assert.equal(okOrder.status, 201);
  assert.equal(okOrder.data.order.total_cents, 36000);
  assert.equal(okOrder.data.customerBalanceCents, 36000);

  // Yetersiz stok (kalan 2, istenen 4) → 409 ve rollback
  const failOrder = await req("POST", "/api/erp/orders", { customerId: c.data.item.id, items: [{ productId: p.data.item.id, qty: 4 }] });
  assert.equal(failOrder.status, 409);

  const products = await req("GET", "/api/erp/products");
  assert.equal(products.data.items[0].stock, 2);
  const summary = await req("GET", "/api/erp/summary");
  assert.equal(summary.data.orderCount, 1);
  assert.equal(summary.data.openReceivablesCents, 36000);
  assert.equal(summary.data.lowStockCount, 1);
});
`;

const CRM_SQL = `-- CRM & Çok Kanallı Mesajlaşma Şeması (SQLite)
CREATE TABLE IF NOT EXISTS contacts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  channel TEXT NOT NULL DEFAULT 'web',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS deals (
  id TEXT PRIMARY KEY,
  contact_id TEXT REFERENCES contacts(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  value_cents INTEGER NOT NULL DEFAULT 0 CHECK (value_cents >= 0),
  stage TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_deals_stage ON deals(stage);

CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  contact_id TEXT NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  channel TEXT NOT NULL DEFAULT 'whatsapp',
  external_thread_id TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_conv_contact ON conversations(contact_id);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  body TEXT NOT NULL,
  external_msg_id TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_msgs_conv ON messages(conversation_id);
`;

const CRM_ROUTE = `export const prefix = "/api/crm";

export async function handle(ctx) {
  const { method, pathname, q, tx, readJson, sendJson, fail, randomUUID } = ctx;

  if (method === "GET" && pathname === "/api/crm/summary") {
    return sendJson(ctx.res, 200, {
      contactCount: Number(q("SELECT COUNT(*) AS n FROM contacts").get().n || 0),
      openDeals: Number(q("SELECT COUNT(*) AS n FROM deals WHERE stage NOT IN ('won','lost')").get().n || 0),
      pipelineCents: Number(q("SELECT COALESCE(SUM(value_cents), 0) AS n FROM deals WHERE stage NOT IN ('lost')").get().n || 0),
      openConversations: Number(q("SELECT COUNT(*) AS n FROM conversations WHERE status='open'").get().n || 0),
      messageCount: Number(q("SELECT COUNT(*) AS n FROM messages").get().n || 0),
    });
  }

  if (method === "GET" && pathname === "/api/crm/contacts") {
    return sendJson(ctx.res, 200, { items: q("SELECT * FROM contacts ORDER BY created_at DESC").all() });
  }
  if (method === "POST" && pathname === "/api/crm/contacts") {
    const b = await readJson(ctx.req);
    const name = String(b.name || "").trim().slice(0, 120);
    if (name.length < 2) fail(400, "Kişi adı en az 2 karakter olmalıdır.");
    const id = "cnt_" + randomUUID().replace(/-/g, "").slice(0, 16);
    q("INSERT INTO contacts(id, name, phone, email, channel) VALUES(?,?,?,?,?)")
      .run(id, name, String(b.phone || "").trim().slice(0, 32), String(b.email || "").trim().slice(0, 120), String(b.channel || "web").slice(0, 32));
    return sendJson(ctx.res, 201, { item: q("SELECT * FROM contacts WHERE id=?").get(id) });
  }

  if (method === "GET" && pathname === "/api/crm/deals") {
    return sendJson(ctx.res, 200, { items: q("SELECT * FROM deals ORDER BY created_at DESC").all() });
  }
  if (method === "POST" && pathname === "/api/crm/deals") {
    const b = await readJson(ctx.req);
    const title = String(b.title || "").trim().slice(0, 140);
    if (title.length < 2) fail(400, "Fırsat başlığı zorunludur.");
    const id = "dl_" + randomUUID().replace(/-/g, "").slice(0, 16);
    q("INSERT INTO deals(id, contact_id, title, value_cents, stage) VALUES(?,?,?,?,?)")
      .run(id, b.contactId || null, title, Math.max(0, Math.round(Number(b.valueCents || 0))), String(b.stage || "new").slice(0, 32));
    return sendJson(ctx.res, 201, { item: q("SELECT * FROM deals WHERE id=?").get(id) });
  }
  const dealMatch = pathname.match(/^\\/api\\/crm\\/deals\\/([a-zA-Z0-9_-]+)$/);
  if (method === "PATCH" && dealMatch) {
    const b = await readJson(ctx.req);
    const row = q("SELECT * FROM deals WHERE id=?").get(dealMatch[1]);
    if (!row) fail(404, "Fırsat bulunamadı.");
    const stage = b.stage !== undefined ? String(b.stage).slice(0, 32) : row.stage;
    const val = b.valueCents !== undefined ? Math.max(0, Math.round(Number(b.valueCents || 0))) : row.value_cents;
    q("UPDATE deals SET stage=?, value_cents=? WHERE id=?").run(stage, val, dealMatch[1]);
    return sendJson(ctx.res, 200, { item: q("SELECT * FROM deals WHERE id=?").get(dealMatch[1]) });
  }

  if (method === "GET" && pathname === "/api/crm/conversations") {
    return sendJson(ctx.res, 200, { items: q("SELECT c.*, k.name AS contact_name FROM conversations c JOIN contacts k ON k.id=c.contact_id ORDER BY c.updated_at DESC").all() });
  }
  if (method === "POST" && pathname === "/api/crm/conversations") {
    const b = await readJson(ctx.req);
    const contactId = String(b.contactId || "").trim();
    if (!q("SELECT id FROM contacts WHERE id=?").get(contactId)) fail(404, "Kişi bulunamadı.");
    const id = "cv_" + randomUUID().replace(/-/g, "").slice(0, 16);
    q("INSERT INTO conversations(id, contact_id, channel, external_thread_id, status) VALUES(?,?,?,?, 'open')")
      .run(id, contactId, String(b.channel || "whatsapp").slice(0, 32), String(b.externalThreadId || "").slice(0, 120));
    return sendJson(ctx.res, 201, { item: q("SELECT * FROM conversations WHERE id=?").get(id) });
  }

  const msgMatch = pathname.match(/^\\/api\\/crm\\/conversations\\/([a-zA-Z0-9_-]+)\\/messages$/);
  if (method === "POST" && msgMatch) {
    const b = await readJson(ctx.req);
    const convId = msgMatch[1];
    const bodyText = String(b.body || "").trim().slice(0, 4000);
    if (!bodyText) fail(400, "Mesaj metni boş olamaz.");
    const dir = b.direction === "outbound" ? "outbound" : "inbound";
    const item = tx(() => {
      if (!q("SELECT id FROM conversations WHERE id=?").get(convId)) fail(404, "Konuşma bulunamadı.");
      const id = "msg_" + randomUUID().replace(/-/g, "").slice(0, 16);
      q("INSERT INTO messages(id, conversation_id, direction, body, external_msg_id) VALUES(?,?,?,?,?)")
        .run(id, convId, dir, bodyText, String(b.externalMsgId || "").slice(0, 120));
      q("UPDATE conversations SET updated_at=datetime('now') WHERE id=?").run(convId);
      return q("SELECT * FROM messages WHERE id=?").get(id);
    });
    return sendJson(ctx.res, 201, { item });
  }
  if (method === "GET" && msgMatch) {
    return sendJson(ctx.res, 200, { items: q("SELECT * FROM messages WHERE conversation_id=? ORDER BY created_at ASC").all(msgMatch[1]) });
  }

  return false;
}
`;

const CRM_TEST = `import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

test("CRM & Mesajlaşma: kişi -> fırsat -> konuşma -> mesaj zinciri", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-crm-test-"));
  const port = await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on("error", reject);
  });
  const child = spawn(process.execPath, ["--no-warnings", path.resolve("server.mjs")], {
    env: { ...process.env, PORT: String(port), DB_PATH: path.join(dir, "app.sqlite"), APP_SECRET: "crm-test-secret-0123456789" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(() => {
    child.kill("SIGTERM");
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  });
  await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("start timeout: " + out)), 8000);
    const on = (d) => { out += d.toString(); if (out.includes("listening on :" + port)) { clearTimeout(timer); resolve(); } };
    child.stdout.on("data", on); child.stderr.on("data", on);
    child.on("exit", (c) => { clearTimeout(timer); reject(new Error("exited " + c + ": " + out)); });
  });
  const base = "http://127.0.0.1:" + port;
  const req = async (m, p, body) => {
    const r = await fetch(base + p, {
      method: m,
      headers: body !== undefined ? { "Content-Type": "application/json" } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return { status: r.status, data: await r.json() };
  };

  const h = await req("GET", "/health");
  assert.ok(h.data.migrations.includes("001_crm.sql"));
  assert.ok(h.data.customRoutes.includes("crm.mjs"));

  const cnt = await req("POST", "/api/crm/contacts", { name: "Ayşe Demir", phone: "+905551112233", channel: "whatsapp" });
  assert.equal(cnt.status, 201);
  const dl = await req("POST", "/api/crm/deals", { contactId: cnt.data.item.id, title: "Yıllık Tedarik", valueCents: 250000 });
  assert.equal(dl.status, 201);
  const upd = await req("PATCH", "/api/crm/deals/" + dl.data.item.id, { stage: "negotiation" });
  assert.equal(upd.data.item.stage, "negotiation");
  const cv = await req("POST", "/api/crm/conversations", { contactId: cnt.data.item.id, channel: "whatsapp" });
  assert.equal(cv.status, 201);
  const msg = await req("POST", "/api/crm/conversations/" + cv.data.item.id + "/messages", { direction: "inbound", body: "Fiyat listesi alabilir miyim?" });
  assert.equal(msg.status, 201);

  const sum = await req("GET", "/api/crm/summary");
  assert.equal(sum.data.contactCount, 1);
  assert.equal(sum.data.openDeals, 1);
  assert.equal(sum.data.openConversations, 1);
  assert.equal(sum.data.messageCount, 1);
});
`;

const BLANK_SQL = `-- Başlangıç ilişkisel tablo örneği
CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

const BLANK_ROUTE = `export const prefix = "/api/hello";

export async function handle(ctx) {
  const { method, pathname, q, readJson, sendJson, fail, randomUUID } = ctx;
  if (method === "GET" && pathname === "/api/hello") {
    return sendJson(ctx.res, 200, { ok: true, items: q("SELECT * FROM notes ORDER BY created_at DESC").all() });
  }
  if (method === "POST" && pathname === "/api/hello") {
    const b = await readJson(ctx.req);
    const title = String(b.title || "").trim().slice(0, 120);
    if (!title) fail(400, "Başlık zorunludur.");
    const id = "n_" + randomUUID().replace(/-/g, "").slice(0, 16);
    q("INSERT INTO notes(id, title, body) VALUES(?,?,?)").run(id, title, String(b.body || "").slice(0, 2000));
    return sendJson(ctx.res, 201, { item: q("SELECT * FROM notes WHERE id=?").get(id) });
  }
  return false;
}
`;

const BLANK_TEST = `import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

test("Başlangıç çok dosyalı sunucu: migrasyon + özel API", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-hello-test-"));
  const port = await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on("error", reject);
  });
  const child = spawn(process.execPath, ["--no-warnings", path.resolve("server.mjs")], {
    env: { ...process.env, PORT: String(port), DB_PATH: path.join(dir, "app.sqlite"), APP_SECRET: "hello-test-secret-0123456789" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(() => {
    child.kill("SIGTERM");
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  });
  await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("start timeout: " + out)), 8000);
    const on = (d) => { out += d.toString(); if (out.includes("listening on :" + port)) { clearTimeout(timer); resolve(); } };
    child.stdout.on("data", on); child.stderr.on("data", on);
    child.on("exit", (c) => { clearTimeout(timer); reject(new Error("exited " + c + ": " + out)); });
  });
  const base = "http://127.0.0.1:" + port;
  const post = await fetch(base + "/api/hello", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "İlk not", body: "SQLite ilişkisel kayıt" }),
  });
  assert.equal(post.status, 201);
  const get = await (await fetch(base + "/api/hello")).json();
  assert.equal(get.items.length, 1);
});
`;

const B2B_OMNI_SQL = `-- B2B ERP + WhatsApp & Telegram Çok Kanallı CRM Şeması (SQLite)
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  channel TEXT NOT NULL DEFAULT 'web',
  balance_cents INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  sku TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  vat_rate INTEGER NOT NULL DEFAULT 20 CHECK (vat_rate >= 0 AND vat_rate <= 100),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  qty INTEGER NOT NULL,
  reason TEXT NOT NULL DEFAULT 'manual',
  ref_order_id TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_omni_sm_prod ON stock_movements(product_id);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_no TEXT UNIQUE NOT NULL,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  total_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'confirmed',
  source_channel TEXT NOT NULL DEFAULT 'web',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  line_total_cents INTEGER NOT NULL CHECK (line_total_cents >= 0)
);

CREATE TABLE IF NOT EXISTS channel_contacts (
  id TEXT PRIMARY KEY,
  channel TEXT NOT NULL,
  external_id TEXT NOT NULL,
  customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
  display_name TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  username TEXT DEFAULT '',
  crm_stage TEXT NOT NULL DEFAULT 'lead',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (channel, external_id)
);

CREATE TABLE IF NOT EXISTS channel_conversations (
  id TEXT PRIMARY KEY,
  contact_id TEXT NOT NULL REFERENCES channel_contacts(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  external_thread_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  unread_count INTEGER NOT NULL DEFAULT 0,
  linked_order_id TEXT DEFAULT '',
  last_message_preview TEXT DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (channel, external_thread_id)
);

CREATE TABLE IF NOT EXISTS channel_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES channel_conversations(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('inbound','outbound')),
  status TEXT NOT NULL DEFAULT 'received',
  body TEXT NOT NULL,
  external_msg_id TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_omni_msg_dedupe ON channel_messages(channel, external_msg_id) WHERE external_msg_id <> '';
CREATE INDEX IF NOT EXISTS idx_omni_msg_conv ON channel_messages(conversation_id, created_at);

CREATE TABLE IF NOT EXISTS channel_drafts (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES channel_conversations(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

const B2B_OMNI_ROUTE = `export const prefix = "/api/channels";

function safeEqStr(a, b, timingSafeEqual) {
  const sa = String(a || "");
  const sb = String(b || "");
  if (!sa || !sb) return false;
  const ba = Buffer.from(sa, "utf8");
  const bb = Buffer.from(sb, "utf8");
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

function stockOf(q, productId) {
  return Number(q("SELECT COALESCE(SUM(qty), 0) AS qty FROM stock_movements WHERE product_id=?").get(productId)?.qty || 0);
}

function ingest(ctx, { channel, externalId, externalThreadId, senderName, phone, username, body, externalMsgId }) {
  const { q, tx, randomUUID } = ctx;
  const cleanMsgId = String(externalMsgId || "").trim().slice(0, 120);
  const cleanBody = String(body || "").trim().slice(0, 4096);
  if (!externalId || !cleanBody) return { duplicate: false, skipped: true };
  return tx(() => {
    if (cleanMsgId) {
      const dup = q("SELECT id FROM channel_messages WHERE channel=? AND external_msg_id=?").get(channel, cleanMsgId);
      if (dup) return { duplicate: true, messageId: dup.id };
    }
    const existingContact = q("SELECT * FROM channel_contacts WHERE channel=? AND external_id=?").get(channel, externalId);
    let contactId = existingContact?.id;
    let customerId = existingContact?.customer_id || null;
    if (!contactId) {
      customerId = "cus_" + randomUUID().replace(/-/g, "").slice(0, 16);
      q("INSERT INTO customers(id, name, phone, channel) VALUES(?,?,?,?)")
        .run(customerId, String(senderName || externalId).slice(0, 120), String(phone || ""), channel);
      contactId = "cc_" + randomUUID().replace(/-/g, "").slice(0, 16);
      q("INSERT INTO channel_contacts(id, channel, external_id, customer_id, display_name, phone, username, crm_stage) VALUES(?,?,?,?,?,?,?,'lead')")
        .run(contactId, channel, externalId, customerId, String(senderName || externalId).slice(0, 120), String(phone || ""), String(username || ""));
    }
    q(\`
      INSERT INTO channel_conversations(id, contact_id, channel, external_thread_id, status, unread_count, last_message_preview, updated_at)
      VALUES(?,?,?,?, 'open', 1, ?, datetime('now'))
      ON CONFLICT(channel, external_thread_id) DO UPDATE SET
        status='open',
        unread_count=channel_conversations.unread_count + 1,
        last_message_preview=excluded.last_message_preview,
        updated_at=datetime('now')
    \`).run("cv_" + randomUUID().replace(/-/g, "").slice(0, 16), contactId, channel, externalThreadId || externalId, cleanBody.slice(0, 140));
    const conv = q("SELECT * FROM channel_conversations WHERE channel=? AND external_thread_id=?").get(channel, externalThreadId || externalId);
    const msgId = "cm_" + randomUUID().replace(/-/g, "").slice(0, 16);
    q("INSERT INTO channel_messages(id, conversation_id, channel, direction, status, body, external_msg_id) VALUES(?,?,?,'inbound','received',?,?)")
      .run(msgId, conv.id, channel, cleanBody, cleanMsgId);
    return { duplicate: false, contactId, customerId, conversationId: conv.id, messageId: msgId };
  });
}

export async function handle(ctx) {
  const { method, pathname, url, req, res, q, tx, readJson, readRawBody, sendJson, sendText, env, fail, randomUUID, createHmac, timingSafeEqual } = ctx;

  // WhatsApp Cloud API GET challenge
  if (method === "GET" && pathname === "/api/channels/whatsapp/webhook") {
    const verifyToken = String(env.WHATSAPP_VERIFY_TOKEN || "");
    const mode = url.searchParams.get("hub.mode") || "";
    const tok = url.searchParams.get("hub.verify_token") || "";
    const challenge = url.searchParams.get("hub.challenge") || "";
    if (!verifyToken || mode !== "subscribe" || !challenge || !safeEqStr(tok, verifyToken, timingSafeEqual)) {
      return sendJson(res, 403, { error: "WhatsApp webhook doğrulaması başarısız." });
    }
    return sendText(res, 200, challenge, "text/plain; charset=utf-8");
  }

  // WhatsApp Cloud API POST webhook (HMAC-SHA256)
  if (method === "POST" && pathname === "/api/channels/whatsapp/webhook") {
    const appSecret = String(env.WHATSAPP_APP_SECRET || "");
    if (!appSecret) return sendJson(res, 503, { error: "WHATSAPP_APP_SECRET tanımlı değil." });
    const raw = await readRawBody(req);
    const sigHeader = String(req.headers["x-hub-signature-256"] || "").trim();
    const match = sigHeader.match(/^sha256=([0-9a-f]{64})$/i);
    const expHex = createHmac("sha256", appSecret).update(raw).digest("hex");
    if (!match || !timingSafeEqual(Buffer.from(match[1].toLowerCase(), "hex"), Buffer.from(expHex, "hex"))) {
      return sendJson(res, 401, { error: "Geçersiz WhatsApp webhook imzası." });
    }
    let payload = {};
    try { payload = JSON.parse(raw.toString("utf8") || "{}"); } catch { fail(400, "Geçersiz JSON."); }
    let ingested = 0;
    let duplicates = 0;
    for (const entry of (payload.entry || [])) {
      for (const ch of (entry.changes || [])) {
        const val = ch.value || {};
        const names = new Map((val.contacts || []).map((c) => [String(c.wa_id || ""), String(c.profile?.name || "")]));
        for (const m of (val.messages || [])) {
          const from = String(m.from || "");
          const text = String(m.text?.body || m.button?.text || "[Mesaj]").trim();
          const out = ingest(ctx, { channel: "whatsapp", externalId: from, externalThreadId: from, senderName: names.get(from) || from, phone: from, body: text, externalMsgId: m.id || "" });
          if (out.duplicate) duplicates++;
          else if (!out.skipped) ingested++;
        }
      }
    }
    return sendJson(res, 200, { ok: true, ingested, duplicates });
  }

  // Telegram Bot POST webhook
  if (method === "POST" && pathname === "/api/channels/telegram/webhook") {
    const secret = String(env.TELEGRAM_WEBHOOK_SECRET || "");
    if (!secret) return sendJson(res, 503, { error: "TELEGRAM_WEBHOOK_SECRET tanımlı değil." });
    if (!safeEqStr(req.headers["x-telegram-bot-api-secret-token"], secret, timingSafeEqual)) {
      return sendJson(res, 401, { error: "Geçersiz Telegram webhook belirteci." });
    }
    const payload = await readJson(req);
    const msg = payload.message || payload.edited_message;
    if (!msg || !msg.chat?.id) return sendJson(res, 200, { ok: true, ingested: 0, duplicates: 0 });
    const chatId = String(msg.chat.id);
    const senderName = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(" ") || msg.from?.username || "Telegram Kullanıcısı";
    const out = ingest(ctx, {
      channel: "telegram",
      externalId: chatId,
      externalThreadId: chatId,
      senderName,
      username: String(msg.from?.username || ""),
      body: String(msg.text || msg.caption || "[Mesaj]").trim(),
      externalMsgId: String(msg.message_id || payload.update_id || ""),
    });
    return sendJson(res, 200, { ok: true, ingested: out.duplicate ? 0 : 1, duplicates: out.duplicate ? 1 : 0 });
  }

  if (method === "GET" && pathname === "/api/channels/summary") {
    return sendJson(res, 200, {
      contacts: Number(q("SELECT COUNT(*) AS n FROM channel_contacts").get().n || 0),
      conversations: Number(q("SELECT COUNT(*) AS n FROM channel_conversations").get().n || 0),
      messages: Number(q("SELECT COUNT(*) AS n FROM channel_messages").get().n || 0),
      pendingDrafts: Number(q("SELECT COUNT(*) AS n FROM channel_drafts WHERE status='pending'").get().n || 0),
      orders: Number(q("SELECT COUNT(*) AS n FROM orders").get().n || 0),
    });
  }

  if (method === "POST" && pathname === "/api/channels/products") {
    const b = await readJson(req);
    const sku = String(b.sku || "").trim().toUpperCase().slice(0, 40);
    const name = String(b.name || "").trim().slice(0, 120);
    if (!sku || name.length < 2) fail(400, "SKU ve ürün adı zorunludur.");
    const price = Math.max(0, Math.round(Number(b.unitPriceCents || 0)));
    const initStock = Math.max(0, Math.round(Number(b.initialStock || 0)));
    const item = tx(() => {
      const id = "prd_" + randomUUID().replace(/-/g, "").slice(0, 16);
      q("INSERT INTO products(id, sku, name, unit_price_cents) VALUES(?,?,?,?)").run(id, sku, name, price);
      if (initStock > 0) {
        q("INSERT INTO stock_movements(id, product_id, qty, reason) VALUES(?,?,?,'opening')")
          .run("sm_" + randomUUID().replace(/-/g, "").slice(0, 16), id, initStock);
      }
      return { ...q("SELECT * FROM products WHERE id=?").get(id), stock: stockOf(q, id) };
    });
    return sendJson(res, 201, { item });
  }

  if (method === "GET" && pathname === "/api/channels/conversations") {
    const items = q(\`
      SELECT cv.*, c.display_name, c.phone, c.username, c.customer_id, c.crm_stage
      FROM channel_conversations cv
      JOIN channel_contacts c ON c.id = cv.contact_id
      ORDER BY cv.updated_at DESC
    \`).all();
    return sendJson(res, 200, { items });
  }

  const msgsMatch = pathname.match(/^\\/api\\/channels\\/conversations\\/([a-zA-Z0-9_-]+)\\/messages$/);
  if (method === "GET" && msgsMatch) {
    const conv = q("SELECT * FROM channel_conversations WHERE id=?").get(msgsMatch[1]);
    if (!conv) fail(404, "Konuşma bulunamadı.");
    const messages = q("SELECT * FROM channel_messages WHERE conversation_id=? ORDER BY created_at ASC, rowid ASC").all(conv.id);
    const drafts = q("SELECT * FROM channel_drafts WHERE conversation_id=? ORDER BY created_at DESC").all(conv.id);
    return sendJson(res, 200, { conversation: conv, messages, drafts });
  }

  const draftMatch = pathname.match(/^\\/api\\/channels\\/conversations\\/([a-zA-Z0-9_-]+)\\/drafts$/);
  if (method === "POST" && draftMatch) {
    const conv = q("SELECT * FROM channel_conversations WHERE id=?").get(draftMatch[1]);
    if (!conv) fail(404, "Konuşma bulunamadı.");
    const b = await readJson(req);
    const bodyText = String(b.body || "Merhaba, talebiniz alınmıştır. Kısa sürede dönüş yapacağız.").trim().slice(0, 4096);
    const id = "dr_" + randomUUID().replace(/-/g, "").slice(0, 16);
    q("INSERT INTO channel_drafts(id, conversation_id, body, status) VALUES(?,?,?,'pending')").run(id, conv.id, bodyText);
    return sendJson(res, 201, { draft: q("SELECT * FROM channel_drafts WHERE id=?").get(id) });
  }

  const sendMatch = pathname.match(/^\\/api\\/channels\\/conversations\\/([a-zA-Z0-9_-]+)\\/send$/);
  if (method === "POST" && sendMatch) {
    const b = await readJson(req);
    if (b.confirm !== true) fail(400, "Mesaj gönderimi için confirm: true zorunludur.");
    const conv = q("SELECT * FROM channel_conversations WHERE id=?").get(sendMatch[1]);
    if (!conv) fail(404, "Konuşma bulunamadı.");
    const contact = q("SELECT * FROM channel_contacts WHERE id=?").get(conv.contact_id);
    const textBody = String(b.body || "").trim().slice(0, 4096);
    if (!textBody) fail(400, "Mesaj metni boş olamaz.");
    const dryRun = b.dryRun === true || env.CHANNELS_DRY_RUN === "1";
    let extId = "dry_" + randomUUID().replace(/-/g, "").slice(0, 12);
    if (!dryRun) {
      if (conv.channel === "whatsapp") {
        const phoneId = String(env.WHATSAPP_PHONE_NUMBER_ID || "").trim();
        const token = String(env.WHATSAPP_ACCESS_TOKEN || "").trim();
        if (!/^\\d{5,32}$/.test(phoneId) || !token) fail(503, "WhatsApp gönderim anahtarları eksik.");
        const to = String(contact?.phone || contact?.external_id || "").replace(/[^\\d]/g, "");
        const r = await fetch(\`https://graph.facebook.com/v22.0/\${phoneId}/messages\`, {
          method: "POST",
          headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
          body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body: textBody } }),
          redirect: "error",
          signal: AbortSignal.timeout(10000),
        });
        if (!r.ok) fail(502, "WhatsApp API hatası: HTTP " + r.status);
        const j = await r.json();
        extId = String(j?.messages?.[0]?.id || extId);
      } else {
        const token = String(env.TELEGRAM_BOT_TOKEN || "").trim();
        if (!token) fail(503, "TELEGRAM_BOT_TOKEN eksik.");
        const r = await fetch(\`https://api.telegram.org/bot\${token}/sendMessage\`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: conv.external_thread_id, text: textBody }),
          redirect: "error",
          signal: AbortSignal.timeout(10000),
        });
        if (!r.ok) fail(502, "Telegram API hatası: HTTP " + r.status);
        const j = await r.json();
        extId = String(j?.result?.message_id || extId);
      }
    }
    const item = tx(() => {
      const id = "cm_" + randomUUID().replace(/-/g, "").slice(0, 16);
      q("INSERT INTO channel_messages(id, conversation_id, channel, direction, status, body, external_msg_id) VALUES(?,?,?,'outbound','sent',?,?)")
        .run(id, conv.id, conv.channel, textBody, extId);
      q("UPDATE channel_conversations SET unread_count=0, last_message_preview=?, updated_at=datetime('now') WHERE id=?")
        .run(textBody.slice(0, 140), conv.id);
      if (b.draftId) q("UPDATE channel_drafts SET status='sent' WHERE id=? AND conversation_id=?").run(String(b.draftId), conv.id);
      return q("SELECT * FROM channel_messages WHERE id=?").get(id);
    });
    return sendJson(res, 201, { ok: true, dryRun, message: item });
  }

  const orderMatch = pathname.match(/^\\/api\\/channels\\/conversations\\/([a-zA-Z0-9_-]+)\\/create-order$/);
  if (method === "POST" && orderMatch) {
    const b = await readJson(req);
    const items = Array.isArray(b.items) ? b.items : [];
    if (!items.length) fail(400, "En az bir sipariş kalemi gerekli.");
    const order = tx(() => {
      const conv = q("SELECT * FROM channel_conversations WHERE id=?").get(orderMatch[1]);
      if (!conv) fail(404, "Konuşma bulunamadı.");
      const contact = q("SELECT * FROM channel_contacts WHERE id=?").get(conv.contact_id);
      if (!contact?.customer_id) fail(400, "Konuşmaya bağlı cari müşteri bulunamadı.");
      const orderId = "ord_" + randomUUID().replace(/-/g, "").slice(0, 16);
      const orderNo = "OMN-" + Date.now().toString(36).toUpperCase();
      let total = 0;
      const lines = [];
      for (const ln of items) {
        const qty = Math.round(Number(ln.qty || 0));
        if (qty <= 0) fail(400, "Sipariş miktarı pozitif olmalıdır.");
        const prod = q("SELECT * FROM products WHERE id=?").get(String(ln.productId || ""));
        if (!prod) fail(404, "Ürün bulunamadı: " + ln.productId);
        const avail = stockOf(q, prod.id);
        if (avail < qty) fail(409, \`Yetersiz stok (\${prod.sku}): mevcut \${avail}, istenen \${qty}\`);
        const lineTotal = qty * Number(prod.unit_price_cents);
        total += lineTotal;
        lines.push({ prod, qty, lineTotal });
      }
      q("INSERT INTO orders(id, order_no, customer_id, total_cents, status, source_channel) VALUES(?,?,?,?,'confirmed',?)")
        .run(orderId, orderNo, contact.customer_id, total, conv.channel);
      for (const l of lines) {
        q("INSERT INTO order_items(id, order_id, product_id, qty, unit_price_cents, line_total_cents) VALUES(?,?,?,?,?,?)")
          .run("oi_" + randomUUID().replace(/-/g, "").slice(0, 16), orderId, l.prod.id, l.qty, l.prod.unit_price_cents, l.lineTotal);
        q("INSERT INTO stock_movements(id, product_id, qty, reason, ref_order_id) VALUES(?,?,?,'sale',?)")
          .run("sm_" + randomUUID().replace(/-/g, "").slice(0, 16), l.prod.id, -l.qty, orderId);
      }
      q("UPDATE channel_conversations SET linked_order_id=?, updated_at=datetime('now') WHERE id=?").run(orderId, conv.id);
      q("UPDATE channel_contacts SET crm_stage='order_active', updated_at=datetime('now') WHERE id=?").run(contact.id);
      q("UPDATE customers SET balance_cents=balance_cents + ? WHERE id=?").run(total, contact.customer_id);
      return q("SELECT * FROM orders WHERE id=?").get(orderId);
    });
    return sendJson(res, 201, { ok: true, order });
  }

  return false;
}
`;

const B2B_OMNI_CLIENT = `// Gitmapp B2B Omnichannel (WhatsApp + Telegram CRM) İstemci Yardımcısı
(function () {
  async function call(method, path, body) {
    const res = await fetch(path, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || ("HTTP " + res.status));
    return data;
  }
  window.GitmappChannelsClient = {
    summary: () => call("GET", "/api/channels/summary"),
    listConversations: () => call("GET", "/api/channels/conversations"),
    getMessages: (id) => call("GET", "/api/channels/conversations/" + encodeURIComponent(id) + "/messages"),
    createDraft: (id, body) => call("POST", "/api/channels/conversations/" + encodeURIComponent(id) + "/drafts", { body }),
    sendReply: (id, payload) => call("POST", "/api/channels/conversations/" + encodeURIComponent(id) + "/send", payload),
    createOrder: (id, items) => call("POST", "/api/channels/conversations/" + encodeURIComponent(id) + "/create-order", { items }),
  };
})();
`;

const B2B_OMNI_TEST = `import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

test("B2B Omnichannel: WhatsApp HMAC, Telegram secret, onaylı yanıt ve atomik sipariş/rollback", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-omni-test-"));
  const port = await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on("error", reject);
  });
  const WA_VERIFY = "wa_verify_token_123456";
  const WA_SECRET = "wa_app_secret_abcdef123456";
  const TG_SECRET = "tg_webhook_secret_abcdef123456";

  const child = spawn(process.execPath, ["--no-warnings", path.resolve("server.mjs")], {
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: path.join(dir, "app.sqlite"),
      APP_SECRET: "omni-test-secret-0123456789",
      WHATSAPP_VERIFY_TOKEN: WA_VERIFY,
      WHATSAPP_APP_SECRET: WA_SECRET,
      TELEGRAM_WEBHOOK_SECRET: TG_SECRET,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(() => {
    child.kill("SIGTERM");
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  });
  await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("start timeout: " + out)), 8000);
    const on = (d) => { out += d.toString(); if (out.includes("listening on :" + port)) { clearTimeout(timer); resolve(); } };
    child.stdout.on("data", on); child.stderr.on("data", on);
    child.on("exit", (c) => { clearTimeout(timer); reject(new Error("exited " + c + ": " + out)); });
  });

  const base = "http://127.0.0.1:" + port;
  const health = await (await fetch(base + "/health")).json();
  assert.ok(health.migrations.includes("001_b2b_omnichannel.sql"));
  assert.ok(health.customRoutes.includes("channels.mjs"));

  // WhatsApp GET challenge
  const badChal = await fetch(base + "/api/channels/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=999");
  assert.equal(badChal.status, 403);
  const okChal = await fetch(base + "/api/channels/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=" + WA_VERIFY + "&hub.challenge=CHAL_OK");
  assert.equal(okChal.status, 200);
  assert.equal(await okChal.text(), "CHAL_OK");

  // WhatsApp POST HMAC
  const waRaw = JSON.stringify({
    entry: [{ changes: [{ value: {
      contacts: [{ wa_id: "905551112233", profile: { name: "Ege Medikal" } }],
      messages: [{ id: "wamid.1", from: "905551112233", type: "text", text: { body: "5 koli serum fiyatı nedir?" } }],
    } }] }],
  });
  const badWa = await fetch(base + "/api/channels/whatsapp/webhook", { method: "POST", headers: { "Content-Type": "application/json", "X-Hub-Signature-256": "sha256=" + "0".repeat(64) }, body: waRaw });
  assert.equal(badWa.status, 401);
  const goodSig = "sha256=" + createHmac("sha256", WA_SECRET).update(waRaw).digest("hex");
  const okWa1 = await (await fetch(base + "/api/channels/whatsapp/webhook", { method: "POST", headers: { "Content-Type": "application/json", "X-Hub-Signature-256": goodSig }, body: waRaw })).json();
  assert.equal(okWa1.ingested, 1);
  const okWaDup = await (await fetch(base + "/api/channels/whatsapp/webhook", { method: "POST", headers: { "Content-Type": "application/json", "X-Hub-Signature-256": goodSig }, body: waRaw })).json();
  assert.equal(okWaDup.duplicates, 1);

  // Telegram POST secret
  const tgBody = JSON.stringify({ update_id: 1, message: { message_id: 77, chat: { id: 555666 }, from: { first_name: "Kaan", username: "kaan_b2b" }, text: "Kargo takibi" } });
  const badTg = await fetch(base + "/api/channels/telegram/webhook", { method: "POST", headers: { "Content-Type": "application/json", "X-Telegram-Bot-Api-Secret-Token": "bad" }, body: tgBody });
  assert.equal(badTg.status, 401);
  const okTg = await (await fetch(base + "/api/channels/telegram/webhook", { method: "POST", headers: { "Content-Type": "application/json", "X-Telegram-Bot-Api-Secret-Token": TG_SECRET }, body: tgBody })).json();
  assert.equal(okTg.ingested, 1);

  const convs = await (await fetch(base + "/api/channels/conversations")).json();
  assert.equal(convs.items.length, 2);
  const waConv = convs.items.find((c) => c.channel === "whatsapp");

  // Onaysız gönderim 400, confirm:true + dryRun:true 201
  const noConf = await fetch(base + "/api/channels/conversations/" + waConv.id + "/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: "Yanıt" }) });
  assert.equal(noConf.status, 400);
  const sent = await fetch(base + "/api/channels/conversations/" + waConv.id + "/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: "Teklif gönderildi", confirm: true, dryRun: true }) });
  assert.equal(sent.status, 201);

  // Atomik sipariş + yetersiz stok 409 rollback
  const prod = await (await fetch(base + "/api/channels/products", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sku: "SER-100", name: "Serum", unitPriceCents: 1000, initialStock: 3 }) })).json();
  const tooMuch = await fetch(base + "/api/channels/conversations/" + waConv.id + "/create-order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: [{ productId: prod.item.id, qty: 10 }] }) });
  assert.equal(tooMuch.status, 409);
  const okOrd = await fetch(base + "/api/channels/conversations/" + waConv.id + "/create-order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: [{ productId: prod.item.id, qty: 2 }] }) });
  assert.equal(okOrd.status, 201);
  const sum = await (await fetch(base + "/api/channels/summary")).json();
  assert.equal(sum.orders, 1);
});
`;

export const WORKSPACE_TEMPLATES = {
  "b2b-erp": {
    id: "b2b-erp",
    name: "B2B E-Ticaret & ERP Çekirdeği",
    description: "Cari, ürün, stok hareketleri, atomik sipariş (transaction), cari yevmiye ve rollback testli ilişkisel SQLite çekirdeği.",
    files: [
      { path: "db/001_b2b_erp.sql", content: B2B_ERP_SQL },
      { path: "server/routes/erp.mjs", content: B2B_ERP_ROUTE },
      { path: "public/modules/erp-client.js", content: B2B_ERP_CLIENT },
      { path: "tests/erp.test.mjs", content: B2B_ERP_TEST },
    ],
  },
  "b2b-omnichannel": {
    id: "b2b-omnichannel",
    name: "B2B ERP + WhatsApp & Telegram CRM Paketi",
    description: "WhatsApp HMAC / Telegram secret webhook, dedupe, onaylı yanıt, konuşmadan atomik B2B sipariş ve 409 stok geri alma testli paket.",
    files: [
      { path: "db/001_b2b_omnichannel.sql", content: B2B_OMNI_SQL },
      { path: "server/routes/channels.mjs", content: B2B_OMNI_ROUTE },
      { path: "public/modules/channels-client.js", content: B2B_OMNI_CLIENT },
      { path: "tests/channels.test.mjs", content: B2B_OMNI_TEST },
    ],
  },
  "crm-messaging": {
    id: "crm-messaging",
    name: "CRM & Mesajlaşma Çekirdeği",
    description: "Kişiler, fırsat hunisi, çok kanallı konuşmalar ve mesaj dizisi için ilişkisel SQLite şeması, API ve testler.",
    files: [
      { path: "db/001_crm.sql", content: CRM_SQL },
      { path: "server/routes/crm.mjs", content: CRM_ROUTE },
      { path: "tests/crm.test.mjs", content: CRM_TEST },
    ],
  },
  "blank-fullstack": {
    id: "blank-fullstack",
    name: "Boş Çok Dosyalı Başlangıç",
    description: "Özel SQLite migration, programlanabilir ESM API rotası ve otomatik node:test dosyası.",
    files: [
      { path: "db/001_init.sql", content: BLANK_SQL },
      { path: "server/routes/hello.mjs", content: BLANK_ROUTE },
      { path: "tests/custom.test.mjs", content: BLANK_TEST },
    ],
  },
};

function buildAiSystemPrompt() {
  return [
    "Sen Gitmapp Çok Dosyalı Proje Çalışma Alanı mühendisisin.",
    "Proje Node.js 22 + yerleşik node:sqlite üzerinde sıfır harici npm bağımlılığıyla çalışır.",
    "İzin verilen dosya yolları: db/*.sql, server/routes/*.mjs, public/*, tests/*.test.mjs, docs/*.md, SPEC.md, AGENTS.md, README.md.",
    "Kurallar:",
    "- db/*.sql: SQLite uyumlu idempotent CREATE TABLE IF NOT EXISTS / CREATE INDEX IF NOT EXISTS kullan; ATTACH DATABASE veya LOAD_EXTENSION yasak.",
    "- server/routes/*.mjs: `export const prefix = \"/api/...\"` ve `export async function handle(ctx)` dışa aktar. ctx = { req, res, url, method, pathname, db, q, tx, readJson, readRawBody, sendJson, sendText, authUser, getOrgMem, env, fail, randomUUID, createHmac, timingSafeEqual }. Eşleşmezse `return false;` döndür.",
    "- Stok/bakiye/sipariş gibi çoklu yazmalarda mutlaka `ctx.tx(() => { ... })` kullan.",
    "- Yalnızca geçerli JSON döndür (açıklama metni yazma):",
    '{"summary":"kısa Türkçe özet","ops":[{"op":"write","path":"server/routes/ornek.mjs","content":"..."},{"op":"patch","path":"db/001_init.sql","search":"eski","replace":"yeni"},{"op":"delete","path":"docs/eski.md"}]}',
  ].join("\n");
}

export function registerProjectWorkspace({
  db,
  route,
  need,
  ownApp,
  useAi = null,
  getAppFunctions = null,
  getAppBilling = null,
  runAiEdit = null,
}) {
  const q = (sql) => db.prepare(sql);
  const now = () => new Date().toISOString();

  db.exec(`
    CREATE TABLE IF NOT EXISTS project_files (
      app_id TEXT NOT NULL,
      path TEXT NOT NULL,
      content TEXT NOT NULL,
      sha256 TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (app_id, path)
    );
    CREATE INDEX IF NOT EXISTS idx_project_files_app ON project_files(app_id);
  `);

  const tx = (fn) => {
    db.exec("BEGIN IMMEDIATE");
    try { const out = fn(); db.exec("COMMIT"); return out; }
    catch (err) { try { db.exec("ROLLBACK"); } catch {} throw err; }
  };

  function validatePathOr400(rawPath) {
    try { return normalizeWorkspacePath(rawPath); }
    catch (err) { need(false, 400, err.message); }
  }

  function validateContent(p, content) {
    const str = String(content ?? "");
    const bytes = Buffer.byteLength(str, "utf8");
    need(bytes <= MAX_FILE_BYTES, 413, `Dosya en fazla ${Math.round(MAX_FILE_BYTES / 1024)} KB olabilir: ${p}`);
    if (/^db\/.+\.sql$/i.test(p)) {
      try { validateMigrationSql(str); }
      catch (err) { need(false, 400, err.message); }
    }
    return { content: str, bytes, sha256: sha256Hex(str) };
  }

  function listFiles(appId) {
    return q("SELECT path, sha256, size_bytes AS sizeBytes, updated_at AS updatedAt FROM project_files WHERE app_id=? ORDER BY path ASC")
      .all(appId)
      .map((r) => ({ ...r, kind: classifyWorkspacePath(r.path) }));
  }

  function listFilesWithContent(appId) {
    return q("SELECT path, content, sha256, size_bytes AS sizeBytes, updated_at AS updatedAt FROM project_files WHERE app_id=? ORDER BY path ASC")
      .all(appId);
  }

  function readFile(appId, rawPath) {
    const p = validatePathOr400(rawPath);
    const row = q("SELECT path, content, sha256, size_bytes AS sizeBytes, updated_at AS updatedAt FROM project_files WHERE app_id=? AND path=?").get(appId, p);
    need(row, 404, "Dosya bulunamadı: " + p);
    return { ...row, kind: classifyWorkspacePath(row.path) };
  }

  function writeFile(appId, rawPath, content) {
    const p = validatePathOr400(rawPath);
    const checked = validateContent(p, content);
    const existing = q("SELECT size_bytes FROM project_files WHERE app_id=? AND path=?").get(appId, p);
    const stats = q("SELECT COUNT(*) AS n, COALESCE(SUM(size_bytes), 0) AS total FROM project_files WHERE app_id=?").get(appId);
    need(existing || Number(stats.n) < MAX_FILES_PER_APP, 409, `Çalışma alanı en fazla ${MAX_FILES_PER_APP} dosya içerebilir.`);
    const nextTotal = Number(stats.total) - Number(existing?.size_bytes || 0) + checked.bytes;
    need(nextTotal <= MAX_WORKSPACE_BYTES, 413, "Çalışma alanı toplam 4 MB sınırını aştı.");
    const ts = now();
    q(`
      INSERT INTO project_files(app_id, path, content, sha256, size_bytes, updated_at)
      VALUES(?,?,?,?,?,?)
      ON CONFLICT(app_id, path) DO UPDATE SET
        content=excluded.content, sha256=excluded.sha256, size_bytes=excluded.size_bytes, updated_at=excluded.updated_at
    `).run(appId, p, checked.content, checked.sha256, checked.bytes, ts);
    return { path: p, kind: classifyWorkspacePath(p), sha256: checked.sha256, sizeBytes: checked.bytes, updatedAt: ts };
  }

  function patchFile(appId, rawPath, search, replace, replaceAll = false) {
    const p = validatePathOr400(rawPath);
    const needle = String(search ?? "");
    need(needle.length > 0, 400, "Aranacak metin (search) boş olamaz.");
    const row = q("SELECT content FROM project_files WHERE app_id=? AND path=?").get(appId, p);
    need(row, 404, "Dosya bulunamadı: " + p);
    const cur = row.content;
    const idx = cur.indexOf(needle);
    need(idx !== -1, 409, "Değiştirilecek metin dosyada bulunamadı: " + p);
    if (!replaceAll) {
      need(cur.indexOf(needle, idx + needle.length) === -1, 409, "Aranan metin birden fazla yerde geçiyor; daha geniş bağlam verin veya replaceAll kullanın.");
    }
    const next = replaceAll ? cur.split(needle).join(String(replace ?? "")) : (cur.slice(0, idx) + String(replace ?? "") + cur.slice(idx + needle.length));
    return writeFile(appId, p, next);
  }

  function deleteFile(appId, rawPath) {
    const p = validatePathOr400(rawPath);
    const r = q("DELETE FROM project_files WHERE app_id=? AND path=?").run(appId, p);
    return { ok: true, path: p, deleted: r.changes > 0 };
  }

  function applyFileOps(appId, ops) {
    need(Array.isArray(ops) && ops.length > 0, 400, "En az bir dosya işlemi (ops) gerekli.");
    need(ops.length <= 40, 400, "Tek işlemde en fazla 40 dosya güncellenebilir.");
    return tx(() => {
      const results = [];
      for (const item of ops) {
        const kind = String(item?.op || "").trim().toLowerCase();
        if (kind === "write") {
          results.push({ op: "write", ...writeFile(appId, item.path, item.content) });
        } else if (kind === "patch") {
          results.push({ op: "patch", ...patchFile(appId, item.path, item.search, item.replace, !!item.replaceAll) });
        } else if (kind === "delete") {
          results.push({ op: "delete", ...deleteFile(appId, item.path) });
        } else {
          need(false, 400, "Geçersiz dosya işlem türü: " + kind);
        }
      }
      return results;
    });
  }

  function bootstrapTemplate(appId, templateId, { overwrite = false } = {}) {
    const tpl = WORKSPACE_TEMPLATES[String(templateId || "").trim()];
    need(tpl, 404, "Şablon bulunamadı: " + templateId);
    const written = [];
    const skipped = [];
    tx(() => {
      for (const f of tpl.files) {
        const exists = q("SELECT 1 FROM project_files WHERE app_id=? AND path=?").get(appId, f.path);
        if (exists && !overwrite) {
          skipped.push(f.path);
          continue;
        }
        written.push(writeFile(appId, f.path, f.content));
      }
    });
    return { ok: true, templateId: tpl.id, templateName: tpl.name, written, skipped, files: listFiles(appId) };
  }

  async function verifyWorkspace(app, { slug, useDocker = false, timeoutMs = 25000 } = {}) {
    const api = typeof getAppFunctions === "function" ? getAppFunctions() : null;
    const billApi = typeof getAppBilling === "function" ? getAppBilling() : null;
    const workspaceFiles = listFilesWithContent(app.id);
    const bundleFiles = buildFullstackProjectFiles(app, {
      slug,
      routes: api?.listRoutes ? api.listRoutes(app.id) : [],
      secretKeys: api?.listSecrets ? api.listSecrets(app.id).map((s) => s.key) : [],
      plans: billApi?.listPlans ? billApi.listPlans(app.id) : [],
      workspaceFiles,
    });
    return verifyFullstackSandbox(bundleFiles, { timeoutMs, useDocker });
  }

  if (route) {
    route("GET", "/api/apps/:id/workspace/templates", ({ user, params }) => {
      need(user, 401, "Giriş yapın");
      ownApp(user, params.id);
      return {
        templates: Object.values(WORKSPACE_TEMPLATES).map((t) => ({
          id: t.id,
          name: t.name,
          description: t.description,
          filesCount: t.files.length,
          paths: t.files.map((f) => f.path),
        })),
      };
    });

    route("GET", "/api/apps/:id/workspace/files", ({ user, params }) => {
      need(user, 401, "Giriş yapın");
      const app = ownApp(user, params.id);
      const files = listFiles(app.id);
      const summary = {
        total: files.length,
        migrations: files.filter((f) => f.kind === "migration").length,
        routes: files.filter((f) => f.kind === "route").length,
        tests: files.filter((f) => f.kind === "test").length,
        public: files.filter((f) => f.kind === "public").length,
        totalBytes: files.reduce((s, f) => s + Number(f.sizeBytes || 0), 0),
      };
      return { appId: app.id, files, summary };
    });

    route("GET", "/api/apps/:id/workspace/file", ({ user, params, url }) => {
      need(user, 401, "Giriş yapın");
      const app = ownApp(user, params.id);
      const p = url.searchParams.get("path") || "";
      return readFile(app.id, p);
    });

    route("PUT", "/api/apps/:id/workspace/file", ({ user, params, body }) => {
      need(user, 401, "Giriş yapın");
      const app = ownApp(user, params.id);
      return { ok: true, file: writeFile(app.id, body?.path, body?.content) };
    });

    route("PATCH", "/api/apps/:id/workspace/file", ({ user, params, body }) => {
      need(user, 401, "Giriş yapın");
      const app = ownApp(user, params.id);
      return { ok: true, file: patchFile(app.id, body?.path, body?.search, body?.replace, !!body?.replaceAll) };
    });

    route("DELETE", "/api/apps/:id/workspace/file", ({ user, params, url, body }) => {
      need(user, 401, "Giriş yapın");
      const app = ownApp(user, params.id);
      const p = url.searchParams.get("path") || body?.path || "";
      return deleteFile(app.id, p);
    });

    route("POST", "/api/apps/:id/workspace/apply", ({ user, params, body }) => {
      need(user, 401, "Giriş yapın");
      const app = ownApp(user, params.id);
      const applied = applyFileOps(app.id, body?.ops);
      return { ok: true, applied, files: listFiles(app.id) };
    });

    route("POST", "/api/apps/:id/workspace/bootstrap", ({ user, params, body }) => {
      need(user, 401, "Giriş yapın");
      const app = ownApp(user, params.id);
      return bootstrapTemplate(app.id, body?.templateId, { overwrite: !!body?.overwrite });
    });

    route("POST", "/api/apps/:id/workspace/verify", async ({ user, params, body }) => {
      need(user, 401, "Giriş yapın");
      if (useAi) useAi("ws-verify:" + user.id, 30, false, user);
      const app = ownApp(user, params.id);
      const verification = await verifyWorkspace(app, { slug: body?.slug, useDocker: body?.useDocker === true });
      return { appId: app.id, verification };
    });

    route("POST", "/api/apps/:id/workspace/ai-edit", async ({ user, req, params, body }) => {
      need(user, 401, "Giriş yapın");
      need(typeof runAiEdit === "function", 501, "Çok dosyalı yapay zekâ düzenleme motoru bağlı değil.");
      const app = ownApp(user, params.id);
      const prompt = String(body?.prompt || "").trim();
      need(prompt.length >= 4 && prompt.length <= 4000, 400, "Düzenleme isteği 4–4000 karakter olmalıdır.");
      const autoVerify = body?.autoVerify !== false;
      const maxRepairs = Math.max(0, Math.min(2, Number(body?.maxRepairs ?? 1) || 0));

      const buildContextText = () => {
        const current = listFilesWithContent(app.id);
        if (!current.length) return "(Henüz çalışma alanı dosyası yok.)";
        return current
          .map((f) => `=== ${f.path} ===\n${f.content.slice(0, 12000)}`)
          .join("\n\n");
      };

      const system = buildAiSystemPrompt();
      const appliedHistory = [];
      let lastSummary = "";
      let lastModel = "";
      let verification = null;
      let attempts = 0;
      let errorContext = "";

      while (attempts <= maxRepairs) {
        attempts++;
        const userPrompt = attempts === 1
          ? `Uygulama: ${app.title || app.id}\n\nMevcut dosyalar:\n${buildContextText()}\n\nİstek:\n${prompt}`
          : `Önceki değişikliğin sandbox doğrulaması BAŞARISIZ oldu.\nHata çıktısı:\n${errorContext.slice(0, 4000)}\n\nMevcut dosyalar:\n${buildContextText()}\n\nHatayı düzelt ve yalnızca JSON {summary, ops} döndür.`;

        const aiOut = await runAiEdit({ user, req, body, app, system, userPrompt, attempt: attempts });
        lastModel = aiOut?.model || "";
        const parsed = parseWorkspaceAiOps(aiOut?.text || "");
        lastSummary = parsed.summary || lastSummary;
        try {
          const applied = applyFileOps(app.id, parsed.ops);
          appliedHistory.push({ attempt: attempts, summary: parsed.summary, applied });
        } catch (err) {
          errorContext = "Dosya uygulama hatası: " + err.message;
          if (attempts > maxRepairs) {
            return { ok: false, attempts, summary: lastSummary, model: lastModel, appliedHistory, error: errorContext, files: listFiles(app.id), verification: null };
          }
          continue;
        }
        if (!autoVerify) {
          return { ok: true, attempts, summary: lastSummary, model: lastModel, appliedHistory, files: listFiles(app.id), verification: null };
        }
        verification = await verifyWorkspace(app, { slug: body?.slug, useDocker: body?.useDocker === true });
        if (verification.ok) break;
        errorContext = verification.output || "Sandbox testleri başarısız oldu.";
      }

      return {
        ok: verification ? verification.ok : true,
        attempts,
        summary: lastSummary,
        model: lastModel,
        appliedHistory,
        files: listFiles(app.id),
        verification,
      };
    });
  }

  return {
    listFiles,
    listFilesWithContent,
    readFile,
    writeFile,
    patchFile,
    deleteFile,
    applyFileOps,
    bootstrapTemplate,
    verifyWorkspace,
  };
}
