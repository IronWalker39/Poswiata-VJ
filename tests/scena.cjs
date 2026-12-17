"use strict";

const assert=require("node:assert/strict");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const launch=require("./browser.cjs");
const observe=require("./slad-webgl.cjs");

function contract() {
  const {moduleTypes,effectParams,validateGraph}=PoswiataModules;
  const check=(ok,message)=>{if(!ok) throw Error(message);};
  const rejects=(fn,message)=>{
    try {fn();} catch(err){ if(message && !err.message.includes(message)) throw err;return; }
    throw Error("Expected rejection: "+message);
  };
  const initial=scene.serialize();
  for(const [id,m] of Object.entries(initial.modules)){
    const def=moduleTypes.get(m.type);
    check(JSON.stringify(m)===JSON.stringify({...def.createState(id),enabled:!PoswiataModules.rackIds.includes(id)}),"initial "+id);
    check(JSON.stringify(m)===JSON.stringify(def.validateState(m,id)),"validation "+id);
    check(def.inputs.every(p=>["obraz","maska","sygnal","frame"].includes(p.kind)),id);
    for(const field of def.params){
      check(Object.hasOwn(m.params,field.key),field.key);
      check(field.type!=="wybor"||field.options.some(o=>o.value===field.default),field.key);
    }
  }
  // Frozen facts from v0.2, independent of the declaration consumed by the UI.
  const switches={displace:[2],ram:[2,3,4,5,8],keyer:[3,4,5,9],wipe:[3,8,9],enhancer:[8],injection:[4,8],
    // Phase 7: choices of the new digital effects.
    bitcrush:[2,3],macroblock:[0],pixelsort:[0,1,5,10],pixelsortBlocks:[0,1,5],slitscan:[1,2,3],datamosh:[1]};
  // Phase 7: the slit-scan depth sets GPU memory, so Losuj keeps it and it is not modulated.
  const memory=(type,i)=>type==="slitscan" && i===0;
  const toggles=["ram:8","keyer:3","wipe:9","enhancer:8"];
  let count=0;
  for(const [type,def] of Object.entries(effects)){
    check(effectParams[type].length===def.params.length,type);
    def.params.forEach(([,lo,hi,initial,step],i)=>{
      const p=effectParams[type].find(field=>field.slot===i);
      const frozen=switches[type]?.includes(i)??false;
      const heuristic=(type==="ram"&&i>=2&&i<=5)||(step===1&&hi-lo<=4&&type!=="feedback");
      check(frozen===heuristic,type+" switch "+i);
      const tempo=type==="feedback"&&i>=12;
      const divider=type==="feedback"&&i===13;
      const kind=type==="ram" && i>=2 && i<=5?"calkowity":toggles.includes(type+":"+i)?"przelacznik":frozen||divider?"wybor":step===1?"calkowity":"ciagly";
      check(p.type===kind && p.default===initial && p.min===lo && p.max===hi && p.step===step,type+" "+p.key);
      check(p.flags.losowanie===(tempo?"osobno":frozen||memory(type,i)?"zachowaj":"zmieniaj"),type+" "+i);
      // New effects (phase 7) do not modulate their choices.
      check(p.flags.modulowany===(!divider && !(effects[type].nowy && frozen) && !memory(type,i)),type+" modulation "+i);
      count++;
    });
  }
  const ab={from:"a",to:"b"},ba={from:"b",to:"a"};
  rejects(()=>validateGraph(["a","b"],[ab,ba]),"cykl");
  rejects(()=>validateGraph(["a"],[{from:"a",to:"a"}]),"cykl");
  rejects(()=>validateGraph(["a","b"],[ab,{...ba,delay:2}]),"krawędź");
  check(validateGraph(["b","a"],[ab,{...ba,delay:1}]).join("")==="ab","delay");
  return {modules:Object.keys(initial.modules).length,effects:Object.keys(effects).length,count};
}

