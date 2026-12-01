import assert from "node:assert/strict";
import path from "node:path";

export async function checkLayout(page, open, viewport) {
  const wide = viewport.width > 820;
  const shell = page.locator(".app.work-shell");
  const sidebar = page.locator("#workspace-navigation");
  const menu = page.getByRole("button", { name: "Ana menüyü aç", exact: true });
  const bg = el => el.evaluate(node => getComputedStyle(node).backgroundColor);
  const bounds = async el => {
    await el.waitFor({ state: "visible" });
    return el.boundingBox();
  };
  async function screenshot(name) {
    if (process.env.GIT8_FOCUS_SCREEN_DIR)
      await page.screenshot({path:path.join(process.env.GIT8_FOCUS_SCREEN_DIR, name + "-" + viewport.width + ".png")});
  }
  async function columns() {
    const nav = await bounds(sidebar), main = await bounds(page.locator("main.main"));
    assert.ok(nav.x + nav.width <= main.x + 1, "Sol menü içeriğe binmemeli");
    assert.ok(main.x + main.width <= viewport.width + 1);
  }
  await page.getByRole("combobox", { name: "Çalışma alanı" }).selectOption("chat");
  await page.locator(".cp-box textarea").waitFor();
  if (wide) {
    if (!await sidebar.isVisible()) await open(page.getByLabel("Sol menüyü aç", {exact:true}));
    await columns();
    assert.ok((await bounds(page.locator(".cp-box"))).x >= (await bounds(sidebar)).width);
  }
  assert.equal(await bg(shell), "rgb(33, 33, 33)");
  await screenshot("sohbet");
  let nav = sidebar;
  if (!wide) {
    await open(menu);
    nav = page.locator("#mobile-navigation");
    assert.equal(await bg(nav), "rgb(25, 25, 25)");
  }
  await open(nav.getByText("Projeler", {exact:true}).first());
  await page.locator(".pj-head").waitFor();
  if (wide) await columns();
  const cta = page.locator(".pj-newb");
  assert.notEqual(await bg(cta), await cta.evaluate(el=>getComputedStyle(el).color));
  await screenshot("projeler");
  await open(page.getByRole("button",{name:"Forma mağaza · Aç",exact:true}));
  const pane = page.locator(".studio-pane"), history = page.locator("#studio-chat-history");
  const composer = page.locator(".canvas-composer");
  await page.frameLocator('#studio-output iframe[title="Önizleme"]').getByRole("heading",{name:"Forma mağaza",exact:true}).waitFor();
  assert.equal(await page.locator(".studio-output-tabs [aria-selected=true]").getAttribute("aria-label"), "Önizleme");
  if (wide) {
    const devices = pane.getByRole("toolbar",{name:"Önizleme araçları"});
    const device = viewport.width>=1280 ? "Masaüstü" : "Tablet";
    assert.equal(await devices.getByRole("button",{name:device+" görünümü"}).getAttribute("aria-pressed"), "true");
    const h = await bounds(history), p = await bounds(pane), c = await bounds(composer);
    assert.ok(h.x+h.width <= p.x+1, "Sohbet önizlemenin solunda olmalı");
    assert.ok(c.y >= p.y+p.height-1 && c.y >= h.y+h.height-1, "İstem her iki sütunun altında olmalı");
    assert.ok(c.width > p.width);
  } else {
    assert.equal(await history.isVisible(), false);
    await open(page.getByRole("button",{name:"Sohbeti göster",exact:true}));
  }
  await history.getByText("Koleksiyonu göster.",{exact:true}).waitFor();
  assert.equal(await composer.locator("textarea").count(),1);
  await screenshot("proje-acik");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.evaluate(()=>window.GitmappAppearance.setPreference("light"));
  assert.equal(await bg(shell), "rgb(255, 255, 255)");
}
