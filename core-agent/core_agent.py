#!/usr/bin/env python3
"""Gitmapp Core Agent bağlayıcısı.

Şirket sunucusunda çalışır, Gitmapp'e yalnız DIŞARIYA HTTPS bağlantısı açar (port açmak, SSH anahtarı paylaşmak gerekmez).
Görevleri uzun yoklama (long poll) ile alır, yerel politikaya göre çalıştırır, sonucu geri gönderir.

Güvenlik:
  * Varsayılan SALT OKUNUR. Dosya yazma / commit / pull için allow_write, push için allow_push,
    tanımlı komutlar için allow_run yapılandırmada açıkça true olmalı.
  * Tüm dosya işlemleri root klasörüyle sınırlı; sembolik bağlantıyla dışarı çıkılamaz.
  * Sunucu kabuk komutu gönderemez; yalnız sahibin "commands" altında tanımladığı komutları ADIYLA çağırabilir.
  * .env, özel anahtar ve kimlik dosyalarının değerleri asla gönderilmez; çıktılarda sırlar maskelenir.
  * Canlı klasöre dokunulmaz: geliştirme dalları ~/.core-agent/worktrees altında ayrı çalışma ağacında (git worktree) açılır;
    dosya yazma, commit ve push yalnız bu dallarda yapılır. Ana dallara (main, master, production…) commit ve push yapılmaz.
  * Yedekler ve çalışma ağaçları web kökünün DIŞINDA tutulur (state_dir, varsayılan ~/.core-agent).

Kullanım:
  python3 core_agent.py setup --server https://api.gitmapp.com --token <TOKEN> --root /var/www/uygulama
  python3 core_agent.py run            # sürekli çalışır
  python3 core_agent.py run --once     # tek görev alıp çıkar (deneme)
  python3 core_agent.py systemd        # systemd servis dosyası örneği yazdırır
Yalnız Python standart kütüphanesi kullanılır (3.8+).
"""
import argparse, difflib, fnmatch, json, os, platform, re, shlex, shutil, socket, stat, subprocess, sys, time
import urllib.error, urllib.request