function sceneTests() {
  const ui=id=>document.getElementById(id);
  const event=(el,value,type="change")=>{el.value=value;el.dispatchEvent(new Event(type));};
  const check=(ok,msg)=>{if(!ok) throw Error(msg);};
  const snap=()=>JSON.stringify(scene.serialize());
  const reset=scene.serialize();
  const field=()=>renderField({time:.02,number:1,parity:1,dtMs:20});
  const engine=videoEngine.render;
  let received;
  videoEngine.render=(frames,racks,mix,...rest)=>{
    received=JSON.stringify(mix);
    engine(frames,racks,mix,...rest);
  };
  scene.set("mikser","crossfade",63.5);
  check(scene.params("mikser").crossfade===64 && ui("crossfade").value==="64","fader step");
  event(ui("program-route"),"serial");
  event(ui("crossfade"),71,"input");
  event(ui("return-tap"),"output");
  event(ui("signal-profile"),"ntsc");
  event(document.querySelector('[aria-label="Wzmocnienie"]'),1.21,"input");
  field();
  const gain=()=>takeTrace().find(row=>row[0]==="draw" && row[3].mode[0]===23)[3].a[1];
  const fromUI=snap(), mix=received, gainUI=gain();
  check(gainUI===Math.fround(1.21),"gain at loop input");
  scene.apply(reset);
  scene.set("route","route","serial");
  scene.set("mikser","crossfade",71);
  scene.set("petla","returnTap","output");
  scene.set("profil","profile","ntsc");
  scene.set("petla","gain",1.21);
  field();
  check(mix===received && gain()===gainUI && snap()===fromUI,"UI / scene / renderer");
  check(ui("crossfade").value==="71" && ui("return-tap").value==="output","controls");
  // A silent DOM edit must no longer change renderer state.
  ui("crossfade").value=25;
  ui("signal-profile").value="digital";
  field();
  check(mix===received && snap()===fromUI,"DOM read during field");
  scene.apply(JSON.parse(fromUI));
  event(ui("preset"),"comet");
  const imported=scene.serialize(), fx=imported.modules.rackProgram.effects[0];
  check(fx.modulation.rotation[0].source==="m1","LFO 1 as slot m1");
  scene.setEffect("rackProgram",fx.id,"rotation",2.4);
  check(scene.modules.rackProgram.effects[0].params[3].base===2.4,"slot");
  const fields=PoswiataModules.effectParams.feedback;
  fields.reverse();
  fields.splice(3,0,{...fields[0],slot:null,key:"extra",default:.5});
  try {
    scene.apply(imported);
    check(scene.modules.rackProgram.effects[0].params[3].base===fx.params.rotation,"E1");
    check(scene.serialize().modules.rackProgram.effects[0].params.extra===.5,"inserted default");
  } finally {fields.splice(3,1);fields.reverse();}
  scene.apply(imported);
  const once=snap();
  scene.apply(JSON.parse(once));
  check(snap()===once,"round trip");
  check(JSON.parse(once).modules.rackProgram.effects[0].id===fx.id,"stable ID");
  const partial={format:"poswiata-scene",version:3,scope:"partial",
    modules:{mikser:{type:"mikser",version:1,enabled:true,params:{crossfade:333}}}};
  scene.apply(partial);
  check(scene.params("mikser").crossfade===100 && scene.route==="serial","partial clamp");
  scene.undo();
  check(snap()===once,"recall undo");
  for(const change of [
    d=>{d.modules.wyjscie.version=777;},
    d=>{d.modules.petla.params.returnTap="bogus";},
    d=>{d.modules.rackProgram.effects[1].id=fx.id;},
    d=>{d.modules.rackProgram.effects[0].modulation.divider=[{source:"level",depth:1}];},
    d=>{d.modules.zrodloA.params.source="copy-a";},
    d=>{d.modules.rackProgram.effects[0].params.rotation=NaN;}
  ]){
    const bad=scene.serialize();
    bad.modules.mikser.params.crossfade=17;
    change(bad);
    let rejected=false;
    try{scene.apply(bad);}catch{rejected=true;}
    check(rejected && snap()===once && ui("crossfade").value==="71","atomic validation");
  }
  const other=scene.serialize();
  other.modules.mikser.params.crossfade=2;
  other.modules.mikser.params.mask="diamond";
  other.modules.petla.params.speed=1.6;
  other.modules.rackProgram.effects[0].params.speed=1.7;
  other.modules.zrodloB.params.source="black";
  scene.apply(other,{locks:{fader:true,maska:true,tempo:true,zrodla:true}});
  check(snap()===once,"locks");
  const future=scene.serialize();
  future.modules.unlisted={type:"future",version:7,params:{newField:33}};
  future.modules.mikser.params.future=123;
  future.modules.rackProgram.effects[0].params.future=345;
  const warnings=scene.apply(future);
  check(warnings.length===3 && snap()===JSON.stringify(future),"forward compatibility");
  scene.apply(reset);
  const titles=Array.from(ui("preset").options).filter(o=>o.value).map(o=>[o.value,o.text]);
  check(JSON.stringify(titles)===JSON.stringify(glitchCatalog.map(r=>[r.id,r.name])),"catalog order");
  for(const row of glitchCatalog){
    event(ui("preset"),row.id);
    const before=snap();
    scene.apply(JSON.parse(before));
    check(before===snap(),"factory round trip "+row.id);
  }
  scene.setModulation("petla","hueStep",[{source:"bass",depth:.2}]);
  scene.set("petla","speed",.46);
  scene.set("petla","divider",4);
  scene.set("petla","returnTap","output");
  event(ui("mixer-preset"),"loop-phosphor");
  const {speed,divider,returnTap}=scene.params("petla");
  check(speed===.46 && divider===4 && returnTap==="output" &&
    scene.modules.petla.modulation.hueStep?.[0].source==="bass","loop subset");
  return titles.length;
}

