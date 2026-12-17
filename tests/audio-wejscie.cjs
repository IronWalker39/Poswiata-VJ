"use strict";
const assert=require("node:assert/strict"),path=require("node:path");
const {chromium}=require("playwright-core"),{pathToFileURL}=require("node:url");
const url=pathToFileURL(path.resolve(__dirname,"../index.html")).href;
const chrome=process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:"chrome"};

function observe(){
  const nodes=new Set(),outputs=new Set(),videos=new Set(),tracks=[];
  window.probe={nodes,outputs,videos,tracks};
  const proto=AudioNode.prototype,connect=proto.connect,disconnect=proto.disconnect;
  proto.connect=function(dest,...args){
    if(dest===this.context.destination) outputs.add(this);
    if(this.mediaElement || this.mediaStream){
      nodes.add(this);
      if(this.mediaElement) videos.add(this.mediaElement);
      if(this.mediaStream) tracks.push(...this.mediaStream.getTracks());
    }
    return connect.call(this,dest,...args);
  };
  proto.disconnect=function(...args){
    nodes.delete(this);outputs.delete(this);
    return disconnect.apply(this,args);
  };
}
async function clips(page){
  const file=path.join(__dirname,"pasma.webm");
  const source=i=>page.locator(".source-type").nth(i);
  const input=i=>page.locator(".source-options input[type=file]").nth(i);
  await source(0).selectOption("file");
  await input(0).setInputFiles(file);
  await page.waitForFunction(()=>!document.querySelector('[value=clipA]').disabled);
  await page.selectOption("#audio-source","clipA");
  await page.click("#audio-start");
  const levels=await page.evaluate(async()=>{
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const v=[...probe.videos][0],rows=[];
    for(const t of [.2,2.2,4.2,4.3]){
      if(rows.length===3){
        scene.set("audio","edgeHigh",10100);
        scene.set("audio","split2",8000);
      }
      v.currentTime=t;
      await new Promise(r=>v.onseeked=r);
      await wait(620);
      rows.push({...audioInput.signals});
    }
    return rows;
  });
  console.log("WebM 60 / 1000 / 6000 Hz and split 8 kHz",levels);
  for(const [i,name] of ["bass","mid","treble","mid"].entries()){
    const s=levels[i];
    assert.ok(s.level>.2 && s[name]>.3);
    for(const other of ["bass","mid","treble"]) if(other!==name) assert.ok(s[name]>s[other]*(i===3?1:3));
  }
  const check=async(n,out)=>assert.deepEqual(await page.evaluate(()=>[probe.nodes.size,probe.outputs.size]),[n,out]);
  await check(1,0);
  await page.click("#audio-listen");await check(1,1);
  await page.click("#audio-listen");await check(1,0);
  await page.evaluate(()=>{
    window.swap=[];
    window.raw=[];
    const samples=AnalyserNode.prototype.getFloatTimeDomainData;
    AnalyserNode.prototype.getFloatTimeDomainData=function(a){
      samples.call(this,a);
      if(probe.videos.size===2 && a.length===2048) raw.push(a.some(v=>Math.abs(v)>.001));
    };
    const read=audioInput.read;
    audioInput.read=dt=>{
      const s=read(dt);
      if(probe.videos.size===2) swap.push(s.level);
      return s;
    };
  });
  await input(0).setInputFiles({name:"next.webm",mimeType:"video/webm",buffer:require("node:fs").readFileSync(file)});
  await page.waitForFunction(()=>swap.length>9);
  console.log("first fields after clip swap",await page.evaluate(()=>[swap.slice(0,10),raw.slice(0,10)]));
  assert.ok(await page.evaluate(()=>raw.length>=10 && !raw.some((v,i)=>!v && raw[i+1]===false)));
  assert.ok(await page.evaluate(()=>[...probe.videos][0].muted && [...probe.videos][0].paused && swap.slice(0,10).every(x=>x>.1)));
  await check(1,0);
  await source(1).selectOption("file");
  await input(1).setInputFiles(file);
  await page.waitForFunction(()=>!document.querySelector('[value=clipB]').disabled);
  await page.selectOption("#audio-source","clipB");await page.click("#audio-start");
  await page.waitForFunction(()=>probe.videos.size===3 && audioInput.signals.level>.1);
  await source(1).selectOption("shapes");await check(0,0);
  assert.equal(await page.evaluate(()=>audioInput.signals.level),0);
  await page.click("#audio-stop");
}
async function devices(page){
  await page.selectOption("#audio-source","input");
  await page.click("#audio-start");
  await page.waitForFunction(()=>audioInput.signals.level>.01);
  const cfg=await page.evaluate(()=>probe.tracks[0].getSettings());
  for(const key of ["echoCancellation","noiseSuppression","autoGainControl"]) assert.equal(cfg[key],false,key);
  const before=await page.evaluate(()=>JSON.stringify(scene.serialize()));
  await page.locator("#audio-gain").press("ArrowLeft");
  assert.equal(await page.evaluate(()=>JSON.stringify(scene.serialize())),before);
  await page.click("#audio-start");
  await page.waitForFunction(()=>probe.tracks.length===2);
  assert.ok(await page.evaluate(()=>probe.tracks[0].readyState==="ended" && probe.nodes.size===1 && !probe.outputs.size));
  await page.evaluate(async()=>{
    const media=navigator.mediaDevices;
    const original=media.getDisplayMedia;
    const empty=document.createElement("canvas").captureStream(1);
    media.getDisplayMedia=async()=>empty;
    byId("audio-source").value="system";
    await byId("audio-start").onclick();
    if(empty.active || !byId("audio-feedback").textContent.includes("udostępnianie") ||
       probe.tracks[1].readyState!=="live") throw Error("missing track handling");
    media.getDisplayMedia=original;
    byId("audio-source").value="input";
  });
  await page.click("#audio-stop");
  assert.ok(await page.evaluate(()=>probe.tracks.every(t=>t.readyState==="ended") && !audioInput.signals.level));
  await page.reload();
  assert.ok(await page.evaluate(()=>!probe.nodes.size && byId("audio-source").value==="input" && byId("audio-gain").value==="-0.5"));
  console.log("Fake device, AGC/EC/NS off, storage, lifecycle OK");
}
async function tab(){
  const title="Poswiata-test-"+Date.now();
  const b=await chromium.launch({...chrome,ignoreDefaultArgs:["--mute-audio"],args:[
    "--auto-select-tab-capture-source-by-title="+title,"--autoplay-policy=no-user-gesture-required",
    "--disable-backgrounding-occluded-windows"]});
  try{
    const c=await b.newContext(),p=await c.newPage(),q=await c.newPage();
    await p.goto(url);
    await p.evaluate(title=>{
      document.title=title;
      const a=new AudioContext(),o=a.createOscillator(),gain=a.createGain();
      gain.gain.value=0;o.connect(gain).connect(a.destination);o.start();window.tone={gain,o};
    },title);
    await q.addInitScript(observe);
    await q.goto(url);
    await q.selectOption("#audio-source","system");await q.click("#audio-start");
    await q.waitForFunction(()=>probe.tracks.length>0,null,{timeout:10000});
    assert.ok(await q.evaluate(()=>probe.tracks.some(t=>t.kind==="video" && t.readyState==="ended") &&
      probe.tracks.some(t=>t.kind==="audio" && t.getSettings().suppressLocalAudioPlayback!==true) && !probe.outputs.size));
    await p.evaluate(()=>tone.gain.gain.value=.04);
    await q.waitForFunction(()=>audioInput.signals.level>.05);
    await p.evaluate(()=>tone.o.stop());
    await p.close();
    await q.waitForFunction(()=>!probe.nodes.size && audioInput.signals.level===0);
    console.log("Isolated tab capture, audio after video.stop(), ended OK");
  }finally{await b.close();}
}
(async()=>{
  const b=await chromium.launch({...chrome,args:["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]});
  try{
    const page=await b.newPage(),errors=[];
    page.on("pageerror",err=>errors.push(err.message));
    await page.addInitScript(observe);
    await page.goto(url);
    await clips(page);
    await devices(page);
    await page.addInitScript(()=>{
      const old=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){return type==="webgl2"?null:old.call(this,type,...args);};
    });
    await page.reload();
    await page.click("#audio-start");
    await page.waitForFunction(()=>!patch && audioInput.signals.level>0 && audioInput.signals.mid>0);
    assert.deepEqual(errors,[]);
  }finally{await b.close();}
  await tab();
})().catch(err=>{console.error(err);process.exitCode=1;});
