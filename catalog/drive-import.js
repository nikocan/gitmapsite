// Google Identity Services grants access to the file selected in Google Picker.
(function (root) {
  const scope = "https://www.googleapis.com/auth/drive.file";
  const exports = {
    "application/vnd.google-apps.document": "text/plain",
    "application/vnd.google-apps.spreadsheet": "text/csv"
  };
  const types = [...Object.keys(exports), "text/plain", "text/csv"];
  let library;
  function script(src) {
    return new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = src;
      el.onload = resolve;
      el.onerror = () => { el.remove(); reject(new Error("Google dosya seçici yüklenemedi.")); };
      document.head.append(el);
    });
  }
  function prepare() {
    if (!library) library = Promise.all([
      root.google?.accounts?.oauth2 || script("https://accounts.google.com/gsi/client"),
      (root.gapi ? Promise.resolve() : script("https://apis.google.com/js/api.js")).then(() =>
        new Promise((resolve, reject) => root.gapi.load("picker", {callback: resolve, onerror: reject, timeout: 15000, ontimeout: reject})))
    ]).catch(error => { library = null; throw error; });
    return library;
  }
  async function read(doc, token, signal) {
    if (!doc?.id || !types.includes(doc.mimeType)) throw new Error("Bir Doküman, E-Tablo, TXT veya CSV dosyası seç.");
    const mime = exports[doc.mimeType];
    const file = "https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(doc.id);
    const response = await fetch(file + (mime ? "/export?mimeType=" + encodeURIComponent(mime) : "?alt=media"), {
      headers: {Authorization: "Bearer " + token}, signal
    });
    if (!response.ok) throw new Error("Dosya okunamadı. Erişim iznini kontrol edip yeniden seç.");
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let size = 0, content = "";
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 200000) { await reader.cancel(); throw new Error("200 KB veya daha küçük bir dosya seç."); }
      content += decoder.decode(value, {stream: true});
    }
    return {name: doc.name, type: mime || doc.mimeType, content: content + decoder.decode()};
  }
  root.GM_DRIVE_IMPORT = {prepare, read, scope, types};
})(window);