function graphTests(){
  const check=(ok,message)=>{if(!ok) throw Error(message);};
  const {definition,compile,select}=PoswiataGraph;
  const {moduleTypes,rackIds}=PoswiataModules;
  for(const type of moduleTypes.values()){
    check(typeof type.createRuntime==="function" && typeof type.render==="function",type.type);
  }
  const route=()=>definition("program","zrodloB");
  function reject(change,reason){
    const graph=route();
    change(graph.edges);
    try {compile(graph);} catch(e){if(e.message.includes(reason)) return;throw e;}
    throw Error("Invalid graph accepted: "+reason);
  }
  reject(edges=>{edges.find(e=>e.input==="powrot").delay=0;},"cykl");
  reject(edges=>{edges.find(e=>e.input==="program").delay=0;},"cykl");
  reject(edges=>{edges.find(e=>e.input==="maska").output="obraz";},"gniazdo");
  reject(edges=>{edges.push(edges[0]);},"gniazdo");
  reject(edges=>{edges.pop();},"Brak wejścia");
  const reversed=route();
  reversed.nodes=[...reversed.nodes].reverse();
  const order=compile(reversed).steps.map(step=>step.id);
  for(const e of reversed.edges) if(!e.delay)
    check(order.indexOf(e.from)<order.indexOf(e.to),"non-topological order");

  reject(edges=>{edges.find(e=>e.input==="copy").output="obraz";},"gniazdo");
  reject(edges=>{edges.find(e=>e.input==="copy").delay=1;},"gniazdo");
  for(const [index,tap] of ["mixer","program","output"].entries()){
    const plan=select(tap);
    check(plan.program.from==="profil" && plan.history.from===["petla","rackProgram","profil"][index],tap);
  }

  const data=scene.serialize();
  data.route="serial";
  for(const id of rackIds) data.modules[id].enabled=true;
  data.modules.petla.params.divider=4;
  data.modules.petla.params.returnTap="program";
  for(const id of rackIds) data.modules[id].effects=[serializeEffect(effectInstance("color"))];
  data.modules.rackA.effects[0].modulation.hue=[{source:"bass",depth:.5}];
  data.modules.rackProgram.effects[0].modulation.hue=[{source:"m2",depth:.25}];
  liveInputs.audio=()=>({level:0,bass:.25,mid:0,treble:0});
  liveInputs.advance=(_,s)=>Object.assign(s,{m1:0,m2:-.5});
  const mode=row=>row[3].mode[0];
  function step(number,expected){
    takeTrace();
    renderField({time:number/50,number,parity:number%2,dtMs:20});
    videoEngine.present();
    const draws=takeTrace().filter(row=>row[0]==="draw");
    check(draws.map(mode).join()===expected.join(),"modes "+draws.map(mode));
    return draws;
  }
  scene.apply(data);
  const normal=[1,24,1,24,20,23,1,22,21];
  const draws=step(1,normal);
  check(draws[0][3].a[0]===45 && draws[6][3].a[0]===-45,"signal ports");
  const write=step(4,[1,24,1,24,20,23,1,22,0,21]);
  check(write[8][2][0][0]===write[6][1][0] && write[8][1][0]===write[5][2][1][0],"write after rack");
  const disabled=["rackA","kanalA","rackB","kanalB","mikser","petla","rackProgram","profil"];
  for(const [i,id] of disabled.entries()){
    const single=structuredClone(data);
    single.route="custom";
    single.modules[id].enabled=false;
    scene.apply(single);
    const expected=normal.slice();
    expected.splice(i,1);
    const result=step(5+i*4,expected);
    // For the mixer the declared bypass is A, not the last rendered lane B.
    if(id==="mikser") check(result[4][2][0][0]===result[1][1][0],"bypass A");
    if(id==="petla") step(8+i*4,[1,24,1,24,20,1,22,21]);
  }
  data.route="custom";
  for(const id of disabled) data.modules[id].enabled=false;
  scene.apply(data);
  const original=step(40,[21])[0][2][0][0];
  check(original===draws[0][2][0][0],"full bypass texture");
  scene.set("zrodloA","source","program");
  scene.set("zrodloB","source","copy-a");
  const copy=step(41,[0,21]);
  check(copy[0][2][0][0]===original && copy[1][2][0][0]===copy[0][1][0],"shared return");
  // With every module bypassed the return itself is the previous Program.
  const held=step(42,[21]);
  check(held[0][2][0][0]===copy[0][1][0],"held return");
  check(document.getElementById("gpu").getContext("webgl2").getError()===0,"GL error");
  return {bypasses:disabled.length,taps:3,invalid:7};
}

