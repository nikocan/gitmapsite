import test from "node:test";
import assert from "node:assert/strict";
import { hubDay, nextHubRun, validTimeZone } from "./hub-schedule.mjs";

test("İstanbul günlük saat ve haftalık gün yerel takvime göre hesaplanır", () => {
  const now = Date.parse("2026-12-01T05:50:00Z");
  assert.equal(nextHubRun({ schedule: "gunluk", at: "09:00" }, now), "2026-12-01T06:00:00.000Z");
  assert.equal(nextHubRun({ schedule: "haftalik", at: "09:00", weekday: 1 }, now), "2026-12-07T06:00:00.000Z");
  assert.equal(hubDay(Date.parse("2026-11-30T22:00:00Z")), "2026-12-01");
});
test("DST ileri geçişte olmayan saat bir sonraki uygun güne atlanır", () => {
  const cfg = { schedule: "gunluk", at: "02:30", timeZone: "America/New_York" };
  assert.equal(nextHubRun(cfg, Date.parse("2026-03-08T05:00:00Z")), "2026-03-09T06:30:00.000Z");
  assert.equal(nextHubRun({ ...cfg, schedule: "haftalik", weekday: 0 }, Date.parse("2026-03-08T05:00:00Z")), "2026-03-15T06:30:00.000Z");
});
test("DST geri geçişte aynı günün tekrarlanan saati ikinci kez çalışmaz", () => {
  const cfg = { schedule: "gunluk", at: "01:30", timeZone: "America/New_York" };
  assert.equal(nextHubRun(cfg, Date.parse("2026-11-01T00:00:00Z")), "2026-11-01T05:30:00.000Z");
  assert.equal(nextHubRun(cfg, Date.parse("2026-11-01T05:40:00Z")), "2026-11-02T06:30:00.000Z");
  const half = { schedule: "gunluk", at: "01:45", timeZone: "Australia/Lord_Howe" };
  assert.equal(nextHubRun(half, Date.parse("2026-04-04T13:00:00Z")), "2026-04-04T14:45:00.000Z");
  assert.equal(nextHubRun(half, Date.parse("2026-04-04T14:50:00Z")), "2026-04-05T15:15:00.000Z");
});
test("eski aralıklar, hemen çalıştırma ve elle görevler korunur", () => {
  const now = Date.parse("2026-12-01T05:50:00Z");
  assert.equal(nextHubRun({ schedule: "gunluk" }, now), "2026-12-02T05:50:00.000Z");
  assert.equal(nextHubRun({ schedule: "haftalik" }, now), "2026-12-08T05:50:00.000Z");
  assert.equal(nextHubRun({ schedule: "gunluk", at: "09:00" }, now, true), "2026-12-01T05:50:00.000Z");
  assert.equal(nextHubRun({ schedule: "manuel" }, now, true), null);
});
test("bozuk saat, gün ve saat dilimi reddedilir", () => {
  assert.equal(validTimeZone("Europe/Istanbul"), true);
  assert.equal(validTimeZone("UTC"), true);
  assert.equal(validTimeZone("Not/A_Zone"), false);
  for (const cfg of [{ at: "24:00" }, { at: "9:00" }, { timeZone: "+03:00" }, { weekday: 7 }, { weekday: 1.5 }]) {
    assert.throws(() => nextHubRun({ schedule: "gunluk", ...cfg }), RangeError);
  }
});
