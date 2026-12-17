"use strict";
const launch=require("./browser.cjs"),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path");
const url=pathToFileURL(path.resolve(__dirname,"../index.html")).href;

async function capture({skip,reference,layout,memory,clear}){
  const check=(ok,message)=>{if(!ok) throw Error(message);};
  const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),n=>n.toString(16).padStart(2,"0")).join("");
  const gl=byId("gpu").getContext("webgl2"), rgba=new Uint8Array(960*540*4);
  const trace=[],pixels=[],writes=[];
  scene.set("route","route","serial");
  const data=scene.serialize(),m=data.modules;
  for(const [i,id] of PoswiataModules.rackIds.entries()){
    m[id].effects=[serializeEffect(effectInstance("color",[24+i*30,.84,1.14,.02]))];
  }
  m.kanalA.params.hue=30;
  m.kanalB.params.hue=-18;
  Object.assign(m.mikser.params,{crossfade:memory?0:41,blend:memory?"fade":"subtract"});
  Object.assign(m.petla.params,{returnTap:"output",returnLevel:.57,divider:4});
  scene.apply(data);
  if(layout){
    byId("program-route").value=layout;
    byId("program-route").onchange();
  } else if(reference){
    // Leave all switches on. Replace only the named operations with
    // independent identity nodes, so engine.render must use normal dispatch.
    for(const step of PoswiataGraph.select("output").steps) if(skip.includes(step.id)){
      const input=step.id==="mikser"?"a":"obraz";
      step.links=step.links.filter(e=>e.input===input);
      step.type={...step.type,render:(_,state,inputs)=>({obraz:inputs[input]})};
    }
  } else for(const id of skip) scene.set(id,"enabled",false,{fromUI:true});
  if(!reference && layout) check(scene.route===layout,layout);
  takeTrace();
  for(let n=1;n<=(memory?12:5);n++){
    if(memory && n===5){
      scene.set("petla","enabled",false);
      scene.set("mikser","crossfade",100);
    }
    if(memory && n===9 && clear) videoEngine.clearAnalog();
    if(memory && n===10) scene.set("petla","enabled",true);
    renderField({time:n/50,number:n,parity:n%2,dtMs:20});
    videoEngine.present();
    gl.readPixels(0,0,960,540,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    pixels.push(digest(rgba));
    const calls=takeTrace(),draws=calls.filter(c=>c[0]==="draw");
    const mode=k=>draws.find(c=>c[3].mode[0]===k);
    const bypass=skip.includes("petla") || (memory && n>=5 && n<10);
    check(!!mode(23)!==bypass,"loop "+n);
    if(memory && !clear && n>1) check(!calls.some(c=>["clear","free","allocate"].includes(c[0])),"memory "+n);
    if(!memory && mode(20)) check(mode(20)[3].blend[0]===8,"subtract");
    if(mode(0)){
      writes.push(n);
      check(mode(0)[2][0][0]===mode(21)[2][0][0],"write actual output");
    }
    trace.push(calls);
  }
  check(!gl.getError() && !gl.isContextLost(),"GL");
  return {format:videoEngine.historyFormat,trace:await digest(new TextEncoder().encode(JSON.stringify(trace))),
    modes:trace[0].filter(c=>c[0]==="draw").map(c=>c[3].mode[0]),pixels:await Promise.all(pixels),writes};
}
function sources(){
  const gl=byId("gpu").getContext("webgl2"), rgba=new Uint8Array(960*540*4);
  const check=(ok,message)=>{if(!ok) throw Error(message);};
  scene.set("route","route","glitch");
  scene.set("profil","profile","digital");
  const data=scene.serialize();
  for(const id of PoswiataModules.rackIds) data.modules[id].effects=[];
  Object.assign(data.modules.mikser.params,{mask:"none",blend:"fade"});
  scene.apply(data);
  let number=0,black;
  function step(program=false){
    takeTrace();
    number++;
    renderField({time:number/50,number,parity:number%2,dtMs:20});
    videoEngine.present();
    gl.readPixels(0,0,960,540,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    const calls=takeTrace(),draws=calls.filter(c=>c[0]==="draw");
    if(program) check(draws.shift()[3].mode[0]===0,"Program snapshot");
    check(draws.map(c=>c[3].mode[0]).join()==="20,21","extra pass "+number);
    const clear=calls.find(c=>c[0]==="clear");
    if(clear){
      check(!black && clear[1].slice(2).join()==="1,1","single black texture");
      black=clear[1][0];
    }
    check(!gl.getError(),"GL");
    return {inputs:draws[0][2],mask:draws[0][3].mask[0],
      black:rgba.every((n,i)=>n===(i%4===3?255:0))};
  }
  for(const [i,id] of PoswiataModules.sourceIds.entries()){
    scene.set("mikser","crossfade",100*i);
    check(!step().black,"live "+id);
    scene.set(id,"enabled",false);
    const muted=step();
    check(muted.black && muted.inputs[i][0]===black && muted.inputs[1-i][0]!==black,"mute "+id);
    scene.set("mikser","mask",i?"shape-b":"shape-a");
    scene.set("mikser","crossfade",50);
    const masked=step();
    const matte=(i?channelB:channelA).matte;
    check(masked.mask===7+i && masked.inputs[2][0]!==black &&
      matte.getContext("2d").getImageData(0,0,matte.width,matte.height).data.some((v,j)=>j%4===0 && v),"mask "+id);
    scene.set("mikser","mask","none");
    scene.set("mikser","crossfade",100*i);
    scene.set(id,"enabled",true);
    check(!step().black,"resume "+id);
  }
  scene.set("zrodloB","source","copy-a");
  scene.set("zrodloA","enabled",false);
  check(!step().black,"copy from muted A");
  scene.set("zrodloB","enabled",false);
  check(step().black,"mute copy");
  scene.set("zrodloB","enabled",true);
  check(!step().black,"restore copy");
  scene.set("zrodloB","source","program");
  check(!step(true).black,"Program");
  scene.set("zrodloB","enabled",false);
  check(step(true).black,"mute Program");
}

(async()=>{
  const browser=await launch();
  try{
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(m.type()==="error") errors.push(m.text());});
    await page.addInitScript(require("./slad-webgl.cjs"));
    for(const format of ["RGBA16F","RGBA8"]){
      const ids=["rackA","kanalA","rackB","kanalB","mikser","petla","rackProgram","profil"];
      const layouts={serial:[],mixer:["rackA","rackB","rackProgram"],glitch:["kanalA","kanalB","petla"]};
      const read=async(skip,extra={})=>{
        await page.goto(url+(format==="RGBA8"?"?history=rgba8":""));
        const row=await page.evaluate(capture,{skip,...extra});
        assert.deepEqual(errors,[]);
        assert.equal(row.format,format);
        assert.deepEqual(row.writes,extra.memory?[4,12]:skip.includes("petla")?[]:[4]);
        if(!extra.memory) assert.deepEqual(row.modes,[1,24,1,24,20,23,1,22,21].filter((_,i)=>!skip.includes(ids[i])));
        return row;
      };
      for(const skip of [...ids.map(id=>[id]),...Object.values(layouts)]){
        const row=await read(skip);
        assert.deepEqual(row,await read(skip,{reference:true}),skip.join());
        const layout=Object.keys(layouts).find(k=>layouts[k]===skip);
        if(layout) assert.deepEqual(await read(skip,{layout}),row,layout);
      }
      const warm=await read([],{memory:true}),cold=await read([],{memory:true,clear:true});
      assert.deepEqual(warm.pixels.slice(0,9),cold.pixels.slice(0,9));
      assert.notEqual(warm.pixels[9],cold.pixels[9]);
      await page.goto(url+(format==="RGBA8"?"?history=rgba8":""));
      await page.evaluate(sources);
      assert.deepEqual(errors,[]);
      console.log(format,"2 sources, masks, copy, 8 switches, 3 layouts, bypass pixels + trace, output tap, writes [4,12], warm/cold field 10:",
        warm.pixels[9].slice(0,12),cold.pixels[9].slice(0,12));
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
