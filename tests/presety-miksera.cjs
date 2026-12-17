"use strict";
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const launch = require("./browser.cjs");

(async () => {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.addInitScript(require("./panel-state.cjs"));
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    const click = id => page.locator("#"+id).click();
    const picker = page.locator("#mixer-preset");
    const count = () => page.locator("#mixer-saved option").count();
    const waitForSaved = n => page.waitForFunction(expected =>
      document.querySelectorAll("#mixer-saved option").length === expected, n);
    async function snapshot() {
      const [download] = await Promise.all([page.waitForEvent("download"), click("mixer-export")]);
      const record=JSON.parse(await readFile(await download.path(),"utf8"));
      assert.equal(record.kind,"module");
      assert.equal(record.payload.panel,"mixer");
      assert.equal(record.payload.version,4);
      assert.deepEqual(record.payload,await page.evaluate(()=>scene.panelSnapshot("mixer")));
      return page.evaluate(()=>liveState("mixer"));
    }
    await page.goto(pathToFileURL(path.join(__dirname,"../index.html")).href);
    await click("mixer-tab");
    // Losuj can round a tiny negative motion to -0. JSON writes it as 0, so the scene must hold 0.
    assert.ok(await page.evaluate(()=>{
      const params={shiftX:-0,shiftY:-0,rotation:-0,hueStep:-0};
      scene.apply({format:"poswiata-scene",version:3,scope:"partial",panel:"mixer",
        modules:{petla:{type:scene.modules.petla.type,version:1,params}}},{remember:false});
      return Object.keys(params).every(key=>Object.is(scene.params("petla")[key],0));
    }));
    for (const option of await page.locator("#mixer-factory option").all()) {
      await picker.selectOption(await option.getAttribute("value"));
    }
    const before = await snapshot();
    await click("mixer-random");
    const first = await snapshot();
    await click("mixer-random");
    const second = await snapshot();
    const payload=await page.evaluate(()=>scene.panelSnapshot("mixer"));
    assert.notDeepEqual(first.analog, before.analog);
    for (const group of ["a","b","loop","erase"]) assert.notDeepEqual(first.analog[group],second.analog[group]);
    assert.deepEqual(first.maskSettings,second.maskSettings);
    assert.deepEqual([second.mask,second.crossfade,second.analog.speed,second.analog.divider],
      [before.mask,before.crossfade,before.analog.speed,before.analog.divider]);
    assert.equal(await count(),0);
    await click("mixer-undo");
    assert.deepEqual(await snapshot(),first);
    assert.ok(await page.locator("#mixer-undo").isDisabled());
    await click("mixer-save");
    await page.locator("#mixer-saved option").first().waitFor({state:"attached"});
    assert.equal(await count(),1);
    await page.reload();
    await click("mixer-tab");
    await picker.selectOption(await page.locator("#mixer-saved option").first().getAttribute("value"));
    assert.deepEqual(await snapshot(),first);
    await picker.selectOption("mix-clean");
    const upload = page.locator("#mixer-import");
    await upload.setInputFiles({name:"copy.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(payload))});
    await page.getByText("Wczytano preset miksera.",{exact:true}).waitFor();
    assert.deepEqual(await snapshot(),second);
    await upload.setInputFiles(path.join(__dirname,"../user-presets/static razor.json"));
    await page.getByText("Wybierz plik wyeksportowany z karty Mikser.").waitFor();
    assert.deepEqual(await snapshot(),second);
    assert.equal(await count(),1);
    assert.equal(await page.locator("#program-route").inputValue(),"mixer");
    const readControls=()=>page.evaluate(()=>liveState("mixer"));
    const gestures = ["mixer-random","mixer-mutate"];
    const protectedValues = p => ({mask:[p.mask,p.maskSettings],tempo:[p.analog.speed,p.analog.divider],fader:p.crossfade});
    const locks = ["fader","mask","tempo"];
    await page.locator("#mixer-seed").fill("314159");
    for (const gesture of gestures) {
      for (const protectedKey of locks) {
        await picker.selectOption("mix-strobe");
        for (const name of locks) await page.locator("#lock-"+name).setChecked(name===protectedKey);
        const initial = await readControls();
        await click(gesture);
        const variation = await readControls();
        for (const name of locks) {
          const a=protectedValues(initial)[name], b=protectedValues(variation)[name];
          if (name === protectedKey) assert.deepEqual(a,b);
          else assert.notDeepEqual(a,b);
        }
        await click("mixer-undo");
        assert.deepEqual(await readControls(),initial);
        await click(gesture);
        assert.deepEqual(await readControls(),variation);
        if (protectedKey === "fader") {
          await page.locator("#crossfade").evaluate(el=>{el.value=23;el.dispatchEvent(new Event("input"));});
          await click("mixer-undo");
          assert.deepEqual(await readControls(),{...initial,crossfade:23});
        }
      }
      assert.equal(await count(),1);
    }
    // Check mutation distance in actual knob travel, including cubic motion.
    const maxJump = await page.evaluate(()=>{
      const defs={a:analogInputFields,b:analogInputFields,loop:analogLoopFields,erase:eraseFields};
      const current={analog:analogDesk.savePreset(),mask:"none",maskSettings:{invert:false},crossfade:50};
      let max=0;
      for(let seed=1;seed<=32;seed++) {
        const next=varyMixer(current,defs,[],{tempo:true,mask:true,fader:true},seed,true);
        for(const [group,fields] of Object.entries(defs)) fields.forEach(([,lo,hi],i)=>{
          const center=i===2 ? 1 : 0;
          const travel=v=>group==="loop" && i>=2 && i<=6 ?
            Math.cbrt((v-center)/(v<center ? center-lo : hi-center))/2 : (v-lo)/(hi-lo);
          max=Math.max(max,Math.abs(travel(current.analog[group][i])-travel(next.analog[group][i])));
        });
      }
      return max;
    });
    assert.ok(maxJump<=.16,"Maksymalny ruch suwaka przy mutacji: "+maxJump);
    // Round-trip every return point through a local record.
    const taps=new Map();
    for (const value of ["mixer","program","output"]) {
      await page.locator("#return-tap").selectOption(value);
      await click("mixer-copy");
      await page.waitForFunction(n=>document.querySelector("#mixer-saved").children.length===n,2+taps.size);
      taps.set(value,await picker.inputValue());
    }
    for (const [value,id] of taps) {
      await picker.selectOption(id);
      assert.equal(await page.locator("#return-tap").inputValue(),value);
      assert.equal((await readControls()).analog.returnTap,value);
    }
    const key="poswiata-library-v1";
    const records=await page.evaluate(()=>presetLibrary.read());
    records.push({...records[0],id:"unknown",schemaVersion:9,notes:"pole przyszłe"},null);
    await page.evaluate(([key,rows])=>localStorage.setItem(key,JSON.stringify(rows)),[key,records]);
    await click("mixer-copy");
    await waitForSaved(5);
    const stored=()=>page.evaluate(k=>localStorage.getItem(k),key);
    const saved=JSON.parse(await stored());
    assert.deepEqual(saved.slice(0,-1),records);
    for(let i=0;i<2;i++){
      await page.reload();
      await click("mixer-tab");
      await waitForSaved(5);
      assert.deepEqual(JSON.parse(await stored()),saved);
    }
    await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw Error("QuotaExceededError");};});
    await click("mixer-save");
    await page.locator("#analog-feedback").filter({hasText:"Nie zapisano presetu"}).waitFor();
    assert.deepEqual(JSON.parse(await stored()),saved);
    await page.reload();
    await click("mixer-tab");
    await waitForSaved(5);
    await page.evaluate(k=>localStorage.setItem(k,"{"),key);
    await click("mixer-save");
    await page.locator("#analog-feedback").filter({hasText:"Nie zapisano presetu"}).waitFor();
    assert.equal(await stored(),"{");
    await snapshot();
    console.log("Biblioteka mieszana, dwukrotne otwarcie, kwota i uszkodzony JSON: OK");
    const tap=page.locator("#return-tap");
    const programOption=tap.locator('option[value="program"]');
    assert.equal(await tap.locator("option[title]").count(),3);
    assert.ok(await tap.evaluate(el=>el.parentElement.scrollWidth<=el.parentElement.clientWidth));
    assert.match(await programOption.textContent(),/jak wyjście miksera/);
    await tap.selectOption("program");
    for (const route of ["serial","mixer"]) {
      await page.locator("#program-route").selectOption(route);
      assert.equal((await programOption.textContent()).includes("jak wyjście miksera"),route==="mixer");
      assert.equal(await tap.inputValue(),"program");
    }
    await picker.selectOption("mix-clean");
    assert.equal(await tap.inputValue(),"mixer");
    for (const value of ["mixer","program","output"]) {
      await tap.selectOption(value);
      assert.equal((await readControls()).analog.returnTap,value);
    }
    await picker.selectOption("loop-tape");
    for(const action of ["mixer-random","mixer-mutate","mixer-undo"]) {
      await click(action);
      assert.equal(await tap.inputValue(),"output");
    }
    await page.evaluate(()=>scene.apply(glitchCatalog[1].payload));
    assert.equal(await tap.inputValue(),"output");
    assert.deepEqual(errors,[]);
    console.log("8 fabrycznych miksów, losowanie bez zapisu, cofnięcie, ręczny zapis, odczyt po przeładowaniu i JSON: OK");
  } finally { await browser.close(); }
})().catch(err=>{console.error(err); process.exitCode=1;});