function notifications() {
  const ui=id=>document.getElementById(id);
  const check=(ok,msg)=>{if(!ok) throw Error(msg);};
  const snap=()=>JSON.stringify(scene.serialize());
  const modules=[],updates=[];
  // Modulator slots and macros publish under their own id (phase 6).
  for(const id of [...Object.keys(scene.modules),"route","modulators"]) scene.on(id,()=>modules.push(id));
  scene.on("*",ids=>updates.push({ids,state:snap()}));
  let count=0;
  function once(label,action,expected,requireChange=true){
    const before=snap();
    modules.length=updates.length=0;
    action();
    check(updates.length===1,label+" events: "+updates.length);
    const [{ids,state}]=updates;
    check(ids.length && ids.join()===modules.join() && ids.length===new Set(ids).size,label+" module events");
    check(!expected || ids.join()===expected,label+" expected "+expected+", received "+ids);
    check(state===snap() && (!requireChange || before!==state),label+" incomplete or missing edit");
    count++;
  }
  function select(el,value){
    el.value=value;
    el.dispatchEvent(new Event("change",{bubbles:true}));
  }
  const sources=[...document.querySelectorAll(".source-type")];
  const lanes=[...document.querySelectorAll(".add-effect")];
  sources.forEach((el,i)=>once("source",()=>select(el,"generator"),PoswiataModules.sourceIds[i]));
  Object.keys(effects).forEach((type,i)=>{
    const lane=lanes[i%3];
    lane.querySelector("select").value=type;
    once("insert "+type,()=>lane.querySelector("button").click(),PoswiataModules.rackIds[i%3]);
  });

  // Exercise all editors, including collapsed panels, RAM and every rack slot.
  // Local preferences, file pickers and gesture controls are not scene values.
  const excluded=[
    "#library input","#library select","#scene-bar input","#scene-bar select",".add-effect select",".source-type","#audio-source","#audio-device","#audio-gain","#audio-listen","#preset","#mixer-preset",
    "[type=file]","[type=text]","[id^=lock-]","#mixer-seed","#glitch-seed","#mixer-fixed-seed","#glitch-fixed"
  ].join(",");
  const editors=[...document.querySelectorAll("input,select")].filter(el=>!el.matches(excluded));
  for(const el of editors){
    const label=el.id || el.getAttribute("aria-label") || el.parentElement.textContent.slice(0,40);
    check(el.isConnected && !el.disabled,"missing editor "+label);
    once(label,()=>{
      // The route now precedes the editors. Keep the loop and its tap available.
      if(el.id==="program-route") el.value="serial";
      else if(el.tagName==="SELECT") el.selectedIndex=(el.selectedIndex+1)%el.options.length;
      else if(el.type==="checkbox") el.checked=!el.checked;
      else if(el.type==="color") el.value="#9a4f23";
      else el.value=Number(el.min)===el.valueAsNumber?el.max:el.min;
      for(const type of ["input","change"]) el.dispatchEvent(new Event(type,{bubbles:true}));
    });
  }
  const resets=editors.filter(el=>el.ondblclick);
  for(const el of resets) once("reset",()=>el.dispatchEvent(new MouseEvent("dblclick",{bubbles:true})),null,false);
  for(const pin of document.querySelectorAll(".ram-pins button")) once("pin",()=>pin.click());
  // The bypass switch in the card header is an icon named by aria-label.
  const find=(root,text)=>[...root.querySelectorAll("button")].find(el=>el.textContent===text || el.getAttribute("aria-label")===text);
  for(const [i,root] of [...document.querySelectorAll(".shape-editor")].entries()){
    const id=PoswiataModules.sourceIds[i];
    once("layer+",()=>find(root,"Dodaj kształt").click(),id);
    once("layer-",()=>find(root,"Usuń kształt").click(),id);
  }
  for(const [i,root] of [...document.querySelectorAll(".lane")].entries()){
    for(const text of ["Bypass","Bypass","↓","Usuń"])
      once(text,()=>find(root,text).click(),PoswiataModules.rackIds[i]);
  }
  scene.set("petla","returnLevel",0);
  once("seed",()=>ui("analog-seed").click(),"petla");
  check(scene.params("petla").returnLevel===.84,"seed return level");
  ui("glitch-fixed").checked=ui("mixer-fixed-seed").checked=true;
  for(const [action,undo] of [["randomize","undo-random"],["mutate-glitch","undo-random"],
      ["randomize","undo-random"],["mixer-random","mixer-undo"],["mixer-mutate","mixer-undo"]]){
    const before=snap();
    once(action,()=>ui(action).click());
    once(undo,()=>ui(undo).click());
    check(before===snap(),"undo "+action);
    ui("lock-chain").checked=true;
  }
  once("factory mixer",()=>select(ui("mixer-preset"),mixerCatalog[0].id));
  once("factory glitch",()=>select(ui("preset"),"comet"));
  return {editors:editors.length+sources.length,resets:resets.length,gestures:count};
}

