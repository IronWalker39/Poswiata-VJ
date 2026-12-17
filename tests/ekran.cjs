"use strict";
const {chromium}=require("playwright-core"),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path");
const url=pathToFileURL(path.resolve(__dirname,"../index.html")).href;
const title="Poswiata-screen-"+Date.now();
function observe(){
  const media=navigator.mediaDevices,get=media.getDisplayMedia.bind(media);
  window.requests=[];window.tracks=[];
  media.getDisplayMedia=async options=>{
    requests.push(options);
    if(window.denied) throw Error("cancel");
    const stream=await get(options);
    tracks.push(...stream.getTracks());
    if(window.hold) await new Promise(resolve=>window.release=resolve);
    return stream;
  };
  window.pixel=()=>[...channelB.frame.getContext("2d").getImageData(480,270,1,1).data].slice(0,3);
  window.recall=async id=>{
    byId("scene-picker").value=id;
    await byId("scene-picker").onchange();
  };
}
async function check(p,source){
  const picker=p.locator(".source-type").nth(1);
  const buttons=p.locator(".display-actions button");
  await picker.selectOption("screen");
  await buttons.first().click();
  await p.waitForFunction(()=>pixel()[1]>180 && pixel()[0]<40);
  const live=await p.evaluate(async()=>{
    await byId("scene-save").onclick();
    const id=byId("scene-picker").value;
    await recall(id);
    byId("scene-lock-zrodla").click();
    await recall(sceneCatalog[0].id);
    byId("scene-lock-zrodla").click();
    const ref=scene.serialize().modules.zrodloB.display;
    await recall(id);
    return {ref,id,pixel:pixel(),requests,tracks:tracks.map(t=>t.readyState)};
  });
  assert.deepEqual(live.ref,{label:"Karta"});
  assert.deepEqual(live.tracks,["live"]);
  assert.deepEqual(live.requests,[{video:{frameRate:60},audio:false,selfBrowserSurface:"include"}]);
  await p.evaluate(()=>{window.denied=true;});
  await buttons.first().click();
  await p.waitForFunction(()=>document.querySelector('[data-channel=b] .feedback').textContent.includes("Nie udostępniono"));
  assert.ok(await p.evaluate(()=>tracks[0].readyState==="live" && pixel()[1]>180));
  await source.close();
  await p.waitForFunction(()=>tracks[0].readyState==="ended" && pixel().every(n=>n===0));
  assert.match(await p.locator(".display-status").textContent(),/oczekuje/);
  await p.reload();
  await p.evaluate(async id=>{
    scene.set("zrodloB","source","generator");
    await recall(id);
  },live.id);
  await p.waitForFunction(()=>pixel().every(n=>n===0));
  assert.ok(await p.evaluate(()=>!requests.length && scene.serialize().modules.zrodloB.display.label==="Karta"));
  assert.equal(await buttons.first().textContent(),"Wskaż ekran…");
  await buttons.last().click();
  assert.ok(await p.evaluate(()=>scene.params("zrodloB").source==="black" && !scene.serialize().modules.zrodloB.display));
  console.log("Tab",live,"lock, denial, ended, reload, no implicit picker, leave black OK");
}
async function sample(p){
  return p.evaluate(async()=>{
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    await wait(1100);
    const start=performance.now(),drops=signalClock.dropped;
    await wait(3000);
    return {ms:Math.round(performance.now()-start),dropped:signalClock.dropped-drops};
  });
}
(async()=>{
  const b=await chromium.launch({...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:"chrome"}),
    args:["--auto-select-tab-capture-source-by-title="+title,"--disable-backgrounding-occluded-windows"]});
  try{
    const c=await b.newContext(),source=await c.newPage(),p=await c.newPage(),errors=[];
    p.setDefaultTimeout(9000);
    p.on("pageerror",err=>errors.push(err.message));
    await source.setContent("<title>"+title+"</title><body style='background:#00d854'>");
    await p.addInitScript(observe);
    await p.goto(url);
    await check(p,source);
    await p.evaluate(title=>{document.title=title;},title);
    const picker=p.locator(".source-type").nth(1),buttons=p.locator(".display-actions button");
    await picker.selectOption("screen");
    const idle=await sample(p);
    await buttons.first().click();
    await p.waitForFunction(()=>tracks[0]?.readyState==="live" && pixel().some(n=>n>0));
    const active=await sample(p);
    console.log("Self capture",{idle,active});
    await buttons.last().click();
    await p.waitForFunction(()=>tracks[0].readyState==="ended" && pixel().every(n=>n===0));
    await p.evaluate(()=>{window.hold=true;});
    await buttons.first().click();
    await p.waitForFunction(()=>window.release);
    await picker.selectOption("shapes");
    await p.evaluate(()=>window.release());
    await p.waitForFunction(()=>tracks[1].readyState==="ended");
    assert.ok(await p.evaluate(()=>!scene.modules.zrodloB.display && scene.params("zrodloB").source==="shapes"));
    assert.deepEqual(errors,[]);
  }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
