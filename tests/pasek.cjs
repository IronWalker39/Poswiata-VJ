"use strict";
const launch=require("./browser.cjs");
const assert=require("node:assert/strict");
const {readFile}=require("node:fs/promises");
const {pathToFileURL}=require("node:url");
const url=pathToFileURL(require("node:path").resolve(__dirname,"../index.html")).href;

async function controls(){
  const ui=id=>document.getElementById(id);
  const check=(ok,message)=>{if(!ok) throw Error(message);};
  const same=(a,b,message)=>check(JSON.stringify(a)===JSON.stringify(b),message);
  const dirty=()=>{sceneBar.paint();return ui("scene-dirty").classList.contains("changed");};
  const choose=(id,value)=>{
    const el=ui(id);
    el.value=value;
    check(el.value===value,"option "+value);
    return el.onchange();
  };
  const load=value=>choose("scene-picker",value);
  const active=()=>ui("scene-picker").value;
  const row=()=>presetLibrary.read().find(r=>r.id===active());
  const press=id=>ui("scene-"+id).onclick();
  const factory=sceneCatalog[0].id;
  check(ui("scene-undo").disabled && ui("scene-dirty").textContent==="bez zapisu","start");
  check(!Object.values(scene.locks).some(Boolean),"locks");
  await load(factory);
  check(ui("scene-delete").disabled && ui("scene-prev").disabled && ui("scene-rename").disabled,"factory");
  choose("preset","comet");
  choose("mixer-preset","mix-strobe");
  choose("signal-profile","ntsc");
  choose("program-route","glitch");
  scene.set("zrodloA","source","generator");
  scene.set("zrodloB","source","copy-a");
  check(dirty(),"panel");
  const saved=scene.serialize();
  ui("scene-name").value="Żółć";
  await press("save");
  const id=active();
  check(id!==factory && !dirty() && row().kind==="scene","factory copy");
  same(row().payload,saved,"saved full");
  await load(factory);
  await load(id);
  same(scene.serialize(),saved,"round trip");
  check(!dirty(),"recall");
  await press("copy");
  const copy=active();
  check(copy!==id && row().name==="Żółć (kopia)","copy");
  ui("scene-name").value="Łódź";
  await press("rename");
  check(active()===copy && row().name==="Łódź","rename");
  same([...ui("scene-user").children].map(o=>o.value),[copy,id],"order pl");
  press("next");
  check(active()===id && ui("scene-next").disabled,"last");
  press("prev");
  check(active()===copy,"previous");
  ui("crossfade").value=17;
  ui("crossfade").dispatchEvent(new Event("input"));
  check(dirty(),"slider");
  const before=scene.serialize();
  const content=row().payload;
  const calls=[];
  scene.on("*",ids=>calls.push(ids));
  await press("delete");
  sceneBar.paint();
  const deleted=presetLibrary.read().find(r=>r.id===copy);
  check(!active() && !!Date.parse(deleted.deleted) && ui("scene-dirty").textContent==="bez zapisu","trash");
  same([...ui("scene-user").children].map(o=>o.value),[id],"removed from choices");
  same(scene.serialize(),before,"delete keeps live scene");
  await ui("scene-notice").querySelector("button").onclick();
  check(active()===copy && !row().deleted && dirty() && !calls.length,"restore without recall");
  same(row().payload,content,"restored payload");
  await press("save");
  check(active()===copy && !dirty(),"overwrite");
  same(row().payload,before,"overwrite content");
  for(const [action,undo] of [["mixer-random","mixer-undo"],["mixer-mutate","mixer-undo"],
    ["randomize","undo-random"],["mutate-glitch","undo-random"]]){
    ui(action).click();
    check(dirty(),action);
    ui(undo).click();
    check(!dirty(),undo);
  }
  choose("preset","clean");
  check(dirty(),"panel preset");
  ui("mixer-mutate").click();
  await press("undo");
  check(!dirty() && ui("scene-undo").disabled && ui("mixer-undo").disabled,"independent undo");
  same(scene.serialize(),before,"undo panel");
  await load(factory);
  await press("undo");
  check(!dirty() && active()===copy,"undo full");
  same(scene.serialize(),before,"undo full state");
  const original=Storage.prototype.setItem;
  scene.set("mikser","crossfade",94);
  try{
    Storage.prototype.setItem=()=>{throw Error("quota");};
    await press("save");
    check(dirty() && ui("scene-notice").textContent.includes("quota"),"failure");
    same(row().payload,before,"storage rollback");
  }finally{Storage.prototype.setItem=original;}
  const saving=press("save");
  scene.set("mikser","crossfade",14);
  await saving;
  check(dirty() && row().payload.modules.mikser.params.crossfade===94,"edit while saving");
  await load(copy);
  return row();
}

