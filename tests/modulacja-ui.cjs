"use strict";
// Phase 6 part C (faza6-wytyczne C): the Modulators panel, dragging sources
// onto parameters, sliders with pills, and the removal of the former views.
// With --shots the dragging and the expanded panel are saved for both screens.
const launch=require("./browser.cjs"),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path"),fs=require("node:fs");
const url=pathToFileURL(path.resolve(__dirname,"../index.html")).href;
const shots=process.argv.includes("--shots");

async function centre(locator){
  await locator.scrollIntoViewIfNeeded();
  const box=await locator.boundingBox();
  return [box.x+box.width/2,box.y+box.height/2];
}
// Press on a source, travel to a target in steps, as a hand would. The
// sticky output column scrolls on its own, so both ends are brought into view.
async function dragTo(page,source,target,{drop=true,shot}={}){
  await target.scrollIntoViewIfNeeded();
  await source.scrollIntoViewIfNeeded();
  const inView=box=>box && box.y>=0 && box.y+box.height<=page.viewportSize().height;
  if(!inView(await target.boundingBox())) await target.scrollIntoViewIfNeeded();
  const s=await source.boundingBox(),t=await target.boundingBox();
  assert.ok(inView(s) && inView(t),"źródło i cel w oknie");
  const [sx,sy,x,y]=[s.x+s.width/2,s.y+s.height/2,t.x+t.width/2,t.y+t.height/2];
  await page.mouse.move(sx,sy);
  await page.mouse.down();
  for(let i=1;i<=8;i++) await page.mouse.move(sx+(x-sx)*i/8,sy+(y-sy)*i/8);
  const during=await page.evaluate(()=>({
    tip:document.querySelector(".mod-tip").hidden?null:document.querySelector(".mod-tip").textContent,
    refused:document.querySelector(".mod-tip").classList.contains("refused"),
    hover:document.querySelectorAll(".mod-hover").length,
    dragging:document.body.classList.contains("mod-dragging"),
    dimmed:getComputedStyle([...document.querySelectorAll("#analog-sections label")].find(l=>l.textContent.startsWith("Prędkość pętli"))).opacity
  }));
  if(shot) await shot();
  if(drop) await page.mouse.up();
  return during;
}

