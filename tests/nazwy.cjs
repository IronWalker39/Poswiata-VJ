"use strict";
const assert=require("node:assert/strict");
const {readFile}=require("node:fs/promises");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const launch=require("./browser.cjs");
(async()=>{
  const browser=await launch();
  try {
    const page=await browser.newPage();
    await page.goto(pathToFileURL(path.resolve(__dirname,"../index.html")).href);
    const ui=id=>page.locator("#"+id);
    const files=[];
    const exportRecord=async (target,button)=>{
      const [download]=await Promise.all([target.waitForEvent("download"),target.locator("#"+button).click()]);
      return readFile(await download.path());
    };
    const [popup]=await Promise.all([page.waitForEvent("popup"),ui("popout").click()]);
    for (const [tab,picker,input,save,rename,copy,group] of [
      ["mixer-tab","mixer-preset","mixer-name","mixer-save","mixer-rename","mixer-copy","mixer-saved"],
      ["glitch-tab","preset","glitch-name","save-local-preset","glitch-rename","glitch-copy","saved-presets"]
    ]) {
      await ui(tab).click();
      await ui(input).fill("Poświata · Łódź ");
      const start=await page.evaluate(()=>{
        window.seenFields=0;
        const original=renderField;
        renderField=field=>{window.seenFields++;original(field);};
        return detachedOutput.canvas.toDataURL();
      });
      await ui(input).pressSequentially("fosfor",{delay:45});
      assert.ok(await page.evaluate(()=>seenFields)>0);
      assert.notEqual(await page.evaluate(()=>detachedOutput.canvas.toDataURL()),start);
      assert.equal(await popup.evaluate(()=>!!document.fullscreenElement),false);
      await ui(save).click();
      await ui(group).locator("option").first().waitFor({state:"attached"});
      const mix=tab==="mixer-tab";
      const notice=mix ? "analog-feedback" : "patch-feedback";
      assert.equal(await ui(notice).textContent(),"Zapisano „Poświata · Łódź fosfor” lokalnie.");
      const id=await ui(picker).inputValue();
      await ui(input).fill("Żółć");
      await ui(rename).click();
      await page.waitForFunction(id=>document.getElementById(id).selectedOptions[0].text==="Żółć",picker);
      assert.equal(await ui(picker).inputValue(),id);
      await ui(copy).click();
      await page.waitForFunction(id=>document.getElementById(id).children.length===2,group);
      assert.notEqual(await ui(picker).inputValue(),id);
      assert.deepEqual(await ui(group).locator("option").allTextContents(),["Żółć","Żółć"]);
      const button=mix ? "mixer-export" : "save-patch";
      const buffer=await exportRecord(page,button);
      assert.equal(JSON.parse(buffer).id,await ui(picker).inputValue());
      files.push({tab,picker,input,button,notice,buffer,upload:mix ? "mixer-import" : "load-patch"});
    }
    await page.reload();
    await page.waitForFunction(()=>document.querySelectorAll("#saved-presets option,#mixer-saved option").length===4);
    for (const {tab,picker,input,buffer} of files) {
      await ui(tab).click();
      await ui(picker).selectOption(JSON.parse(buffer).id);
      assert.equal(await ui(input).inputValue(),"Żółć");
    }
    const portable=await browser.newPage();
    await portable.goto(page.url());
    for (const {tab,input,button,notice,buffer,upload} of files) {
      await portable.locator("#"+tab).click();
      await portable.locator("#"+upload).setInputFiles({name:"preset.json",mimeType:"application/json",buffer});
      await portable.locator("#"+notice).filter({hasText:"Wczytano"}).waitFor();
      assert.equal(await portable.locator("#"+input).inputValue(),"Żółć");
      assert.deepEqual(JSON.parse(await exportRecord(portable,button)),JSON.parse(buffer));
    }
    await portable.close();
    console.log("Nazwy, ID, kopie obu rodzajów, kolejne pola Programu podczas edycji: OK");
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
