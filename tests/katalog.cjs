"use strict";
const assert=require("node:assert/strict");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const launch=require("./browser.cjs");
const fs=require("node:fs/promises"), os=require("node:os");
const {spawn}=require("node:child_process");
const {once}=require("node:events");
const catalog=require("../tools/presets.cjs");

async function checkCatalog(root,page) {
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),"poswiata-katalog-"));
  let server;
  try {
    await fs.cp(path.join(root,"presets/fabryczne"),path.join(temp,"catalog"),{recursive:true});
    const catalogDir=path.join(temp,"catalog");
    const source=await fs.readFile(path.join(root,"presets/fabryczne.js"),"utf8");
    assert.equal(catalog(catalogDir),source.replace(/\r\n/g,"\n"));
    const file=path.join(catalogDir,"mikser/01-mix-clean.json");
    const original=JSON.parse(await fs.readFile(file,"utf8"));
    await fs.writeFile(file,JSON.stringify({...original,id:"mix-tape"}));
    assert.throws(()=>catalog(catalogDir),/ID/);
    original.payload.modules.petla.params.zoom=7;
    await fs.writeFile(file,JSON.stringify(original));
    assert.throws(()=>catalog(catalogDir),/zoom/);
    const fxFile=path.join(catalogDir,"glitcher","02-enhancer.json");
    await fs.writeFile(file,await fs.readFile(path.join(root,"presets/fabryczne/mikser/01-mix-clean.json")));
    const recipe=JSON.parse(await fs.readFile(fxFile,"utf8"));
    recipe.payload.modules.rackProgram.effects[0].params.invalid=1;
    await fs.writeFile(fxFile,JSON.stringify(recipe));
    assert.throws(()=>catalog(catalogDir),/invalid/);
    assert.ok(await page.evaluate(()=>sceneCatalog.length>0 && sceneCatalog.every(row=>
      scene.apply(row.payload,{validateOnly:true}).length===0)));
    const offlineCatalog=await page.evaluate(()=>[mixerCatalog,glitchCatalog,sceneCatalog]);
    server=spawn(process.execPath,[path.join(root,"tools/serve.cjs")],{env:{...process.env,PORT:"0"},stdio:["ignore","pipe","inherit"]});
    const [address]=await once(server.stdout,"data");
    const httpURL=address.toString().trim();
    await page.goto(httpURL);
    assert.deepEqual(await page.evaluate(()=>[mixerCatalog,glitchCatalog,sceneCatalog]),offlineCatalog);
    assert.equal(await page.locator("#mixer-factory option").count(),8);
    assert.equal(await page.locator("#loop-factory option").count(),4);
  } finally {
    server?.kill();
    await fs.rm(temp,{recursive:true,force:true});
  }
}

(async()=>{
  const browser=await launch();
  try {
    const page=await browser.newPage();
    const root=path.join(__dirname,"..");
    await page.goto(pathToFileURL(path.join(root,"index.html")).href);
    await checkCatalog(root,page);
    const counts=await page.evaluate(()=>{
      const rows=[...mixerCatalog,...glitchCatalog];
      for(const row of rows){
        const {payload}=row;
        if(scene.validatePanel(payload,payload.panel).length) throw Error(row.id);
        const picker=byId(row.scope==="glitcher"?"preset":"mixer-preset");
        picker.value=row.id;picker.onchange();
        const saved=scene.panelSnapshot(payload.panel);
        // Factory presets are v3 files; the app holds them as migrated v4.
        for(const [id,m] of Object.entries(scene.migrate(payload).modules)){
          const live=saved.modules[id];
          for(const [k,v] of Object.entries(m.params)) if(live.params[k]!==v) throw Error(row.id+" "+k);
          if(m.effects){
            const normalized=fx=>fx.map(({id,...rest})=>rest);
            if(JSON.stringify(normalized(m.effects))!==JSON.stringify(normalized(live.effects))) throw Error(row.id);
          }
        }
      }
      return [mixerCatalog.length,glitchCatalog.length,sceneCatalog.length];
    });
    assert.deepEqual(counts,[12,30,11]);
    console.log("8 miksów, 4 pętle, 30 racków, 11 scen. HTTP i file:// zgodne.");
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