function memoryTests(){
  const ui=id=>document.getElementById(id);
  const check=(ok,msg)=>{if(!ok) throw Error(msg);};
  const select=(el,value)=>{el.value=value;el.dispatchEvent(new Event("change"));};
  select(ui("program-route"),"glitch");
  const lanes=[...document.querySelectorAll(".lane")];
  for (const [lane,type] of [[0,"feedback"],[1,"ram"],[2,"feedback"]]) {
    const row=lanes[lane].querySelector(".add-effect");
    row.querySelector("select").value=type;
    row.querySelector("button").click();
  }
  let n=0;
  function step(){
    n++;
    renderField({time:n/50,number:n,parity:n%2,dtMs:20});
    videoEngine.present();
  }
  const ids=()=>PoswiataModules.rackIds.map(id=>scene.modules[id].effects[0]?.id);
  const changes=()=>takeTrace().filter(row=>["free","allocate"].includes(row[0]));
  const initial=ids();
  step();step();takeTrace();
  ui("glitch-fixed").checked=true;
  ui("glitch-seed").value=41;
  ui("lock-chain").checked=true;
  for(const action of ["mutate-glitch","undo-random","randomize","undo-random"]){
    ui(action).click();
    step();
    check(ids().join()===initial.join() && !changes().length,"history "+action);
  }
  ui("lock-chain").checked=false;
  ui("lock-Program").checked=true;
  ui("randomize").click();
  check(changes().filter(x=>x[0]==="free").length===2,"free swapped lanes");
  check(ids()[0]!==initial[0] && ids()[1]!==initial[1] && ids()[2]===initial[2],"lane IDs");
  ui("undo-random").click();
  step();
  check(ids().join()===initial.join(),"undo identities");
  check(changes().filter(x=>x[0]==="allocate").length===2,"fresh histories after undo");
  // The bypass switch (⏻) sits in the card header, named "Bypass" for assistive tech.
  const bypass=lanes[0].querySelector('.effect-card button[aria-label="Bypass"]');
  bypass.click();
  check(changes()[0]?.[0]==="free","bypass releases");
  bypass.click();step();
  check(changes()[0]?.[0]==="allocate" && ids().join()===initial.join(),"bypass re-enable");
  select(ui("program-route"),"mixer");step();takeTrace();
  select(ui("program-route"),"glitch");step();
  check(!changes().length,"route preserved histories");
  const current=scene.serialize();
  scene.apply(current);step();
  check(!changes().length,"v3 recall preserved histories");
  select(document.querySelectorAll(".source-type")[1],"program");
  step();step();takeTrace();
  select(ui("preset"),"echo");
  const prior=ids()[0];
  check(changes().filter(x=>x[0]==="free").length===3,"replace effects, preserve Program return");
  select(ui("preset"),"echo");
  check(ids()[0]!==prior,"factory allocates new IDs");
}

