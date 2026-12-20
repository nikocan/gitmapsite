/* Gitmapp v9.52.11 — Sunucu, Hostinger, Dosya Yönetimi, GitHub → VPS Canlıya Alma, Mail/SMTP ve AI Sunucu Asistanı */
window.GitmappServerWorkspace = function ({ React, html, Icon, api, copyText, toast, API = "", getToken = null }) {
  const { useState, useEffect, useRef } = React;

  const PROVIDER_LABELS = {
    hostinger: "Hostinger",
    custom_ssh: "Özel SSH / SFTP",
    vps: "Linux VPS",
    cpanel: "cPanel / Plesk",
    custom_ftp: "FTP / FTPS",
    github_pages: "GitHub Pages"
  };

  const AI_RECIPES = [
    { label: "Hostinger'a uygulamamı yayınla", prompt: "Aktif Stüdyo projemi Hostinger sunucuma en güvenli ve hızlı yoldan adım adım nasıl yükler, SSL ve yönlendirmeyi ayarlarım?" },
    { label: "Mail DNS (MX / SPF / DMARC)", prompt: "Kurumsal alan adım için Hostinger/SMTP e-posta DNS kayıtlarını (MX, SPF, DKIM, DMARC) ve spama düşmeme ayarlarını hazırla." },
    { label: ".htaccess & HTTPS kur", prompt: "Sunucum için HTTPS zorlaması, önbellek ve güvenlik başlıklarını içeren temiz bir .htaccess dosyası yaz." },
    { label: "Node.js / VPS kurulumu", prompt: "VPS sunucuda Nginx reverse proxy, Let's Encrypt SSL ve systemd ile uygulamamı kesintisiz çalıştıracak kurulum komutlarını çıkar." },
    { label: "E-posta teslimat testi", prompt: "SMTP 465/587 bağlantı hatalarını ve e-posta teslimat sorunlarını nasıl teşhis edip çözerim?" }
  ];

  function ServerWorkspace({
    auth = {},
    openAuth,
    projectTitle = "Yeni Proje",
    projectHtml = "",
    appId = null,
    initialTab = "hosting", // "hosting" | "deploy" | "files" | "mail" | "ai"
    defaultFullscreen = false,
    onCloseFullscreen,
    onSendToStudio
  }) {
    const [tab, setTab] = useState(initialTab || "hosting");
    const [fullscreen, setFullscreen] = useState(!!defaultFullscreen);
    const [busy, setBusy] = useState("");

    // Sunucular
    const [servers, setServers] = useState([]);
    const [presets, setPresets] = useState({});
    const [hostingerConnected, setHostingerConnected] = useState(false);
    const [activeSrvId, setActiveSrvId] = useState("");
    const [showSrvForm, setShowSrvForm] = useState(false);
    const [srvForm, setSrvForm] = useState({
      name: "", provider: "hostinger", host: "", port: 22, username: "",
      authType: "api_key", secret: "", rootPath: "/public_html", domain: "", notes: ""
    });

    // Hostinger Canlı Özet & DNS
    const [hostingerKeyInput, setHostingerKeyInput] = useState("");
    const [hostingerOverview, setHostingerOverview] = useState(null);
    const [dnsDomain, setDnsDomain] = useState("");
    const [dnsRecords, setDnsRecords] = useState([]);

    // Doğrudan GitHub Repo → VPS Canlıya Alma
    const [ghRepos, setGhRepos] = useState([]);
    const [ghBranches, setGhBranches] = useState([]);
    const [depRepo, setDepRepo] = useState("");
    const [depBranch, setDepBranch] = useState("main");
    const [depVpsIp, setDepVpsIp] = useState("");
    const [depDomain, setDepDomain] = useState("");
    const [depAgentUrl, setDepAgentUrl] = useState("");
    const [depSecret, setDepSecret] = useState("");
    const [depSecretSet, setDepSecretSet] = useState(false);
    const [depPort, setDepPort] = useState("");
    const [depMailId, setDepMailId] = useState("");
    const [depMailPreview, setDepMailPreview] = useState(null);
    const [depExtraEnv, setDepExtraEnv] = useState("");
    const [depConfirmDns, setDepConfirmDns] = useState(false);
    const [depBootstrapCmd, setDepBootstrapCmd] = useState("");
    const [depHealth, setDepHealth] = useState(null);
    const [depRunning, setDepRunning] = useState(false);
    const [depSteps, setDepSteps] = useState([
      { n: 1, state: "idle", title: "Adım 1: GitHub Deposu Hazır", detail: "Depo ve dal doğrulanır" },
      { n: 2, state: "idle", title: "Adım 2: Docker Build & Başlatma", detail: "VPS ajanı imajı derler ve başlatır" },
      { n: 3, state: "idle", title: "Adım 3: Caddy SSL & Domain", detail: "Alan adına otomatik HTTPS tanımlanır" }
    ]);
    const [depLogs, setDepLogs] = useState([]);
    const [depLiveUrl, setDepLiveUrl] = useState("");
    const [depRuns, setDepRuns] = useState([]);
    const depLogRef = useRef(null);

    // Dosya yöneticisi & Uygulama Kurulumu
    const [files, setFiles] = useState([]);
    const [deployments, setDeployments] = useState([]);
    const [selectedFile, setSelectedFile] = useState(null);
    const [fileDraft, setFileDraft] = useState("");
    const [newPath, setNewPath] = useState("");
    const [newKind, setNewKind] = useState("file");
    const [deployKind, setDeployKind] = useState("studio");
    const [lastDeployCmd, setLastDeployCmd] = useState("");

    // Sunucu Mail / SMTP Ayarları
    const [mailConfigs, setMailConfigs] = useState([]);
    const [mailForm, setMailForm] = useState({
      id: "", label: "Kurumsal Mail", provider: "hostinger", domain: "",
      smtpHost: "smtp.hostinger.com", smtpPort: 465, smtpUser: "", smtpPass: "",
      fromAddr: "", imapHost: "imap.hostinger.com", imapPort: 993
    });
    const [testTo, setTestTo] = useState("");

    // AI Sunucu Asistanı
    const [aiMsgs, setAiMsgs] = useState([
      { role: "assistant", content: "Merhaba! Sunucu, Hostinger, DNS, SSL, dosya dağıtımı ve SMTP mail ayarlarını buradan ayrılmadan birlikte yapabiliriz. İstersen aşağıdaki hızlı işlemlerden birine dokun ya da ne yapmak istediğini yaz." }
    ]);
    const [aiInput, setAiInput] = useState("");
    const [aiBusy, setAiBusy] = useState(false);
    const aiEndRef = useRef(null);

    const activeServer = servers.find((s) => s.id === activeSrvId) || servers[0] || null;

    useEffect(() => {
      if (initialTab && ["hosting", "deploy", "files", "mail", "ai"].includes(initialTab)) setTab(initialTab);
    }, [initialTab]);

    useEffect(() => {
      const onKey = (e) => {
        if (e.key === "Escape" && fullscreen) {
          setFullscreen(false);
          onCloseFullscreen?.();
        }
      };
      addEventListener("keydown", onKey);
      return () => removeEventListener("keydown", onKey);
    }, [fullscreen, onCloseFullscreen]);

    useEffect(() => {
      if (!auth?.user || !api) return;
      loadAll();
    }, [auth?.user?.id]);

    useEffect(() => {
      if (!depLogRef.current) return;
      depLogRef.current.scrollTop = depLogRef.current.scrollHeight;
    }, [depLogs]);

    useEffect(() => {
      if (!auth?.user || tab !== "deploy" || !api) return;
      if (!ghRepos.length) {
        api("GET", "/api/me/github/repos").then((j) => {
          setGhRepos(Array.isArray(j?.repos) ? j.repos : []);
        }).catch(() => {});
      }
      api("GET", "/api/deploy/hostinger/config").then((j) => {
        const c = j?.config;
        if (c) {
          if (c.vpsIp && !depVpsIp) setDepVpsIp(c.vpsIp);
          if (c.agentUrl && !depAgentUrl) setDepAgentUrl(c.agentUrl);
          if (c.secretSet) setDepSecretSet(true);
        }
        if (Array.isArray(j?.runs)) setDepRuns(j.runs);
      }).catch(() => {});
    }, [auth?.user?.id, tab]);

    useEffect(() => {
      const cleanSlug = String(depRepo || "").trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/i, "").replace(/\/+$/, "");
      if (!auth?.user || !/^[\w.-]+\/[\w.-]+$/.test(cleanSlug) || tab !== "deploy") {
        setGhBranches([]);
        return;
      }
      let alive = true;
      api("GET", `/api/me/github/branches?repo=${encodeURIComponent(cleanSlug)}`).then((j) => {
        if (!alive) return;
        const list = Array.isArray(j?.branches) ? j.branches : [];
        setGhBranches(list);
        if (j?.defaultBranch) setDepBranch(j.defaultBranch);
      }).catch(() => { if (alive) setGhBranches([]); });
      api("GET", `/api/deploy/hostinger/config?repo=${encodeURIComponent(cleanSlug)}`).then((j) => {
        if (!alive) return;
        const c = j?.config;
        if (c) {
          if (c.vpsIp && !depVpsIp) setDepVpsIp(c.vpsIp);
          if (c.agentUrl && !depAgentUrl) setDepAgentUrl(c.agentUrl);
          if (c.domain && !depDomain) setDepDomain(c.domain);
          if (c.secretSet) setDepSecretSet(true);
          if (c.lastUrl && c.lastStatus === "ok") setDepLiveUrl(c.lastUrl);
        }
        if (Array.isArray(j?.runs)) setDepRuns(j.runs);
      }).catch(() => {});
      return () => { alive = false; };
    }, [depRepo, auth?.user?.id, tab]);

    useEffect(() => {
      if (!auth?.user || !depMailId) { setDepMailPreview(null); return; }
      let alive = true;
      api("GET", `/api/me/mail-config/${encodeURIComponent(depMailId)}/env-preview`).then((j) => {
        if (alive) setDepMailPreview(j || null);
      }).catch(() => { if (alive) setDepMailPreview(null); });
      return () => { alive = false; };
    }, [depMailId, auth?.user?.id]);

    useEffect(() => {
      if (!auth?.user || !activeServer?.id || !api) return;
      loadServerWorkspace(activeServer.id);
    }, [activeServer?.id, auth?.user?.id]);

    useEffect(() => {
      aiEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [aiMsgs.length, aiBusy]);

    async function loadAll() {
      try {
        const [srvRes, mailRes, hostRes] = await Promise.all([
          api("GET", "/api/me/servers").catch(() => null),
          api("GET", "/api/me/mail-config").catch(() => null),
          api("GET", "/api/me/hostinger/overview").catch(() => null)
        ]);
        if (srvRes) {
          setServers(srvRes.servers || []);
          setPresets(srvRes.presets || {});
          setHostingerConnected(!!srvRes.hostingerConnected);
          if ((srvRes.servers || []).length && !activeSrvId) setActiveSrvId(srvRes.servers[0].id);
        }
        if (mailRes) setMailConfigs(mailRes.configs || []);
        if (hostRes) {
          setHostingerOverview(hostRes);
          if (hostRes.domains?.[0]?.domain && !dnsDomain) setDnsDomain(hostRes.domains[0].domain);
        }
      } catch {}
    }

    async function loadServerWorkspace(id) {
      try {
        const [fRes, dRes] = await Promise.all([
          api("GET", `/api/me/servers/${encodeURIComponent(id)}/files`),
          api("GET", `/api/me/servers/${encodeURIComponent(id)}/deployments`)
        ]);
        setFiles(fRes?.files || []);
        setDeployments(dRes?.deployments || []);
      } catch {
        setFiles([]);
        setDeployments([]);
      }
    }

    async function connectHostingerKey(e) {
      e.preventDefault();
      if (!auth?.user) { openAuth?.("Hostinger bağlamak için giriş yap."); return; }
      setBusy("hostinger-key");
      try {
        const j = await api("PUT", "/api/connect/hostinger", { token: hostingerKeyInput.trim() });
        auth.patch?.({ hostinger: j.last4 });
        setHostingerKeyInput("");
        toast?.("Hostinger hesabı doğrulandı ve bağlandı");
        await loadAll();
      } catch (er) {
        toast?.(er.message || "Hostinger bağlanamadı");
      } finally {
        setBusy("");
      }
    }

    async function saveServerProfile(e) {
      e.preventDefault();
      if (!auth?.user) { openAuth?.("Sunucu kaydetmek için giriş yap."); return; }
      setBusy("save-srv");
      try {
        const j = await api("POST", "/api/me/servers", srvForm);
        toast?.(`"${j.server.name}" sunucu profili kaydedildi`);
        setShowSrvForm(false);
        setSrvForm({ name: "", provider: "hostinger", host: "", port: 22, username: "", authType: "api_key", secret: "", rootPath: "/public_html", domain: "", notes: "" });
        await loadAll();
        setActiveSrvId(j.server.id);
      } catch (er) {
        toast?.(er.message || "Sunucu kaydedilemedi");
      } finally {
        setBusy("");
      }
    }

    async function testServer(srv) {
      setBusy("test:" + srv.id);
      try {
        const j = await api("POST", `/api/me/servers/${encodeURIComponent(srv.id)}/test`, {});
        toast?.(j.message || (j.ok ? "Bağlantı başarılı" : "Bağlantı başarısız"));
        await loadAll();
      } catch (er) {
        toast?.(er.message || "Bağlantı testi başarısız");
      } finally {
        setBusy("");
      }
    }

    async function deleteServer(srv) {
      if (!confirm(`"${srv.name}" sunucu profilini silmek istiyor musun?`)) return;
      setBusy("del:" + srv.id);
      try {
        await api("DELETE", `/api/me/servers/${encodeURIComponent(srv.id)}`);
        toast?.("Sunucu profili silindi");
        if (activeSrvId === srv.id) setActiveSrvId("");
        await loadAll();
      } catch (er) {
        toast?.(er.message || "Silinemedi");
      } finally {
        setBusy("");
      }
    }

    async function loadHostingerDns() {
      if (!dnsDomain.trim()) return;
      setBusy("dns");
      try {
        const j = await api("GET", `/api/me/hostinger/dns?domain=${encodeURIComponent(dnsDomain.trim())}`);
        setDnsRecords(j.records || []);
        toast?.(`${j.domain} için ${(j.records || []).length} DNS kaydı yüklendi`);
      } catch (er) {
        toast?.(er.message || "DNS kayıtları okunamadı");
      } finally {
        setBusy("");
      }
    }

    async function createServerFile(e) {
      e.preventDefault();
      if (!activeServer || !newPath.trim()) return;
      setBusy("new-file");
      try {
        const target = newPath.startsWith("/") ? newPath : `${activeServer.rootPath || "/public_html"}/${newPath}`;
        await api("PUT", `/api/me/servers/${encodeURIComponent(activeServer.id)}/files`, {
          path: target, kind: newKind, content: newKind === "file" ? "" : undefined
        });
        setNewPath("");
        toast?.(`${target} oluşturuldu`);
        await loadServerWorkspace(activeServer.id);
      } catch (er) {
        toast?.(er.message || "Oluşturulamadı");
      } finally {
        setBusy("");
      }
    }

    async function saveSelectedFile() {
      if (!activeServer || !selectedFile) return;
      setBusy("save-file");
      try {
        await api("PUT", `/api/me/servers/${encodeURIComponent(activeServer.id)}/files`, {
          path: selectedFile.path, kind: "file", content: fileDraft
        });
        toast?.(`${selectedFile.path} kaydedildi`);
        await loadServerWorkspace(activeServer.id);
      } catch (er) {
        toast?.(er.message || "Dosya kaydedilemedi");
      } finally {
        setBusy("");
      }
    }

    async function deleteServerFile(path) {
      if (!activeServer || !confirm(`${path} silinsin mi?`)) return;
      setBusy("del-file");
      try {
        await api("DELETE", `/api/me/servers/${encodeURIComponent(activeServer.id)}/files?path=${encodeURIComponent(path)}`);
        if (selectedFile?.path === path) { setSelectedFile(null); setFileDraft(""); }
        toast?.(`${path} silindi`);
        await loadServerWorkspace(activeServer.id);
      } catch (er) {
        toast?.(er.message || "Silinemedi");
      } finally {
        setBusy("");
      }
    }

    async function deployApp() {
      if (!activeServer) { toast?.("Önce bir sunucu profili ekle"); return; }
      setBusy("deploy");
      try {
        const j = await api("POST", `/api/me/servers/${encodeURIComponent(activeServer.id)}/deploy-app`, {
          kind: deployKind, title: projectTitle || "Gitmapp Uygulaması", appId: appId || "",
          html: deployKind === "studio" ? projectHtml : "",
          targetPath: activeServer.rootPath || "/public_html"
        });
        setLastDeployCmd(j.deployCmd || "");
        toast?.(j.deployment?.summary || "Uygulama sunucu çalışma alanına kuruldu");
        await loadServerWorkspace(activeServer.id);
      } catch (er) {
        toast?.(er.message || "Uygulama kurulamadı");
      } finally {
        setBusy("");
      }
    }

    async function saveMailConfig(e) {
      e.preventDefault();
      if (!auth?.user) { openAuth?.("Mail ayarı kaydetmek için giriş yap."); return; }
      setBusy("save-mail");
      try {
        const j = await api("PUT", "/api/me/mail-config", { ...mailForm, serverId: activeServer?.id || "" });
        toast?.(`"${j.config.label}" SMTP ayarı şifreli kaydedildi`);
        setMailForm((m) => ({ ...m, id: j.config.id, smtpPass: "" }));
        await loadAll();
      } catch (er) {
        toast?.(er.message || "Mail ayarı kaydedilemedi");
      } finally {
        setBusy("");
      }
    }

    async function testMail(cfg) {
      setBusy("test-mail:" + cfg.id);
      try {
        const j = await api("POST", `/api/me/mail-config/${encodeURIComponent(cfg.id)}/test`, { to: testTo.trim() || auth?.user?.email || "" });
        toast?.(j.message || (j.ok ? "Deneme e-postası gönderildi" : "Gönderilemedi"));
        await loadAll();
      } catch (er) {
        toast?.(er.message || "Deneme e-postası başarısız");
      } finally {
        setBusy("");
      }
    }

    async function deleteMail(cfg) {
      if (!confirm(`"${cfg.label}" mail ayarını silmek istiyor musun?`)) return;
      setBusy("del-mail:" + cfg.id);
      try {
        await api("DELETE", `/api/me/mail-config/${encodeURIComponent(cfg.id)}`);
        toast?.("Mail ayarı silindi");
        await loadAll();
      } catch (er) {
        toast?.(er.message || "Silinemedi");
      } finally {
        setBusy("");
      }
    }

    async function sendAi(customPrompt) {
      const text = String(customPrompt ?? aiInput).trim();
      if (!text || aiBusy) return;
      if (!auth?.user) { openAuth?.("Yapay zekâ sunucu asistanı için giriş yap."); return; }
      const nextMsgs = [...aiMsgs, { role: "user", content: text }];
      setAiMsgs(nextMsgs);
      if (!customPrompt) setAiInput("");
      setAiBusy(true);
      try {
        // Sırlar ASLA bağlama eklenmez — yalnız genel yapı bilgisi gönderilir
        const safeContext = [
          `Aktif proje: ${projectTitle || "Adsız"}`,
          activeServer ? `Seçili sunucu: ${activeServer.name} (${PROVIDER_LABELS[activeServer.provider] || activeServer.provider}, alan adı: ${activeServer.domain || "-"}, kök: ${activeServer.rootPath})` : "Seçili sunucu: henüz eklenmedi",
          `Kayıtlı sunucu sayısı: ${servers.length}, Mail profili: ${mailConfigs.length}`,
          `Sunucu çalışma alanı dosya sayısı: ${files.length}`
        ].join(" | ");
        const j = await api("POST", "/api/ai/assist", {
          messages: nextMsgs.slice(-10).map((m) => ({ role: m.role, content: m.content })),
          context: "Sunucu, Hostinger, DNS ve Mail Çalışma Alanı — " + safeContext
        });
        setAiMsgs([...nextMsgs, { role: "assistant", content: j.reply || "Yanıt alındı." }]);
      } catch (er) {
        setAiMsgs([...nextMsgs, { role: "assistant", content: "Hata: " + (er.message || "Yapay zekâya ulaşılamadı.") }]);
      } finally {
        setAiBusy(false);
      }
    }

    async function generateBootstrapCmd() {
      if (!auth?.user) { openAuth?.("Kurulum komutu üretmek için giriş yap."); return; }
      setBusy("dep-bootstrap");
      try {
        const j = await api("POST", "/api/deploy/hostinger/bootstrap-token", {
          repo: depRepo.trim() || undefined,
          vpsIp: depVpsIp.trim() || undefined,
          agentUrl: depAgentUrl.trim() || undefined,
          domain: depDomain.trim() || undefined
        });
        setDepBootstrapCmd(j.command || "");
        setDepSecretSet(true);
        toast?.("Tek kullanımlık VPS kurulum komutu hazır (15 dk geçerli)");
      } catch (er) {
        toast?.(er.message || "Kurulum komutu üretilemedi");
      } finally {
        setBusy("");
      }
    }

    async function checkDeployHealth() {
      if (!auth?.user) { openAuth?.("Ajan testi için giriş yap."); return; }
      setBusy("dep-health");
      setDepHealth(null);
      try {
        const j = await api("POST", "/api/deploy/hostinger/health", {
          repo: depRepo.trim() || undefined,
          vpsIp: depVpsIp.trim() || undefined,
          agentUrl: depAgentUrl.trim() || undefined
        });
        setDepHealth(j);
        toast?.(j.message || (j.ok ? "VPS ajanı erişilebilir" : "VPS ajanına ulaşılamadı"));
      } catch (er) {
        const msg = er.message || "Ajan testi başarısız";
        setDepHealth({ ok: false, message: msg });
        toast?.(msg);
      } finally {
        setBusy("");
      }
    }

    async function applyCombinedDns() {
      if (!auth?.user) { openAuth?.("DNS yazmak için giriş yap."); return; }
      if (!depConfirmDns) { toast?.("DNS kayıtlarını uygulamak için onay kutusunu işaretle."); return; }
      const dom = depDomain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      if (!dom) { toast?.("Alan adı gir (ör. uygulamam.com)."); return; }
      setBusy("dep-dns");
      try {
        const j = await api("POST", "/api/me/hostinger/dns/apply", {
          domain: dom,
          vpsIp: depVpsIp.trim() || undefined,
          mailConfigId: depMailId || undefined,
          confirm: true
        });
        toast?.(`${j.apex} için ${(j.applied || []).length} DNS kaydı Hostinger’a uygulandı`);
        setDepConfirmDns(false);
      } catch (er) {
        toast?.(er.message || "Hostinger DNS güncellenemedi");
      } finally {
        setBusy("");
      }
    }

    async function applyMailDns(cfg) {
      if (!auth?.user) { openAuth?.("Mail DNS yazmak için giriş yap."); return; }
      const dom = (cfg.domain || (cfg.smtpUser || "").split("@")[1] || "").trim();
      if (!dom) { toast?.("Bu mail profilinde alan adı tanımlı değil."); return; }
      if (!confirm(`${dom} alan adına ${cfg.label} için MX/SPF/DMARC kayıtları Hostinger DNS üzerinden eklensin mi?`)) return;
      setBusy("dns-mail:" + cfg.id);
      try {
        const j = await api("POST", `/api/me/mail-config/${encodeURIComponent(cfg.id)}/apply-dns`, {
          domain: dom,
          confirm: true
        });
        toast?.(`${j.apex} için ${(j.applied || []).length} mail DNS kaydı yazıldı`);
      } catch (er) {
        toast?.(er.message || "Mail DNS kayıtları yazılamadı");
      } finally {
        setBusy("");
      }
    }

    async function startRepoDeploy(e) {
      e.preventDefault();
      if (!auth?.user) { openAuth?.("Canlıya almak için giriş yap."); return; }
      if (depRunning) return;
      const repoVal = depRepo.trim();
      const domVal = depDomain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      if (!repoVal) { toast?.("Önce bir GitHub deposu seç veya yaz (sahip/depo)."); return; }
      if (!depVpsIp.trim() && !depAgentUrl.trim()) { toast?.("VPS IP adresi veya Agent URL gir."); return; }
      if (!domVal) { toast?.("Bağlanacak alan adını gir."); return; }
      if (!depSecret.trim() && !depSecretSet) { toast?.("Webhook Secret gir veya tek satır kurulum komutu üret."); return; }

      setDepRunning(true);
      setDepLiveUrl("");
      setDepLogs(["Dağıtım başlatılıyor..."]);
      setDepSteps([
        { n: 1, state: "running", title: "Adım 1: GitHub Deposu Hazırlanıyor", detail: repoVal },
        { n: 2, state: "idle", title: "Adım 2: Docker Build & Başlatma", detail: "Bekliyor" },
        { n: 3, state: "idle", title: "Adım 3: Caddy SSL & Domain", detail: "Bekliyor" }
      ]);

      const payload = {
        source: "github_repo",
        repo: repoVal,
        branch: depBranch.trim() || undefined,
        vpsIp: depVpsIp.trim(),
        agentUrl: depAgentUrl.trim(),
        webhookSecret: depSecret.trim(),
        domain: domVal,
        containerPort: depPort.trim() ? Number(depPort.trim()) : undefined,
        mailConfigId: depMailId || undefined,
        extraEnv: depExtraEnv.trim()
      };

      try {
        if (API) {
          const headers = { "Content-Type": "application/json", Accept: "text/event-stream" };
          const tok = getToken ? getToken() : "";
          if (tok) headers.Authorization = "Bearer " + tok;
          const resp = await fetch(API + "/api/deploy/hostinger", {
            method: "POST",
            headers,
            body: JSON.stringify({ ...payload, stream: true })
          });
          if (!resp.ok) {
            const txt = await resp.text();
            let msg = txt;
            try { msg = JSON.parse(txt).error || msg; } catch {}
            throw new Error(msg || `Deploy başlatılamadı (HTTP ${resp.status})`);
          }
          const reader = resp.body.getReader();
          const dec = new TextDecoder();
          let buf = "";
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            const parts = buf.split("\n\n");
            buf = parts.pop() || "";
            for (const chunk of parts) {
              for (const line of chunk.split("\n")) {
                if (!line.startsWith("data:")) continue;
                let ev;
                try { ev = JSON.parse(line.slice(5).trim()); } catch { continue; }
                if (ev.type === "log" && ev.line) setDepLogs((p) => [...p.slice(-140), ev.line]);
                else if (ev.type === "step") {
                  setDepSteps((p) => p.map((s) => s.n === ev.step ? { ...s, state: ev.status || "running", title: ev.title || s.title, detail: ev.detail || s.detail } : s));
                } else if (ev.type === "done") {
                  if (ev.liveUrl) setDepLiveUrl(ev.liveUrl);
                  setDepSecretSet(true);
                  setDepSecret("");
                  setDepSteps((p) => p.map((s) => ({ ...s, state: "done" })));
                  setDepLogs((p) => [...p, "✓ Yayın tamamlandı: " + (ev.liveUrl || "https://" + domVal)]);
                  toast?.("Depo canlıya alındı: " + (ev.liveUrl || "https://" + domVal));
                } else if (ev.type === "error") {
                  throw new Error(ev.error || "Deploy hatası");
                }
              }
            }
          }
        } else {
          const j = await api("POST", "/api/deploy/hostinger", { ...payload, stream: false });
          if (Array.isArray(j?.logs)) setDepLogs(j.logs);
          if (j?.liveUrl) setDepLiveUrl(j.liveUrl);
          setDepSecretSet(true);
          setDepSecret("");
          setDepSteps((p) => p.map((s) => ({ ...s, state: "done" })));
          toast?.("Depo canlıya alındı: " + (j?.liveUrl || "https://" + domVal));
        }
      } catch (er) {
        const msg = er?.message || String(er);
        setDepLogs((p) => [...p, "✗ HATA: " + msg]);
        setDepSteps((p) => p.map((s) => s.state === "running" ? { ...s, state: "error", detail: msg } : s));
        toast?.(msg);
      } finally {
        setDepRunning(false);
        const slug = repoVal.replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/i, "").replace(/\/+$/, "");
        api("GET", `/api/deploy/hostinger/config?repo=${encodeURIComponent(slug)}`).then((j) => {
          if (Array.isArray(j?.runs)) setDepRuns(j.runs);
        }).catch(() => {});
      }
    }

    const doCopy = (val, label) => {
      if (copyText) return copyText(val, toast, label || "Kopyalandı");
      try { navigator.clipboard?.writeText(val); } catch {}
      toast?.(label || "Kopyalandı");
    };

    return html`<div class=${"gm-sw" + (fullscreen ? " is-fullscreen" : "")} role="region" aria-label="Sunucu, Hosting ve Mail Çalışma Alanı">
      <!-- Bölümün kendi sade üst şeridi -->
      <div class="gm-sw-bar" role="toolbar" aria-label="Sunucu alanı sekmeleri">
        <div class="gm-sw-tabs" role="tablist" aria-label="Sunucu bölümleri">
          <button type="button" role="tab" aria-selected=${tab === "hosting"} class=${tab === "hosting" ? "on" : ""} onClick=${() => setTab("hosting")}>
            <${Icon} n="server" s=${14}/><span>Sunucular & Hostinger</span>
          </button>
          <button type="button" role="tab" aria-selected=${tab === "deploy"} class=${tab === "deploy" ? "on" : ""} onClick=${() => setTab("deploy")}>
            <${Icon} n="rocket" s=${14}/><span>GitHub → Canlıya Al</span>
          </button>
          <button type="button" role="tab" aria-selected=${tab === "files"} class=${tab === "files" ? "on" : ""} onClick=${() => setTab("files")}>
            <${Icon} n="folder" s=${14}/><span>Dosyalar & Kurulum</span>
          </button>
          <button type="button" role="tab" aria-selected=${tab === "mail"} class=${tab === "mail" ? "on" : ""} onClick=${() => setTab("mail")}>
            <${Icon} n="mail" s=${14}/><span>Sunucu Mail</span>
          </button>
          <button type="button" role="tab" aria-selected=${tab === "ai"} class=${tab === "ai" ? "on" : ""} onClick=${() => setTab("ai")}>
            <${Icon} n="sparkles" s=${14}/><span>AI Sunucu Asistanı</span>
          </button>
        </div>
        <div class="gm-sw-bar-acts">
          <button type="button" class="gm-sw-btn" aria-label=${fullscreen ? "Tam ekrandan çık" : "Sunucu alanını tam ekran yap"} title=${fullscreen ? "Tam ekrandan çık (Esc)" : "Ayrıntılı tam ekran görünümü"} onClick=${() => {
            const next = !fullscreen;
            setFullscreen(next);
            if (!next) onCloseFullscreen?.();
          }}>
            <${Icon} n=${fullscreen ? "x" : "expand"} s=${14}/>
            <span>${fullscreen ? "Küçült" : "Tam Ekran"}</span>
          </button>
        </div>
      </div>

      <div class="gm-sw-scroll">
        <div class="gm-sw-wrap">
          ${!auth?.user && html`<div class="gm-sw-hero">
            <div>
              <h2>Sunucunu, Hostinger hesabını ve mail ayarlarını tek yerden yönet</h2>
              <p>Sunucu profillerini şifreli saklamak, dosya yönetmek, uygulama kurmak ve SMTP test etmek için giriş yap.</p>
            </div>
            <button type="button" class="gm-sw-btn primary" onClick=${() => openAuth?.("Sunucu ve mail yönetimi için giriş yap.")}>Giriş Yap</button>
          </div>`}

          <!-- SEKME 1: SUNUCULAR & HOSTINGER -->
          ${tab === "hosting" && html`
            <div class="gm-sw-hero">
              <div>
                <h2>Sunucu & Barındırma Merkezi</h2>
                <p>Hostinger hesabını veya kendi VPS / SSH / cPanel sunucunu bağla; alandan ayrılmadan planları, alan adlarını, DNS kayıtlarını ve dosyaları yönet.</p>
              </div>
              <div style=${{display:"flex",alignItems:"center",gap:"8px"}}>
                ${window.GitmappInfoHelp?.render?.("server")}
                <button type="button" class="gm-sw-btn primary" onClick=${() => setShowSrvForm((v) => !v)}>
                  <${Icon} n="plus" s=${14}/><span>${showSrvForm ? "Formu Kapat" : "Yeni Sunucu Ekle"}</span>
                </button>
              </div>
            </div>

            ${showSrvForm && html`<section class="gm-sw-card" aria-label="Yeni sunucu profili">
              <div class="gm-sw-card-h"><h3><${Icon} n="server" s=${16}/>Sunucu / Hosting Profili</h3></div>
              <form class="gm-sw-form" onSubmit=${saveServerProfile}>
                <label class="gm-sw-field">Sunucu Adı
                  <input aria-label="Sunucu adı" required placeholder="Örn. Hostinger Ana Sunucu" value=${srvForm.name} onInput=${(e) => setSrvForm((f) => ({ ...f, name: e.target.value }))}/>
                </label>
                <label class="gm-sw-field">Sağlayıcı / Tür
                  <select aria-label="Sağlayıcı türü" value=${srvForm.provider} onChange=${(e) => {
                    const p = e.target.value;
                    const defPort = { hostinger: 443, custom_ssh: 22, vps: 22, cpanel: 2083, custom_ftp: 21, github_pages: 443 }[p] || 22;
                    setSrvForm((f) => ({ ...f, provider: p, port: defPort, authType: p === "hostinger" ? "api_key" : "ssh_key" }));
                  }}>
                    ${Object.entries(PROVIDER_LABELS).map(([k, v]) => html`<option key=${k} value=${k}>${v}</option>`)}
                  </select>
                </label>
                <label class="gm-sw-field">Alan Adı
                  <input aria-label="Alan adı" placeholder="sitem.com" value=${srvForm.domain} onInput=${(e) => setSrvForm((f) => ({ ...f, domain: e.target.value }))}/>
                </label>
                <label class="gm-sw-field">Sunucu Adresi (Host / IP)
                  <input aria-label="Sunucu adresi" placeholder=${srvForm.provider === "hostinger" ? "developers.hostinger.com" : "185.x.x.x veya server.sitem.com"} value=${srvForm.host} onInput=${(e) => setSrvForm((f) => ({ ...f, host: e.target.value }))}/>
                </label>
                <label class="gm-sw-field">Port
                  <input aria-label="Port" type="number" min="1" max="65535" value=${srvForm.port} onInput=${(e) => setSrvForm((f) => ({ ...f, port: +e.target.value || 22 }))}/>
                </label>
                <label class="gm-sw-field">Kullanıcı Adı
                  <input aria-label="Kullanıcı adı" placeholder="u123456789 veya deploy" value=${srvForm.username} onInput=${(e) => setSrvForm((f) => ({ ...f, username: e.target.value }))}/>
                </label>
                <label class="gm-sw-field">Kök Dizin
                  <input aria-label="Kök dizin" placeholder="/public_html" value=${srvForm.rootPath} onInput=${(e) => setSrvForm((f) => ({ ...f, rootPath: e.target.value }))}/>
                </label>
                <label class="gm-sw-field">API Anahtarı / Parola (Şifreli saklanır)
                  <input aria-label="API anahtarı veya parola" type="password" autocomplete="off" placeholder="İsteğe bağlı · sunucuda şifrelenir" value=${srvForm.secret} onInput=${(e) => setSrvForm((f) => ({ ...f, secret: e.target.value }))}/>
                </label>
                <div class="gm-sw-field full" style=${{ flexDirection: "row", justifyContent: "flex-end", gap: "8px" }}>
                  <button type="button" class="gm-sw-btn" onClick=${() => setShowSrvForm(false)}>Vazgeç</button>
                  <button type="submit" class="gm-sw-btn primary" disabled=${busy === "save-srv"}>${busy === "save-srv" ? "Kaydediliyor…" : "Sunucuyu Kaydet"}</button>
                </div>
              </form>
            </section>`}

            <div class="gm-sw-grid">
              <!-- Bağlı Sunucular Listesi -->
              <section class="gm-sw-card" aria-label="Kayıtlı sunucular">
                <div class="gm-sw-card-h">
                  <h3><${Icon} n="server" s=${16}/>Kayıtlı Sunucular</h3>
                  <span class="gm-sw-badge">${servers.length} profil</span>
                </div>
                ${servers.length === 0 ? html`<p style=${{ margin: 0, fontSize: "12.5px", color: "var(--spectrum-muted)" }}>Henüz sunucu profili eklenmedi. “Yeni Sunucu Ekle” ile Hostinger, VPS veya özel sunucunu tanımla.</p>` : servers.map((s) => {
                  const ok = s.lastStatus.startsWith("ok:");
                  const err = s.lastStatus.startsWith("error:");
                  return html`<div key=${s.id} class=${"gm-sw-row" + (activeServer?.id === s.id ? " on" : "")}>
                    <div class="gm-sw-row-info" style=${{ cursor: "pointer" }} onClick=${() => setActiveSrvId(s.id)}>
                      <b>${s.name}</b>
                      <small>${PROVIDER_LABELS[s.provider] || s.provider} · ${s.domain || s.host || "Host tanımlı değil"} · ${s.rootPath}</small>
                      ${s.lastStatus && html`<small style=${{ color: ok ? "#22c55e" : err ? "#f87171" : "var(--spectrum-muted)" }}>${s.lastStatus.replace(/^(ok|error):/, "")}</small>`}
                    </div>
                    <div style=${{ display: "flex", gap: "4px", flex: "none" }}>
                      <button type="button" class="gm-sw-btn" disabled=${busy === "test:" + s.id} onClick=${() => testServer(s)}>${busy === "test:" + s.id ? "…" : "Test"}</button>
                      <button type="button" class="gm-sw-btn" onClick=${() => { setActiveSrvId(s.id); setTab("files"); }}>Dosyalar</button>
                      <button type="button" class="gm-sw-btn danger" aria-label=${`${s.name} sunucusunu sil`} onClick=${() => deleteServer(s)}><${Icon} n="trash" s=${14}/></button>
                    </div>
                  </div>`;
                })}
              </section>

              <!-- Hostinger Doğrudan Entegrasyon -->
              <section class="gm-sw-card" aria-label="Hostinger bağlantısı">
                <div class="gm-sw-card-h">
                  <h3><${Icon} n="globe" s=${16}/>Hostinger Hesabı</h3>
                  <span class=${"gm-sw-badge " + (hostingerConnected || hostingerOverview?.connected ? "ok" : "")}>${hostingerConnected || hostingerOverview?.connected ? "Bağlı" : "Bağlı değil"}</span>
                </div>
                ${!(hostingerConnected || hostingerOverview?.connected) ? html`
                  <p style=${{ margin: 0, fontSize: "12.5px", color: "var(--spectrum-muted)" }}>hPanel › Hesap › API üzerinden aldığın anahtarı girerek planlarını, sitelerini ve DNS kayıtlarını doğrudan burada görebilirsin.</p>
                  <form class="gm-sw-form" onSubmit=${connectHostingerKey}>
                    <label class="gm-sw-field full">Hostinger API Anahtarı
                      <input aria-label="Hostinger API anahtarı" type="password" autocomplete="off" required minLength="20" placeholder="hPanel API anahtarını yapıştır" value=${hostingerKeyInput} onInput=${(e) => setHostingerKeyInput(e.target.value)}/>
                    </label>
                    <div class="gm-sw-field full" style=${{ flexDirection: "row", gap: "8px", flexWrap: "wrap" }}>
                      <button type="submit" class="gm-sw-btn primary" disabled=${busy === "hostinger-key" || hostingerKeyInput.trim().length < 20}>${busy === "hostinger-key" ? "Doğrulanıyor…" : "Hostinger Bağla"}</button>
                      <a class="gm-sw-btn" href="https://hpanel.hostinger.com/profile/api" target="_blank" rel="noopener noreferrer">hPanel API Aç</a>
                    </div>
                  </form>
                ` : html`
                  <p style=${{ margin: 0, fontSize: "12.5px", color: "var(--spectrum-muted)" }}>${hostingerOverview?.message || "Hostinger bağlantısı aktif."}</p>
                  ${(hostingerOverview?.subscriptions || []).slice(0, 4).map((p) => html`<div key=${p.id} class="gm-sw-row"><div class="gm-sw-row-info"><b>${p.name}</b><small>Durum: ${p.status}</small></div><span class="gm-sw-badge ok">Aktif</span></div>`)}
                  ${(hostingerOverview?.websites || []).slice(0, 4).map((w) => html`<div key=${w.domain} class="gm-sw-row"><div class="gm-sw-row-info"><b>${w.domain}</b><small>Kök: ${w.rootPath}${w.phpVersion ? " · PHP " + w.phpVersion : ""}</small></div><span class="gm-sw-badge">${w.status}</span></div>`)}
                  <div style=${{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
                    <input class="in" aria-label="DNS sorgulanacak alan adı" style=${{ flex: 1, minWidth: "140px", height: "36px" }} placeholder="DNS incele: alanadin.com" value=${dnsDomain} onInput=${(e) => setDnsDomain(e.target.value)}/>
                    <button type="button" class="gm-sw-btn" disabled=${busy === "dns"} onClick=${loadHostingerDns}>${busy === "dns" ? "Okunuyor…" : "DNS Getir"}</button>
                  </div>
                  ${dnsRecords.length > 0 && html`<div class="gm-sw-dns-wrap"><table class="gm-sw-dns"><thead><tr><th>Tür</th><th>Ad</th><th>Değer</th></tr></thead><tbody>
                    ${dnsRecords.slice(0, 12).map((r, i) => html`<tr key=${i}><td><b>${r.type || "-"}</b></td><td><code>${r.name || "@"}</code></td><td><code>${Array.isArray(r.records) ? r.records.map((x) => x.content).join(", ") : (r.content || r.value || "-")}</code></td></tr>`)}
                  </tbody></table></div>`}
                `}
              </section>
            </div>
          `}

          <!-- SEKME 1.5: DOĞRUDAN GITHUB REPO -> VPS CANLIYA ALMA -->
          ${tab === "deploy" && html`
            <div class="gm-sw-hero">
              <div>
                <h2>GitHub Deposunu Sunucuya Canlıya Al</h2>
                <p>Mevcut bir GitHub deposunu üzerine yazmadan doğrudan Ubuntu VPS’e Docker + Caddy SSL ile kur; mail profilini .env olarak aktar ve Hostinger DNS kayıtlarını (A + MX/SPF/DMARC) tek ekrandan uygula.</p>
              </div>
              <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button type="button" class="gm-sw-btn" disabled=${busy === "dep-bootstrap"} onClick=${generateBootstrapCmd}>
                  <${Icon} n="copy" s=${14}/><span>${busy === "dep-bootstrap" ? "Üretiliyor…" : "Tek Satır Kurulum Komutu"}</span>
                </button>
                <button type="button" class="gm-sw-btn" disabled=${busy === "dep-health"} onClick=${checkDeployHealth}>
                  <${Icon} n="shield" s=${14}/><span>${busy === "dep-health" ? "Test Ediliyor…" : "Ajanı Test Et"}</span>
                </button>
              </div>
            </div>

            ${depBootstrapCmd && html`<section class="gm-sw-card" aria-label="Tek satır VPS kurulum komutu">
              <div class="gm-sw-card-h">
                <h3><${Icon} n="terminal" s=${15}/>Sunucuda 1 Kez Çalıştır (15 dk · Tek Kullanımlık)</h3>
                <span class="gm-sw-badge ok">Anahtar Otomatik Kaydedildi</span>
              </div>
              <div class="gm-sw-cmd">
                <code>${depBootstrapCmd}</code>
                <button type="button" class="gm-sw-btn primary" onClick=${() => doCopy(depBootstrapCmd, "Kurulum komutu kopyalandı")}>Kopyala</button>
              </div>
            </section>`}

            ${depHealth && html`<div class="gm-sw-card" role="status" style=${{ padding: "10px 14px" }}>
              <div class="gm-sw-row" style=${{ border: 0, padding: 0, background: "transparent" }}>
                <div class="gm-sw-row-info">
                  <b style=${{ color: depHealth.ok ? "#22c55e" : "#f87171" }}>${depHealth.ok ? "VPS Ajanı Hazır" : "VPS Ajanına Ulaşılamadı"}</b>
                  <small>${depHealth.message || ""}${depHealth.url ? " · " + depHealth.url : ""}</small>
                </div>
                <span class=${"gm-sw-badge " + (depHealth.ok ? "ok" : "")}>${depHealth.ok ? (depHealth.version ? "v" + depHealth.version : "Aktif") : "Hata"}</span>
              </div>
            </div>`}

            <form class="gm-sw-card" onSubmit=${startRepoDeploy} aria-label="GitHub deposunu canlıya al formu">
              <div class="gm-sw-card-h">
                <h3><${Icon} n="rocket" s=${16}/>1. Depo, Sunucu ve Mail Yapılandırması</h3>
                ${servers.length > 0 && html`<select aria-label="Kayıtlı sunucudan doldur" style=${{ height: "34px", borderRadius: "8px", padding: "0 8px", background: "var(--spectrum-bg)", color: "var(--spectrum-text)", border: "1px solid var(--spectrum-line)", fontSize: "12px" }} value="" onChange=${(e) => {
                  const s = servers.find((x) => x.id === e.target.value);
                  if (!s) return;
                  if (s.host && s.provider !== "hostinger") setDepVpsIp(s.host);
                  if (s.domain) setDepDomain(s.domain);
                }}>
                  <option value="">Kayıtlı sunucudan doldur…</option>
                  ${servers.map((s) => html`<option key=${s.id} value=${s.id}>${s.name}${s.domain ? " · " + s.domain : ""}</option>`)}
                </select>`}
              </div>

              <div class="gm-sw-form">
                ${ghRepos.length > 0 && html`<label class="gm-sw-field">GitHub Deposu Seç
                  <select aria-label="Kayıtlı GitHub deposu seç" value=${ghRepos.some((r) => (r.full_name || r.fullName) === depRepo) ? depRepo : ""} onChange=${(e) => { if (e.target.value) setDepRepo(e.target.value); }}>
                    <option value="">Listeden seç veya sağa yaz…</option>
                    ${ghRepos.map((r) => {
                      const fn = r.full_name || r.fullName || "";
                      return html`<option key=${fn} value=${fn}>${fn}${r.private ? " (özel)" : ""}</option>`;
                    })}
                  </select>
                </label>`}
                <label class="gm-sw-field">Depo Adı veya URL
                  <input aria-label="GitHub depo adı veya URL" required placeholder="sahip/depo veya https://github.com/sahip/depo" value=${depRepo} onInput=${(e) => setDepRepo(e.target.value)}/>
                </label>
                <label class="gm-sw-field">Dal (Branch)
                  ${ghBranches.length > 0
                    ? html`<select aria-label="Yayınlanacak dal" value=${depBranch} onChange=${(e) => setDepBranch(e.target.value)}>
                        ${ghBranches.map((b) => html`<option key=${b.name} value=${b.name}>${b.name}${b.isDefault ? " (varsayılan)" : ""}</option>`)}
                      </select>`
                    : html`<input aria-label="Yayınlanacak dal" placeholder="main" value=${depBranch} onInput=${(e) => setDepBranch(e.target.value)}/>`}
                </label>
                <label class="gm-sw-field">VPS IP Adresi
                  <input aria-label="Hedef VPS IP adresi" required placeholder="69.62.117.217" value=${depVpsIp} onInput=${(e) => setDepVpsIp(e.target.value)}/>
                </label>
                <label class="gm-sw-field">Alan Adı (SSL)
                  <input aria-label="Bağlanacak alan adı" required placeholder="uygulamam.com" value=${depDomain} onInput=${(e) => setDepDomain(e.target.value)}/>
                </label>
                <label class="gm-sw-field">Agent URL (isteğe bağlı)
                  <input aria-label="VPS Agent URL" placeholder=${depVpsIp ? `http://${depVpsIp}:9090/deploy` : "http://VPS_IP:9090/deploy"} value=${depAgentUrl} onInput=${(e) => setDepAgentUrl(e.target.value)}/>
                </label>
                <label class="gm-sw-field">Webhook Secret ${depSecretSet && html`<span style=${{ color: "#22c55e" }}>· kayıtlı</span>`}
                  <input aria-label="VPS Webhook Secret" type="password" autocomplete="off" placeholder=${depSecretSet ? "Kayıtlı sır kullanılacak" : "Kurulum betiği veya tek satır komut"} value=${depSecret} onInput=${(e) => setDepSecret(e.target.value)}/>
                </label>
                <label class="gm-sw-field">Konteyner Portu (isteğe bağlı)
                  <input aria-label="Konteyner portu" type="number" min="1" max="65535" placeholder="Otomatik algıla (80 / 3000)" value=${depPort} onInput=${(e) => setDepPort(e.target.value)}/>
                </label>
                <label class="gm-sw-field full">Mail Profilini .env Olarak Aktar (isteğe bağlı)
                  <select aria-label="Deploy mail profili" value=${depMailId} onChange=${(e) => setDepMailId(e.target.value)}>
                    <option value="">Mail profili ekleme</option>
                    ${mailConfigs.map((c) => html`<option key=${c.id} value=${c.id}>${c.label} (${c.smtpHost}:${c.smtpPort})</option>`)}
                  </select>
                </label>
                ${depMailPreview && html`<div class="gm-sw-field full">
                  <div class="gm-sw-cmd" style=${{ flexDirection: "column", alignItems: "flex-start", gap: "4px" }}>
                    <small style=${{ color: "var(--spectrum-muted)" }}>Aktarılacak mail değişkenleri (şifre maskeli):</small>
                    <code style=${{ whiteSpace: "pre-wrap" }}>${Object.entries(depMailPreview.preview || {}).map(([k, v]) => `${k}=${v}`).join("\n")}</code>
                  </div>
                </div>`}
                <label class="gm-sw-field full">Ek Ortam Değişkenleri (.env, isteğe bağlı)
                  <textarea aria-label="Ek ortam değişkenleri" rows="3" style=${{ width: "100%", padding: "10px", borderRadius: "10px", border: "1px solid var(--spectrum-line)", background: "var(--spectrum-bg)", color: "var(--spectrum-text)", fontFamily: "ui-monospace,SFMono-Regular,Menlo,monospace", fontSize: "12px", boxSizing: "border-box" }} placeholder="DATABASE_URL=...&#10;NODE_ENV=production" value=${depExtraEnv} onInput=${(e) => setDepExtraEnv(e.target.value)}></textarea>
                </label>
              </div>

              ${(hostingerConnected || hostingerOverview?.connected) && html`<div class="gm-sw-row" style=${{ flexWrap: "wrap", gap: "8px" }}>
                <label style=${{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12.5px", cursor: "pointer", flex: "1 1 260px" }}>
                  <input aria-label="Hostinger DNS yazma onayı" type="checkbox" checked=${depConfirmDns} onChange=${(e) => setDepConfirmDns(e.target.checked)}/>
                  <span>${depDomain || "Alan adı"} için Hostinger DNS’e Web (A/www)${depMailId ? " ve Mail (MX/SPF/DMARC)" : ""} kayıtlarını eklemeyi onaylıyorum.</span>
                </label>
                <button type="button" class="gm-sw-btn" disabled=${busy === "dep-dns" || !depConfirmDns || !depDomain.trim()} onClick=${applyCombinedDns}>
                  <${Icon} n="globe" s=${14}/><span>${busy === "dep-dns" ? "Yazılıyor…" : "Hostinger DNS’e Yaz"}</span>
                </button>
              </div>`}

              <div style=${{ display: "flex", flexDirection: "column", gap: "6px" }}>
                ${depSteps.map((s) => html`<div key=${s.n} class="gm-sw-row">
                  <div class="gm-sw-row-info">
                    <b>${s.title}</b>
                    <small>${s.detail}</small>
                  </div>
                  <span class=${"gm-sw-badge " + (s.state === "done" ? "ok" : "")} style=${s.state === "error" ? { color: "#f87171" } : undefined}>
                    ${s.state === "done" ? "Tamam" : s.state === "running" ? "Çalışıyor…" : s.state === "error" ? "Hata" : "Bekliyor"}
                  </span>
                </div>`)}
              </div>

              ${depLogs.length > 0 && html`<pre ref=${depLogRef} aria-live="polite" style=${{ margin: 0, maxHeight: "220px", overflow: "auto", padding: "12px", borderRadius: "10px", border: "1px solid var(--spectrum-line)", background: "var(--spectrum-bg)", color: "var(--spectrum-text)", fontFamily: "ui-monospace,SFMono-Regular,Menlo,monospace", fontSize: "12px", lineHeight: 1.5 }}>${depLogs.join("\n")}</pre>`}

              ${depLiveUrl && html`<div class="gm-sw-row" role="status">
                <div class="gm-sw-row-info">
                  <b style=${{ color: "#22c55e" }}>Canlıda (SSL aktif)</b>
                  <small>${depLiveUrl}</small>
                </div>
                <a class="gm-sw-btn primary" href=${depLiveUrl} target="_blank" rel="noopener noreferrer">Siteyi Aç</a>
              </div>`}

              <div style=${{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                <button type="submit" class="gm-sw-btn primary" disabled=${depRunning}>
                  <${Icon} n="rocket" s=${14}/><span>${depRunning ? "Yayınlanıyor…" : "Sunucuya Canlıya Al"}</span>
                </button>
              </div>
            </form>

            ${depRuns.length > 0 && html`<section class="gm-sw-card" aria-label="Son yayın kayıtları">
              <div class="gm-sw-card-h"><h3><${Icon} n="history" s=${15}/>Son Yayınlar</h3></div>
              ${depRuns.slice(0, 6).map((r) => html`<div key=${r.id} class="gm-sw-row">
                <div class="gm-sw-row-info">
                  <b>${r.domain}</b>
                  <small>${r.repo_url || r.app_id} · ${r.created}${r.error ? " · " + r.error : ""}</small>
                </div>
                <div style=${{ display: "flex", gap: "6px", alignItems: "center" }}>
                  ${r.live_url && html`<a class="gm-sw-btn" href=${r.live_url} target="_blank" rel="noopener noreferrer">Aç</a>`}
                  <span class=${"gm-sw-badge " + (r.status === "ok" ? "ok" : "")}>${r.status === "ok" ? "Yayında" : r.status === "running" ? "Sürüyor" : "Hata"}</span>
                </div>
              </div>`)}
            </section>`}
          `}

          <!-- SEKME 2: DOSYA YÖNETİMİ & UYGULAMA KURULUMU -->
          ${tab === "files" && html`
            <div class="gm-sw-hero">
              <div>
                <h2>Sunucu Dosyaları & Tek Tıkla Uygulama Kurulumu</h2>
                <p>${activeServer ? `Aktif hedef: ${activeServer.name} (${PROVIDER_LABELS[activeServer.provider] || activeServer.provider}) · Kök: ${activeServer.rootPath}` : "Dosya yönetmek ve uygulama kurmak için önce bir sunucu seç veya ekle."}</p>
              </div>
              <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                ${servers.length > 0 && html`<select aria-label="Aktif sunucu seç" style=${{ height: "36px", borderRadius: "9px", padding: "0 10px", background: "var(--spectrum-bg)", color: "var(--spectrum-text)", border: "1px solid var(--spectrum-line)" }} value=${activeServer?.id || ""} onChange=${(e) => setActiveSrvId(e.target.value)}>
                  ${servers.map((s) => html`<option key=${s.id} value=${s.id}>${s.name} (${s.rootPath})</option>`)}
                </select>`}
                ${!activeServer && html`<button type="button" class="gm-sw-btn primary" onClick=${() => { setTab("hosting"); setShowSrvForm(true); }}>Sunucu Ekle</button>`}
              </div>
            </div>

            ${activeServer && html`
              <!-- Uygulama Kurucu Kartı -->
              <section class="gm-sw-card" aria-label="Uygulama kurulumu">
                <div class="gm-sw-card-h">
                  <h3><${Icon} n="rocket" s=${16}/>Sunucuya Uygulama Kur</h3>
                  <span class="gm-sw-badge">${activeServer.rootPath}</span>
                </div>
                <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  <select aria-label="Kurulacak uygulama paketi" style=${{ flex: "1 1 220px", height: "38px", borderRadius: "9px", padding: "0 10px", background: "var(--spectrum-bg)", color: "var(--spectrum-text)", border: "1px solid var(--spectrum-line)" }} value=${deployKind} onChange=${(e) => setDeployKind(e.target.value)}>
                    <option value="studio">Aktif Stüdyo Projesi (${projectTitle || "Taslak"})</option>
                    <option value="static_site">Kurumsal Statik Site (HTML/CSS/JS + .htaccess)</option>
                    <option value="maintenance">Bakım / Yakında Sayfası</option>
                    <option value="node_api">Node.js API Başlangıç Paketi</option>
                    <option value="wp_bridge">WordPress / PHP Kurulum Paketi</option>
                  </select>
                  <button type="button" class="gm-sw-btn primary" disabled=${busy === "deploy" || (deployKind === "studio" && !projectHtml)} onClick=${deployApp}>
                    <${Icon} n="upload" s=${14}/><span>${busy === "deploy" ? "Kuruluyor…" : "Dizine Kur & Hazırla"}</span>
                  </button>
                </div>
                ${lastDeployCmd && html`<div class="gm-sw-cmd">
                  <code>${lastDeployCmd}</code>
                  <button type="button" class="gm-sw-btn" onClick=${() => doCopy(lastDeployCmd, "Dağıtım komutu kopyalandı")}>Kopyala</button>
                </div>`}
              </section>

              <!-- Dosya Ağacı + Düzenleyici -->
              <div class="gm-sw-fm">
                <section class="gm-sw-card" aria-label="Sunucu klasör ve dosyaları">
                  <div class="gm-sw-card-h">
                    <h3><${Icon} n="folder" s=${15}/>Dosyalar</h3>
                    <span class="gm-sw-badge">${files.length} öğe</span>
                  </div>
                  <form style=${{ display: "flex", gap: "5px" }} onSubmit=${createServerFile}>
                    <input aria-label="Yeni dosya veya klasör adı" style=${{ flex: 1, minWidth: 0, height: "34px", padding: "0 8px", borderRadius: "8px", border: "1px solid var(--spectrum-line)", background: "var(--spectrum-bg)", color: "var(--spectrum-text)", fontSize: "12px" }} placeholder="yeni.html veya klasor" value=${newPath} onInput=${(e) => setNewPath(e.target.value)}/>
                    <select aria-label="Öğe türü" style=${{ height: "34px", borderRadius: "8px", border: "1px solid var(--spectrum-line)", background: "var(--spectrum-bg)", color: "var(--spectrum-text)", fontSize: "11.5px" }} value=${newKind} onChange=${(e) => setNewKind(e.target.value)}>
                      <option value="file">Dosya</option>
                      <option value="dir">Klasör</option>
                    </select>
                    <button type="submit" class="gm-sw-btn" aria-label="Oluştur" disabled=${busy === "new-file"}><${Icon} n="plus" s=${14}/></button>
                  </form>
                  <div class="gm-sw-fm-list">
                    ${files.length === 0 ? html`<p style=${{ margin: "6px 0", fontSize: "12px", color: "var(--spectrum-muted)" }}>Henüz dosya yok. Yukarıdan dosya oluşturabilir veya uygulama kurabilirsin.</p>`
                      : files.map((f) => html`<div key=${f.path} style=${{ display: "flex", alignItems: "center", gap: "4px" }}>
                        <button type="button" class=${"gm-sw-fm-item" + (selectedFile?.path === f.path ? " on" : "")} style=${{ flex: 1, minWidth: 0 }} onClick=${() => { if (f.kind === "file") { setSelectedFile(f); setFileDraft(f.preview || ""); } }}>
                          <${Icon} n=${f.kind === "dir" ? "folder" : "file"} s=${14}/>
                          <span title=${f.path}>${f.path}</span>
                        </button>
                        <button type="button" class="gm-sw-btn danger" style=${{ minHeight: "32px", padding: "0 8px" }} aria-label=${`${f.path} sil`} onClick=${() => deleteServerFile(f.path)}><${Icon} n="trash" s=${13}/></button>
                      </div>`)}
                  </div>
                </section>

                <section class="gm-sw-card" aria-label="Sunucu dosya düzenleyici">
                  <div class="gm-sw-card-h">
                    <h3><${Icon} n="code" s=${15}/>${selectedFile ? selectedFile.path : "Dosya Seç"}</h3>
                    ${selectedFile && html`<div style=${{ display: "flex", gap: "6px" }}>
                      <button type="button" class="gm-sw-btn" onClick=${() => { setTab("ai"); sendAi(`${selectedFile.path} dosyamı incele ve sunucuda sorunsuz çalışacak şekilde iyileştir:\n\n${fileDraft.slice(0, 1600)}`); }}><${Icon} n="sparkles" s=${13}/>AI ile İncele</button>
                      <button type="button" class="gm-sw-btn primary" disabled=${busy === "save-file"} onClick=${saveSelectedFile}>${busy === "save-file" ? "Kaydediliyor…" : "Kaydet"}</button>
                    </div>`}
                  </div>
                  ${selectedFile ? html`<textarea aria-label=${`${selectedFile.path} içeriği`} style=${{ flex: 1, minHeight: "260px", width: "100%", padding: "12px", borderRadius: "10px", border: "1px solid var(--spectrum-line)", background: "var(--spectrum-bg)", color: "var(--spectrum-text)", fontFamily: "ui-monospace,SFMono-Regular,Menlo,monospace", fontSize: "12.5px", lineHeight: 1.55, boxSizing: "border-box" }} spellcheck="false" value=${fileDraft} onInput=${(e) => setFileDraft(e.target.value)}></textarea>`
                    : html`<p style=${{ margin: "12px 0", fontSize: "13px", color: "var(--spectrum-muted)" }}>Düzenlemek için soldaki listeden bir sunucu dosyası seç veya tek tıkla uygulama kur.</p>`}
                </section>
              </div>

              ${deployments.length > 0 && html`<section class="gm-sw-card" aria-label="Son kurulumlar">
                <div class="gm-sw-card-h"><h3><${Icon} n="history" s=${15}/>Kurulum Geçmişi</h3></div>
                ${deployments.slice(0, 5).map((d) => html`<div key=${d.id} class="gm-sw-row"><div class="gm-sw-row-info"><b>${d.app_title}</b><small>${d.summary} · ${d.created}</small></div><span class="gm-sw-badge ok">${d.file_count} dosya</span></div>`)}
              </section>`}
            `}
          `}

          <!-- SEKME 3: SUNUCU MAİL / SMTP AYARLARI -->
          ${tab === "mail" && html`
            <div class="gm-sw-hero">
              <div>
                <h2>Sunucu Mail & SMTP Yapılandırması</h2>
                <p>Hostinger Mail (smtp.hostinger.com:465) veya özel SMTP/IMAP posta sunucunu buradan tanımla, canlı deneme e-postası gönder ve MX/SPF/DMARC DNS kayıtlarını tek tıkla kopyala.</p>
              </div>
              <div style=${{ display: "flex", gap: "6px" }}>
                <button type="button" class="gm-sw-btn" onClick=${() => setMailForm({ id: "", label: "Hostinger Mail", provider: "hostinger", domain: activeServer?.domain || "", smtpHost: "smtp.hostinger.com", smtpPort: 465, smtpUser: "", smtpPass: "", fromAddr: "", imapHost: "imap.hostinger.com", imapPort: 993 })}>Hostinger Hazır Ayar</button>
              </div>
            </div>

            <div class="gm-sw-grid">
              <section class="gm-sw-card" aria-label="Mail SMTP ayar formu">
                <div class="gm-sw-card-h"><h3><${Icon} n="mail" s=${16}/>SMTP & IMAP Ayarları</h3></div>
                <form class="gm-sw-form" onSubmit=${saveMailConfig}>
                  <label class="gm-sw-field">Profil Adı
                    <input aria-label="Mail profil adı" required placeholder="Örn. Destek E-postası" value=${mailForm.label} onInput=${(e) => setMailForm((m) => ({ ...m, label: e.target.value }))}/>
                  </label>
                  <label class="gm-sw-field">Sağlayıcı
                    <select aria-label="Mail sağlayıcısı" value=${mailForm.provider} onChange=${(e) => {
                      const p = e.target.value;
                      const preset = p === "hostinger" ? { smtpHost: "smtp.hostinger.com", smtpPort: 465, imapHost: "imap.hostinger.com", imapPort: 993 }
                        : p === "google_workspace" ? { smtpHost: "smtp.gmail.com", smtpPort: 465, imapHost: "imap.gmail.com", imapPort: 993 }
                        : p === "zoho" ? { smtpHost: "smtp.zoho.eu", smtpPort: 465, imapHost: "imap.zoho.eu", imapPort: 993 }
                        : p === "yandex" ? { smtpHost: "smtp.yandex.com", smtpPort: 465, imapHost: "imap.yandex.com", imapPort: 993 }
                        : p === "resend" ? { smtpHost: "smtp.resend.com", smtpPort: 465, imapHost: "", imapPort: 993 }
                        : {};
                      setMailForm((m) => ({ ...m, provider: p, ...preset }));
                    }}>
                      <option value="hostinger">Hostinger Mail</option>
                      <option value="custom_smtp">Özel Sunucu SMTP</option>
                      <option value="google_workspace">Google Workspace</option>
                      <option value="zoho">Zoho Mail</option>
                      <option value="yandex">Yandex 360</option>
                      <option value="resend">Resend (API / SMTP)</option>
                    </select>
                  </label>
                  <label class="gm-sw-field">Alan Adı
                    <input aria-label="Mail alan adı" placeholder="sitem.com" value=${mailForm.domain} onInput=${(e) => setMailForm((m) => ({ ...m, domain: e.target.value }))}/>
                  </label>
                  <label class="gm-sw-field">SMTP Sunucusu
                    <input aria-label="SMTP sunucusu" required placeholder="smtp.hostinger.com" value=${mailForm.smtpHost} onInput=${(e) => setMailForm((m) => ({ ...m, smtpHost: e.target.value }))}/>
                  </label>
                  <label class="gm-sw-field">SMTP Port
                    <select aria-label="SMTP portu" value=${mailForm.smtpPort} onChange=${(e) => setMailForm((m) => ({ ...m, smtpPort: +e.target.value }))}>
                      <option value="465">465 (SSL/TLS — Önerilen)</option>
                      <option value="587">587 (STARTTLS)</option>
                      <option value="2525">2525 (Alternatif)</option>
                    </select>
                  </label>
                  <label class="gm-sw-field">E-posta Kullanıcı Adı
                    <input aria-label="E-posta kullanıcı adı" type="email" placeholder="info@sitem.com" value=${mailForm.smtpUser} onInput=${(e) => setMailForm((m) => ({ ...m, smtpUser: e.target.value }))}/>
                  </label>
                  <label class="gm-sw-field">Mail Şifresi (Şifreli saklanır)
                    <input aria-label="Mail şifresi" type="password" autocomplete="off" placeholder="••••••••" value=${mailForm.smtpPass} onInput=${(e) => setMailForm((m) => ({ ...m, smtpPass: e.target.value }))}/>
                  </label>
                  <label class="gm-sw-field">Gönderen Adresi
                    <input aria-label="Gönderen adresi" placeholder="Markam <info@sitem.com>" value=${mailForm.fromAddr} onInput=${(e) => setMailForm((m) => ({ ...m, fromAddr: e.target.value }))}/>
                  </label>
                  <label class="gm-sw-field">IMAP Sunucusu
                    <input aria-label="IMAP sunucusu" placeholder="imap.hostinger.com" value=${mailForm.imapHost} onInput=${(e) => setMailForm((m) => ({ ...m, imapHost: e.target.value }))}/>
                  </label>
                  <div class="gm-sw-field full" style=${{ flexDirection: "row", justifyContent: "flex-end", gap: "8px" }}>
                    <button type="submit" class="gm-sw-btn primary" disabled=${busy === "save-mail"}>${busy === "save-mail" ? "Kaydediliyor…" : "Mail Ayarını Kaydet"}</button>
                  </div>
                </form>
              </section>

              <section class="gm-sw-card" aria-label="Kayıtlı mail profilleri ve DNS kayıtları">
                <div class="gm-sw-card-h">
                  <h3><${Icon} n="shield" s=${16}/>Kayıtlı Mail Profilleri & Test</h3>
                  <span class="gm-sw-badge">${mailConfigs.length} profil</span>
                </div>
                <label class="gm-sw-field">Deneme e-postası alıcısı
                  <input aria-label="Deneme e-postası alıcısı" type="email" placeholder=${auth?.user?.email || "ornek@alanadin.com"} value=${testTo} onInput=${(e) => setTestTo(e.target.value)}/>
                </label>
                ${mailConfigs.length === 0 ? html`<p style=${{ margin: 0, fontSize: "12.5px", color: "var(--spectrum-muted)" }}>Henüz kayıtlı mail profili yok. Soldaki formdan Hostinger veya özel SMTP sunucunu kaydet.</p>` : mailConfigs.map((c) => html`<div key=${c.id} class="gm-sw-card" style=${{ padding: "10px 12px", background: "var(--spectrum-bg)" }}>
                  <div class="gm-sw-row" style=${{ background: "transparent", border: 0, padding: 0 }}>
                    <div class="gm-sw-row-info">
                      <b>${c.label}</b>
                      <small>${c.smtpHost}:${c.smtpPort} · ${c.smtpUser || "-"}</small>
                      ${c.lastTestMsg && html`<small style=${{ color: c.lastTestOk ? "#22c55e" : "#f87171" }}>${c.lastTestMsg}</small>`}
                    </div>
                    <div style=${{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                      ${(hostingerConnected || hostingerOverview?.connected) && html`<button type="button" class="gm-sw-btn" disabled=${busy === "dns-mail:" + c.id} onClick=${() => applyMailDns(c)}>${busy === "dns-mail:" + c.id ? "Yazılıyor…" : "Hostinger DNS’e Yaz"}</button>`}
                      <button type="button" class="gm-sw-btn" disabled=${busy === "test-mail:" + c.id} onClick=${() => testMail(c)}>${busy === "test-mail:" + c.id ? "Gönderiliyor…" : "Test Gönder"}</button>
                      <button type="button" class="gm-sw-btn danger" aria-label=${`${c.label} mail ayarını sil`} onClick=${() => deleteMail(c)}><${Icon} n="trash" s=${14}/></button>
                    </div>
                  </div>
                  ${c.dnsRecords?.length > 0 && html`<div class="gm-sw-dns-wrap"><table class="gm-sw-dns"><thead><tr><th>Tür</th><th>Host</th><th>Değer</th><th></th></tr></thead><tbody>
                    ${c.dnsRecords.map((r, idx) => html`<tr key=${idx}><td><b>${r.type}</b></td><td><code>${r.host}</code></td><td><code>${r.value}</code></td><td><button type="button" class="gm-sw-btn" style=${{ minHeight: "28px", padding: "0 8px", fontSize: "11px" }} onClick=${() => doCopy(r.value, `${r.type} kaydı kopyalandı`)}>Kopyala</button></td></tr>`)}
                  </tbody></table></div>`}
                </div>`)}
              </section>
            </div>
          `}

          <!-- SEKME 4: YAPAY ZEKÂ SUNUCU ASİSTANI -->
          ${tab === "ai" && html`
            <section class="gm-sw-card" aria-label="Yapay zekâ sunucu asistanı">
              <div class="gm-sw-card-h">
                <h3><${Icon} n="sparkles" s=${16}/>Yapay Zekâ Destekli Sunucu & Mail Yönetimi</h3>
                ${onSendToStudio && html`<button type="button" class="gm-sw-btn" onClick=${() => onSendToStudio(`Sunucu (${activeServer?.name || "Hostinger"}) ve mail yapılandırmamla uyumlu olacak şekilde projemi düzenle: `)}>Stüdyo Sohbetine Aktar</button>`}
              </div>
              <div class="gm-sw-chips" role="group" aria-label="Hızlı sunucu işlemleri">
                ${AI_RECIPES.map((r) => html`<button key=${r.label} type="button" class="gm-sw-chip" disabled=${aiBusy} onClick=${() => sendAi(r.prompt)}>${r.label}</button>`)}
              </div>
              <div class="gm-sw-ai-log" role="log" aria-label="AI Sunucu Asistanı konuşması">
                ${aiMsgs.map((m, idx) => html`<div key=${idx} class=${"gm-sw-ai-msg " + m.role}>${m.content}</div>`)}
                ${aiBusy && html`<div class="gm-sw-ai-msg assistant">Sunucu adımları hazırlanıyor…</div>`}
                <div ref=${aiEndRef}></div>
              </div>
              <form style=${{ display: "flex", gap: "8px" }} onSubmit=${(e) => { e.preventDefault(); sendAi(); }}>
                <input aria-label="Yapay zekâya sunucu veya mail komutu yaz" style=${{ flex: 1, minHeight: "40px", padding: "0 12px", borderRadius: "10px", border: "1px solid var(--spectrum-line)", background: "var(--spectrum-bg)", color: "var(--spectrum-text)", fontSize: "13px" }} placeholder="Örn: Hostinger mailimi bağladım, iletişim formumu buna nasıl bağlarım?" value=${aiInput} onInput=${(e) => setAiInput(e.target.value)}/>
                <button type="submit" class="gm-sw-btn primary" disabled=${aiBusy || !aiInput.trim()}>
                  <${Icon} n="send" s=${14}/><span>Gönder</span>
                </button>
              </form>
            </section>
          `}
        </div>
      </div>
    </div>`;
  }

  return { ServerWorkspace };
};
