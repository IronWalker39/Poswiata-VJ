"use strict";
// Collapsible effect cards (K-032): header with ▶/▼, name, modulation dots and
// a power switch; fold/unfold all per rack; the expanded state saved with the
// scene; a collapsed card opens while a modulation source rests on it.
// With --shots the Glitcher tab is saved for both reference screens.
const launch=require("./browser.cjs"),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path"),fs=require("node:fs");
const url=pathToFileURL(path.resolve(__dirname,"../index.html")).href;
const shots=process.argv.includes("--shots");

async function check(browser,width,height,deviceScaleFactor){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor});
  const page=await context.newPage(),errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  await page.goto(url);
  await page.click("#glitch-tab");
  const program=page.locator("#lanes .lane").nth(2);
  const cards=()=>page.evaluate(()=>[...document.querySelectorAll("#lanes .lane")[2].querySelectorAll(".effect-card")]
    .map(c=>({open:c.open,on:c.querySelector(".effect-power").dataset.on,dots:c.querySelectorAll(".effect-dots i").length})));

  // A preset loads with collapsed cards; the rack header folds and unfolds all.
  await page.selectOption("#preset","comet");
  let state=await cards();
  assert.ok(state.length>=2 && state.every(c=>!c.open),JSON.stringify(state));
  const fold=program.locator(".effect-fold");
  assert.equal(await fold.textContent(),"Rozwiń wszystkie");
  await fold.click();
  assert.ok((await cards()).every(c=>c.open));
  assert.equal(await fold.textContent(),"Zwiń wszystkie");
  await fold.click();
  assert.ok((await cards()).every(c=>!c.open));

  // Modulation dots in the source colours (the comet feedback uses M1).
  const dots=await program.locator(".effect-card").first().locator(".effect-dots i").evaluateAll(list=>list.map(d=>getComputedStyle(d).backgroundColor));
  assert.ok(dots.includes("rgb(255, 162, 76)"),dots.join());

  // The power switch bypasses without unfolding the card.
  const power=program.locator(".effect-card").first().locator(".effect-power");
  await power.click();
  state=await cards();
  assert.deepEqual([state[0].open,state[0].on],[false,"false"]);
  assert.equal(await page.evaluate(()=>scene.modules.rackProgram.effects[0].enabled),false);
  assert.equal(await power.getAttribute("aria-label"),"Bypass");
  await power.click();
  assert.equal(await page.evaluate(()=>scene.modules.rackProgram.effects[0].enabled),true);

  // A new effect opens; the others keep their state.
  await program.locator(".add-effect select").selectOption("bitcrush");
  await program.getByRole("button",{name:"Dodaj",exact:true}).click();
  state=await cards();
  assert.deepEqual(state.map(c=>c.open),[...state.slice(0,-1).map(()=>false),true]);

  // The expanded state travels with the scene; no field means collapsed; it does not mark the scene as changed.
  const saved=await page.evaluate(async()=>{
    await byId("scene-save").onclick();
    const data=scene.serialize();
    const fields=data.modules.rackProgram.effects.map(e=>e.open);
    byId("lanes").querySelectorAll(".lane")[2].querySelector(".effect-card").open=true;
    await new Promise(resolve=>setTimeout(resolve,50));
    scene.set("mikser","crossfade",scene.params("mikser").crossfade);
    sceneBar.paint();
    const dirty=byId("scene-dirty").textContent;
    const again=scene.serialize();
    scene.apply(again);
    const reopened=[...byId("lanes").querySelectorAll(".lane")[2].querySelectorAll(".effect-card")].map(c=>c.open);
    for(const e of again.modules.rackProgram.effects) delete e.open;
    scene.apply(again);
    const old=[...byId("lanes").querySelectorAll(".lane")[2].querySelectorAll(".effect-card")].map(c=>c.open);
    return {fields,dirty,stored:again.modules.rackProgram.effects.length,reopened,old};
  });
  assert.deepEqual(saved.fields,[...Array(saved.stored-1).fill(undefined),true]);
  assert.notEqual(saved.dirty,"● zmieniona");
  assert.deepEqual(saved.reopened,[true,...Array(saved.stored-2).fill(false),true]);
  assert.ok(saved.old.every(open=>!open),JSON.stringify(saved.old));

  // A collapsed card opens while a source rests on it for about 0.6 s.
  if(!await page.locator("#modulation-panel").evaluate(p=>p.open)) await page.locator("#modulation-panel > summary").click();
  const handle=page.locator(".mod-slot .mod-handle").first();
  const target=program.locator(".effect-card").nth(1).locator("summary");
  await target.scrollIntoViewIfNeeded();
  await handle.scrollIntoViewIfNeeded();
  const s=await handle.boundingBox(),t=await target.boundingBox();
  await page.mouse.move(s.x+s.width/2,s.y+s.height/2);
  await page.mouse.down();
  for(let i=1;i<=8;i++) await page.mouse.move(s.x+(t.x+40-s.x)*i/8,s.y+(t.y+t.height/2-s.y)*i/8);
  await page.waitForTimeout(250);
  const early=await program.locator(".effect-card").nth(1).evaluate(c=>c.open);
  await page.waitForTimeout(600);
  const late=await program.locator(".effect-card").nth(1).evaluate(c=>c.open);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  assert.deepEqual([early,late],[false,true]);

  if(shots){
    await page.evaluate(()=>{
      const lanes=byId("lanes").querySelectorAll(".lane");
      for(const [i,lane] of [...lanes].entries()) for(const card of lane.querySelectorAll(".effect-card")) card.open=i===2 && card===lane.querySelector(".effect-card:last-of-type");
      lanes[0].scrollIntoView({block:"start"});
    });
    await page.mouse.move(0,0);
    fs.writeFileSync(path.resolve(__dirname,"../docs/karty-efektow-"+width+".jpg"),await page.screenshot({type:"jpeg",quality:82}));
  }
  assert.ok(!(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)),"przewijanie w poziomie");
  assert.deepEqual(errors,[]);
  await context.close();
  console.log(width,height,"zwijane karty, ⏻ w nagłówku, zwiń/rozwiń wszystkie, stan w scenie, rozwinięcie przy przeciąganiu: OK");
}

(async()=>{
  const browser=await launch();
  try{
    for(const [width,height,scale] of [[1280,650,1.5],[2560,1440,1]]) await check(browser,width,height,scale);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
