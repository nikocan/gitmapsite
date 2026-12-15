import assert from "node:assert/strict";
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, randomBytes, verify } from "node:crypto";
import test from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { encryptPush, newPushKey, pushSubscription, sendDotPush } from "./dot-push.mjs";

function receiver() {
  const key = createECDH("prime256v1");
  key.generateKeys();
  const auth = randomBytes(16);
  return { key, auth, subscription: { endpoint: "https://web.push.apple.com/delivery/test", keys: {
    p256dh: key.getPublicKey().toString("base64url"), auth: auth.toString("base64url")
  } } };
}

test("Hatırlatma bildirimi tarayıcının anahtarıyla açılır ve VAPID imzası hedefe bağlıdır", async () => {
  const { key, auth, subscription } = receiver();
  const data = { type: "dot-reminder", id: "reminder-123" };
  const payload = encryptPush(data, subscription);
  const sender = payload.subarray(21, 21 + payload[20]);
  const salt = payload.subarray(0, 16);
  const info = Buffer.concat([Buffer.from("WebPush: info\0"), key.getPublicKey(), sender]);
  const secret = hkdfSync("sha256", key.computeSecret(sender), auth, info, 32);
  const pub = hkdfSync("sha256", secret, salt, "Content-Encoding: aes128gcm\0", 16);
  const nonce = hkdfSync("sha256", secret, salt, "Content-Encoding: nonce\0", 12);
  const decipher = createDecipheriv("aes-128-gcm", pub, nonce);
  decipher.setAuthTag(payload.subarray(-16));
  const plain = Buffer.concat([decipher.update(payload.subarray(21 + payload[20], -16)), decipher.final()]);
  assert.equal(plain.at(-1), 2);
  assert.deepEqual(JSON.parse(plain.subarray(0, -1).toString()), data);

  const keys = newPushKey();
  const code = await sendDotPush(subscription, data, "mailto:admin@example.test", keys, async (url, req) => {
    assert.equal(req.redirect, "error");
    assert.equal(String(url), subscription.endpoint);
    const [, signed, key64] = req.headers.Authorization.match(/^vapid t=(.*), k=(.*)$/);
    const [header, claims, signature] = signed.split(".");
    const pk = Buffer.from(key64, "base64url");
    const verifying = createPublicKey({ format: "jwk", key: { kty: "EC", crv: "P-256",
      x: pk.subarray(1, 33).toString("base64url"), y: pk.subarray(33).toString("base64url") } });
    assert.equal(JSON.parse(Buffer.from(claims, "base64url")).aud, url.origin);
    assert.equal(verify("sha256", Buffer.from(header + "." + claims),
      { key: verifying, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url")), true);
    return new Response(null, { status: 201 });
  });
  assert.equal(code, 201);
});

test("Bildirim adresleri yalnız bilinen HTTPS sağlayıcılarıyla sınırlı", () => {
  const { subscription } = receiver();
  assert.deepEqual(pushSubscription(subscription), subscription);
  for (const endpoint of ["https://127.0.0.1/a", "https://fcm.googleapis.com.example.test/x",
    "https://fcm.googleapis.com:8080/x", "https://x@fcm.googleapis.com/x", "http://fcm.googleapis.com/x"]) {
    assert.equal(pushSubscription({ ...subscription, endpoint }), null);
  }
  assert.equal(pushSubscription({ ...subscription, keys: { ...subscription.keys, p256dh: "A".repeat(87) } }), null);
});

test("Telefon bildirimi özel metni göstermeden doğru Oti hatırlatmasına gider", async () => {
  const handlers = new Map();
  const scope = "https://gitmapp.example.test/subpath/";
  let shown, visited, focused = false, waiting;
  const client = {
    url: scope + "#studio",
    async navigate(url) { visited = url; return this; },
    async focus() { focused = true; }
  };
  const self = {
    location: new URL(scope), addEventListener: (type, fn) => handlers.set(type, fn),
    registration: { scope, async showNotification(title, options) { shown = { title, options }; } },
    clients: { async matchAll() { return [client]; } }
  };
  runInNewContext(readFileSync(new URL("../sw.js", import.meta.url), "utf8"), { self, URL });
  const waitUntil = promise => { waiting = promise; };
  handlers.get("push")({ waitUntil, data: { json: () => ({ type: "dot-reminder", id: "reminder-001" }) } });
  await waiting;
  assert.equal(shown.title, "Oti hatırlatması");
  assert.equal(shown.options.tag, "dot-reminder-001");
  assert.equal(shown.options.data.url, scope + "#ana?dot=reminder-001");
  handlers.get("notificationclick")({ waitUntil, notification: { ...shown.options, close() {} } });
  await waiting;
  assert.equal(visited, shown.options.data.url);
  assert.equal(focused, true);
});

test("Oti opens the exact event without leaking project data or reloading a draft", async () => {
  const handlers = new Map(), scope = "https://gitmapp.example.test/subpath/";
  let waiting, shown, target, posted, focused = false, windows = [];
  const self = {
    location: new URL(scope), addEventListener: (type,fn) => handlers.set(type,fn),
    registration: { scope, async showNotification(title,options) {shown={title,options}} },
    clients: { async matchAll(){return windows}, async openWindow(url){target=url} }
  };
  runInNewContext(readFileSync(new URL("../sw.js",import.meta.url),"utf8"),{self,URL});
  const waitUntil = promise => {waiting=promise};
  const id="b".repeat(32);
  handlers.get("push")({waitUntil,data:{json:()=>({type:"oti-update",id,state:"needs_attention",title:"Özel proje"})}});
  await waiting;
  assert.doesNotMatch(JSON.stringify(shown),/Özel proje/);
  assert.match(shown.options.body,/ilgini/);
  const click = () => handlers.get("notificationclick")({waitUntil,notification:{...shown.options,close(){}}});
  click();await waiting;
  assert.equal(target,scope+"#ana?otiTask="+id);
  windows=[{url:scope+"#studio",postMessage(m){posted=m},async focus(){focused=true},navigate(){assert.fail("taslak kaybolmamalı")}}];
  click();await waiting;
  assert.equal(posted.hash,"#ana?otiTask="+id);
  assert.equal(focused,true);
});