async function check(browser,width,height,deviceScaleFactor){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor});
  const page=await context.newPage(),errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  page.on("console",msg=>{if(msg.type()==="error") errors.push(msg.text());});
  const laptop=height<900;
  await page.goto(url);
  await page.click("#mixer-tab");
  const panel=page.locator("#modulation-panel");

  // Former views are gone; shape motion names the slots M1–M4.
  const old=await page.evaluate(()=>({
    lfo:!!document.getElementById("modulation") || !!document.querySelector(".lfo-panel"),
    lists:[...document.querySelectorAll("summary")].some(s=>s.textContent==="Modulacja parametrów"),
    cv:[...document.querySelectorAll("#analog-sections legend")].some(l=>l.textContent==="MODULACJA POWROTU"),
    motion:Object.values(shapeMotionSources)
  }));
  assert.deepEqual([old.lfo,old.lists,old.cv],[false,false,false]);
  assert.ok(["M1","M2","M3","M4"].every(m=>old.motion.includes(m)) && !old.motion.some(m=>/LFO/.test(m)),old.motion.join());

  // Laptop: collapsed at start and the output stays in the window; monitor: open.
  assert.equal(await panel.evaluate(p=>p.open),!laptop);
  if(laptop){
    const bottom=await page.locator("#modulation-panel > summary").evaluate(s=>s.getBoundingClientRect().bottom);
    assert.ok(bottom<=height,"zwinięty panel w oknie: "+bottom);
    assert.equal(await page.evaluate(()=>document.querySelectorAll("#modulation-minis [data-mod-source]").length),4);
    await page.locator("#modulation-panel > summary").click();
  }
  assert.ok(await panel.evaluate(p=>p.open));

  // Slot list and editors.
  const slotType=i=>page.locator(".mod-slot select").nth(i);
  await slotType(2).selectOption("sh");
  await page.locator(".mod-slot").nth(2).click({position:{x:180,y:8}});
  assert.equal(await page.locator(".mod-editor h3").textContent(),"M3 · SAMPLE & HOLD");
  await page.locator(".mod-block:not([hidden]) .mod-choices button",{hasText:"Bas"}).click();
  await page.locator(".mod-block:not([hidden]) input[aria-label='Poziom %']").fill("100");
  await page.locator(".mod-block:not([hidden]) input[aria-label='Poziom %']").dispatchEvent("input");
  let slot=await page.evaluate(()=>structuredClone(scene.modulators.slots[2]));
  assert.deepEqual([slot.type,slot.sample,slot.level],["sh","bass",1]);
  assert.ok(await page.locator(".mod-block:not([hidden]) .mod-choices button",{hasText:"M3"}).isHidden(),"S&H nie próbkuje samego siebie");

  // Drawn curve: click adds a point, dragging moves it, double click removes it.
  await slotType(1).selectOption("drawn");
  await page.locator(".mod-slot").nth(1).click({position:{x:180,y:8}});
  assert.equal(await page.locator(".mod-editor h3").textContent(),"M2 · PRZEBIEG RYSOWANY");
  await page.locator(".mod-block:not([hidden]) .mod-choices button",{hasText:"Wolna"}).click();
  const scope=page.locator(".mod-scope");
  await scope.scrollIntoViewIfNeeded();
  const box=await scope.boundingBox();
  const points=()=>page.evaluate(()=>scene.modulators.slots[1].points.length);
  const before=await points();
  await page.mouse.click(box.x+box.width*.62,box.y+box.height*.2);
  assert.equal(await points(),before+1);
  await page.mouse.move(box.x+box.width*.62,box.y+box.height*.2);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.66,box.y+box.height*.8,{steps:5});
  await page.mouse.up();
  const moved=await page.evaluate(()=>scene.modulators.slots[1].points.find(p=>Math.abs(p[0]-.66)<.02));
  assert.ok(moved && moved[1]<-.4,JSON.stringify(moved));
  await page.mouse.dblclick(box.x+box.width*.66,box.y+box.height*.8);
  assert.equal(await points(),before);

  // Drag M3 onto proc amp A · Nasycenie: outline, hint, dimmed controls, then the entry.
  const row=page.locator("#analog-sections label").filter({hasText:/^Nasycenie/}).first();
  const handle=n=>page.locator(".mod-slot .mod-handle").nth(n);
  const during=await dragTo(page,handle(2),row.locator("input"),{shot:shots?()=>save(page,width,"drag"):undefined});
  assert.deepEqual([during.tip,during.refused,during.hover,during.dragging],["Upuść: M3 → Proc amp A · Nasycenie",false,1,true]);
  assert.equal(Number(during.dimmed),.35);
  const entries=()=>page.evaluate(()=>structuredClone(scene.modules.kanalA.modulation.saturation??[]));
  assert.deepEqual(await entries(),[{source:"m3",depth:.25}]);
  assert.equal(await page.locator("#modulation-status").textContent(),"Przypisano: M3 → Proc amp A · Nasycenie.");
  const pills=page.locator(".mod-pills:not([hidden])").filter({has:page.locator(".mod-pill-name",{hasText:"M3 · S&H"})});
  assert.equal(await pills.count(),1);

  // A macro is the second source; a third is refused, Esc cancels a drag.
  const macro=page.locator(".mod-macro").first();
  await dragTo(page,macro.locator(".mod-macro-name"),row.locator("input"));
  assert.deepEqual((await entries()).map(e=>e.source),["m3","macro1"]);
  const third=await dragTo(page,handle(0),row.locator("input"));
  assert.deepEqual([third.tip,third.refused],["Parametr ma już dwa źródła",true]);
  assert.equal((await entries()).length,2);
  assert.match(await page.locator("#modulation-status").textContent(),/dwa źródła/);
  await dragTo(page,handle(0),page.locator("#crossfade"),{drop:false});
  await page.keyboard.press("Escape");
  await page.mouse.up();
  assert.equal(await page.evaluate(()=>(scene.modules.mikser.modulation.crossfade??[]).length),0);
  assert.equal(await page.locator("#modulation-status").textContent(),"Przerwano przeciąganie.");
  assert.equal(await page.evaluate(()=>document.body.classList.contains("mod-dragging")),false);

  // Pill depth: one drag is one undo step, double click zeroes, × removes.
  const bar=pills.locator(".mod-pill-depth").first();
  const [bx,by]=await centre(bar);
  const barBox=await bar.boundingBox();
  await page.mouse.move(bx,by);
  await page.mouse.down();
  await page.mouse.move(barBox.x+barBox.width*.8,by,{steps:4});
  await page.mouse.move(barBox.x+barBox.width*.9,by,{steps:4});
  await page.mouse.up();
  assert.ok(Math.abs((await entries())[0].depth-.8)<.03,JSON.stringify(await entries()));
  await page.evaluate(()=>scene.undo());
  assert.equal((await entries())[0].depth,.25);
  await bar.dblclick();
  assert.equal((await entries())[0].depth,0);
  await bar.focus();
  await page.keyboard.press("Shift+ArrowRight");
  assert.equal((await entries())[0].depth,.1);
  await pills.locator("button",{hasText:"×"}).first().click();
  assert.deepEqual((await entries()).map(e=>e.source),["macro1"]);

  // Band and dot follow the macro; the knob changes it, the name is renamed in place.
  const knob=macro.locator(".mod-knob");
  const [kx,ky]=await centre(knob);
  await page.mouse.move(kx,ky);
  await page.mouse.down();
  await page.mouse.move(kx,ky-120,{steps:6});
  await page.mouse.up();
  const value=await page.evaluate(()=>scene.modulators.macros[0].value);
  assert.ok(value>.7 && value<=1,String(value));
  await macro.locator(".mod-macro-name").dblclick();
  await page.locator(".mod-rename").fill("Chaos");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(()=>scene.modulators.macros[0].name),"Chaos");
  assert.equal(await page.locator(".mod-pills:not([hidden]) .mod-pill-name",{hasText:"Chaos"}).count(),1);
  assert.ok(await macro.locator(".mod-used").isVisible());
  // Second source: one thin band per source in its colour, the result as a light dot.
  await dragTo(page,handle(1),row.locator("input"));
  assert.deepEqual((await entries()).map(e=>e.source),["macro1","m2"]);
  await row.scrollIntoViewIfNeeded();
  await page.waitForTimeout(100);
  const marks=await row.evaluate(r=>({
    bands:[...r.querySelectorAll(".mod-band")].map(b=>b.hidden?null:getComputedStyle(b).backgroundColor),
    dot:!r.querySelector(".mod-dot").hidden && getComputedStyle(r.querySelector(".mod-dot")).backgroundColor,
    left:r.querySelector(".mod-dot").style.left}));
  assert.deepEqual(marks.bands,["rgb(230, 221, 255)","rgb(255, 95, 109)"],JSON.stringify(marks));
  assert.equal(marks.dot,"rgb(238, 238, 222)");
  assert.ok(marks.left.includes("calc"),marks.left);

  // Colours (Iron, K-030): slots M1–M4, macros from light to dark violet, the same in pills.
  const colours=await page.evaluate(()=>({
    slots:[...document.querySelectorAll(".mod-slot b")].map(b=>getComputedStyle(b).color),
    macros:[...document.querySelectorAll(".mod-macro")].map(t=>getComputedStyle(t).getPropertyValue("--pill").trim()),
    pills:[...document.querySelectorAll(".mod-pills:not([hidden]) .mod-pill")].map(p=>getComputedStyle(p).color)}));
  assert.deepEqual(colours.slots,["rgb(255, 162, 76)","rgb(255, 95, 109)","rgb(91, 140, 255)","rgb(87, 240, 168)"]);
  assert.deepEqual(colours.macros,["#e6ddff","#d2c2ff","#bea8ff","#b494ff","#a17dff","#9168ff","#8257f2","#7448e0"]);
  assert.ok(colours.pills.includes("rgb(255, 95, 109)") && colours.pills.includes("rgb(230, 221, 255)"),colours.pills.join());

  // Glitcher sliders carry the same decorator; the write divider does not.
  await page.click("#glitch-tab");
  await page.evaluate(()=>{
    const lane=document.querySelectorAll(".add-effect")[0];
    lane.querySelector("select").value="feedback";
    lane.querySelector("button").click();
  });
  const glitch=await page.evaluate(()=>{
    const card=document.querySelector("#lanes .effect-card");
    card.open=true;
    const rows=[...card.querySelectorAll(".param-row")];
    return {able:rows.filter(r=>r.classList.contains("mod-able")).length,
      divider:rows.find(r=>r.querySelector("select"))?.classList.contains("mod-able")};
  });
  assert.ok(glitch.able>5 && glitch.divider===false,JSON.stringify(glitch));
  const target=page.locator("#lanes .effect-card .param-row.mod-able").nth(2);
  await dragTo(page,handle(0),target.locator("input[type=range]"));
  const fx=await page.evaluate(()=>{
    const e=scene.serialize().modules.rackA.effects[0];
    return Object.entries(e.modulation).map(([k,v])=>k+":"+v[0].source);
  });
  assert.equal(fx.length,1);
  assert.match(fx[0],/:m1$/);
  await page.click("#mixer-tab");

  // A v3 preset with the loop CV oscillator says that it set M3.
  await page.locator("#mixer-preset").selectOption("mix-amber");
  assert.match(await page.locator("#analog-feedback").textContent(),/Oscylator CV z presetu ustawił M3/);

  if(shots){
    // The panel with the drawn M2 and, on the left, Nasycenie A with two sources.
    await page.evaluate(()=>{modulationPanel.select(1);});
    await row.scrollIntoViewIfNeeded();
    await page.mouse.move(0,0);
    await save(page,width,"panel");
  }

  // Open state: remembered on a monitor, collapsed on the laptop anyway.
  await page.locator("#modulation-panel > summary").click();
  await page.reload();
  assert.equal(await panel.evaluate(p=>p.open),false);
  await page.locator("#modulation-panel > summary").click();
  await page.reload();
  assert.equal(await panel.evaluate(p=>p.open),!laptop);

  assert.ok(!(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)),"przewijanie w poziomie");
  assert.deepEqual(errors,[]);
  await context.close();
  console.log(width,height,"panel, edytory, przeciąganie, pigułki, makra, Glitcher, stan zwinięcia: OK");
}

// Viewport pictures as JPEG, so each file stays well under 500 KB.
async function save(page,width,name){
  const file=path.resolve(__dirname,"../docs/modulacja-ui-"+width+"-"+name+".jpg");
  fs.writeFileSync(file,await page.screenshot({type:"jpeg",quality:82}));
}

(async()=>{
  const browser=await launch();
  try{
    for(const [width,height,scale] of [[1280,650,1.5],[2560,1440,1]]) await check(browser,width,height,scale);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
