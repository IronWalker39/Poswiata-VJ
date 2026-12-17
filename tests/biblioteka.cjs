"use strict";
const launch=require("./browser.cjs");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const path=require("node:path"),fs=require("node:fs/promises");
const url=pathToFileURL(path.resolve(__dirname,"../index.html")).href;
const read=page=>page.evaluate(()=>presetLibrary.read());
const open=page=>page.click("#library-toggle");
const view=(page,key)=>page.click('[data-view="'+key+'"]');

async function controls(page){
  const count=()=>page.locator(".library-row").count();
  const names=()=>page.locator(".library-row>div:not(.row-tags)>button").allTextContents();
  const query=q=>page.fill("#library-query",q);
  await open(page);
  for(const width of [320,390,760,1024,1440]){
    await page.setViewportSize({width,height:820});
    assert.ok(await page.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const el=byId("library"),r=el.getBoundingClientRect();
      return r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight && el.scrollWidth===el.clientWidth;
    }),"library width "+width);
  }
  await view(page,"factory");
  assert.equal(await count(),11);
  await query("tasma");
  assert.deepEqual(await names(),["Taśma VHS"]);
  await query("autorsk");
  assert.equal(await count(),6);
  await page.locator(".row-tags button").getByText("autorskie",{exact:true}).first().click();
  await query("");
  assert.equal(await count(),6);
  await page.locator(".library-row>button:first-child").first().click();
  await page.waitForSelector('.library-row button[aria-pressed=true]');
  await view(page,"stars");
  assert.deepEqual(await names(),["Broken RAM Ball"]);
  await page.keyboard.press("Escape");
  assert.ok(await page.isHidden("#library"));
  await open(page);
  await page.locator(".brand").click();
  assert.ok(await page.isHidden("#library"));
  for(const name of ["Żółć","Łuna","Alfa"]){
    await page.click("#scene-menu summary");
    await page.fill("#scene-name",name);
    await page.fill("#scene-tags","Łódź, róż, Łódź");
    await page.click("#scene-copy");
    await page.waitForFunction(name=>byId("library-toggle").textContent.includes(name),name);
  }
  await open(page);
  await view(page,"mine");
  await query("zolc");
  assert.deepEqual(await names(),["Żółć"]);
  await query("lodz");
  await page.selectOption("#library-sort","name");
  assert.deepEqual(await names(),["Alfa","Łuna","Żółć"]);
  await page.selectOption("#library-sort","date");
  assert.deepEqual(await names(),["Alfa","Łuna","Żółć"]);
  await page.getByRole("button",{name:"Alfa",exact:true}).click();
  await page.click("#scene-next");
  assert.equal(await page.inputValue("#scene-name"),"Łuna");
  await page.click("#scene-next");
  assert.equal(await page.inputValue("#scene-name"),"Żółć");
  assert.ok(await page.isDisabled("#scene-next"));
  await open(page);
  await query("");
  await page.selectOption("#library-sort","recent");
  await view(page,"recent");
  assert.deepEqual(await names(),["Żółć","Łuna","Alfa"]);
  await page.click("#library-close");
  for(const [prefix,save,kind] of [["mixer","mixer-save","mixer"],["glitch","save-local-preset","glitcher"]]){
    await page.evaluate(async({prefix,save})=>{
      byId(prefix+"-name").value=prefix;
      byId(prefix+"-tags").value="Ramię";
      await byId(save).onclick();
    },{prefix,save});
    await open(page);
    await view(page,"mine");
    await page.selectOption("#library-kind",kind);
    await query("ramie");
    assert.deepEqual(await names(),[prefix]);
    await page.locator(".library-row>div:not(.row-tags)>button").click();
    await page.evaluate(prefix=>byId(prefix+"-delete").onclick(),prefix);
    await open(page);
    await view(page,"trash");
    assert.deepEqual(await names(),[prefix]);
    await page.click(".row-action");
    await page.waitForSelector(".library-row",{state:"detached"});
    await view(page,"mine");
    assert.deepEqual(await names(),[prefix]);
    await page.click("#library-close");
  }
  await open(page);
  await view(page,"all");
  await query("");
  await page.selectOption("#library-kind","glitcher");
  await page.evaluate(()=>{
    for(const row of glitchCatalog){
      byId("preset").value=row.id;
      byId("preset").dispatchEvent(new Event("change"));
    }
  });
  await view(page,"recent");
  assert.equal(await count(),20);
  assert.equal((await names())[0],await page.evaluate(()=>glitchCatalog.at(-1).name));
  const downloading=page.waitForEvent("download");
  await page.click("#library-export");
  const buffer=await fs.readFile(await (await downloading).path());
  assert.deepEqual(JSON.parse(buffer).rows,await read(page));
  return buffer;
}

