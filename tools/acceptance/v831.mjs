// In a fresh local browser context with fixture API and no saved user,
// await (await import("/tools/acceptance/v831.mjs")).checkIntro().
// This exercises navigation only. It neither submits forms nor starts OAuth.
export async function checkIntro() {
  if (!["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) throw Error("Local fixtures only");
  const q = selector => document.querySelector(selector);
  const fit = node => node.scrollWidth <= node.clientWidth + 1;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const check = (ok, name) => { if (!ok) throw Error(name) };
  async function until(read, name) {
    for (let attempt = 0; attempt < 80; attempt++) {
      if (read()) return;
      await wait(50);
    }
    throw Error(name);
  }
  async function click(node) {
    node.focus({preventScroll:true});
    node.click();
    await wait(80);
  }
  await until(() => q(".gm8-entry[open]"), "Guest landing");
  const entry = q(".gm8-entry");
  check(fit(entry), "Landing overflow");
  const tools = [...entry.querySelectorAll(".gm8-picker button")];
  check(tools.length === 6, "Six examples");
  for (const button of tools) {
    await click(button);
    check(button.getAttribute("aria-pressed") === "true", "Selection state");
    check(q(".gm8-file").textContent.includes(button.textContent.trim()), "Example matches selection");
    check(fit(entry) && fit(q(".gm8-example")), "Example overflow");
    if (q(".gm8-paints")) {
      const before = q(".gm8-product").innerHTML;
      await click(q(".gm8-paints button:nth-child(2)"));
      check(before !== q(".gm8-product").innerHTML, "Color example");
    }
  }
  await click(entry.querySelector(".gm8-play"));
  const movie = entry.querySelector(".gm8-tour"), slider = movie.querySelector("input");
  await until(() => movie.open && slider.valueAsNumber > 0, "Playback");
  await click(movie.querySelector("button"));
  const paused = slider.value;
  await wait(200);
  check(slider.value === paused, "Pause");
  for (const t of [4, 8, 12, 16, 20]) {
    slider.value = String(t);
    slider.dispatchEvent(new Event("input", {bubbles:true}));
    await wait(60);
    check(movie.querySelector("time").textContent === "0:"+String(t).padStart(2,"0") && fit(movie), "Seek");
  }
  await click(movie.querySelector("button"));
  await until(() => slider.valueAsNumber > 0 && slider.valueAsNumber < 4, "Replay");
  await click(movie.querySelector('[aria-label="Turu kapat"]'));
  check(entry.open && !movie.open && document.activeElement.matches(".gm8-play"), "Restore tour focus");
  await click(q(".gm8-login"));
  const account = q(".gm-welcome-gate");
  check(account.open && fit(account) && account.contains(document.activeElement), "Login");
  await click(q(".gm-wa-link"));
  check(!account.querySelector("input[type=password]"), "Forgot password");
  await click(q(".gm-wa-link"));
  await click(q(".gm-wa-tabs button:nth-child(2)"));
  check(account.querySelector('input[autocomplete="new-password"]') && fit(account), "Registration");
  await click(q(".gm-wa-close"));
  check(!q(".gm-welcome-gate") && document.activeElement.matches(".gm8-login"), "Restore login focus");
  await click(q(".gm8-start"));
  await until(() => !q(".gm8-entry,.gm-welcome-gate") && q(".gm8-home .home-reference-composer"), "Guest workspace");
  await click(q(".gm8-home .gm8-play"));
  check(q(".gm8-home .gm8-tour").open, "Existing tour");
  q(".gm8-home .gm8-tour").close();
  return {width:innerWidth, height:innerHeight, tools:tools.length};
}
