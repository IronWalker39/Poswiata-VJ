"use strict";
// Raster setting UI (faza5-wytyczne B.2, B.4) on the real engine. Parts of the
// engine are substituted only for controlled cases: no API, a slow or refused
// change, a size the GPU lacks and fixed meter numbers.
const launch=require("./browser.cjs"),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path");
const url=pathToFileURL(path.resolve(__dirname,"../index.html")).href;
const shots=process.argv.includes("--shots");

async function check(page,width,height){
  const errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  // A setting stored before B.4: no size, so the full raster starts at 1080p.
  await page.addInitScript(()=>{
    if(!sessionStorage.getItem("raster-ui")) localStorage.setItem("poswiata-raster",JSON.stringify({mode:"native",filter:"pixels"}));
    sessionStorage.setItem("raster-ui","1");
  });
  await page.goto(url);
  const ui=()=>page.evaluate(()=>({
    hidden:byId("raster-settings").hidden,
    pressed:[...document.querySelectorAll("#raster-settings [aria-pressed=true]:not([hidden] *)")]
      .map(b=>b.dataset.mode??b.dataset.filter??b.dataset.size),
    disabled:[...document.querySelectorAll("#raster-settings button")].every(b=>b.disabled),
    filterRow:!byId("raster-filter-row").hidden,
    sizeRow:!byId("raster-size-row").hidden,
    note:byId("raster-size-note").hidden?null:byId("raster-size-note").textContent,
    text:byId("raster-settings").textContent,
    status:byId("raster-status").textContent,
    error:byId("raster-status").classList.contains("error"),
    stored:JSON.parse(localStorage.getItem("poswiata-raster")),
    raster:videoEngine.raster(),
    meter:byId("raster-meter").hidden?null:byId("raster-meter").textContent,
    meterColor:getComputedStyle(byId("raster-meter")).color,
    title:byId("raster-meter").title,
    overflow:document.documentElement.scrollWidth>innerWidth
  }));
  await page.evaluate(()=>{byId("signal-panel").open=true;});

  // Start: the old stored choice is applied without a message and stored with its size.
  await page.waitForFunction(()=>videoEngine.raster().mode==="native" && !document.querySelector("#raster-settings [data-mode]").disabled);
  let s=await ui();
  assert.ok(!s.hidden && !s.filterRow && s.sizeRow && s.status==="" && s.note===null,JSON.stringify(s));
  assert.deepEqual(s.pressed,["native","1080p"]);
  assert.equal(s.raster.width,1920);
  assert.equal(s.raster.height,1080);
  assert.deepEqual(s.stored,{mode:"native",filter:"pixels",size:"1080p"});
  assert.ok(s.text.includes("Pełny") && !s.text.includes("Natywny"),s.text);
  assert.match(s.meter,/^1080p/);

  // Without the engine API the setting and the meter are hidden; they come back with it.
  const bare=await page.evaluate(()=>{
    const real=videoEngine;
    videoEngine={};
    rasterSettings.refresh();
    const hidden=byId("raster-settings").hidden && byId("raster-meter").hidden;
    videoEngine=real;
    rasterSettings.refresh();
    return {hidden,back:!byId("raster-settings").hidden && !byId("raster-meter").hidden && !document.querySelector("[data-mode]").disabled};
  });
  assert.deepEqual(bare,{hidden:true,back:true});

  // A size change rebuilds the working raster and clears the loop memory.
  await page.click("[data-size='1440p']");
  await page.waitForFunction(()=>byId("raster-status").textContent!=="");
  s=await ui();
  assert.deepEqual(s.pressed,["native","1440p"]);
  assert.ok(!s.error && s.status==="Zmieniono raster: pamięć pętli wyczyszczona",JSON.stringify(s));
  assert.equal(s.raster.width,2560);
  assert.equal(s.raster.height,1440);
  assert.deepEqual(s.stored,{mode:"native",filter:"pixels",size:"1440p"});
  assert.match(s.meter,/^1440p/);

  // Resizing the window only changes the display size, never the raster.
  await page.setViewportSize({width:Math.round(width*.5),height:Math.round(height*.7)});
  await page.waitForFunction(w=>videoEngine.raster().outputWidth!==w,s.raster.outputWidth);
  s=await ui();
  assert.equal(s.raster.width,2560);
  assert.deepEqual(s.pressed,["native","1440p"]);
  assert.match(s.title,/Raster Pełny · 2560 × 1440\nWyświetlanie \d+ × \d+/);
  await page.setViewportSize({width,height});

  // Mode change: buttons disabled while the engine works, SD keeps the chosen size.
  // The engine call waits until the test releases it, so no timing is assumed.
  await page.evaluate(()=>{
    const real=videoEngine.setRaster;
    let release;
    window.releaseRaster=()=>release();
    videoEngine.setRaster=next=>new Promise(r=>{release=r;}).then(()=>{videoEngine.setRaster=real;return real(next);});
  });
  await page.click("[data-mode=sd]");
  s=await ui();
  assert.ok(s.disabled,JSON.stringify(s));
  await page.evaluate(()=>releaseRaster());
  await page.waitForFunction(()=>videoEngine.raster().mode==="sd" && !document.querySelector("#raster-settings [data-mode]").disabled);
  s=await ui();
  assert.deepEqual(s.pressed,["sd","pixels"]);
  assert.ok(s.filterRow && !s.sizeRow && !s.error && s.status==="Zmieniono raster: pamięć pętli wyczyszczona",JSON.stringify(s));
  assert.equal(s.raster.width,960);
  assert.deepEqual(s.stored,{mode:"sd",filter:"pixels",size:"1440p"});
  assert.equal(s.meter.split(" ")[0],"SD");
  if(shots) await shot(page,"sd");

  // Filter change in SD: stored with the size, no loop message.
  await page.click("[data-filter=soft]");
  await page.waitForFunction(()=>videoEngine.raster().filter==="soft");
  s=await ui();
  assert.deepEqual(s.pressed,["sd","soft"]);
  assert.deepEqual(s.stored,{mode:"sd",filter:"soft",size:"1440p"});
  assert.equal(s.status,"");

  // Back to the full raster: the chosen size returns.
  await page.click("[data-mode=native]");
  await page.waitForFunction(()=>videoEngine.raster().mode==="native" && byId("raster-status").textContent!=="");
  s=await ui();
  assert.deepEqual(s.pressed,["native","1440p"]);
  assert.equal(s.raster.width,2560);

  // A size this GPU lacks is greyed out with a description; the real GPU has all four.
  // The substitute stays until the meter pictures, so they show the greyed button too.
  assert.ok(await page.evaluate(()=>["720p","1080p","1440p","2160p"].every(size=>videoEngine.supportsRaster(size))));
  const lacking=await page.evaluate(()=>{
    const real=window.realSupports=videoEngine.supportsRaster;
    videoEngine.supportsRaster=size=>size!=="2160p" && real(size);
    rasterSettings.refresh();
    const b=document.querySelector("[data-size='2160p']"),other=document.querySelector("[data-size='720p']");
    const result={disabled:b.disabled,marked:b.hasAttribute("data-unavailable"),title:b.title,note:byId("raster-size-note").hidden?null:byId("raster-size-note").textContent,
      other:!other.disabled && !other.hasAttribute("data-unavailable"),cursor:getComputedStyle(b).cursor};
    return result;
  });
  assert.deepEqual(lacking,{disabled:true,marked:true,title:"Raster 3840 × 2160 niedostępny na tym GPU",
    note:"Niedostępne na tym GPU: 3840 × 2160",other:true,cursor:"not-allowed"});

  // A refused change keeps the previous state and the stored value.
  await page.evaluate(()=>{
    const real=videoEngine.setRaster;
    videoEngine.setRaster=()=>{videoEngine.setRaster=real;return Promise.reject(Error("utracono bufory"));};
  });
  await page.click("[data-size='720p']");
  await page.waitForFunction(()=>byId("raster-status").classList.contains("error"));
  s=await ui();
  assert.deepEqual(s.pressed,["native","1440p"]);
  assert.equal(s.raster.width,2560);
  assert.deepEqual(s.stored,{mode:"native",filter:"soft",size:"1440p"});
  assert.match(s.status,/^Nie udało się zmienić rastra: utracono bufory/);

  // Meter: three states with fixed numbers.
  await page.evaluate(()=>{window.fixedStats={gpuMs:null,gpuP99Ms:null,budgetMs:20,skipped:0,windowS:2};videoEngine.stats=()=>({...fixedStats});});
  const meter=async stats=>{await page.evaluate(st=>{Object.assign(fixedStats,st);rasterSettings.refresh();},stats);return ui();};
  s=await meter({gpuMs:7.4,gpuP99Ms:8.1});
  assert.equal(s.meter,"1440p · 7,4 ms");
  assert.equal(s.meterColor,"rgb(169, 170, 153)");
  assert.match(s.title,/P99 8,10 ms/);
  if(shots) await shot(page,"full");
  s=await meter({gpuMs:14.2,gpuP99Ms:17.3});
  assert.equal(s.meterColor,"rgb(253, 137, 198)");
  s=await meter({gpuMs:5,gpuP99Ms:6,skipped:3});
  assert.equal(s.meterColor,"rgb(253, 137, 198)");
  assert.match(s.title,/Pominięte pola: 3/);
  if(shots) await shot(page,"over");
  s=await meter({gpuMs:null,gpuP99Ms:null,skipped:0});
  assert.equal(s.meter,"1440p");
  assert.equal(s.meterColor,"rgb(169, 170, 153)");
  await page.evaluate(()=>{videoEngine.supportsRaster=realSupports;rasterSettings.refresh();});
  s=await ui();
  assert.ok(s.note===null && !s.disabled,JSON.stringify(s));

  // A reload starts in the stored full raster without a message.
  await page.reload();
  await page.waitForFunction(()=>videoEngine.raster().width===2560 && !document.querySelector("#raster-settings [data-mode]").disabled);
  await page.evaluate(()=>{byId("signal-panel").open=true;});
  s=await ui();
  assert.deepEqual(s.pressed,["native","1440p"]);
  assert.equal(s.status,"");

  assert.ok(!s.overflow);
  assert.deepEqual(errors,[]);
  console.log(width,height,"tryb, rozdzielczość, zapis, okno bez zmiany rastra, odmowa, brak GPU i wskaźnik: OK");
}
const frames=[];
async function shot(page,name){
  // Header (meter next to the profile) over the top of the output panel down to the raster block.
  // On the laptop the monitor scrolls on its own, so the panel is cut to the part that matters.
  // The pointer leaves the last clicked button, so hover does not look like a choice.
  await page.mouse.move(0,0);
  const parts=[(await page.locator(".monitor > .bar").first().screenshot()).toString("base64")];
  await page.evaluate(()=>byId("signal-panel").querySelector("summary").scrollIntoView({block:"start"}));
  const clip=await page.evaluate(()=>{
    const panel=byId("signal-panel").getBoundingClientRect(),end=byId("raster-settings").getBoundingClientRect();
    return {x:panel.x,y:panel.y,width:panel.width,height:end.bottom+10-panel.y};
  });
  parts.push((await page.screenshot({clip})).toString("base64"));
  frames.push({name,parts});
}
async function sheet(page,width){
  const data=await page.evaluate(async columns=>{
    const load=async row=>{const img=new Image();img.src="data:image/png;base64,"+row;await img.decode();return img;};
    const images=await Promise.all(columns.map(parts=>Promise.all(parts.map(load))));
    const gap=12,widths=images.map(col=>Math.max(...col.map(img=>img.width)));
    const heights=images.map(col=>col.reduce((h,img)=>h+img.height,0)+gap*(col.length-1));
    const c=document.createElement("canvas");
    c.width=widths.reduce((a,b)=>a+b,0)+gap*(images.length-1);c.height=Math.max(...heights);
    const ctx=c.getContext("2d");ctx.fillStyle="#111211";ctx.fillRect(0,0,c.width,c.height);
    let x=0;
    images.forEach((col,i)=>{let y=0;for(const img of col){ctx.drawImage(img,x,y);y+=img.height+gap;}x+=widths[i]+gap;});
    return c.toDataURL();
  },frames.map(f=>f.parts));
  require("node:fs").writeFileSync(path.resolve(__dirname,"../docs/raster-ui-"+width+".png"),Buffer.from(data.split(",")[1],"base64"));
  frames.length=0;
}
(async()=>{
  const browser=await launch();
  try{
    for(const [width,height,deviceScaleFactor] of [[1280,650,1.5],[2560,1440,1]]){
      const context=await browser.newContext({viewport:{width,height},deviceScaleFactor});
      const page=await context.newPage();
      await check(page,width,height);
      if(shots) await sheet(page,width);
      await context.close();
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
