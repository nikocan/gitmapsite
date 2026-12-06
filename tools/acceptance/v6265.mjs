// Çalıştırma: node tools/acceptance/v6250.mjs --composer
import assert from "node:assert/strict";
export async function checkComposer(page, open, fill) {
 const prompt=page.locator("textarea.gta");
 const vw=page.viewportSize().width;
 let loads=0;
 const repo={name:"deneme",full_name:"qa/deneme",private:true,default_branch:"main",url:"https://github.com/qa/deneme"};
 await page.route("**/api/me/github/repos",route=>{
  if(route.request().method()==="POST"){
   assert.deepEqual(route.request().postDataJSON(),{name:"deneme"});
   return route.fulfill({json:repo});
  }
  if(++loads===1)return route.fulfill({status:503,json:{error:"Depolar yüklenemedi."}});
  return route.fulfill({json:{login:"qa",repos:[]}});
 });
 await open(page.locator(".composer-repo:visible"));
 const environment=page.getByRole("dialog",{name:"Yeni çalışma"});
 await open(environment.getByRole("button",{name:"Tekrar dene"}));
 await environment.getByLabel("Yeni özel depo adı").fill("deneme");
 await open(environment.getByRole("button",{name:"Özel depo oluştur"}));
 await environment.locator('[role="option"][aria-selected="true"]').filter({hasText:"qa/deneme"}).waitFor();
 await open(environment.getByRole("button",{name:"Kapat",exact:true}));
 await open(prompt);
 assert.equal(await prompt.evaluate(node=>getComputedStyle(node).outlineStyle),"none");
 const trigger=page.getByRole("button",{name:/^Çalışma modu:/});
 await open(trigger);
 const menu=page.locator(".cmp-pop:visible");
 const box=await menu.boundingBox();
 assert.ok(box && box.x >= 0 && box.x+box.width<=vw+1 && box.y>=0 && box.y+box.height<=page.viewportSize().height+1, "Mod menüsü görünür alanda olmalı");
 await page.keyboard.press("Escape");
 const chip=page.locator("#workspace-navigation .tk-chip");
 if(await chip.isVisible()){
  assert.ok((await chip.boundingBox()).height<=48, "Çalışan görev navigasyonu örtmemeli");
  await open(chip);
  const tasks=page.getByRole("dialog",{name:"Arka plan görevleri"});
  await tasks.getByText("Yerleşimi düzenle",{exact:true}).waitFor();
  await open(tasks.getByRole("button",{name:"Kapat",exact:true}));
 }
 const colors=await page.locator(".gbox:visible").first().evaluate(form=>{
  const read=()=>getComputedStyle(form).backgroundColor;
  const idle=read();form.classList.add("busy");
  const busy=read();form.classList.remove("busy");return {idle,busy};
 });
 assert.equal(colors.idle,colors.busy, "Çalışma durumu istem kutusunun rengini değiştirmemeli");
 await open(page.locator("button.gatt[title=Ekle]"));
 await open(page.getByRole("menuitem",{name:"Görsel veya video üret"}));
 const media=page.getByRole("dialog",{name:"Medya stüdyosu"});
 await open(media.getByRole("button",{name:"Kapat"}));
 await prompt.fill("Taslak isteğim");
 await open(page.getByRole("button",{name:"Beceri seç",exact:true}));
 const picker=page.getByRole("dialog",{name:"Proje becerileri"});
 const pickerBox=await picker.boundingBox();
 assert.ok(pickerBox.width<=620 && pickerBox.x>=8 && pickerBox.x+pickerBox.width<=vw-8);
 assert.equal(await picker.locator('[aria-pressed="true"]').count(),0);
 assert.equal(await page.locator(".prompt-actions .chip").count(),0);
 for(const name of ["Frontend Design","Superpowers","Code Review"]){
  const search=picker.getByRole("textbox",{name:"Beceri ara"});
  await search.fill(name);
  await open(picker.getByRole("button",{name:name+" örnek isteğini kullan"}));
  assert.ok((await prompt.inputValue()).startsWith("Taslak isteğim\n\n"));
  await open(page.getByRole("button",{name:name+" becerisini kaldır"}));
  await prompt.fill("Taslak isteğim");
  await open(page.getByRole("button",{name:"Beceri seç",exact:true}));
 }
 await picker.getByRole("textbox",{name:"Beceri ara"}).fill("KVKK");
 await open(picker.getByRole("button",{name:/KVKK form bileşenleri/}).first());
 await open(picker.getByRole("button",{name:"Yazı alanına dön"}));
 assert.equal(await prompt.inputValue(),"Taslak isteğim");
 await page.getByRole("button",{name:"KVKK form bileşenleri becerisini kaldır"}).waitFor();
 await open(page.locator(".prompt-actions").getByRole("button",{name:"Sohbet",exact:true}));
 const sent=page.waitForRequest(req=>req.url().endsWith("/api/ai/copilot"));
 await fill("On iki sayısının yarısı kaçtır?");
 assert.equal((await sent).postDataJSON().mode,"sohbet");
 await page.getByRole("region",{name:"Stüdyo konuşması"}).getByText("Sohbet sürerken tuval açık.").first().waitFor();
 await open(page.locator(".prompt-actions").getByRole("button",{name:"Geliştir",exact:true}));
 const planned=page.waitForRequest(req=>req.url().endsWith("/api/ai/plan"));
 await fill("Önceki hesabı gösteren bir tablo oluştur.");
 const plan=(await planned).postDataJSON();
 assert.match(plan.settings.instructions,/KVKK/);
 assert.deepEqual(plan.businessSkillIds,[]);
 assert.ok(plan.projectContext.sohbet.some(turn=>turn.metin.includes("On iki")));
 await page.getByRole("button",{name:"Geliştirmeyi başlat"}).waitFor();
 await open(page.getByRole("region",{name:"Yapım planı"}).getByRole("button",{name:"Vazgeç",exact:true}));
 await open(page.getByRole("button",{name:"KVKK form bileşenleri becerisini kaldır"}));
 await fill("/beceri");
 await picker.waitFor();
 assert.equal(await picker.locator('[aria-pressed="true"]').count(),0);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await open(picker.getByRole("button",{name:"Superpowers örnek isteğini kullan"}));
 await open(trigger);
 await open(page.getByRole("menuitemradio",{name:/^Otomatik/}));
 const agentRequest=page.waitForRequest(req=>req.url().endsWith("/api/ai/todos"));
 await fill("Randevuları yöneten bir uygulama oluştur.");
 assert.match((await agentRequest).postDataJSON().settings.instructions,/\[Superpowers\]/);
}
