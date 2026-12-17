"use strict";
const launch=require("./browser.cjs"),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path");
const file=process.argv[2]||path.join(__dirname,"klip.webm");

async function rangeTest(){
  const v=players[0],ctx=document.createElement("canvas").getContext("2d",{willReadFrequently:true});
  const orig=renderField,before=signalClock.dropped,t0=performance.now();
  let black=0,fields=0,over=0,overlap=0,pending;
  const loops=[];
  v.addEventListener("seeked",()=>{if(pending && !pending.seeked) pending.seeked=performance.now()-pending.at;});
  await new Promise(resolve=>{
    renderField=f=>{
      const t=v.currentTime,seeking=v.seeking;
      over=Math.max(over,t-1.42,.42-t);
      orig(f);
      if(!seeking && v.seeking){
        if(pending && !pending.seeked) overlap++;
        pending={at:performance.now()};
        loops.push(pending);
        const row=pending;
        v.requestVideoFrameCallback((now,metadata)=>{
          if(metadata.mediaTime<1) row.frame=performance.now()-row.at;
        });
      }
      ctx.drawImage(channelA.frame,0,0,48,27);
      if(!new Uint32Array(ctx.getImageData(0,0,48,27).data.buffer).some(x=>x&0xffffff)) black++;
      fields++;
      if(performance.now()-t0>=10000){renderField=orig;resolve();}
    };
  });
  const ms=performance.now()-t0,dropped=signalClock.dropped-before;
  await new Promise(resolve=>setTimeout(resolve,200));
  return {ms,fields,dropped,black,overlap,overMs:over*1000,loops:loops.length,
    seeked:loops.map(r=>r.seeked),firstFrame:loops.map(r=>r.frame)};
}
(async()=>{
  const b=await launch();
  try{
    const p=await b.newPage(),errors=[];
    p.on("pageerror",err=>errors.push(err.message));
    await p.addInitScript(()=>{
      window.players=[];
      const play=HTMLVideoElement.prototype.play;
      HTMLVideoElement.prototype.play=function(){
        if(!players.includes(this)) players.push(this);
        return play.call(this);
      };
    });
    await p.goto(pathToFileURL(path.resolve(__dirname,"../index.html")).href);
    await p.evaluate(()=>scene.set("profil","profile","pal"));
    await p.locator(".source-type").first().selectOption("file");
    await p.locator(".source-options input[type=file]").first().setInputFiles(file);
    await p.click(".clip-play");
    await p.locator(".clip-controls label input").press("End");
    assert.ok(await p.evaluate(()=>players[0].paused && players[0].playbackRate===4 && players[0].preservesPitch));
    await p.locator(".clip-controls label input").dblclick();
    await p.locator(".clip-buttons [aria-disabled=true]").first().click({force:true});
    assert.match(await p.locator(".source .feedback").first().textContent(),/jeszcze niedostępne/);
    await p.evaluate(async()=>{
      const v=players[0];
      const move=(selector,t)=>{
        const el=document.querySelector(selector);el.value=t;el.oninput();
      };
      move(".clip-in",.42);move(".clip-out",1.42);move(".clip-position",.94);
      await byId("scene-save").onclick();
      const id=byId("scene-picker").value;
      scene.set("zrodloA","clipSpeed",2);
      scene.set("zrodloA","clipOut",.7);
      await byId("scene-picker").onchange();
      if(players.length!==1 || !v.paused || v.playbackRate!==1 || Math.abs(v.currentTime-.42)>.01 ||
          scene.params("zrodloA").clipOut!==1.42 || byId("scene-picker").value!==id) throw Error("same player");
      if(v.seeking) await new Promise(r=>v.onseeked=r);
    });
    await p.click(".clip-play");
    await p.waitForTimeout(1250);
    const result=await p.evaluate(rangeTest);
    console.log(path.basename(file),JSON.stringify(result));
    assert.ok(result.loops>=8 && !result.black && !result.overlap);
    assert.ok(result.overMs<=(file.endsWith(".mp4")?54:104));
    assert.ok(result.seeked.filter(Number.isFinite).length>=8 && result.firstFrame.filter(Number.isFinite).length>=8);
    for(const clipIn of [.42,20]){
      const outcome=await p.evaluate(async clipIn=>{
        const data=scene.serialize();
        Object.assign(data.modules.zrodloA.params,{clipIn,clipOut:25});
        const row=presetLibrary.record("scene","Dłuższy plik",data);
        await presetLibrary.write(row,null);
        byId("scene-picker").value=row.id;
        await byId("scene-picker").onchange();
        sceneBar.paint();
        const read=()=>{const {clipIn,clipOut}=scene.serialize().modules.zrodloA.params;return [clipIn,clipOut];};
        const left=document.querySelector(".clip-in"),right=document.querySelector(".clip-out");
        const saved=read(),dirty=byId("scene-dirty").textContent;
        const local=[left.valueAsNumber,Math.abs(right.valueAsNumber-players[0].duration)<.001];
        const warning=document.querySelector(".source .feedback").textContent.includes("Pusty zakres");
        right.value=1.5;right.oninput();
        sceneBar.paint();
        return {saved,dirty,local,warning,edited:read(),changed:byId("scene-dirty").classList.contains("changed")};
      },clipIn);
      const start=clipIn===20?0:clipIn;
      assert.deepEqual(outcome,{saved:[clipIn,25],dirty:"",local:[start,true],warning:clipIn===20,edited:[start,1.5],changed:true});
    }
    console.log("Short clip: partial and empty ranges preserved until edit");
    assert.deepEqual(errors,[]);
  }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
