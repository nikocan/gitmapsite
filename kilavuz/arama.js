const input = document.getElementById("konu-ara");
const status = document.getElementById("sonuc");
const groups = [...document.querySelectorAll("#konular ul")];
const normalize = value => value.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ı", "i");
const entries = groups.flatMap(group => [...group.children].map(item => {
  const article = document.getElementById(item.querySelector("a").hash.slice(1));
  return { item, text: normalize(article.textContent) };
}));

function filterTopics() {
  const words = normalize(input.value).trim().split(/\s+/).filter(Boolean);
  let count = 0;
  for (const entry of entries) {
    entry.item.hidden = !words.every(word => entry.text.includes(word));
    if (!entry.item.hidden) count++;
  }
  for (const group of groups) {
    group.hidden = !group.querySelector("li:not([hidden])");
    group.previousElementSibling.hidden = group.hidden;
  }
  status.textContent = words.length ? (count ? count + " konu bulundu." : "Konu bulunamadı. Başka bir kelime dene.") : "";
}

document.getElementById("arama").hidden = false;
input.addEventListener("input", filterTopics);
