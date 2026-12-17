"use strict";
const launch=require("./browser.cjs");
const observe=require("./slad-webgl.cjs");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const url=pathToFileURL(require("node:path").resolve(__dirname,"../index.html")).href;

function targets(){
  const choose=(id,value)=>{byId(id).value=value;byId(id).onchange();};
  scene.apply(sceneCatalog[0].payload);
  const a=scene.serialize();
  choose("preset","comet");
  choose("mixer-preset","mix-strobe");
  const b=scene.serialize();
  b.modules.petla.params.divider=4;
  const fx=b.modules.rackProgram.effects[0];
  fx.params.divider=4;
  fx.modulation={};
  b.modules.mikser.params.crossfade=17;
  return [a,b];
}

async function capture({target,variant,live}){
  const check=(ok,message)=>{if(!ok) throw Error(message);};
  const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),n=>n.toString(16).padStart(2,"0")).join("");
  const hash=v=>digest(new TextEncoder().encode(JSON.stringify(v)));
  const gl=byId("gpu").getContext("webgl2"), rgba=new Uint8Array(960*540*4);
  const trace=[],pixels=[],states=[],writes=[];
  let nextSettings;
  if(!live && variant){
    scene.set("zrodloA","source","generator");
    scene.set("mikser","mask","bars");
    scene.set("petla","rotation",2);
    scene.set("profil","profile","ntsc");
    byId("preset").value="echo";
    byId("preset").onchange();
  }
  scene.apply(target);
  videoEngine.clearAnalog();
  videoEngine.clearFeedback();
  const settings=scene.serialize();
  states.push(settings);
  const fx=settings.modules.rackProgram.effects[0];
  if(live){
    // Identical history and held signals. Compare a full recall with
    // changing exactly the same controls between fields 11 and 12.
    patch.advance=()=>{};
    check(fx.type==="feedback","feedback");
    const next=structuredClone(settings);
    next.modules.mikser.params.crossfade=84;
    next.modules.petla.params.returnLevel=.41;
    next.modules.rackProgram.effects[0].params.amount=.39;
    nextSettings=next;
  }
  takeTrace();
  for(let n=1;n<=(live?20:8);n++){
    if(live && n===12){
      if(variant) scene.apply(nextSettings);
      else {
        scene.set("mikser","crossfade",84);
        scene.set("petla","returnLevel",.41);
        scene.setEffect("rackProgram",fx.id,"amount",.39);
      }
      states.push(scene.serialize());
    }
    renderField({time:n/50,number:n,parity:n%2,dtMs:20});
    videoEngine.present();
    gl.readPixels(0,0,960,540,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    pixels.push(digest(rgba));
    const calls=takeTrace();
    trace.push(calls);
    if(live){
      const draws=calls.filter(c=>c[0]==="draw");
      const mode=k=>draws.find(c=>c[3].mode[0]===k);
      check(mode(20)[3].a[0]===Math.fround(n<12?.17:.84),"fader "+n);
      check(mode(10)[3].a[0]===Math.fround(n<12?fx.params.amount:.39),"feedback "+n);
      check(mode(23)[3].a[0]===Math.fround(n<12?settings.modules.petla.params.returnLevel:.41),"analog "+n);
      if(n>=11) check(!calls.some(c=>["free","allocate","clear"].includes(c[0])),"memory "+n);
      const written=k=>draws.some(c=>c[3].mode[0]===0 && c[1][0]===mode(k)[2][1][0]);
      if(written(23)) writes.push("a"+n);
      if(written(10)) writes.push("f"+n);
    }
  }
  if(live){
    const changed=scene.serialize();
    changed.modules.rackProgram.effects[0].id="replacement";
    scene.apply(changed);
    renderField({time:.42,number:21,parity:1,dtMs:20});
    const calls=takeTrace();
    check(calls.some(c=>c[0]==="free") && calls.some(c=>c[0]==="allocate"),"fresh history");
    byId("preset").value="comet";
    byId("preset").onchange();
    check(takeTrace().some(c=>c[0]==="free"),"replace effect");
  }
  check(gl.getError()===gl.NO_ERROR && !gl.isContextLost(),"gl");
  return {format:videoEngine.historyFormat,state:await hash(states),pixels:await Promise.all(pixels),trace:await hash(trace),writes};
}

async function program(){
  const original=renderField, fields=[],frames=[];
  renderField=field=>{fields.push(field);original(field);};
  const tick=ms=>{
    performance.now=()=>ms;
    try{render();}finally{delete performance.now;}
    if(!fields.length) return;
    const c=document.createElement("canvas");
    c.width=960;c.height=540;
    const ctx=c.getContext("2d");
    ctx.drawImage(gpuCanvas,0,0);
    const local=ctx.getImageData(0,0,960,540).data;
    ctx.drawImage(detachedOutput.canvas,0,0);
    const popup=ctx.getImageData(0,0,960,540).data;
    if(!popup.every((v,i)=>v===local[i])) throw Error("Program "+ms);
    frames.push(c.toDataURL());
  };
  scene.set("profil","profile","ntsc");
  scene.set("mikser","crossfade",100);
  await byId("scene-save").onclick();
  const id=byId("scene-picker").value;
  scene.set("profil","profile","pal");
  scene.set("mikser","crossfade",0);
  tick(0);tick(39);
  byId("scene-picker").value=id;
  await byId("scene-picker").onchange();
  tick(40);tick(56);
  await byId("scene-undo").onclick();
  tick(60);tick(94);
  if(frames[0]===frames[1] || frames[2]!==frames[3]) throw Error("Program timing");
  return fields.map(f=>[f.number,f.parity,Math.round(f.time*1e6)]);
}

(async()=>{
  const browser=await launch();
  try{
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",err=>errors.push(err.stack));
    page.on("console",msg=>{if(msg.type()==="error") errors.push(msg.text());});
    await page.addInitScript(observe);
    await page.goto(url);
    const scenes=await page.evaluate(targets);
    for(const format of ["RGBA16F","RGBA8"]){
      const start=()=>page.goto(url+(format==="RGBA8"?"?history=rgba8":""));
      async function pair(target,live=false){
        await start();
        const reference=await page.evaluate(capture,{target,live,variant:false});
        assert.equal(reference.format,format);
        await start();
        const result=await page.evaluate(capture,{target,live,variant:true});
        assert.deepEqual(result,reference);
        // f1 seeds a newly allocated texture before the first feedback draw.
        if(live) assert.deepEqual(result.writes,["f1","a4","a8","f8","a12","a16","f16","a20"]);
      }
      for(const scene of scenes) for(const route of ["mixer","serial","glitch"]) await pair({...scene,route});
      await pair({...scenes[1],route:"serial"},true);
      console.log(format,"2 scenes × 3 routes × 8 fields + 20 live, pixels, trace, uniforms, divider, IDs: OK");
      await start();
      const popup=page.waitForEvent("popup");
      await page.evaluate(()=>byId("popout").click());
      const screen=await popup;
      await screen.setViewportSize({width:960,height:540});
      assert.deepEqual(await page.evaluate(program),[[1,1,20000],[2,0,36683],[3,1,53367],[4,0,73367],[5,1,93367]]);
      await screen.close();
      console.log(format,"Program, PAL → NTSC → PAL, 0/1/2 fields: OK");
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
