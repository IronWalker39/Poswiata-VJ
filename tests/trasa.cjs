"use strict";

// Run with Node and playwright-core, using an installed Chrome and a fresh browser context.
const launchBrowser = require("./browser.cjs");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const root = path.join(__dirname, "..");

async function verify(browser) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript(require("./panel-state.cjs"));
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  // Drive the app's normal presentation callback at exact PAL field boundaries.
  await page.addInitScript(() => {
    let ms = 0, pending;
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = cb => {
      if (cb.name !== "render") return request(cb);
      pending = cb;
      return 0;
    };
    window.testTick = () => {
      performance.now = () => ms;
      try { pending(ms); } finally { delete performance.now; }
      ms += 20;
    };
  });
  const select = (id, value) => page.locator("#" + id).selectOption(value);
  const click = id => page.locator("#" + id).click();
  async function start() {
    const url = pathToFileURL(path.join(root, "index.html"));
    if (process.argv.includes("--rgba8")) url.searchParams.set("history", "rgba8");
    await page.goto(url.href);
    assert.ok(await page.locator("#program-monitor").isVisible());
    if (url.search) assert.equal(await page.evaluate(() => videoEngine.historyFormat), "RGBA8");
    await page.evaluate(() => window.testTick()); // establish t=0
    await select("program-route", "serial");
    await click("glitch-tab");
  }
  async function upload(file) {
    await page.locator("#patch-feedback").evaluate(el => { el.textContent = ""; });
    await page.locator("#load-patch").setInputFiles(file);
    await page.waitForFunction(() => document.getElementById("patch-feedback").textContent.length > 0);
    assert.match(await page.locator("#patch-feedback").innerText(), /Wczytano/);
  }
  function jsonFile(object) {
    return { name: "test-copy.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(object)) };
  }
  let savedModule;
  async function exported() {
    const [download] = await Promise.all([page.waitForEvent("download"), click("save-patch")]);
    const record = JSON.parse(await readFile(await download.path(), "utf8"));
    savedModule=record;
    assert.equal(record.kind,"module");
    assert.equal(record.payload.panel,"glitcher");
    assert.deepEqual(record.payload,await page.evaluate(()=>scene.panelSnapshot("glitcher")));
    return page.evaluate(()=>liveState());
  }
  async function field(checkPopup = false) {
    return page.evaluate(async popup => {
      window.testTick();
      const screen = document.getElementById("gpu");
      const image = document.createElement("canvas");
      image.width = screen.width;
      image.height = screen.height;
      const ctx = image.getContext("2d");
      ctx.drawImage(screen, 0, 0);
      const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
      if (popup) {
        ctx.drawImage(detachedOutput.canvas,0,0);
        const other = ctx.getImageData(0, 0, image.width, image.height).data;
        if (!pixels.every((v, i) => v === other[i])) throw Error("Inny obraz w oknie Program");
      }
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", pixels));
      return Array.from(digest, b => b.toString(16).padStart(2, "0")).join("");
    }, checkPopup);
  }
  await start();
  await select("preset","comet");
  const original=await exported(), fixture=jsonFile(savedModule);
  const reference = [];
  async function tape() {
    await click("mixer-tab");
    await select("mixer-preset", "loop-tape");
  }
  await tape();
  for (let n = 0; n < 9; n++) reference.push(await field());
  console.log("SHA-256 dziewiątego pola Kometa:", reference[8]);
  assert.ok(new Set(reference).size > 1);
  await start();
  await upload(fixture);
  assert.deepEqual(await exported(),original);
  await tape();
  const popupPromise = page.waitForEvent("popup");
  await click("popout");
  const popup = await popupPromise;
  await popup.setViewportSize({width:960,height:540});
  for (let n = 0; n < reference.length; n++) {
    await click(["inputs-tab", "glitch-tab", "mixer-tab"][n % 3]);
    assert.equal(await field(true), reference[n], "Ruch, pole " + (n + 1));
  }
  await click("glitch-tab");
  const bypass = page.locator("#lanes .lane").nth(2).getByRole("button", { name: "Bypass", exact: true }).first();
  await bypass.click();
  const bypassFrame = await field(true);
  await popup.close();
  await start();
  await upload(fixture);
  await tape();
  for (let n = 0; n < 9; n++) await field();
  assert.notEqual(await field(), bypassFrame, "Obejście Programu w Komecie");
  console.log("Glitcher v3, 9/9 pól zgodnych, także w osobnym Program. Bypass zmienił pole 10.");
  await start();
  await page.locator("#signal-panel summary").click();
  await select("signal-profile", "digital");
  // Silence M1 and M2 in the Modulators panel (formerly LFO 1 and LFO 2).
  const modulators = page.locator("#modulation-panel");
  if (!await modulators.evaluate(p => p.open)) await modulators.locator("summary").click();
  for (const slot of [0, 1]) {
    await modulators.locator(".mod-slot").nth(slot).locator("b").click();
    await modulators.locator(".mod-block:not([hidden]) input[aria-label='Poziom %']").fill("0");
  }
  const programLane = page.locator("#lanes .lane").nth(2);
  await programLane.locator(".add-effect select").selectOption("color");
  await programLane.getByRole("button", { name: "Dodaj", exact: true }).click();
  await programLane.getByRole("spinbutton", { name: "Jasność · wartość", exact: true }).fill("0.4");
  const lit = await field();
  for (const id of ["inputs-tab", "mixer-tab", "glitch-tab"]) {
    await click(id);
    assert.equal(await field(), lit, "Stabilny obraz po zmianie karty");
  }
  await bypass.click();
  const clean = await field();
  assert.notEqual(clean, lit);
  await bypass.click();
  await select("program-route", "mixer");
  assert.equal(await field(), clean);
  await select("program-route", "glitch");
  const glitch = await field();
  await bypass.click();
  assert.notEqual(await field(), glitch);
  await bypass.click();
  assert.equal(await field(), glitch);
  await select("program-route", "serial");
  assert.equal(await field(), lit);
  await programLane.locator(".add-effect select").selectOption("feedback");
  await programLane.getByRole("button", { name: "Dodaj", exact: true }).click();
  await programLane.getByRole("button", { name: "Dodaj", exact: true }).click();
  const speeds = programLane.getByRole("spinbutton", { name: "Prędkość pętli · wartość", exact: true });
  assert.equal(await speeds.first().inputValue(), "0.25");
  await speeds.last().fill("1.7");
  await programLane.getByLabel("Dzielnik zapisu", { exact: true }).last().selectOption("8");
  await click("mixer-tab");
  const rates = page.locator("#analog-sections .motion-rate");
  assert.equal(await rates.nth(1).textContent(), "30 → 7.5 °/s");
  await select("signal-profile", "ntsc");
  assert.equal(await rates.nth(1).textContent(), "35.964 → 8.991 °/s");
  await select("signal-profile", "digital");
  await page.getByLabel("Dzielnik zapisu", { exact: true }).filter({visible:true}).selectOption("4");
  assert.equal(await rates.nth(1).textContent(), "30 → 1.875 °/s");
  await click("glitch-tab");
  const individual = await exported();
  assert.deepEqual(individual.analogTempo, {speed:.25, divider:4});
  assert.deepEqual(individual.racks[2].slice(-2).map(fx => fx.params.slice(12).map(p=>p.base)), [[.25,1],[1.7,8]]);
  await upload(jsonFile(savedModule));
  assert.deepEqual(await exported(), individual);
  async function brokenPair(mixer){
    await start();
    await page.evaluate(()=>scene.apply(sceneCatalog[1].payload));
    await click("mixer-tab");
    if(mixer){
      await select("mixer-preset","mix-clean");
      await page.locator("#mixer-import").setInputFiles(mixer);
      await page.getByText("Wczytano preset miksera.",{exact:true}).waitFor();
    }
    const [download]=await Promise.all([page.waitForEvent("download"),click("mixer-export")]);
    const state=JSON.parse(await readFile(await download.path(),"utf8"));
    const fields=[];
    for(let i=0;i<9;i++) fields.push(await field());
    return {state,fields};
  }
  const broken=await brokenPair();
  assert.equal(broken.state.payload.modules.petla.params.gain,1.17);
  assert.ok(new Set(broken.fields).size>1);
  assert.deepEqual(await brokenPair(jsonFile(broken.state)),broken);
  await select("mixer-preset","loop-phosphor");
  const warm=await field();
  await brokenPair(jsonFile(broken.state));
  await select("mixer-preset","loop-phosphor");
  await click("analog-clear");
  assert.notEqual(await field(),warm,"Przywołanie receptury zachowuje obraz w pętli");
  await select("mixer-preset","loop-tape");
  await page.evaluate(()=>scene.set("petla","speed",.46));
  await page.locator("#analog-sections select[aria-label='Dzielnik zapisu']").selectOption("4");
  const beforeLoop = await page.evaluate(()=>analogDesk.savePreset());
  const beforePatch = await page.evaluate(()=>[document.querySelector("#mask").value,document.querySelector("#crossfade").value]);
  await select("mixer-preset","loop-phosphor");
  const afterLoop = await page.evaluate(()=>analogDesk.savePreset());
  assert.deepEqual({...afterLoop,loop:beforeLoop.loop,erase:beforeLoop.erase,eraseSource:beforeLoop.eraseSource},beforeLoop);
  assert.notDeepEqual(afterLoop.loop,beforeLoop.loop);
  assert.deepEqual([afterLoop.speed,afterLoop.divider],[.46,4]);
  assert.deepEqual(await page.evaluate(()=>[document.querySelector("#mask").value,document.querySelector("#crossfade").value]),beforePatch);
  await click("glitch-tab");
  await select("program-route","serial");
  for (const [id,speed] of [["echo",.25],["comet",.35],["phosphor",.5],["v4",.45],["loopProc",.25],["afterglow",.4],["drift",.5],["spectrum",.3]]) {
    await select("preset",id);
    const p = await exported();
    const fx = p.racks.flat().find(f=>f.type==="feedback");
    assert.deepEqual(fx.params.slice(12).map(v=>v.base),[speed,1]);
    assert.deepEqual(p.analogTempo,{speed:.46,divider:4});
    const angle = fx.params[3].base;
    const hz = p.outputSignal.profile === "ntsc" ? 30000/1001 : 25;
    const formatted = v=>Number(v.toFixed(4));
    assert.equal(await page.locator("#lanes .motion-rate").nth(1).textContent(),
      formatted(angle*hz)+" → "+formatted(angle*hz*speed)+" °/s");
    const startField = await field();
    for(let i=0;i<5;i++) await field();
    assert.notEqual(await field(),startField,id+" na ruchomej planszy");
  }
  console.log("Broken RAM Ball → moduł miksera v3: zgodny stan i 9/9 pól.");
  await start();
  await click("inputs-tab");
  await page.locator('.source[data-channel="b"] .source-type').selectOption({label:"Powrót Program"});
  await click("glitch-tab");
  await programLane.locator(".add-effect select").selectOption("color");
  await programLane.getByRole("button",{name:"Dodaj",exact:true}).click();
  await programLane.getByRole("spinbutton",{name:"Jasność · wartość",exact:true}).fill("0.12");
  await field();
  const previousFinal=await field();
  await programLane.getByRole("button",{name:"Bypass",exact:true}).click();
  await select("program-route","glitch");
  await page.locator("#signal-panel summary").click();
  await select("signal-profile","digital");
  await page.locator("#crossfade").evaluate(el=>{el.value=100;el.dispatchEvent(new Event("input"));});
  assert.equal(await field(),previousFinal,"Wejście B zwraca poprzedni końcowy Program z profilem PAL");
  assert.deepEqual(errors, []);
  console.log("Obraz statyczny: identyczny na 3 kartach. Oba tory samodzielne i obejście Program poprawne.");
}

(async () => {
  const browser = await launchBrowser();
  try { await verify(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
