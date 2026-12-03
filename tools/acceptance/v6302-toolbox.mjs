// Shared toolbox, embedded Studio layout and the local Canva fixture.
import assert from "node:assert/strict";

export const toolboxTrigger = page => page.getByRole("button", { name: "Çanta", exact: true });
const panelOf = page => page.getByRole("complementary", { name: "Çanta", exact: true });
const item = (area, id) => area.locator('[data-tool="' + id + '"]');
const toolsTab = (panel) => panel.getByRole("tab", { name: "Araçlar", exact: true });

export async function openToolbox(page) {
  const panel = panelOf(page);
  if (!(await panel.isVisible())) await toolboxTrigger(page).click();
  await panel.waitFor();
  return panel;
}

async function drag(page, device, source, destination) {
  const from = await source.boundingBox();
  const point = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  const touch = device === "ipad" && page.context().browser().browserType().name() === "chromium" ? await page.context().newCDPSession(page) : null;
  if (touch) {
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: point.x + 8, y: point.y }] });
  } else {
    await page.mouse.move(point.x, point.y);
    await page.mouse.down();
    await page.mouse.move(point.x + 8, point.y, { steps: 3 });
  }
  await page.locator(".tb-target").first().waitFor();
  const rect = await destination.boundingBox();
  const end = { x: rect.x + 24, y: rect.y + rect.height / 2 };
  if (touch) {
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [end] });
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await touch.detach();
  } else {
    await page.mouse.move(end.x, end.y, { steps: 8 });
    await page.mouse.up();
  }
}

export async function checkPlacement(page, device) {
  const panel = await openToolbox(page);
  const top = page.locator(".tb-top"), bottom = page.locator(".tb-bottom");
  await toolsTab(panel).click();
  assert.equal(await page.locator(".tb-panel:visible").count(), 0);
  assert.equal(await item(panel, "canva").getByRole("group").count(), 0);
  await panel.getByRole("button", { name: "Kısayolları düzenle" }).click();
  for (const id of ["canva", "higgsfield", "connections", "skills", "agents", "versions"]) {
    await item(panel, id).getByRole("button", { name: "Üst satırda", exact: true }).click();
    await item(top, id).waitFor();
    await item(top, id).getByRole("button", { name: "Kutuda", exact: true }).click();
    await item(panel, id).waitFor();
  }
  if (device === "desktop" || device === "ipad") {
    await drag(page, device, item(panel, "skills").locator(".tb-grip"), bottom);
    await item(bottom, "skills").waitFor();
    await drag(page, device, item(bottom, "skills").locator(".tb-grip"), panel.locator(".tb-body"));
    await item(panel, "skills").waitFor();
  }
  await item(panel, "canva").getByRole("button", { name: "Alt satırda", exact: true }).click();
  await item(bottom, "canva").getByRole("button", { name: "Kutuda", exact: true }).click();
  await panel.getByRole("button", { name: "Düzenlemeyi bitir" }).click();
  await panel.getByRole("tab", { name: "Önizleme", exact: true }).click();
}

export async function checkModeTools(page, mode) {
  const panel = await openToolbox(page);
  if (mode === "design") await toolsTab(panel).click();
  await item(panel, mode === "chat" ? "media" : "properties").waitFor();
  assert.equal(await item(panel, "versions").count(), 0);
  await item(panel, "canva").waitFor();
  if (mode === "design") await panel.getByRole("tab", { name: "Tasarımı düzenle" }).click();
  else await panel.getByRole("button", { name: "Çantayı kapat" }).click();
}

export async function checkCanva(page, inChat) {
  const panel = await openToolbox(page);
  if (!inChat) await toolsTab(panel).click();
  await item(panel, "canva").getByRole("button", { name: "Canva", exact: true }).click();
  const canva = panel.getByRole("region", { name: "Canva", exact: true });
  await canva.waitFor();
  assert.equal(await page.getByRole("dialog", { name: "Medya stüdyosu" }).count(), 0);
  await canva.getByRole("button", { name: "Tasarım oluştur", exact: true }).click();
  await canva.getByRole("button", { name: "Canva’da aç", exact: true }).waitFor();
  await toolboxTrigger(page).click();
  await panel.waitFor({ state: "hidden" });
  await toolboxTrigger(page).click();
  await canva.waitFor();
  const edit = canva.getByRole("button", { name: "Canva’da aç", exact: true });
  const popupPromise = page.waitForEvent("popup");
  await edit.click();
  const popup = await popupPromise;
  await popup.waitForURL(url => url.pathname === "/canva-sample.html");
  await popup.close();
  await canva.getByRole("button", { name: "PNG olarak al", exact: true }).click();
  await canva.getByRole("button", { name: inChat ? "Sohbete ekle" : "Projeye ekle" }).click();
  if (inChat) {
    try { await page.getByRole("button", { name: "Canva görseli.png kaldır" }).waitFor(); }
    catch (error) {
      throw new Error("Canva sohbet eki: " + await canva.innerText().catch(() => "panel kapalı"), { cause: error });
    }
  }
  else await panel.locator('#studio-tab-image[aria-selected="true"]').waitFor();
  const builds = await page.evaluate(() => GM_WORKSPACE_QA.requests.filter(r => r.path === "/api/media/canva/design").length);
  assert.equal(builds, inChat ? 2 : 1);
}

export async function checkRestoreAndLaunch(page, width) {
  const panel = await openToolbox(page);
  const pin = panel.getByRole("button", { name: "Paneli sabitle" });
  await pin.click();
  assert.equal(await pin.getAttribute("aria-pressed"), "true");
  const resize = panel.getByRole("separator");
  await resize.press("ArrowLeft");
  assert.equal(await resize.getAttribute("aria-valuenow"), "336");
  await panel.getByRole("button", { name: "Panel genişliğini değiştir" }).click();
  assert.equal(await resize.getAttribute("aria-valuenow"), "440");
  if (width >= 1050) {
    await page.waitForFunction(() => document.querySelector("main.main").getBoundingClientRect().right <= document.querySelector(".tb-panel").getBoundingClientRect().left + 1);
    const grip = await resize.boundingBox(), before = await panel.boundingBox();
    await page.mouse.move(grip.x + 4, grip.y + 10);
    await page.mouse.down();
    await page.mouse.move(before.x + 60, grip.y + 10, { steps: 6 });
    await page.mouse.up();
    assert.ok((await panel.boundingBox()).width < before.width - 40);
  }
  const value = await resize.getAttribute("aria-valuenow");
  await page.reload();
  await panel.waitFor();
  assert.equal(await resize.getAttribute("aria-valuenow"), value);
  await panel.getByRole("button", { name: "Paneli sabitle" }).click();
  await panel.getByRole("button", { name: "Çantayı kapat" }).click();
  assert.equal(await toolboxTrigger(page).evaluate(el => el === document.activeElement), true);
}
