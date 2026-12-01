// Çalıştırma: node tools/acceptance/v6250.mjs --composer
import assert from "node:assert/strict";
export async function checkComposer(page, open, fill) {
 const prompt=page.locator("textarea.gta");
 await open(page.locator("button.gatt[title=Ekle]"));
 await open(page.getByRole("menuitem",{name:"Görsel veya video üret"}));
 const media=page.getByRole("dialog",{name:"Medya stüdyosu"});
 await open(media.getByRole("button",{name:"Kapat"}));
 await prompt.fill("Taslak isteğim");
 await open(page.getByRole("button",{name:"Beceri seç",exact:true}));
 const picker=page.getByRole("dialog",{name:"Proje becerileri"});
 await picker.getByRole("textbox",{name:"Beceri ara"}).fill("KVKK");
 await open(picker.getByRole("button",{name:/KVKK form bileşenleri/}).first());
 await open(picker.getByRole("button",{name:"Tamam"}));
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
 await open(page.getByRole("button",{name:"KVKK form bileşenleri becerisini kaldır"}));
 await fill("/beceri");
 await picker.waitFor();
 assert.equal(await picker.locator('[aria-pressed="true"]').count(),0);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
}
