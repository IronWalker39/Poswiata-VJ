"use strict";
const launch=require("./browser.cjs"),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path");
(async()=>{
  const browser=await launch();
  try{
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve(__dirname,"../index.html")).href);
    await page.evaluate(()=>{
      const check=(v,m)=>{if(!v) throw Error(m);};
      const read=()=>scene.params("audio"), initial=JSON.stringify(read());
      check(Object.keys(read()).length===16,"16 params");
      const level=()=>[read().gainLevel,read().attackLevel,read().releaseLevel].join("/");
      check(level()==="100/28/158","level defaults");
      const old=scene.serialize();
      old.modules.audio.params={};
      scene.set("audio","edgeHigh",10100);
      scene.set("audio","split2",8000);
      scene.set("audio","gainMid",176);
      const former=scene.serialize();
      for(const key of ["gainLevel","attackLevel","releaseLevel"]) delete former.modules.audio.params[key];
      scene.set("audio","gainLevel",182);
      scene.set("audio","attackLevel",64);
      scene.set("audio","releaseLevel",397);
      const full=scene.serialize();
      scene.apply(former);
      check(level()==="100/28/158" && read().gainMid===176,"13-field scene");
      scene.apply(old);
      check(JSON.stringify(read())===initial,"defaults");
      scene.apply(full);
      check(JSON.stringify(full)===JSON.stringify(scene.serialize()),"v3 roundtrip");
      scene.apply({format:full.format,version:3,scope:"partial",modules:{audio:{type:"audio",version:1,params:{edgeLow:59}}}});
      check(read().gainMid===176 && read().split2===8000 && level()==="182/64/397","partial");
      const invalid=scene.serialize(),before=JSON.stringify(invalid);
      invalid.modules.audio.params.edgeHigh=10000;
      let failed=false;
      try{scene.apply(invalid);}catch{failed=true;}
      check(failed && before===JSON.stringify(scene.serialize()),"crossed split applied");
      scene.set("audio","edgeHigh",2000);
      check(read().edgeHigh===10080,"clamp");
      for(const id of ["randomize","mutate-glitch","mixer-random","mixer-mutate"]){
        byId(id).click();
        check(read().gainMid===176 && read().edgeHigh===10080 && level()==="182/64/397",id);
      }
      check(!scene.panelSnapshot("glitcher").modules.audio,"panel");
      scene.set("audio","split1",150,{fromUI:true});
      scene.set("mikser","crossfade",79);
      byId("scene-undo").click();
      check(read().split1===250 && scene.params("mikser").crossfade===79,"selective undo");
    });
    assert.deepEqual(errors,[]);
    console.log("Audio: defaults, validation, v3, partial, variation, selective undo OK");
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
