"use strict";
const launch=require("./browser.cjs");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const url=pathToFileURL(require("node:path").resolve(__dirname,"../index.html")).href;

function setup(){
  window.requestAnimationFrame=()=>0;
  const play=HTMLVideoElement.prototype.play;
  window.players=[];
  HTMLVideoElement.prototype.play=function(){players.push(this);return play.call(this);};
  const media=navigator.mediaDevices;
  media.enumerateDevices=async()=>[{kind:"videoinput",deviceId:"test",label:"Grabber"}];
  media.getUserMedia=async()=>{
    if(window.denied) throw Error("denied");
    const canvas=document.createElement("canvas");
    const track=new MediaStreamTrackGenerator({kind:"video"});
    Object.defineProperty(track,"label",{value:"Grabber"});
    const writer=track.writable.getWriter();
    let t=0;
    const timer=setInterval(()=>{
      if(track.readyState!=="live"){clearInterval(timer);return;}
      writer.write(new VideoFrame(canvas,{timestamp:t+=40000})).catch(()=>clearInterval(timer));
    },40);
    return new MediaStream([track]);
  };
  window.selectSource=value=>{
    const input=document.querySelector(".source-type");
    input.value=value;
    input.onchange();
  };
  window.attach=async(input,bytes)=>{
    const data=new DataTransfer();
    data.items.add(new File([new Uint8Array(bytes)],"klip.webm",{type:"video/webm",lastModified:12345}));
    input.files=data.files;
    await input.onchange();
  };
  window.recall=async id=>{
    byId("scene-picker").value=id;
    await byId("scene-picker").onchange();
    sceneBar.paint();
  };
  window.check=(ok,msg)=>{if(!ok) throw Error(msg);};
  window.sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
}
async function record(bytes){
  selectSource("file");
  await attach(document.querySelector(".source-options input[type=file]"),bytes);
  scene.set("mikser","crossfade",92);
  await byId("scene-save").onclick();
  const id=byId("scene-picker").value, row=presetLibrary.read().find(r=>r.id===id);
  const entry=row.payload.modules.zrodloA;
  check(entry.media?.size===bytes.length && entry.media.name==="klip.webm" &&
    entry.media.lastModified===12345 && !/blob:|fakepath|data:video/.test(JSON.stringify(row)),"file reference "+JSON.stringify([entry,bytes.length,players.length,document.querySelector(".source .feedback").textContent]));
  const player=players[0];
  await sleep(150);
  const t0=player.currentTime;
  await recall(id);
  const power=document.querySelector('[data-module="zrodloA"] .chain-power');
  power.click();
  await sleep(120);
  check(!scene.modules.zrodloA.enabled && !player.paused,"muted file");
  power.click();
  const t1=player.currentTime;
  check(t0>0 && t1>t0 && players.length===1 && !player.paused,"restart");
  byId("scene-lock-zrodla").click();
  await recall(sceneCatalog[0].id);
  check(!player.paused && scene.modules.zrodloA.media.name==="klip.webm","locked");
  byId("scene-lock-zrodla").click();
  await recall(sceneCatalog[0].id);
  check(player.paused,"released");
  await recall(id);
  check(players.length===2 && !players[1].paused && !byId("scene-missing").textContent,"session pool");
  selectSource("camera");
  await document.querySelector(".source-options button").onclick();
  await byId("scene-copy").onclick();
  const camera=byId("scene-picker").value;
  const cameraTrack=players.at(-1).srcObject.getVideoTracks()[0];
  power.click();
  check(!scene.modules.zrodloA.enabled && cameraTrack.readyState==="live" && !players.at(-1).paused,"muted camera");
  power.click();
  await recall(camera);
  check(players.length===3 && cameraTrack.readyState==="live" && scene.serialize().modules.zrodloA.device.label==="Grabber","same camera");
  return {id,camera,t0,t1};
}

