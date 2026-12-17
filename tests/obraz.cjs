"use strict";
const launch=require("./browser.cjs"),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path");
async function setup(){
  const check=(ok,msg)=>{if(!ok) throw Error(msg);};
  const image=document.createElement("canvas");
  image.width=image.height=64;
  const ctx=image.getContext("2d");
  ctx.fillStyle="#e60038";ctx.fillRect(0,0,64,64);
  ctx.fillStyle="#008458";ctx.fillRect(32,0,32,64);
  const bytes=await new Promise(r=>image.toBlob(r));
  const file=new File([bytes],"plansza.png",{type:"image/png",lastModified:1});
  const pick=async i=>{
    const panel=document.querySelectorAll(".source")[i];
    const select=panel.querySelector(".source-type");
    select.value="image";select.onchange();
    const input=panel.querySelector("input[type=file]");
    const data=new DataTransfer();data.items.add(file);input.files=data.files;
    await input.onchange();
  };
  if(!localStorage.getItem("test-image")){
    const decode=window.createImageBitmap,close=ImageBitmap.prototype.close;
    let decodes=0,closes=0;
    window.createImageBitmap=(...args)=>{decodes++;return decode(...args);};
    ImageBitmap.prototype.close=function(){closes++;return close.call(this);};
    await pick(0);
    const test=()=>{
      channelA.render(.5,{level:0});
      const c=channelA.frame.getContext("2d");
      return [0,209,211,748,750].map(x=>[...c.getImageData(x,270,1,1).data].slice(0,3).join(",")).join("/");
    };
    check(test()==="0,0,0/0,0,0/230,0,56/0,132,88/0,0,0",test());
    scene.set("zrodloA","overlay",true);
    channelA.render(.6,{level:0});
    const color=channelA.frame.getContext("2d").getImageData(390,270,1,1).data;
    check(color[1]>0,"overlay");
    scene.set("zrodloA","overlay",false);
    await byId("scene-save").onclick();
    const id=byId("scene-picker").value;
    localStorage.setItem("test-image",id);
    const b=document.querySelectorAll(".source-type")[1];
    b.value="image";b.onchange();
    const pool=document.querySelectorAll(".media-picker select")[1];
    pool.selectedIndex=1;await pool.onchange();
    check(decodes===1 && scene.modules.zrodloB.media?.name===file.name,"one decode");
    sceneMedia.add([new File([bytes],file.name,{type:"video/webm"})]);
    check(sceneMedia.list().length===2,"separate keys");
    sceneMedia.remove(file);
    scene.set("zrodloA","source","black");
    check(!closes && !scene.serialize().modules.zrodloA.media,"shared bitmap");
    scene.set("zrodloB","source","shapes");
    check(closes===1,"released");
  }else{
    byId("scene-picker").value=localStorage.getItem("test-image");
    await byId("scene-picker").onchange();
    const box=byId("scene-missing"),input=box.querySelector("input");
    check(box.textContent.includes(file.name) && input.accept==="image/*","missing image");
    const data=new DataTransfer();data.items.add(file);input.files=data.files;input.onchange();
    for(let i=0;i<100 && box.textContent;i++) await new Promise(r=>setTimeout(r,20));
    check(!box.textContent && scene.modules.zrodloA.media?.name===file.name,"resolve");
  }
}
(async()=>{
  const b=await launch();
  try{
    const p=await b.newPage(),errors=[];
    p.on("pageerror",err=>errors.push(err.message));
    await p.goto(pathToFileURL(path.resolve(__dirname,"../index.html")).href);
    await p.evaluate(setup);
    await p.reload();
    await p.evaluate(setup);
    assert.deepEqual(errors,[]);
    console.log("PNG fit, overlay, two channels, shared decode, typed pool, release, missing and reconnect OK");
  }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
