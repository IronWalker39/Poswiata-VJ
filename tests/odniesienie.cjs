"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),{execFileSync}=require("node:child_process");
const {pathToFileURL}=require("node:url");
const launch=require("./browser.cjs"),observe=require("./slad-webgl.cjs");
const base="8aa0ecc84261f91f0124c44cdb2d930a5b0cef47"; // v0.6-input
const root=path.resolve(__dirname,".."),dir=path.join(root,"test-results",base);
const git=(...args)=>execFileSync("git",args,{cwd:root});
function extract(){
  for(const name of git("ls-tree","-r","--name-only",base).toString().trim().split(/\r?\n/)){
    if(!/^[\w-]+\.(?:html|css|js)$/.test(name)&&name!=="presets/fabryczne.js") continue;
    const file=path.join(dir,name);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,git("show",base+":"+name));
  }
}
async function capture({index,gesture}){
  const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),n=>n.toString(16).padStart(2,"0")).join("");
  const gl=byId("gpu").getContext("webgl2"), rgba=new Uint8Array(960*540*4);
  const trace=[],pixels=[],row=sceneCatalog[index];
  if(gesture){
    byId("glitch-fixed").checked=true;
    for(const seed of [123,456,789]){
      byId("glitch-seed").value=String(seed);
      byId("randomize").click();
      if(byId("undo-random").disabled) throw Error("undo");
      byId("undo-random").click();
    }
  }
  byId("scene-picker").value=row.id;
  await byId("scene-picker").onchange();
  if(byId("scene-picker").value!==row.id || scene.params("profil").profile!==row.payload.signal.profile) throw Error(row.name);
  const hz=scene.params("profil").profile==="ntsc"?60000/1001:50;
  for(let n=1;n<=120;n++){
    renderField({time:n/hz,number:n,parity:n%2,dtMs:1000/hz});
    videoEngine.present();
    gl.readPixels(0,0,960,540,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    pixels.push(digest(rgba));
    trace.push(takeTrace());
  }
  if(gl.getError()||gl.isContextLost()) throw Error("WebGL");
  return {name:row.name,format:videoEngine.historyFormat,gesture,
    draws:trace.flat().filter(c=>c[0]==="draw").length,
    trace:await digest(new TextEncoder().encode(JSON.stringify(trace))),pixels:await Promise.all(pixels)};
}
(async()=>{
  extract();
  const baseline=process.argv.includes("--baseline"),browser=await launch();
  try{
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",err=>errors.push(err.stack));
    page.on("console",msg=>{if(msg.type()==="error") errors.push(msg.text());});
    await page.addInitScript(observe);
    async function run(folder){
      const rows=[];
      for(const format of ["RGBA16F","RGBA8"]) for(const gesture of [false,true]) for(const index of [1,2,3]){
        await page.goto(pathToFileURL(path.join(folder,"index.html")).href+(format==="RGBA8"?"?history=rgba8":""));
        const row=await page.evaluate(capture,{gesture,index});
        assert.deepEqual(errors,[]);
        assert.equal(row.format,format);
        assert.equal(row.name,["","Broken RAM Ball","Broken Matrix","Crossfade Swing"][index]);
        assert.ok(row.draws>120 && row.pixels.length===120);
        console.log(format,gesture,row.name,row.draws,row.trace.slice(0,12),row.pixels[119].slice(0,12));
        rows.push(row);
      }
      const gpu=await page.evaluate(()=>{
        const gl=byId("gpu").getContext("webgl2");
        return gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
      });
      return {base,gpu,version:browser.version(),rows};
    }
    const filename=path.join(dir,"reference.json");
    const reference=process.argv.includes("--reuse")?JSON.parse(fs.readFileSync(filename)):await run(dir);
    console.log(reference.gpu,reference.version);
    fs.writeFileSync(filename,JSON.stringify(reference,null,2));
    if(!baseline){
      const current=await run(root);
      fs.writeFileSync(path.join(dir,"current.json"),JSON.stringify(current,null,2));
      assert.deepEqual(current,reference);
      console.log("12/12 traces, 1440/1440 RGBA fields");
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
