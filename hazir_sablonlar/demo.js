"use strict";

const currency = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const pageStatus = document.querySelector("[data-page-status]");

for (const frame of document.querySelectorAll("[data-preview]")) {
  fetch(frame.dataset.preview)
    .then(response => {
      if (!response.ok) throw new Error("Önizleme yüklenemedi.");
      return response.text();
    })
    .then(source => {
      const preview = new DOMParser().parseFromString(source, "text/html");
      for (const script of preview.scripts) script.remove();
      preview.querySelector(".demo-footer")?.remove();
      frame.srcdoc = "<!doctype html>" + preview.documentElement.outerHTML;
    })
    .catch(() => { frame.parentElement.textContent = "Önizlemeyi görmek için demoyu açın."; });
}

for (const button of document.querySelectorAll("[data-open]")) {
  button.addEventListener("click", () => {
    const target = document.getElementById(button.dataset.open);
    if (target instanceof HTMLDialogElement) {
      target.showModal();
    } else if (target instanceof HTMLDetailsElement) {
      target.open = true;
      target.querySelector("summary").focus();
      target.scrollIntoView({ block: "nearest" });
    }
  });
}

const cartList = document.querySelector("[data-cart-items]");
if (cartList) {
  const cart = new Map();
  const renderCart = () => {
    let quantity = 0;
    let total = 0;
    cartList.replaceChildren();
    for (const [name, item] of cart) {
      const line = document.createElement("li");
      line.textContent = `${item.quantity} × ${name}`;
      cartList.append(line);
      quantity += item.quantity;
      total += item.quantity * item.price;
    }
    document.querySelector("[data-cart-count]").textContent = quantity;
    document.querySelector("[data-cart-total]").textContent = total ? currency.format(total) : "Sepet boş.";
    document.querySelector("[data-cart-clear]").disabled = !quantity;
  };
  for (const button of document.querySelectorAll("[data-add]")) {
    button.addEventListener("click", () => {
      const name = button.dataset.add;
      const item = cart.get(name) || { quantity: 0, price: Number(button.dataset.price) };
      item.quantity += 1;
      cart.set(name, item);
      renderCart();
      pageStatus.textContent = `${name} eklendi.`;
    });
  }
  document.querySelector("[data-cart-clear]").addEventListener("click", () => {
    cart.clear();
    renderCart();
  });
  renderCart();
}

const appointment = document.getElementById("randevu-form");
appointment?.addEventListener("submit", event => {
  event.preventDefault();
  const time = new FormData(appointment).get("saat");
  appointment.querySelector("[role=status]").textContent = `Örnek randevu saati: ${time}.`;
});

const topUp = document.getElementById("bakiye-form");
topUp?.addEventListener("submit", event => {
  event.preventDefault();
  const amount = Number(new FormData(topUp).get("tutar"));
  const balance = document.getElementById("bakiye");
  balance.dataset.amount = Number(balance.dataset.amount) + amount;
  balance.textContent = currency.format(Number(balance.dataset.amount));
  topUp.querySelector("[role=status]").textContent = "Örnek bakiye güncellendi.";
});

const listingFilter = document.getElementById("ilan-filtre");
listingFilter?.addEventListener("submit", event => {
  event.preventDefault();
  const fields = new FormData(listingFilter);
  const location = fields.get("konum").trim().toLocaleLowerCase("tr");
  const deal = fields.get("islem");
  const property = fields.get("tip");
  let visible = 0;
  for (const item of document.querySelectorAll("[data-location]")) {
    const data = item.dataset;
    item.hidden = !data.location.toLocaleLowerCase("tr").includes(location) ||
      Boolean(deal && data.deal !== deal) || Boolean(property && data.property !== property);
    visible += Number(!item.hidden);
  }
  document.getElementById("ilan-durum").textContent = visible ? `${visible} ilan bulundu.` : "Eşleşen ilan bulunamadı.";
});

const listingForm = document.getElementById("ilan-form");
listingForm?.addEventListener("submit", event => {
  event.preventDefault();
  const title = new FormData(listingForm).get("baslik").trim();
  if (title) listingForm.querySelector("[role=status]").textContent = `Örnek taslak: ${title}`;
});