VERSION = "1.0.0"
DEFAULT_CONFIG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "core_agent.json")
SKIP_DIRS = {".git", "node_modules", "vendor", "venv", ".venv", "__pycache__", "dist", "build", ".next", ".cache", ".core-agent", "storage", "bower_components"}
SECRET_FILES = [".env", ".env.*", "*.pem", "*.key", "id_rsa*", "id_ed25519*", "*.p12", "*.pfx", "credentials*", "*.kdbx", ".htpasswd", "wp-config.php"]
PROTECTED = {"main", "master", "production", "prod", "live", "release"}
MAX_READ = 200_000
MAX_WRITE = 1_000_000
SECRET_PATTERNS = [
    ("AWS erişim anahtarı", re.compile(r"AKIA[0-9A-Z]{16}")),
    ("Özel anahtar", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----")),
    ("Stripe canlı anahtar", re.compile(r"sk_live_[0-9a-zA-Z]{16,}")),
    ("GitHub token", re.compile(r"gh[pousr]_[A-Za-z0-9]{30,}")),
    ("Google API anahtarı", re.compile(r"AIza[0-9A-Za-z\-_]{35}")),
    ("Slack token", re.compile(r"xox[baprs]-[0-9A-Za-z-]{10,}")),
    ("Yapay zekâ/API gizli anahtarı", re.compile(r"sk-(?:ant-)?[A-Za-z0-9_\-]{32,}")),
    ("Koda gömülü şifre", re.compile(r"(?i)(?:password|passwd|pwd|secret|api_?key|token)\s*[:=]\s*['\"][^'\"\s]{6,}['\"]")),
    ("Bağlantı dizesinde şifre", re.compile(r"[a-z]+://[^\s:/@]+:[^\s@/]{4,}@[^\s/]+")),
]


def redact(text):
    out = str(text)
    for _, rx in SECRET_PATTERNS:
        out = rx.sub(lambda m: m.group(0)[:4] + "…[maskelendi]", out)
    return re.sub(r"(?im)^(\s*[A-Z0-9_]*(?:PASS|SECRET|TOKEN|KEY)[A-Z0-9_]*\s*=\s*)\S+", r"\1[maskelendi]", out)


class Refused(Exception):
    pass


class Agent:
    def __init__(self, cfg):
        self.cfg = cfg
        self.root = os.path.realpath(cfg["root"])
        if not os.path.isdir(self.root):
            raise SystemExit("Kök klasör bulunamadı: " + self.root)
        self.state = os.path.realpath(os.path.expanduser(cfg.get("state_dir") or "~/.core-agent"))
        if self.state == self.root or self.state.startswith(self.root + os.sep):
            raise SystemExit("state_dir kök klasörün içinde olamaz (web'den okunabilir). Örn: ~/.core-agent")
        self.trees = os.path.join(self.state, "worktrees")

    # ---------- yardımcılar ----------
    def base(self, args):
        """Görev bir dal adı taşıyorsa o dalın çalışma ağacı, yoksa canlı kök klasör."""
        br = str((args or {}).get("branch") or "")
        if not br:
            return self.root
        wt = os.path.join(self.trees, re.sub(r"[^A-Za-z0-9._-]", "_", br))
        if not os.path.isdir(wt):
            raise Refused("Bu dalın çalışma ağacı yok: " + br + ". Önce “Dal aç” görevini çalıştırın.")
        return os.path.realpath(wt)

    def path(self, rel, must_exist=True, args=None):
        base = self.base(args)
        rel = str(rel or "").replace("\x00", "")
        full = os.path.realpath(os.path.join(base, rel.lstrip("/")))
        if full != base and not full.startswith(base + os.sep):
            raise Refused("Kök klasörün dışına çıkılamaz")
        if must_exist and not os.path.exists(full):
            raise Refused("Dosya bulunamadı: " + rel)
        return full

    def rel(self, full):
        return os.path.relpath(full, self.root)

    @staticmethod
    def secret_name(name):
        base = os.path.basename(name)
        return any(fnmatch.fnmatch(base, p) for p in SECRET_FILES)

    def need(self, flag, what):
        if not self.cfg.get(flag):
            raise Refused(what + " bu sunucuda kapalı. Açmak için core_agent.json içinde \"" + flag + "\": true yapın.")

    def sh(self, args, cwd=None, timeout=60):
        try:
            p = subprocess.run(args, cwd=cwd or self.root, capture_output=True, text=True, timeout=timeout)
            return p.returncode, redact(p.stdout[-20000:]), redact(p.stderr[-8000:])
        except FileNotFoundError:
            return 127, "", args[0] + " kurulu değil"
        except subprocess.TimeoutExpired:
            return 124, "", "Zaman aşımı"

    def repo(self, args):
        base = self.base(args)
        d = self.path(args.get("repo") or ".", args=args) if not args.get("branch") else base
        code, out, _ = self.sh(["git", "rev-parse", "--show-toplevel"], cwd=d)
        if code:
            raise Refused("Bu klasör bir git deposu değil")
        top = os.path.realpath(out.strip())
        if top != base and not top.startswith(base + os.sep) and not base.startswith(top + os.sep):
            raise Refused("Git deposu kök klasörün dışında")
        return top

    def walk(self, max_files=4000):
        n = 0
        for d, dirs, files in os.walk(self.root):
            dirs[:] = [x for x in dirs if x not in SKIP_DIRS and not os.path.islink(os.path.join(d, x))]
            for f in files:
                n += 1
                if n > max_files:
                    return
                yield os.path.join(d, f)

    # ---------- görevler ----------
    def t_inspect(self, args):
        info = {"agent": VERSION, "host": socket.gethostname(), "os": platform.platform(), "python": platform.python_version(), "root": self.root,
                "policy": {k: bool(self.cfg.get(k)) for k in ("allow_write", "allow_run", "allow_push")},
                "commands": sorted(self.cfg.get("commands", {}).keys()), "logs": sorted(self.cfg.get("logs", {}).keys())}
        du = shutil.disk_usage(self.root)
        info["disk"] = {"total_gb": round(du.total / 1e9, 1), "free_gb": round(du.free / 1e9, 1), "used_pct": round((du.used / du.total) * 100)}
        try:
            mem = dict(l.split(":", 1) for l in open("/proc/meminfo").read().splitlines() if ":" in l)
            kb = lambda k: int(mem[k].strip().split()[0])
            info["memory"] = {"total_mb": kb("MemTotal") // 1024, "available_mb": kb("MemAvailable") // 1024}
            info["load"] = os.getloadavg()
            info["uptime_h"] = round(float(open("/proc/uptime").read().split()[0]) / 3600, 1)
        except Exception:
            pass
        info["tools"] = {t: bool(shutil.which(t)) for t in ("git", "node", "npm", "php", "composer", "python3", "pip", "docker", "systemctl", "nginx", "apache2", "pm2")}
        marks = {"package.json": "Node.js", "requirements.txt": "Python", "pyproject.toml": "Python", "composer.json": "PHP", "wp-config.php": "WordPress",
                 "artisan": "Laravel", "manage.py": "Django", "Dockerfile": "Docker", "docker-compose.yml": "Docker Compose", "index.html": "Statik site", "go.mod": "Go"}
        found = {}
        for d, dirs, files in os.walk(self.root):
            dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
            if d.count(os.sep) - self.root.count(os.sep) > 2:
                dirs[:] = []
            for f in files:
                if f in marks:
                    found.setdefault(marks[f], []).append(self.rel(os.path.join(d, f)))
        info["stacks"] = found
        repos = []
        for d, dirs, _ in os.walk(self.root):
            if ".git" in dirs:
                _, br, _ = self.sh(["git", "branch", "--show-current"], cwd=d)
                _, st, _ = self.sh(["git", "status", "--porcelain"], cwd=d)
                _, rm, _ = self.sh(["git", "remote", "get-url", "origin"], cwd=d)
                repos.append({"path": self.rel(d), "branch": br.strip(), "changed": len(st.splitlines()), "remote": re.sub(r"//[^@/]+@", "//", rm.strip())})
            dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
            if d.count(os.sep) - self.root.count(os.sep) > 2:
                dirs[:] = []
        info["git"] = repos
        return info

    def t_tree(self, args):
        depth = min(int(args.get("depth") or 3), 4)
        base = self.path(args.get("path") or ".", args=args)
        lines, count = [], 0
        for d, dirs, files in os.walk(base):
            lvl = d.count(os.sep) - base.count(os.sep)
            dirs[:] = sorted(x for x in dirs if x not in SKIP_DIRS)
            if lvl >= depth:
                dirs[:] = []
            lines.append("  " * lvl + os.path.basename(d) + "/")
            for f in sorted(files)[:60]:
                count += 1
                try:
                    size = os.path.getsize(os.path.join(d, f))
                except OSError:
                    size = 0
                lines.append("  " * (lvl + 1) + f + ("  [sır dosyası]" if self.secret_name(f) else "") + ("  " + str(size // 1024) + " KB" if size > 102400 else ""))
            if len(lines) > 500:
                lines.append("… (kesildi)")
                break
        return {"tree": "\n".join(lines), "files": count}

    def t_secrets(self, args):
        hits, scanned = [], 0
        for f in self.walk():
            r = self.rel(f)
            if self.secret_name(f):
                public = re.search(r"(^|/)(public|www|public_html|htdocs|static|dist)/", r)
                hits.append({"file": r, "line": 0, "kind": "Sır dosyası" + (" HERKESE AÇIK klasörde" if public else ""), "sev": "kritik" if public else "bilgi", "snippet": "(değer gönderilmedi)"})
                continue
            try:
                if os.path.getsize(f) > 1_000_000:
                    continue
                with open(f, "r", encoding="utf-8", errors="strict") as fh:
                    text = fh.read()
            except (UnicodeDecodeError, OSError):
                continue
            scanned += 1
            for i, line in enumerate(text.splitlines(), 1):
                for kind, rx in SECRET_PATTERNS:
                    if rx.search(line):
                        hits.append({"file": r, "line": i, "kind": kind, "sev": "yuksek", "snippet": redact(line.strip())[:160]})
                        break
                if len(hits) >= 150:
                    break
        ww = []
        for f in self.walk():
            try:
                if os.stat(f).st_mode & stat.S_IWOTH:
                    ww.append(self.rel(f))
            except OSError:
                pass
        return {"scanned": scanned, "hits": hits[:150], "world_writable": ww[:50]}

    def t_deps(self, args):
        out = {"manifests": {}}
        for name in ("package.json", "requirements.txt", "composer.json", "pyproject.toml"):
            for f in self.walk():
                if os.path.basename(f) == name and f.count(os.sep) - self.root.count(os.sep) <= 2:
                    try:
                        text = open(f, encoding="utf-8").read()
                    except OSError:
                        continue
                    if name.endswith(".json"):
                        try:
                            j = json.loads(text)
                            out["manifests"][self.rel(f)] = {k: j.get(k, {}) for k in ("dependencies", "devDependencies", "require")}
                        except ValueError:
                            pass
                    else:
                        out["manifests"][self.rel(f)] = [l.strip() for l in text.splitlines() if l.strip() and not l.startswith("#")][:200]
        lock = next((f for f in self.walk() if os.path.basename(f) == "package-lock.json"), None)
        if lock and shutil.which("npm"):
            code, so, se = self.sh(["npm", "audit", "--json", "--omit=dev"], cwd=os.path.dirname(lock), timeout=90)
            try:
                j = json.loads(so)
                vul = j.get("vulnerabilities", {})
                out["npm_audit"] = {"summary": j.get("metadata", {}).get("vulnerabilities"),
                                    "packages": [{"name": k, "severity": v.get("severity"), "fix": bool(v.get("fixAvailable"))} for k, v in list(vul.items())[:60]]}
            except ValueError:
                out["npm_audit"] = {"error": (se or so)[:400]}
        req = next((f for f in self.walk() if os.path.basename(f) == "requirements.txt"), None)
        if req and shutil.which("pip-audit"):
            code, so, se = self.sh(["pip-audit", "-r", req, "-f", "json"], timeout=120)
            try:
                j = json.loads(so)
                deps = j.get("dependencies", j) if isinstance(j, dict) else j
                out["pip_audit"] = [{"name": d.get("name"), "version": d.get("version"), "vulns": [v.get("id") for v in d.get("vulns", [])]} for d in deps if d.get("vulns")][:60]
            except ValueError:
                out["pip_audit"] = {"error": (se or so)[:400]}
        return out

    def t_git(self, args):
        top = self.repo(args)
        res = {"repo": self.rel(top)}
        for key, cmd in (("branch", ["git", "branch", "--show-current"]), ("status", ["git", "status", "--short", "--branch"]),
                         ("log", ["git", "log", "--oneline", "-n", "20", "--date=short", "--format=%h %ad %an %s"]),
                         ("branches", ["git", "branch", "-a", "--format=%(refname:short)"]), ("diff", ["git", "diff", "--stat"]),
                         ("worktrees", ["git", "worktree", "list"])):
            _, so, se = self.sh(cmd, cwd=top)
            res[key] = so.strip() or se.strip()
        devs = []
        for d in (sorted(os.listdir(self.trees)) if os.path.isdir(self.trees) else []):
            _, so, _ = self.sh(["git", "branch", "--show-current"], cwd=os.path.join(self.trees, d))
            if so.strip():
                devs.append(so.strip())
        res["dev_branches"] = devs
        return res

    def t_read_file(self, args):
        f = self.path(args.get("path"), args=args)
        if os.path.isdir(f):
            raise Refused("Bu bir klasör")
        if self.secret_name(f):
            keys = []
            try:
                keys = [l.split("=", 1)[0].strip() for l in open(f, encoding="utf-8", errors="ignore") if "=" in l and not l.lstrip().startswith("#")]
            except OSError:
                pass
            return {"path": self.rel(f), "secret": True, "keys": keys[:100], "note": "Sır dosyasının değerleri gönderilmez; yalnız anahtar adları."}
        if os.path.getsize(f) > MAX_READ:
            raise Refused("Dosya 200 KB'tan büyük")
        try:
            text = open(f, encoding="utf-8").read()
        except UnicodeDecodeError:
            raise Refused("İkili dosya okunamaz")
        return {"path": self.rel(f), "content": redact(text), "lines": text.count("\n") + 1}

    def t_branch(self, args):
        """Canlı klasöre dokunmadan yeni dalı ayrı çalışma ağacında açar."""
        self.need("allow_write", "Dal açma")
        live = self.repo({"repo": args.get("repo")})
        name = str(args.get("name") or "")
        if not re.fullmatch(r"[A-Za-z0-9._/-]{1,80}", name) or name.startswith("-") or ".." in name or name in PROTECTED:
            raise Refused("Dal adı geçersiz")
        wt = os.path.join(self.trees, re.sub(r"[^A-Za-z0-9._-]", "_", name))
        if os.path.exists(wt):
            raise Refused("Bu dal zaten açık: " + name)
        os.makedirs(self.trees, mode=0o700, exist_ok=True)
        src = str(args.get("from") or "HEAD")
        if not re.fullmatch(r"[A-Za-z0-9._/-]{1,80}", src) or src.startswith("-"):
            raise Refused("Kaynak dal geçersiz")
        code, so, se = self.sh(["git", "worktree", "add", "-b", name, wt, src], cwd=live)
        if code:
            raise Refused(se.strip() or "Dal açılamadı")
        return {"branch": name, "from": src, "worktree": wt, "note": "Canlı klasör değişmedi; düzenlemeler bu dalda yapılır."}

    def current_branch(self, top):
        _, so, _ = self.sh(["git", "branch", "--show-current"], cwd=top)
        return so.strip()

    def t_write_file(self, args):
        self.need("allow_write", "Dosya yazma")
        if not args.get("branch") and not self.cfg.get("allow_live_write"):
            raise Refused("Canlı klasöre doğrudan yazılmaz. Bir geliştirme dalı seçin (ya da yapılandırmada allow_live_write: true).")
        f = self.path(args.get("path"), must_exist=False, args=args)
        if self.secret_name(f):
            raise Refused("Sır dosyalarına uzaktan yazılmaz")
        content = str(args.get("content") or "")
        if len(content.encode()) > MAX_WRITE:
            raise Refused("İçerik 1 MB'tan büyük")
        old = ""
        if os.path.exists(f):
            old = open(f, encoding="utf-8", errors="replace").read()
            backup = os.path.join(self.state, "backups", time.strftime("%Y%m%d-%H%M%S"), os.path.relpath(f, self.base(args)))
            os.makedirs(os.path.dirname(backup), mode=0o700, exist_ok=True)
            shutil.copy2(f, backup)
        os.makedirs(os.path.dirname(f), exist_ok=True)
        with open(f, "w", encoding="utf-8") as fh:
            fh.write(content)
        diff = list(difflib.unified_diff(old.splitlines(), content.splitlines(), "önce", "sonra", lineterm="", n=1))
        return {"path": os.path.relpath(f, self.base(args)), "branch": args.get("branch") or "(canlı)", "added": sum(1 for l in diff if l.startswith("+") and not l.startswith("+++")),
                "removed": sum(1 for l in diff if l.startswith("-") and not l.startswith("---")), "diff": redact("\n".join(diff[:200]))}

    def t_commit(self, args):
        self.need("allow_write", "Commit")
        if not args.get("branch"):
            raise Refused("Commit yalnız geliştirme dalında yapılır; dal seçin")
        top = self.repo(args)
        br = self.current_branch(top)
        if br in PROTECTED:
            raise Refused("Ana dala (" + br + ") commit atılmaz")
        msg = str(args.get("message") or "Core Agent değişikliği")[:200]
        self.sh(["git", "add", "-A", "--", "."], cwd=top)
        code, so, se = self.sh(["git", "-c", "user.name=Gitmapp Core Agent", "-c", "user.email=core-agent@gitmapp.local", "commit", "-m", msg], cwd=top)
        if code:
            raise Refused((so + se).strip() or "Commit edilecek değişiklik yok")
        return {"branch": br, "output": so.strip()}

    def t_pull(self, args):
        """Canlı klasörü uzak dalla hızlı ileri sarar (yayına alma)."""
        self.need("allow_write", "Pull")
        top = self.repo({"repo": args.get("repo")})
        code, so, se = self.sh(["git", "pull", "--ff-only"], cwd=top, timeout=120)
        if code:
            raise Refused(se.strip() or "Pull başarısız")
        return {"output": so.strip()}

    def t_push(self, args):
        self.need("allow_push", "Push")
        if not args.get("branch"):
            raise Refused("Push için geliştirme dalı seçin")
        top = self.repo(args)
        br = self.current_branch(top)
        if not br or br in PROTECTED:
            raise Refused("Ana dal gönderilmez; yalnız geliştirme dalları")
        code, so, se = self.sh(["git", "push", "-u", "origin", br], cwd=top, timeout=120)
        if code:
            raise Refused(se.strip() or "Push başarısız")
        return {"branch": br, "output": (so + se).strip()}

    def t_run(self, args):
        self.need("allow_run", "Komut çalıştırma")
        name = str(args.get("name") or "")
        cmd = self.cfg.get("commands", {}).get(name)
        if not cmd:
            raise Refused("Tanımlı komut yok: " + name + ". Tanımlılar: " + ", ".join(sorted(self.cfg.get("commands", {}))))
        argv = cmd if isinstance(cmd, list) else shlex.split(cmd)
        t0 = time.time()
        code, so, se = self.sh(argv, timeout=int(self.cfg.get("run_timeout", 300)))
        return {"name": name, "exit": code, "seconds": round(time.time() - t0, 1), "stdout": so[-12000:], "stderr": se[-4000:]}

    def t_logs(self, args):
        logs = self.cfg.get("logs", {})
        name = str(args.get("name") or "")
        names = [name] if name else list(logs)[:4]
        if not names:
            raise Refused("Yapılandırmada günlük tanımlı değil (\"logs\": {\"nginx\": \"/var/log/nginx/error.log\"})")
        n = max(10, min(int(args.get("lines") or 200), 500))
        out = {}
        for k in names:
            p = logs.get(k)
            if not p:
                out[k] = "Tanımsız günlük"
                continue
            try:
                with open(p, "rb") as fh:
                    fh.seek(0, 2)
                    fh.seek(max(0, fh.tell() - 256_000))
                    out[k] = redact("\n".join(fh.read().decode("utf-8", "replace").splitlines()[-n:]))
            except OSError as e:
                out[k] = "Okunamadı: " + e.strerror
        return {"logs": out}

    def t_health(self, args):
        urls = self.cfg.get("health", [])
        if not urls:
            raise Refused("Yapılandırmada sağlık adresi yok (\"health\": [\"http://127.0.0.1:3000/health\"])")
        res = []
        for u in urls[:5]:
            t0 = time.time()
            try:
                with urllib.request.urlopen(u, timeout=10) as r:
                    res.append({"url": u, "status": r.status, "ms": round((time.time() - t0) * 1000)})
            except urllib.error.HTTPError as e:
                res.append({"url": u, "status": e.code, "ms": round((time.time() - t0) * 1000)})
            except Exception as e:
                res.append({"url": u, "error": str(e)[:200]})
        return {"checks": res}

    def handle(self, task):
        fn = getattr(self, "t_" + str(task.get("type")), None)
        if not fn:
            return {"ok": False, "error": "Bilinmeyen görev: " + str(task.get("type"))}
        try:
            return {"ok": True, "result": fn(task.get("args") or {})}
        except Refused as e:
            return {"ok": False, "error": str(e)}
        except Exception as e:
            return {"ok": False, "error": type(e).__name__ + ": " + redact(str(e))[:300]}


# ---------- Gitmapp ile iletişim ----------
def call(cfg, path, body=None, timeout=40):
    req = urllib.request.Request(cfg["server"].rstrip("/") + "/api/core/agent/" + path, data=json.dumps(body or {}).encode(), method="POST",
                                 headers={"Content-Type": "application/json", "Authorization": "Agent " + cfg["token"], "User-Agent": "GitmappCoreAgent/" + VERSION})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode() or "{}")


def run(cfg, once=False):
    agent = Agent(cfg)
    try:
        hello = call(cfg, "hello", {"info": agent.t_inspect({})})
    except urllib.error.HTTPError as e:
        if e.code in (401, 403):
            raise SystemExit("Token geçersiz ya da iptal edildi. Gitmapp › Core Agent'tan yeni token alın.")
        raise
    print("Bağlandı:", hello.get("site", {}).get("name", "?"), "· kök:", agent.root, "· yazma:", bool(cfg.get("allow_write")), "· komut:", bool(cfg.get("allow_run")), flush=True)
    wait = 2
    while True:
        try:
            task = call(cfg, "poll", {}, timeout=40).get("task")
            wait = 2
            if task:
                print(time.strftime("%H:%M:%S"), "görev", task.get("id"), task.get("type"), flush=True)
                out = agent.handle(task)
                body = json.dumps(out, ensure_ascii=False, default=str)
                if len(body) > 900_000:
                    out = {"ok": out.get("ok"), "error": out.get("error"), "result": {"truncated": True, "preview": body[:800_000]}}
                call(cfg, "result", {"task": task["id"], **out})
                if once:
                    return
            elif once:
                return
        except urllib.error.HTTPError as e:
            if e.code in (401, 403):
                raise SystemExit("Token geçersiz ya da iptal edildi. Gitmapp › Core Agent'tan yeni token alın.")
            time.sleep(wait); wait = min(wait * 2, 60)
        except (urllib.error.URLError, socket.timeout, ConnectionError, TimeoutError):
            time.sleep(wait); wait = min(wait * 2, 60)


def main():
    ap = argparse.ArgumentParser(description="Gitmapp Core Agent bağlayıcısı")
    ap.add_argument("cmd", choices=["setup", "run", "systemd", "check"])
    ap.add_argument("--config", default=os.environ.get("CORE_AGENT_CONFIG", DEFAULT_CONFIG))
    ap.add_argument("--server"); ap.add_argument("--token"); ap.add_argument("--root")
    ap.add_argument("--allow-write", action="store_true"); ap.add_argument("--allow-run", action="store_true"); ap.add_argument("--allow-push", action="store_true")
    ap.add_argument("--once", action="store_true")
    a = ap.parse_args()
    if a.cmd == "setup":
        token = a.token or os.environ.get("CORE_AGENT_TOKEN")
        if not (a.server and token and a.root):
            raise SystemExit("setup için --server, --token (ya da CORE_AGENT_TOKEN) ve --root gerekli")
        cfg = {"server": a.server, "token": token, "root": os.path.realpath(a.root), "allow_write": a.allow_write, "allow_run": a.allow_run, "allow_push": a.allow_push,
               "commands": {}, "logs": {}, "health": [], "run_timeout": 300, "state_dir": "~/.core-agent", "allow_live_write": False}
        if os.path.exists(a.config):
            old = json.load(open(a.config))
            for k in ("commands", "logs", "health", "run_timeout", "state_dir", "allow_live_write"):
                cfg[k] = old.get(k, cfg[k])
        fd = os.open(a.config, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w") as fh:
            json.dump(cfg, fh, indent=2, ensure_ascii=False)
        print("Kaydedildi:", a.config, "(izin 600). Komut, günlük ve sağlık adreslerini bu dosyada tanımlayabilirsiniz. Başlatmak için: python3", sys.argv[0], "run")
        return
    if not os.path.exists(a.config):
        raise SystemExit("Yapılandırma yok. Önce: python3 core_agent.py setup --server … --token … --root …")
    cfg = json.load(open(a.config))
    if a.cmd == "systemd":
        print("[Unit]\nDescription=Gitmapp Core Agent\nAfter=network-online.target\n\n[Service]\nExecStart=" + sys.executable + " " + os.path.abspath(__file__) +
              " run --config " + os.path.abspath(a.config) + "\nRestart=always\nRestartSec=10\nUser=" + os.environ.get("USER", "www-data") +
              "\nNoNewPrivileges=true\n\n[Install]\nWantedBy=multi-user.target\n\n# Kaydet: sudo tee /etc/systemd/system/core-agent.service · sudo systemctl enable --now core-agent")
        return
    if a.cmd == "check":
        print(json.dumps(Agent(cfg).t_inspect({}), indent=2, ensure_ascii=False))
        return
    run(cfg, once=a.once)


if __name__ == "__main__":
    main()
