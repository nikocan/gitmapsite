// Saatli görevler yerel duvar saatini izler; eski saat tanımsız kayıtlar aralık olarak kalır.
const INTERVAL = { gunluk: 864e5, haftalik: 7 * 864e5 };
export const HUB_TIME_ZONE = "Europe/Istanbul";
const formats = new Map();

export function validTimeZone(value = HUB_TIME_ZONE) {
  if (typeof value !== "string" || value.length > 80 || !/^[A-Za-z_]+(?:\/[A-Za-z0-9_+.-]+)*$/.test(value)) return false;
  try { new Intl.DateTimeFormat("en-US", { timeZone: value }).format(0); return true; } catch { return false; }
}
function partsAt(time, zone) {
  let format = formats.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-GB", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    if (formats.size >= 64) formats.delete(formats.keys().next().value);
    formats.set(zone, format);
  }
  return Object.fromEntries(format.formatToParts(time).filter((p) => p.type !== "literal").map((p) => [p.type, Number(p.value)]));
}
export function hubDay(time = Date.now(), zone = HUB_TIME_ZONE) {
  const p = partsAt(time, zone);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

// Bir duvar saati iki kez yaşanırsa yalnız ilkini seç. İleri alınan saatte yoksa boş dön.
function wallInstant(date, hour, minute, zone) {
  const wall = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), hour, minute);
  const offsets = new Set();
  for (let delta = -36; delta <= 36; delta += 3) {
    const instant = wall + delta * 36e5;
    const p = partsAt(instant, zone);
    offsets.add(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - instant);
  }
  const matches = [];
  for (const offset of offsets) {
    const instant = wall - offset, p = partsAt(instant, zone);
    if (p.year === date.getUTCFullYear() && p.month === date.getUTCMonth() + 1 && p.day === date.getUTCDate() && p.hour === hour && p.minute === minute) matches.push(instant);
  }
  return matches.length ? Math.min(...matches) : null;
}

export function nextHubRun({ schedule, at, timeZone = HUB_TIME_ZONE, weekday = 1 }, after = Date.now(), startNow = false) {
  if (schedule === "manuel") return null;
  if (!INTERVAL[schedule]) throw new RangeError("Geçerli bir görev sıklığı seç.");
  const time = Number(after);
  if (!Number.isFinite(time)) throw new RangeError("Görev zamanı okunamadı.");
  if (at != null && at !== "" && (typeof at !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(at))) throw new RangeError("Saati 09:00 biçiminde yaz.");
  if (!validTimeZone(timeZone)) throw new RangeError("Geçerli bir saat dilimi seç.");
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) throw new RangeError("Geçerli bir hafta günü seç.");
  if (startNow) return new Date(time).toISOString();
  if (!at) return new Date(time + INTERVAL[schedule]).toISOString();
  const local = partsAt(time, timeZone), [hour, minute] = at.split(":").map(Number);
  // İleri tarih atlamaları ve haftalık DST boşluğu için iki haftadan geniş aralık.
  for (let day = 0; day < 370; day++) {
    const date = new Date(Date.UTC(local.year, local.month - 1, local.day + day));
    if (schedule === "haftalik" && date.getUTCDay() !== weekday) continue;
    const instant = wallInstant(date, hour, minute, timeZone);
    if (instant != null && instant > time) return new Date(instant).toISOString();
  }
  throw new RangeError("Bir sonraki görev zamanı hesaplanamadı.");
}