async function conflicts(){
  const {record,read,merge,backup,trash,purge}=presetLibrary;
  const check=(ok,message)=>{if(!ok) throw Error(message);};
  const day=86400000;
  const now=Date.now();
  const row=record("scene","Przed",scene.serialize());
  const newer={...row,name:"Po",updated:new Date(now+10000).toISOString()};
  const tie={...newer,name:"Remis"};
  const old={...row,id:"old",deleted:new Date(now-31*day).toISOString()};
  const unknown={...old,id:"future",schemaVersion:8};
  const invalid={...old,id:"broken",payload:{...row.payload,route:"broken"}};
  const importRows=rows=>merge({...backup(),rows});
  await importRows([row,old,unknown,invalid]);
  await importRows([newer]);
  await importRows([row,tie]);
  const all=read(), copies=all.filter(r=>r?.conflictOf===row.id);
  check(all.find(r=>r.id===row.id).name==="Po" && copies.length===2 &&
    copies.every(r=>r.deleted && r.id!==row.id),"newer and tie");
  await importRows([row,newer,tie]);
  check(read().length===all.length,"repeat");
  await trash(copies[0],true);
  check(read().find(r=>r.id===copies[0].id).name==="Przed","restore");
  await importRows([row,tie,{payload:newer.payload,...newer}]);
  check(read().length===all.length,"repeat after restore or changed key order");
  check(await purge(false,now-day)===0,"30 days");
  check(await purge(false,now)===1,"31 days");
  const saved=JSON.stringify(backup());
  const set=Storage.prototype.setItem;
  try{
    Storage.prototype.setItem=()=>{throw Error("QuotaExceededError");};
    let failed=false;
    try{await importRows([{...row,id:"quota"}]);}catch{failed=true;}
    check(failed && JSON.stringify(backup())===saved,"quota rollback");
  }finally{Storage.prototype.setItem=set;}
  return [unknown,invalid];
}

async function tabs(browser,noLocks){
  const context=await browser.newContext();
  if(noLocks) await context.addInitScript(()=>Object.defineProperty(navigator,"locks",{value:null}));
  const pages=await Promise.all([context.newPage(),context.newPage()]);
  await Promise.all(pages.map(page=>page.goto(url)));
  await Promise.all(pages.map((page,i)=>page.evaluate(async i=>{
    byId("scene-name").value="Karta "+i;
    await byId("scene-save").onclick();
  },i)));
  // Chrome hands localStorage writes to other tabs asynchronously: the first
  // writer can briefly read its own copy. Both saves must survive in both tabs.
  await Promise.all(pages.map(page=>page.waitForFunction(()=>presetLibrary.read().length===2,null,{timeout:2000})));
  const rows=await read(pages[0]);
  assert.equal(rows.length,2);
  for(const page of pages){
    await page.reload();
    await page.evaluate(id=>{byId("scene-picker").value=id;return byId("scene-picker").onchange();},rows[0].id);
  }
  await pages[0].evaluate(()=>{byId("scene-name").value="Pierwsza";return byId("scene-save").onclick();});
  await pages[1].evaluate(()=>{byId("scene-name").value="Druga";return byId("scene-save").onclick();});
  assert.match(await pages[1].textContent("#scene-notice"),/zmienił/);
  assert.equal((await read(pages[1]))[0].name,"Pierwsza");
  await context.close();
}

(async()=>{
  const browser=await launch(),errors=[];
  try{
    const page=await browser.newPage();
    page.setDefaultTimeout(5000);
    page.on("pageerror",err=>errors.push(err.message));
    await page.goto(url);
    const buffer=await controls(page);
    const restored=await browser.newPage();
    await restored.goto(url);
    restored.on("pageerror",err=>errors.push(err.message));
    await open(restored);
    for(let i=0;i<2;i++){
      await restored.evaluate(()=>{byId("library-status").textContent="";});
      await restored.setInputFiles("#library-backup",{name:"backup.json",mimeType:"application/json",buffer});
      await restored.waitForFunction(()=>byId("library-status").textContent.includes("Wczytano"),null,{timeout:3000});
      assert.deepEqual(await read(restored),JSON.parse(buffer).rows);
    }
    const opaque=await restored.evaluate(conflicts);
    const beforeFailure=await read(restored);
    await restored.evaluate(async()=>{
      const file=new DataTransfer();
      const backup=presetLibrary.backup();
      backup.rows.push(presetLibrary.record("scene","Brak miejsca",scene.serialize()));
      file.items.add(new File([JSON.stringify(backup)],"quota.json"));
      const input=byId("library-backup");
      input.files=file.files;
      const original=Storage.prototype.setItem;
      try{
        Storage.prototype.setItem=()=>{throw Error("QuotaExceededError");};
        await input.onchange({target:input});
      }finally{Storage.prototype.setItem=original;}
    });
    assert.match(await restored.textContent("#library-status"),/QuotaExceededError.*Eksportuj wszystko/);
    assert.deepEqual(await read(restored),beforeFailure);
    await view(restored,"trash");
    let dialogs=0;
    restored.on("dialog",dialog=>{dialogs++;return dialogs===1?dialog.dismiss():dialog.accept();});
    await restored.click("#library-empty");
    assert.equal(await restored.locator(".library-row").count(),1);
    await restored.click("#library-empty");
    await restored.waitForSelector(".library-row",{state:"detached"});
    assert.equal(dialogs,2);
    assert.deepEqual((await read(restored)).filter(r=>r.deleted),opaque);
    await tabs(browser,false);
    await tabs(browser,true);
    assert.deepEqual(errors,[]);
    console.log("Library, views, modules, tags, trash, expiry, backup, conflicts and two tabs ± Web Locks: OK");
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