async function locksAndScopes(){
  const ui=id=>document.getElementById(id);
  const choose=(id,value)=>{ui(id).value=value;return ui(id).onchange();};
  const check=(ok,msg)=>{if(!ok) throw Error(msg);};
  const same=(a,b,msg)=>check(JSON.stringify(a)===JSON.stringify(b),msg);
  const snapshot=()=>scene.serialize();
  choose("preset","comet");
  const target=snapshot(), initial=snapshot();
  const m=initial.modules;
  Object.assign(m.mikser.params,{crossfade:78,mask:"diamond",size:.5,invert:true,blend:"subtract",scan:22,glitch:2});
  Object.assign(m.petla.params,{speed:.46,divider:4,rotation:2});
  Object.assign(m.rackProgram.effects[0].params,{speed:.46,divider:4,rotation:2});
  m.rackProgram.effects[0].modulation.speed=[{source:"m1",depth:.23}];
  m.zrodloA.layers[0].size=.22;
  m.zrodloB.params.source="copy-a";
  m.zrodloB.future=true;
  initial.route="serial";
  for(const id of PoswiataModules.rackIds) m[id].enabled=true;
  await ui("scene-save").onclick();
  const id=ui("scene-picker").value;
  const keys=Object.keys(scene.locks);
  for(const list of [...keys.map(k=>[k]),keys]){
    for(const k of keys) if(scene.locks[k]!==list.includes(k)) ui("scene-lock-"+k).click();
    scene.apply(initial);
    const before=snapshot().modules;
    await choose("scene-picker",id);
    const expected=structuredClone(target), e=expected.modules;
    if(scene.locks.zrodla) for(const key of ["zrodloA","zrodloB"]) e[key]=before[key];
    if(scene.locks.fader) e.mikser.params.crossfade=78;
    if(scene.locks.maska) Object.assign(e.mikser.params,{mask:"diamond",size:.5,invert:true});
    if(scene.locks.tempo){
      for(const module of [e.petla,e.rackProgram.effects[0]]) Object.assign(module.params,{speed:.46,divider:4});
      e.rackProgram.effects[0].modulation.speed=before.rackProgram.effects[0].modulation.speed;
    }
    same(snapshot(),expected,"locks "+list);
    sceneBar.paint();
    check(ui("scene-dirty").textContent==="","locked baseline");
    await ui("scene-undo").onclick();
    same(snapshot(),initial,"undo "+list);
  }
  choose("preset","comet");
  const tempo=()=>scene.serialize().modules.rackProgram.effects.map(f=>[f.params.speed,f.params.divider,f.modulation.speed]);
  same(tempo()[0],[.46,4,[{source:"m1",depth:.23}]],"recipe tempo");
  const multi=snapshot(), first=multi.modules.rackProgram.effects[0];
  const fx=(id,speed)=>({...first,id,params:{...first.params,speed},modulation:{}});
  multi.modules.rackProgram.effects.push(fx("second",.76));
  scene.apply(multi);
  multi.modules.rackProgram.effects=[fx("new",.25),fx(first.id,.3),fx("third",.5)];
  scene.apply(multi,{locks:scene.locks});
  same(tempo(),[[.76,4,undefined],[.46,4,[{source:"m1",depth:.23}]],[.5,4,undefined]],"ID before ordinal");
  for(const k of keys) ui("scene-lock-"+k).click();
  scene.apply(target);
  for(const [panel,save,picker,ids] of [
    ["glitcher","save-local-preset","preset",["rackA","rackB","rackProgram"]],
    ["mixer","mixer-save","mixer-preset",["kanalA","kanalB","petla","mikser"]]
  ]){
    scene.apply(target);
    await ui(save).onclick();
    const id=ui(picker).value;
    const row=presetLibrary.read().find(r=>r.id===id);
    check(row.kind==="module" && row.payload.panel===panel && row.payload.scope==="partial","envelope");
    same(Object.keys(row.payload.modules),ids,"scope "+panel);
    scene.apply(initial);
    const expected=snapshot();
    for(const key of ids){
      if(key==="mikser") Object.assign(expected.modules[key].params,row.payload.modules[key].params);
      else expected.modules[key]={...target.modules[key],enabled:expected.modules[key].enabled};
    }
    // The Glitcher panel carries the modulator slots (former LFO 1/2), not the macros.
    if(panel==="glitcher") expected.modulators.slots=target.modulators.slots;
    choose(picker,id);
    same(snapshot(),expected,"panel "+panel);
    check(snapshot().modules.mikser.params.blend==="subtract","blend");
    for(const extra of [{route:"glitch"},{signal:{profile:"pal"}},{modules:{profil:target.modules.profil}}]){
      let failed=false;
      try{scene.apply({...row.payload,...extra});}catch{failed=true;}
      check(failed,"reject foreign data");
      same(snapshot(),expected,"atomic");
    }
    for(const k of keys) ui("scene-lock-"+k).click();
    scene.apply(initial);
    choose(picker,id);
    const now=snapshot().modules;
    check(now.mikser.params.crossfade===78 && now.mikser.params.mask==="diamond" && now.petla.params.divider===4,"panel locks");
    same(tempo()[0],[.46,4,[{source:"m1",depth:.23}]],"panel tempo");
    for(const k of keys) ui("scene-lock-"+k).click();
  }
  scene.apply({format:target.format,version:3,scope:"partial",panel:"mixer",modules:{
    mikser:{...m.mikser,params:{crossfade:53}}
  }});
  check(scene.params("mikser").blend==="subtract" && scene.params("mikser").crossfade===53,"fader only");
  for(const k of keys) ui("scene-lock-"+k).click();
}