async function missing({id,camera,bytes}){
  const frame=()=>{
    channelA.render(.5,{level:0});
    return channelA.frame.toDataURL();
  };
  const old=frame();
  await recall(id);
  const box=byId("scene-missing");
  check(frame()===old && scene.params("mikser").crossfade===92,"fallback image");
  check(/kanał A.*klip.webm.*Wskaż plik/.test(box.textContent) && byId("scene-dirty").textContent,"prompt");
  scene.set("mikser","crossfade",81);
  await byId("scene-save").onclick();
  sceneBar.paint();
  const saved=presetLibrary.read().find(r=>r.id===id).payload;
  check(saved.modules.zrodloA.media.name==="klip.webm" && box.textContent &&
    byId("scene-dirty").textContent && byId("scene-notice").textContent.includes("nadal czeka"),"missing save");
  await attach(box.querySelector("input"),bytes);
  for(let n=0;n<100 && box.textContent;n++) await sleep(25);
  sceneBar.paint();
  check(!box.textContent && !byId("scene-dirty").textContent && frame()!==old && !players[0].paused,"connect");
  await recall(camera);
  check(/Grabber.*Wybierz kamerę/.test(box.textContent) && !players[0].paused,"camera prompt");
  window.denied=true;
  await box.querySelector("button").onclick();
  check(!players[0].paused && scene.modules.zrodloA.media && box.textContent,"permission denied");
  window.denied=false;
  await box.querySelector("button").onclick();
  sceneBar.paint();
  check(!box.textContent && !byId("scene-dirty").textContent && players[0].paused && players.at(-1).srcObject.active,"connect camera");
  await byId("scene-undo").onclick();
  check(scene.modules.zrodloA.media.name==="klip.webm" && !players.at(-1).paused,"undo source");
}
(async()=>{
  const browser=await launch();
  try{
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",err=>errors.push(err.stack));
    page.on("console",msg=>{if(msg.type()==="error") errors.push(msg.text());});
    await page.addInitScript(setup);
    await page.goto(url);
    // ffmpeg -f lavfi -i testsrc2=s=96x54:r=12:d=2 -an -c:v libvpx -b:v 32k -fflags +bitexact -flags:v +bitexact -map_metadata -1 tests/klip.webm
    const bytes=[...require("node:fs").readFileSync(require("node:path").join(__dirname,"klip.webm"))];
    const data={bytes,...await page.evaluate(record,bytes)};
    await page.reload();
    await page.evaluate(missing,data);
    await page.reload();
    await page.evaluate(async({bytes,id})=>{
      const other=document.querySelectorAll(".source-type")[1];
      other.value="file";other.onchange();
      await attach(document.querySelector('[data-channel="b"] .source-options input[type=file]'),bytes);
      const old=players[0].src;
      const revoked=[];
      const original=URL.revokeObjectURL;
      URL.revokeObjectURL=url=>{revoked.push(url);original(url);};
      selectSource("file");
      await attach(document.querySelector(".source-options input[type=file]"),bytes);
      check(!revoked.includes(old),"B still playing");
      selectSource("shapes");
      const prepare=sceneMedia.prepare;
      sceneMedia.prepare=async request=>{await sleep(320);return prepare(request);};
      const ready=recall(id);
      await sleep(250);
      check(byId("scene-notice").textContent.includes("Wczytywanie"),"slow start");
      await ready;
      check(revoked.includes(old) && scene.modules.zrodloA.media?.name==="klip.webm" &&
        scene.params("mikser").crossfade===81 && !byId("scene-missing").textContent,"new session");
    },data);
    await page.reload();
    await page.evaluate(async({bytes,id})=>{
      const transfer=new DataTransfer();
      for(const name of ["klip.webm","drugi.webm"]){
        transfer.items.add(new File([new Uint8Array(bytes)],name,{type:"video/webm",lastModified:12345}));
      }
      const input=byId("clips-input");
      input.files=transfer.files;
      input.onchange();
      check(byId("clips-list").childElementCount===2,"multi-select");
      await recall(id);
      const next=scene.serialize();
      next.modules.zrodloA.media.name="drugi.webm";
      const second=presetLibrary.record("scene","Drugi",next);
      await presetLibrary.write(second,null);
      await recall(second.id);
      check(!byId("scene-missing").textContent && players.length===2 && players[0].paused &&
        scene.modules.zrodloA.media.name==="drugi.webm","switch pooled clip");
      byId("clips-list").lastChild.click();
      check(!players[1].paused && sceneMedia.list().length===1,"remove playing clip");
      await recall(id);
      await recall(second.id);
      check(byId("scene-missing").textContent.includes("drugi.webm") && !players[2].paused,"missing after removal");
    },data);
    assert.deepEqual(errors,[]);
    console.log("WebM",data.bytes.length,"bytes, currentTime",data.t0,data.t1,"pool, missing, camera (synthetic), denial, undo: OK");
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
