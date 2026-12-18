// Online navigation always uses the latest release. API requests and projects stay outside the cache.
// v5.15: cache:"no-cache" makes the browser revalidate index.html on every visit, so a deploy is seen immediately
// even when the web server sends no Cache-Control header.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.mode !== "navigate" || request.destination !== "document") return;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || ![scope.pathname, scope.pathname + "index.html"].includes(url.pathname)) return;
  event.respondWith(fetch(request, { cache: "no-cache" }).catch(() => new Response(
    '<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Gitmapp · Çevrimdışı</title><body style="margin:0;background:#0d1321;color:#f8fafc;font:1rem/1.6 Inter,-apple-system,sans-serif;padding:12vw"><h1>Bağlantı bekleniyor</h1><p style="color:#cbd5e1">Stüdyoya dönmek için internet bağlantınızı kontrol edin.</p><a style="display:inline-block;margin-top:12px;padding:10px 18px;border-radius:10px;background:#38bdf8;color:#0d1321;font-weight:700;text-decoration:none" href="">Yeniden dene</a></body></html>',
    {status:503,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}}
  )));
});

self.addEventListener("push", event => {
  let message;
  try { message = event.data?.json(); } catch { return; }
  const scope = self.registration.scope;
  if (message?.type === "personal-agent" && /^[A-Za-z0-9_-]{4,64}$/.test(message.agentId || "")) {
    const title = String(message.title || "Kişisel Ajan Bildirimi").slice(0, 80);
    const body = String(message.body || "Bulut özeti hazır.").slice(0, 160);
    event.waitUntil(self.registration.showNotification(title, {
      body, tag: "pagent-" + message.agentId,
      icon: new URL("pwa/icon-192.png?v=corp3", scope).href, badge: new URL("pwa/icon-maskable-192.png?v=corp3", scope).href,
      data: { url: new URL("#dot-fabrika?agent=" + encodeURIComponent(message.agentId), scope).href }
    }));
    return;
  }
  if (message?.type === "oti-update" && /^[a-f0-9-]{32,36}$/.test(message.id)) {
    const state = message.state;
    const body = state === "digest" ? "Günlük görev özetin hazır." :
      ["done","deployed","merged"].includes(state) ? "Bir çalışma tamamlandı." :
      ["waiting","blocked","failed","error","interrupted","needs_attention","deploy_failed","gave_up"].includes(state)
        ? "Bir çalışma ilgini bekliyor." : "Görev durumun değişti.";
    event.waitUntil(self.registration.showNotification("Oti · Gitmapp", {
      body, tag:"oti-" + message.id, icon:new URL("pwa/icon-192.png?v=corp3",scope).href,
      data:{url:new URL("#ana?otiTask="+message.id,scope).href}
    }));
    return;
  }
  if (message?.type !== "dot-reminder" || !/^[A-Za-z0-9_-]{8,128}$/.test(message.id)) return;
  event.waitUntil(self.registration.showNotification("Oti hatırlatması", {
    body: "Bir hatırlatmanın zamanı geldi.", tag: "dot-" + message.id,
    icon: new URL("pwa/icon-192.png?v=corp3", scope).href, badge: new URL("pwa/icon-maskable-192.png?v=corp3", scope).href,
    data: { url: new URL("#ana?dot=" + encodeURIComponent(message.id), scope).href }
  }));
});

// v5.64: Bildirime dokunulunca açık Gitmapp penceresine geçilir; yoksa yeni pencere açılır.
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || self.registration.scope, self.registration.scope);
  if (target.origin !== self.location.origin) return;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async list => {
    for (const client of list) {
      if (new URL(client.url).origin === target.origin && "focus" in client) {
        if (new URL(client.url).pathname === target.pathname && /^#ana\?(?:otiTask|dot)=/.test(target.hash) && "postMessage" in client) {
          client.postMessage({type:"oti-open",hash:target.hash});
          return client.focus();
        }
        if ("navigate" in client && client.url !== target.href) {
          const navigated = await client.navigate(target.href).catch(() => null);
          if (navigated) return navigated.focus();
        }
        return client.focus();
      }
    }
    return self.clients.openWindow(target.href);
  }));
});