async function dragTest(page) {
  const pos=await page.evaluate(()=>{
    const panel=document.querySelector(".source");
    const place=[...panel.querySelectorAll("button")].find(b=>b.textContent==="Pozycja na podglądzie");
    place.click();
    window.positions=[];
    scene.on("*",ids=>{
      const {x,y}=scene.serialize().modules.zrodloA.layers[0];
      window.positions.push({ids,x,y});
    });
    const canvas=panel.querySelector("canvas");
    canvas.scrollIntoView({block:"center",behavior:"instant"});
    const {x,y,width,height}=canvas.getBoundingClientRect();
    return {x,y,width,height};
  });
  const point=(u,v)=>page.mouse.move(pos.x+pos.width*u,pos.y+pos.height*v);
  await point(.25,.75);
  await page.mouse.down();
  await point(.75,.25);
  await page.mouse.up();
  const events=await page.evaluate(()=>window.positions);
  assert.equal(events.length,2);
  for(const [i,{ids,x,y}] of events.entries()){
    assert.deepEqual(ids,["zrodloA"]);
    const expected=i===0?-.25:.25;
    assert.ok(Math.abs(x-expected)<.01 && Math.abs(y+expected)<.01);
  }
  console.log("Drag: one complete XY update per pointer event");
}

function cadence(){
  takeTrace();
  const clock=createSignalClock();
  const shots=[];
  for(const ms of [0,20,25,60]){
    clock.advance(ms,50,renderField);
    videoEngine.present();
    const draws=takeTrace().filter(row=>row[0]==="draw").map(row=>row[3].mode[0]);
    shots.push([draws.filter(n=>n===20).length,draws.filter(n=>n===21).length]);
  }
  return shots;
}

(async()=>{
  const browser=await launch();
  try {
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",err=>errors.push(err.stack));
    page.on("console",msg=>{if(msg.type()==="error") errors.push(msg.text());});
    await page.addInitScript(observe);
    const url=pathToFileURL(path.resolve(__dirname,"../index.html")).href;
    await page.goto(url);
    // Another classic script may freely declare the old helper names.
    await page.addScriptTag({content:"const parameter=1,choice=2,toggle=3,port=4,picture=5,defaults=6,isRecord=7,ab=8,controls=9;"});
    console.log("Contract",await page.evaluate(contract));
    console.log("Scene, locks, UI and factory presets:",await page.evaluate(sceneTests));
    await page.goto(url);
    console.log("Graph",await page.evaluate(graphTests));
    await page.goto(url);
    console.log("Scene notifications",await page.evaluate(notifications));
    await page.goto(url);
    await dragTest(page);
    await page.goto(url);
    await page.evaluate(memoryTests);
    await page.goto(url);
    assert.deepEqual(await page.evaluate(cadence),[[0,0],[1,1],[0,1],[2,1]]);
    assert.deepEqual(errors,[]);
    console.log("RAM, feedback, bypass, IDs, undo, route and Program return: OK");
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
