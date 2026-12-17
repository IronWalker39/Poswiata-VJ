"use strict";
const launch=require("./browser.cjs"),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path");
const url=pathToFileURL(path.resolve(__dirname,"../index.html")).href;
const ids=["zrodloA","rackA","kanalA","zrodloB","rackB","kanalB","mikser","petla","rackProgram","profil"];

async function states(ids){
  const check=(ok,message)=>{if(!ok) throw Error(message);};
  const choose=(id,value)=>{byId(id).value=value;return byId(id).onchange();};
  const flags=()=>ids.map(id=>scene.modules[id].enabled);
  const toggle=id=>document.querySelector('[data-module="'+id+'"] .chain-power');
  const events=[];
  scene.on("*",changed=>events.push([changed,flags().join(),scene.route]));
  const once=fn=>{
    events.length=0;fn();
    check(events.length===1 && events[0][1]===flags().join() && events[0][2]===scene.route,"atomic");
    check(byId("program-route").value===scene.route && ids.every(id=>toggle(id).getAttribute("aria-pressed")===String(scene.modules[id].enabled)),"paint");
  };
  for(const name of ["glitch","mixer","serial"]){
    once(()=>choose("program-route",name));
    check(scene.route===name,"layout");
  }
  await byId("scene-save").onclick();
  for(const id of ids) once(()=>toggle(id).click());
  sceneBar.paint();
  check(byId("scene-dirty").classList.contains("changed"),"dirty");
  check(scene.route==="custom" && byId("return-tap").disabled && byId("return-tap").title,"custom");
  check(toggle("mikser").title.includes("gałąź A"),"bypass A");
  scene.set("profil","profile","ntsc");
  check(byId("chain-clock").textContent==="NTSC 59,94 pól/s","clock");
  const original=flags().join();
  choose("preset","comet");choose("mixer-preset","mix-strobe");
  for(const panel of ["glitcher","mixer"]) scene.apply(scene.panelSnapshot(panel));
  check(flags().join()===original,"panel changed chain");
  for(const id of ["randomize","undo-random","mutate-glitch","undo-random","mixer-random","mixer-undo","mixer-mutate","mixer-undo","randomize","undo-random"]){
    byId(id).click();
    check(flags().join()===original,id);
    if(id==="mixer-undo") byId("lock-chain").checked=true;
  }
  for(const id of ["rackB","petla","profil"]) toggle(id).click();
  check(!byId("return-tap").disabled,"tap");
  await byId("scene-copy").onclick();
  const saved=scene.serialize(),id=byId("scene-picker").value;
  check(saved.route==="custom","custom serialization");
  for(const name of ["serial","mixer","glitch"]){
    once(()=>choose("program-route",name));
    check(scene.route===name && !scene.modules.zrodloA.enabled && !scene.modules.zrodloB.enabled,"source layout "+name);
  }
  once(()=>toggle("zrodloA").click());
  check(scene.route==="glitch","independent mute");
  await choose("scene-picker",id);
  check(!scene.modules.zrodloA.enabled && !scene.modules.zrodloB.enabled,"source recall");
  await byId("scene-undo").onclick();
  check(scene.modules.zrodloA.enabled && !scene.modules.zrodloB.enabled,"source undo");
  toggle("zrodloA").click();
  const previous=scene.serialize();
  for(const key of Object.keys(scene.locks)) scene.locks[key]=true;
  await choose("scene-picker",id);
  check(JSON.stringify(saved)===JSON.stringify(scene.serialize()),"recall");
  await byId("scene-undo").onclick();
  check(JSON.stringify(previous)===JSON.stringify(scene.serialize()),"undo");
  const old=scene.serialize();
  for(const m of Object.values(old.modules)) delete m.enabled;
  scene.apply(old);
  check(scene.route==="glitch" && !scene.modules.petla.enabled,"v3 defaults");
  check(scene.modules.zrodloA.enabled && scene.modules.zrodloB.enabled,"legacy sources");
  for(let n=0;n<(1<<ids.length);n++){
    const data=scene.serialize();
    data.route="custom";
    ids.forEach((id,i)=>data.modules[id].enabled=!!(n&(1<<i)));
    scene.apply(data);
    check(flags().every((v,i)=>v===!!(n&(1<<i))),"switch "+n);
    const before=JSON.stringify(scene.serialize());
    scene.apply(JSON.parse(before));
    check(JSON.stringify(scene.serialize())===before,"round trip "+n);
  }
  scene.set("profil","profile","digital");
  check(byId("chain-clock").textContent==="Cyfrowy 50 pól/s","digital");
}
async function ui(page){
  const stage=id=>page.locator('[data-module="'+id+'"]');
  const bar=page.locator(".chain");
  const power=id=>stage(id).locator(".chain-power");
  assert.equal(await bar.locator(".chain-stage").count(),ids.length);
  assert.equal(await bar.locator(".chain-power svg").count(),ids.length);
  assert.deepEqual(await page.locator(".lane h3").evaluateAll(nodes=>nodes.map(el=>el.firstChild.textContent.trim())),["Glitcher A","Glitcher B","Glitcher Program"]);
  for(const lane of ["A","B"]){
    const source=page.locator('.source[data-channel="'+lane.toLowerCase()+'"]');
    assert.equal((await source.locator("h2").textContent()).trim(),"Źródło "+lane);
    assert.equal(await source.locator("canvas").getAttribute("aria-label"),"Podgląd źródła "+lane);
  }
  assert.equal(await page.locator("#analog-title").textContent(),"Presety Miksera");
  assert.equal(await page.locator(".monitor h2").textContent(),"WYJŚCIE");
  assert.equal(await page.locator(".monitor .footer").getByText("WYJŚCIE").count(),0);
  assert.ok(await page.locator(".monitor .bar #chain-clock").isVisible());
  assert.equal(await bar.locator("input,small,[draggable=true]").count(),0);
  assert.ok(await page.evaluate(()=>document.querySelector("header").nextElementSibling.matches(".chain")
    && document.querySelector(".chain").nextElementSibling.matches(".workspace")));
  await page.evaluate(async()=>{
    byId("scene-picker").value=sceneCatalog[1].id;
    await byId("scene-picker").onchange();
  });
  const appearance=()=>bar.locator(".chain-stage").evaluateAll(nodes=>nodes.map(node=>{
    const power=node.querySelector(".chain-power"),open=node.querySelector(".chain-open");
    const color=(el,key)=>getComputedStyle(el)[key];
    return {icon:color(power,"color"),name:color(open,"color"),bg:color(node,"backgroundColor"),
      rim:color(node,"borderColor"),button:color(power,"backgroundColor"),edge:color(power,"borderColor")};
  }));
  for(const width of [320,390,760,761,1024,1440]){
    await page.setViewportSize({width,height:900});
    await page.selectOption("#program-route","serial");
    for(const id of ["zrodloA","zrodloB"]) if(await power(id).getAttribute("aria-pressed")==="false") await power(id).click();
    const on=await appearance();
    assert.equal(on[0].name,"rgb(216, 250, 97)");
    assert.equal(on[3].name,"rgb(253, 137, 198)");
    await page.locator("#program-route").focus();
    for(const id of ids){
      await page.keyboard.press("Tab");
      assert.ok(await stage(id).locator(".chain-open").evaluate(el=>el===document.activeElement));
      await page.keyboard.press("Tab");
      assert.ok(await power(id).evaluate(el=>el===document.activeElement && !!el.getAttribute("aria-label")));
      assert.equal(await power(id).getAttribute("aria-pressed"),"true");
      await page.keyboard.press("Space");
      assert.equal(await power(id).getAttribute("aria-pressed"),"false");
    }
    const off=await appearance();
    for(const [i,style] of off.entries()){
      assert.equal(on[i].icon,"rgb(216, 250, 97)");
      assert.equal(style.icon,"rgb(253, 137, 198)");
      for(const key of ["name","bg","rim","button","edge"]) assert.notEqual(on[i][key],style[key]);
      const brightness=c=>c.match(/\d+/g).reduce((a,v)=>a+Number(v),0);
      assert.ok(brightness(style.bg)<brightness(on[i].bg) && brightness(style.name)<brightness(on[i].name));
    }
    assert.doesNotMatch(await bar.innerText(),/wył\.|bypass|poza trasą|tylko A|dodaj|zamień|usuń/i);
    assert.equal(await page.locator("#program-route").inputValue(),"custom");
    const selectors=[".source",".lane","#analog-sections fieldset",".source",".lane","#analog-sections fieldset",".mix",
      "#analog-sections fieldset",".lane","#signal-panel"];
    for(const [i,id] of ids.entries()){
      const open=stage(id).locator(".chain-open");
      if(i===0) await open.press("Enter");
      else await open.click();
      const dest=page.locator(selectors[i]).nth([0,0,0,1,1,1,0,2,2,0][i]);
      assert.equal(await open.getAttribute("aria-current"),"true");
      assert.equal(await stage(id).evaluate(el=>getComputedStyle(el).borderTopColor),"rgb(216, 250, 97)");
      assert.equal(await page.locator(".chain-target").count(),1);
      assert.ok(await dest.evaluate((el,id)=>{
        const chain=document.querySelector(".chain"),rect=chain.getBoundingClientRect();
        const header=document.querySelector("header").getBoundingClientRect();
        const group=id==="profil"?[el]:id.startsWith("zrodlo")?document.querySelectorAll(".source"):id.startsWith("rack")?document.querySelectorAll(".lane"):
          document.querySelectorAll(".mix,#analog-sections fieldset");
        const top=el.getBoundingClientRect().top;
        return [...group].every(e=>e.getClientRects().length && e.scrollWidth<=e.clientWidth+1)
          && (id!=="profil" || el.open) && el===document.activeElement && el.classList.contains("chain-target")
          && top>=rect.bottom-1 && top<innerHeight && Math.abs(rect.top-header.bottom)<=1
          && el.classList.contains("chain-muted")
          && getComputedStyle(el.querySelector(":scope > :not(h2,h3,legend,summary)")).filter==="grayscale(1)"
          && document.body.scrollWidth<=document.body.clientWidth
          && document.documentElement.scrollWidth<=innerWidth && chain.scrollWidth<=chain.clientWidth
          && [...chain.querySelectorAll("button")].every(b=>b.scrollWidth<=b.clientWidth+1);
      },id),width+" "+id);
      assert.equal(await power(id).getAttribute("aria-pressed"),"false");
      if(id!=="profil"){
        const mirror=dest.locator(".chain-power");
        assert.equal(await mirror.getAttribute("aria-pressed"),"false");
        await mirror.click();
        assert.ok(await dest.evaluate(el=>!el.classList.contains('chain-muted')));
        assert.equal(await power(id).getAttribute("aria-pressed"),"true");
        await power(id).click();
        assert.equal(await mirror.getAttribute("aria-pressed"),"false");
      }
    }
    if(width===320){
      const wider=await page.addStyleTag({content:'body{font-family:"Courier New",monospace}'});
      await stage("rackA").locator(".chain-open").click();
      assert.ok(await page.evaluate(()=>document.body.scrollWidth===320 && document.querySelector(".patch").getBoundingClientRect().right<=320));
      await wider.evaluate(el=>el.remove());
    }
    if(width===1024){
      const wider=await page.addStyleTag({content:'body{font-family:"Courier New",monospace}'});
      await stage("zrodloA").locator(".chain-open").click();
      // Even if scrollWidth fits, the longest option can push the grid into its padding.
      for(const source of await page.locator(".source").all()){
        assert.ok(await source.evaluate(el=>{
          const rect=el.getBoundingClientRect(),style=getComputedStyle(el);
          const right=rect.right-parseFloat(style.borderRightWidth)-parseFloat(style.paddingRight);
          return el.scrollWidth===el.clientWidth && [...el.querySelectorAll("h2,canvas,:scope>label,.source-type")]
            .every(child=>child.getBoundingClientRect().right<=right+0.5);
        }),"1024 source content box");
      }
      await wider.evaluate(el=>el.remove());
    }
    if(width===1440){
      // Reopen the group from the output panel without changing a switch.
      await stage("rackA").locator(".chain-open").click();
      const tops=await page.locator(".lane").evaluateAll(els=>els.map(el=>el.getBoundingClientRect().top));
      assert.equal(new Set(tops).size,1);
    }
    await page.locator("#inputs-tab").click();
    assert.equal(await bar.locator("[aria-current=true]").count(),0);
    await page.locator("#signal-panel summary").click();
  }
}
(async()=>{
  const browser=await launch();
  try{
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(m.type()==="error") errors.push(m.text());});
    await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
    await page.goto(url);
    await page.evaluate(states,ids);
    await page.reload();
    await ui(page);
    await page.addInitScript(()=>{
      const old=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(t,...args){return t==="webgl2"?null:old.call(this,t,...args);};
    });
    await page.reload();
    assert.equal(await page.locator(".chain .chain-power:disabled").count(),9);
    assert.equal(await page.locator(".chain .chain-stage[title*=WebGL2] .chain-open:disabled").count(),9);
    await page.locator('[data-module="mikser"] .chain-power').click();
    assert.ok(await page.evaluate(()=>{
      scene.set("mikser","crossfade",100);
      scene.set("mikser","glitch",100);
      scene.set("mikser","scan",100);
      renderField({time:.02,number:1,parity:1,dtMs:20});
      const a=channelA.frame.getContext("2d").getImageData(0,0,width,height).data;
      return ctx.getImageData(0,0,width,height).data.every((v,i)=>v===a[i]);
    }));
    assert.deepEqual(errors,[]);
    console.log("1024 switch combinations, atomic updates, panel isolation, gestures, undo, keyboard, 6 widths, focus and 2D bypass: OK");
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
