import { createCipheriv, createECDH, createPrivateKey, hkdfSync, randomBytes, sign } from "node:crypto";

const pushHosts = new Set(["fcm.googleapis.com", "updates.push.services.mozilla.com", "push.services.mozilla.com",
  "web.push.apple.com"]);
const b64 = value => Buffer.from(value).toString("base64url");

function pushEndpoint(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash || url.pathname === "/") return null;
    if (!pushHosts.has(url.hostname) && !url.hostname.endsWith(".notify.windows.com")) return null;
    return url;
  } catch { return null; }
}

export function pushSubscription(value) {
  const endpoint = pushEndpoint(value?.endpoint);
  const p256dh = value?.keys?.p256dh;
  const auth = value?.keys?.auth;
  if (!endpoint || typeof p256dh !== "string" || typeof auth !== "string" ||
    !/^[\w-]{87}$/.test(p256dh) || !/^[\w-]{22}$/.test(auth)) return null;
  // Validate the client point before storing the subscription.
  const probe = createECDH("prime256v1");
  probe.generateKeys();
  try { probe.computeSecret(Buffer.from(p256dh, "base64url")); } catch { return null; }
  return { endpoint: endpoint.href, keys: { p256dh, auth } };
}

export function newPushKey() {
  const key = createECDH("prime256v1");
  key.generateKeys();
  const publicKey = key.getPublicKey();
  const privateKey = Buffer.alloc(32);
  const scalar = key.getPrivateKey();
  scalar.copy(privateKey, 32 - scalar.length);
  return { publicKey: b64(publicKey), privateKey: b64(privateKey) };
}

function vapid(endpoint, contact, keys) {
  const point = Buffer.from(keys.publicKey, "base64url");
  const privateKey = createPrivateKey({ format: "jwk", key: {
    kty: "EC", crv: "P-256", d: keys.privateKey, x: b64(point.subarray(1, 33)), y: b64(point.subarray(33))
  } });
  const claims = { aud: endpoint.origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: contact };
  const body = b64(JSON.stringify({ typ: "JWT", alg: "ES256" })) + "." + b64(JSON.stringify(claims));
  return "vapid t=" + body + "." + b64(sign("sha256", Buffer.from(body), { key: privateKey, dsaEncoding: "ieee-p1363" })) + ", k=" + keys.publicKey;
}

export function encryptPush(data, subscription) {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const publicKey = ecdh.getPublicKey();
  const receiver = Buffer.from(subscription.keys.p256dh, "base64url");
  const auth = Buffer.from(subscription.keys.auth, "base64url");
  const salt = randomBytes(16);
  const info = Buffer.concat([Buffer.from("WebPush: info\0"), receiver, publicKey]);
  const secret = hkdfSync("sha256", ecdh.computeSecret(receiver), auth, info, 32);
  const key = hkdfSync("sha256", secret, salt, "Content-Encoding: aes128gcm\0", 16);
  const nonce = hkdfSync("sha256", secret, salt, "Content-Encoding: nonce\0", 12);
  const plain = Buffer.from(JSON.stringify(data));
  if (plain.length > 3993) throw new RangeError("Bildirim içeriği çok uzun");
  const cipher = createCipheriv("aes-128-gcm", key, nonce);
  const recordSize = Buffer.alloc(4);
  recordSize.writeUInt32BE(4096);
  return Buffer.concat([salt, recordSize, Buffer.of(publicKey.length), publicKey,
    cipher.update(plain), cipher.update(Buffer.of(2)), cipher.final(), cipher.getAuthTag()]);
}

export async function sendDotPush(subscription, data, contact, keys, fetchImpl = fetch) {
  const endpoint = pushEndpoint(subscription.endpoint);
  if (!endpoint) return 410;
  const response = await fetchImpl(endpoint, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
    headers: { Authorization: vapid(endpoint, contact, keys), "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "normal" },
    body: encryptPush(data, subscription)
  });
  await response.body?.cancel();
  return response.status;
}