(async()=>{
  const browser=await launch();
  try{
    const context=await browser.newContext(),page=await context.newPage(),errors=[];
    page.on("pageerror",err=>errors.push(err.stack));
    page.on("console",msg=>{if(msg.type()==="error") errors.push(msg.text());});
    await page.addInitScript(()=>{
      window.layoutFrame=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=()=>0;
    });
    await page.goto(url);
    const row=await page.evaluate(controls);
    const download=page.waitForEvent("download");
    await page.evaluate(()=>byId("scene-export").click());
    const buffer=await readFile(await (await download).path());
    const exported=JSON.parse(buffer);
    assert.deepEqual(exported.payload,row.payload);
    assert.equal(exported.id,row.id);
    await page.locator("#scene-import").setInputFiles({name:"copy.json",mimeType:"application/json",buffer});
    await page.waitForFunction(()=>byId("scene-notice").textContent.includes("kopię"),null,{polling:25,timeout:3000});
    assert.notEqual(await page.locator("#scene-picker").inputValue(),row.id);
    assert.deepEqual(await page.evaluate(()=>scene.serialize()),row.payload);
    const other=await page.context().newPage();
    await other.goto(url);
    await other.click("#library-toggle");
    await other.locator('.library-row[data-id="'+row.id+'"]').getByRole("button",{name:row.name,exact:true}).click();
    await page.evaluate(id=>{byId("scene-picker").value=id;return byId("scene-picker").onchange();},row.id);
    await page.evaluate(()=>byId("scene-delete").onclick());
    await other.evaluate(()=>byId("scene-save").onclick());
    assert.match(await other.locator("#scene-notice").textContent(),/zmienił|kopi/);
    await other.reload();
    assert.equal(await other.locator('#scene-user option[value="'+row.id+'"]').count(),0);
    await other.close();
    await page.reload();
    await page.evaluate(locksAndScopes);
    await page.reload();
    assert.deepEqual(await page.evaluate(()=>Object.values(scene.locks)),[true,true,true,true]);
    for(const width of [320,390,470,760,1024,1280,1440]){
      await page.setViewportSize({width,height:800});
      assert.ok(await page.evaluate(async()=>{
        const bar=byId("scene-bar");
        byId("scene-menu").open=true;
        // ResizeObserver positions the menu after layout. Only rendering
        // of the app itself is frozen for this test.
        await new Promise(resolve=>layoutFrame(()=>layoutFrame(resolve)));
        const menu=document.querySelector("#scene-menu div").getBoundingClientRect();
        return bar.getBoundingClientRect().right<=innerWidth && bar.scrollWidth<=bar.clientWidth+1 &&
          menu.left>=0 && menu.right<=innerWidth;
      }),"width "+width);
    }
    assert.deepEqual(errors,[]);
    const warnings=[];
    page.on("console",m=>{if(m.type()==="warning") warnings.push(m.text());});
    await page.addInitScript(()=>{
      const original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type==="webgl2"?null:original.call(this,type,...args);
      };
    });
    await page.reload();
    assert.ok(await page.evaluate(()=>byId("scene-bar").hidden && byId("scene-notice").textContent.includes("2D")));
    assert.ok(await page.evaluate(()=>{
      renderField({number:1,parity:1,time:.02,dtMs:20});
      return !output.hidden && ctx.getImageData(0,0,960,540).data.some((v,i)=>i%4!==3 && v>0);
    }));
    assert.deepEqual(errors,[]);
    assert.ok(warnings.some(text=>text.includes("WebGL2 jest niedostępny")));
    console.log("Scene bar, v3 round trip, undo, storage, locks, scopes, 320–1440 px, 2D: OK");
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
