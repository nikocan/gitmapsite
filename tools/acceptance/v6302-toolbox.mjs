// Exercised inside the normal v6291 workspace fixture, alongside its retained preview.
import assert from "node:assert/strict";

const tool = (area, id) => area.locator('[data-tool="' + id + '"]');
const panelOf = page => page.getByRole("complementary",{name:"Araç kutusu"});
const triggerOf = page => page.getByRole("button",{name:"Araç kutusu",exact:true});
const open = async page => {
  if (!(await panelOf(page).isVisible())) await triggerOf(page).click();
  await panelOf(page).waitFor();
};
const close = page => panelOf(page).getByLabel("Araç kutusunu kapat").click();

async function drag(page, device, source, destination) {
  const from = await source.boundingBox();
  const point = {x:from.x + from.width / 2, y:from.y + from.height / 2};
  const touch = device === "ipad" && page.context().browser().browserType().name() === "chromium" ? await page.context().newCDPSession(page) : null;
  if (touch) {
    await touch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point]});
    await touch.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:point.x+8,y:point.y}]});
  } else {
    await page.mouse.move(point.x,point.y); await page.mouse.down();
    await page.mouse.move(point.x+8,point.y,{steps:3});
  }
  await page.locator(".tb-target").first().waitFor();
  const rect = await destination.boundingBox();
  const end = {x:rect.x+24,y:rect.y+rect.height/2};
  if (touch) {
    await touch.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[end]});
    await touch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    await touch.detach();
  } else {
    await page.mouse.move(end.x,end.y,{steps:8}); await page.mouse.up();
  }
}

export async function checkPlacement(page, device, width) {
  const panel = panelOf(page), top = page.locator(".tb-top"), bottom = page.locator(".tb-bottom");
  await open(page);
  const pin = panel.getByLabel("Paneli sabitle");
  if (device === "desktop") await pin.click(); else await pin.tap();
  assert.equal(await pin.getAttribute("aria-pressed"), "true");
  const resize = panel.getByRole("separator");
  await resize.press("ArrowLeft");
  assert.equal(await resize.getAttribute("aria-valuenow"), "336");
  await panel.getByLabel("Panel genişliğini değiştir").click();
  assert.equal(await resize.getAttribute("aria-valuenow"), "440");
  if (width >= 1050) {
    await page.waitForFunction(() => document.querySelector("main.main").getBoundingClientRect().right <= document.querySelector(".tb-panel").getBoundingClientRect().left + 1);
    const grip = await resize.boundingBox(), before = await panel.boundingBox();
    await page.mouse.move(grip.x+4,grip.y+10); await page.mouse.down();
    await page.mouse.move(before.x+60,grip.y+10,{steps:6}); await page.mouse.up();
    assert.ok((await panel.boundingBox()).width < before.width-40);
  }
  for (const id of ["canva","higgsfield","connections","skills","agents","versions"]) {
    await tool(panel,id).getByRole("button",{name:"Üst satırda",exact:true}).click();
    await tool(top,id).waitFor();
    await tool(top,id).getByRole("button",{name:"Kutuda",exact:true}).click();
    await tool(panel,id).waitFor();
  }
  if (device === "desktop" || device === "ipad") {
    await drag(page,device,tool(panel,"skills").locator(".tb-grip"),bottom);
    await tool(bottom,"skills").waitFor();
    await drag(page,device,tool(bottom,"skills").locator(".tb-grip"),panel.locator("header"));
    await tool(panel,"skills").waitFor();
  }
  await tool(panel,"canva").getByRole("button",{name:"Alt satırda",exact:true}).click();
  await close(page);
  assert.equal(await triggerOf(page).evaluate(el => el === document.activeElement),true);
}

export async function checkModeTools(page, mode) {
  const panel = panelOf(page);
  await open(page);
  await tool(panel, mode === "chat" ? "media" : "properties").waitFor();
  assert.equal(await tool(panel,"versions").count(),0);
  assert.equal(await tool(panel,"canva").getByRole("button",{name:"Kutuda",exact:true}).getAttribute("aria-pressed"),"true");
  assert.equal(await panel.getByLabel("Paneli sabitle").getAttribute("aria-pressed"),"false");
  await close(page);
}

export async function checkRestoreAndLaunch(page) {
  const panel = panelOf(page);
  await open(page);
  assert.equal(await panel.getByLabel("Paneli sabitle").getAttribute("aria-pressed"),"true");
  const width = await panel.getByRole("separator").getAttribute("aria-valuenow");
  await page.reload();
  await panel.waitFor();
  assert.equal(await panel.getByRole("separator").getAttribute("aria-valuenow"),width);
  const bottom = page.locator(".tb-bottom");
  await tool(bottom,"canva").waitFor();
  await panel.getByLabel("Paneli sabitle").click();
  await close(page);
  await tool(bottom,"canva").locator(".tb-action").click();
  const media = page.getByRole("dialog",{name:"Medya stüdyosu"});
  await media.waitFor();
  assert.equal(await media.locator("header").getByRole("button",{name:"Canva'da tasarla",exact:true}).getAttribute("aria-pressed"),"true");
  await media.getByRole("button",{name:"Kapat",exact:true}).click();
  await open(page);
  await tool(panel,"higgsfield").locator(".tb-action").click();
  await media.waitFor();
  assert.equal(await media.locator("header").getByRole("button",{name:"Higgsfield ile üret",exact:true}).getAttribute("aria-pressed"),"true");
  await media.getByRole("button",{name:"Kapat",exact:true}).click();
  for (const [id,hash] of [["agents","#ajanlar"],["connections","#baglantilar"]]) {
    await open(page);
    await tool(panel,id).locator(".tb-action").click();
    await page.waitForURL(url => url.hash === hash);
    await page.getByRole("group",{name:"Çalışma modu",exact:true}).getByRole("button",{name:"Kodlama",exact:true}).click();
    await triggerOf(page).waitFor();
  }
}
