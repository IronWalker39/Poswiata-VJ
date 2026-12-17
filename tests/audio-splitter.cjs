"use strict";
const launch=require("./browser.cjs"),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path");
const url=pathToFileURL(path.resolve(__dirname,"../index.html")).href;
async function check(page,width,height,scale){
  const errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  page.on("console",msg=>{if(msg.type()==="error") errors.push(msg.text());});
  await page.goto(url);
  const layout=()=>page.evaluate(()=>{
    const monitor=document.querySelector(".monitor"),rect=monitor.getBoundingClientRect();
    const cards=[...document.querySelectorAll(".band-card")];
    return {width:document.documentElement.scrollWidth,bottom:rect.bottom,overflow:monitor.scrollHeight-monitor.clientHeight,
      cards:cards.length===4 && new Set(cards.map(el=>el.offsetTop)).size===(innerWidth===1280?2:1) && cards.every(el=>el.clientWidth>=el.scrollWidth-1),
      audio:document.querySelector(".audio").scrollWidth<=document.querySelector(".audio").clientWidth};
  });
  for(const [hz,label] of [[3182,"3,18 kHz"],[2400,"2,4 kHz"]]){
    await page.evaluate(hz=>scene.set("audio","split2",hz),hz);
    assert.equal(await page.locator(".band-card h3 button").nth(3).textContent(),label);
    assert.equal(await page.locator("#audio-split2").getAttribute("aria-valuenow"),String(hz));
  }
  assert.equal(await page.locator(".band-card h3 button").last().textContent(),"10 kHz");
  const start=await layout();
  assert.ok(start.width===width && start.bottom<=height && start.overflow<=1 && start.cards && start.audio,JSON.stringify(start));
  await page.locator(".source-type").first().selectOption("file");
  await page.locator(".source-options input[type=file]").first().setInputFiles(path.join(__dirname,"pasma.webm"));
  await page.waitForFunction(()=>!document.querySelector('[value=clipA]').disabled);
  await page.selectOption("#audio-source","clipA");
  await page.click("#audio-start");
  await page.evaluate(()=>{
    byId("audio-chart").scrollIntoView({block:"start"});
    window.changes=0;
    scene.on("audio",()=>changes++);
    window.draws=[];
    const ctx=byId("audio-chart").querySelector("canvas").getContext("2d");
    const fill=ctx.fillRect;
    ctx.fillRect=function(...args){
      if(args[0]===0 && args[1]===0 && args[3]===this.canvas.clientHeight) draws.push(performance.now());
      return fill.apply(this,args);
    };
  });
  await page.waitForFunction(()=>draws.length>2 && audioInput.signals.level>0);
  const axis=await page.locator(".split-axis").boundingBox();
  const shots=[];
  for(const high of [20000,17000]){
    await page.evaluate(hz=>{scene.set("audio","edgeLow",20);scene.set("audio","edgeHigh",hz);},high);
    await page.waitForTimeout(140);
    for(const [key,hz] of [["edgeLow",20],["edgeHigh",high]]){
      const b=await page.locator("#audio-"+key).boundingBox();
      assert.ok(b.x>=axis.x-11.01 && b.x+b.width<=axis.x+axis.width+11.01);
      const measured=20*1000**((b.x+b.width/2-axis.x)/axis.width);
      assert.ok(Math.abs(Math.log2(measured/hz))<1/24);
    }
    if(process.argv.includes("--shots")){
      shots.push((await page.locator("#audio-chart").screenshot()).toString("base64"));
    }
  }
  if(shots.length){
    const sheet=await page.evaluate(async rows=>{
      const c=document.createElement("canvas");
      for(const [i,row] of rows.entries()){
        const img=new Image();img.src="data:image/png;base64,"+row;await img.decode();
        if(!i){c.width=img.width;c.height=img.height*rows.length;}
        c.getContext("2d").drawImage(img,0,i*img.height);
      }
      return c.toDataURL();
    },shots);
    require("node:fs").writeFileSync(path.resolve(__dirname,"../docs/audio-edges-"+width+".png"),Buffer.from(sheet.split(",")[1],"base64"));
  }
  await page.evaluate(()=>{scene.set("audio","edgeLow",40);scene.set("audio","edgeHigh",10000);window.changes=0;});
  const split=page.locator("#audio-split1");
  const box=await split.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+55,y,{steps:10});
  assert.ok(await page.evaluate(()=>!changes && scene.params("audio").split1===250 && !byId("audio-tip").hidden));
  await page.mouse.up();
  assert.ok(await page.evaluate(()=>changes===1 && scene.params("audio").split1>250));
  const freq=await page.evaluate(()=>scene.params("audio").split1);
  assert.ok(Math.abs(Math.log2(freq/(250*1000**(55/axis.width))))<=1/24);
  await page.evaluate(()=>scene.set("mikser","crossfade",77));
  await page.click("#scene-undo");
  assert.ok(await page.evaluate(()=>changes===2 && scene.params("audio").split1===250 && scene.params("mikser").crossfade===77));
  await split.press("ArrowRight");
  assert.equal(await split.getAttribute("aria-valuenow"),"265");
  await split.press("Shift+ArrowRight");
  assert.equal(await split.getAttribute("aria-valuenow"),"530");
  await split.dblclick();
  assert.equal(await split.getAttribute("aria-valuenow"),"250");
  await page.locator("#audio-split2").press("End");
  assert.equal(await page.locator("#audio-split2").getAttribute("aria-valuenow"),"7937");
  await page.locator("#audio-split2").press("Home");
  await page.waitForTimeout(100);
  await page.evaluate(()=>{
    scene.set("audio","split2",2400);
    const el=byId("audio-split1"),b=el.getBoundingClientRect();
    window.dragStart=[b.x+b.width/2,b.y+b.height/2];
  });
  const [dx,dy]=await page.evaluate(()=>dragStart);
  await page.mouse.move(dx,dy);await page.mouse.down();await page.mouse.move(dx-30,dy);
  await page.evaluate(()=>scene.apply(scene.serialize()));
  await page.mouse.up();
  assert.equal(await split.getAttribute("aria-valuenow"),"250");
  await page.locator("#audio-gainBass").press("ArrowLeft");
  assert.equal(await page.evaluate(()=>scene.params("audio").gainBass),99);
  await page.evaluate(()=>byId("scene-undo").click());
  assert.equal(await page.evaluate(()=>scene.params("audio").gainBass),100);
  await page.evaluate(()=>byId("audio-bands").scrollIntoView({block:"end"}));
  assert.ok(await page.evaluate(()=>{
    const box=byId("audio-bands").getBoundingClientRect();
    return box.top>=document.querySelector(".chain").getBoundingClientRect().bottom && box.bottom<=innerHeight+1;
  }));
  const level=page.locator("#audio-gainLevel");
  const rect=await level.boundingBox();
  const prior=await page.evaluate(()=>changes);
  await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);
  await page.mouse.down();
  await page.mouse.move(rect.x+rect.width*.9,rect.y+rect.height/2,{steps:10});
  assert.ok(await page.evaluate(()=>scene.params("audio").gainLevel===100 && byId("audio-gainLevel").valueAsNumber>150));
  await page.mouse.up();
  const gain=await page.evaluate(()=>scene.params("audio").gainLevel);
  assert.ok(gain>150 && await page.evaluate(()=>changes)===prior+1);
  await page.waitForFunction(()=>{
    const card=byId("audio-gainLevel").closest(".band-card");
    return parseFloat(card.querySelector(".peak").style.left)>48 &&
      parseFloat(card.querySelector(".band-meter span").style.transform.slice(7))>.48 &&
      byId("level").value===audioInput.signals.level;
  },null,{timeout:3000});
  await page.evaluate(()=>scene.set("mikser","crossfade",83));
  await page.click("#scene-undo");
  assert.ok(await page.evaluate(()=>scene.params("audio").gainLevel===100 && scene.params("mikser").crossfade===83));
  await page.evaluate(async gain=>{
    scene.set("audio","gainLevel",gain);
    scene.set("audio","attackLevel",95);
    scene.set("audio","releaseLevel",410);
    await byId("scene-save").onclick();
    scene.set("audio","gainLevel",0);
    scene.set("audio","attackLevel",1);
    scene.set("audio","releaseLevel",10);
    await byId("scene-picker").onchange();
  },gain);
  assert.deepEqual(await page.evaluate(()=>["gain","attack","release"].map(k=>byId("audio-"+k+"Level").valueAsNumber)),[gain,95,410]);
  await page.evaluate(()=>document.querySelector(".band-card").scrollIntoView({block:"end"}));
  assert.ok(await page.evaluate(()=>byId("audio-chart").getBoundingClientRect().top>=document.querySelector(".chain").getBoundingClientRect().bottom));
  await page.locator(".band-card h3 button").nth(1).click();
  assert.ok(await split.evaluate(el=>el===document.activeElement));
  await page.evaluate(()=>byId("audio-chart").scrollIntoView({block:"start"}));
  await page.waitForTimeout(1100);
  const sample=async()=>{
    const [now,count,dropped]=await page.evaluate(()=>[performance.now(),draws.length,signalClock.dropped]);
    await page.waitForTimeout(2100);
    return page.evaluate(([t,n,d])=>({ms:Math.round(performance.now()-t),paints:draws.length-n,drops:signalClock.dropped-d,
      level:audioInput.signals.level}),[now,count,dropped]);
  };
  const visible=await sample();
  assert.ok(visible.paints>0 && visible.paints<=Math.ceil(visible.ms*.03));
  await page.evaluate(()=>byId("glitch-tab").click());
  const hidden=await sample();
  assert.equal(hidden.paints,0);assert.ok(hidden.level>.05);
  console.log(width,height,scale,start,{visible,hidden});
  assert.deepEqual(errors,[]);
}
(async()=>{
  const browser=await launch();
  try{
    for(const [width,height,deviceScaleFactor] of [[1280,650,1.5],[2560,1440,1]]){
      const page=await browser.newPage({viewport:{width,height},deviceScaleFactor});
      await check(page,width,height,deviceScaleFactor);
      await page.close();
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
