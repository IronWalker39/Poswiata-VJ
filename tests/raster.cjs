"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const {pathToFileURL}=require("node:url");
const launch=require("./browser.cjs");
const root=path.resolve(__dirname,".."),url=pathToFileURL(path.join(root,"index.html")).href;
const names=["","ball","matrix","swing"];
const errors=[];
async function open(browser,options={},live=false){
  const page=await browser.newPage(options);
  page.on("pageerror",err=>errors.push(err.stack));
  if(!live) await page.addInitScript(()=>{
    const request=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>fn.name==="render"?0:request(fn);
  });
  await page.goto(url);
  return page;
}

async function surface(page,height){
  await page.setViewportSize({width:height*16/9,height});
  await page.evaluate(()=>{
    monitorCanvas.style.cssText="position:fixed;top:0;left:0;width:100vw;height:100vh;max-height:none";
  });
}

// Count transitions in actual GPU pixels, independently of shader uniforms.
async function chart({height,mode}){
  await engine.setRaster({mode,filter:"soft",size:mode==="sd"?"1080p":height+"p"});
  const r=engine.raster(),w=r.width,h=r.height;
  if(h!==height||channelA.frame.height!==h||channelB.matte.width!==w) throw Error(JSON.stringify(r));
  const gl=gpuCanvas.getContext("webgl2"),ctx=channelA.frame.getContext("2d");
  const effect=(type,values)=>({type,enabled:true,params:values.map(base=>({base,depth:0}))});
  function draw(fx,profile){
    const mix={blend:0,mask:0,params:[0,.5,.01,0,0,0,1,0],outputSignal:profile};
    videoEngine.render([ctx.canvas,ctx.canvas],[[],[],fx?[fx]:[]],mix,0,{},{number:1,time:0,dtMs:20,parity:1});
    videoEngine.present();
  }
  function line(vertical){
    const rgba=new Uint8Array(4*(vertical?h:w));
    gl.readPixels(0,0,vertical?1:w,vertical?h:1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    const red=rgba.filter((_,i)=>!(i%4));
    let runs=1;
    for(let i=1;i<red.length;i++) if(Math.abs(red[i]-red[i-1])>32) runs++;
    return runs;
  }
  ctx.fillStyle="white";
  ctx.fillRect(0,0,w,h);
  draw(effect("analog",[0,0,1,12]));
  const analog=line(true);
  draw(null,[0,0,0,0,0,0,.65,0,1,0]);
  const profile=line(true);
  ctx.fillStyle="black";
  ctx.fillRect(0,0,w,h);
  ctx.fillStyle="white";
  for(let i=0;i<240;i+=2) ctx.fillRect((i+.25)*w/240,0,w/480,h);
  draw(effect("pixel",[240,135]));
  const columns=line(false);
  if(gl.getError()) throw Error("chart GL");
  return {analog,profile,columns};
}

async function sampling(page){
  // A 4:1 reduction of stripes with a single white texel per period should
  // be grey. One bilinear lookup would miss every white texel.
  const values=await page.evaluate(async()=>{
    await engine.setRaster({mode:"sd",filter:"pixels"});
    const input=document.createElement("canvas");
    input.width=3840;input.height=2160;
    const c=input.getContext("2d");
    c.fillStyle="black";c.fillRect(0,0,input.width,input.height);
    c.fillStyle="white";
    for(let i=0;i<input.width;i+=4) c.fillRect(i,0,1,input.height);
    const blob=await new Promise(r=>input.toBlob(r));
    const panel=document.querySelector(".source"),picker=panel.querySelector(".source-type");
    picker.value="image";picker.onchange();
    const file=panel.querySelector("input[type=file]"),dt=new DataTransfer();
    dt.items.add(new File([blob],"stripes.png",{type:"image/png"}));
    file.files=dt.files;
    await file.onchange();
    channelA.render(.5,{level:0});
    return [...channelA.frame.getContext("2d").getImageData(400,200,40,1).data]
      .filter((_,i)=>!(i%4));
  });
  assert.ok(values.every(x=>Math.abs(x-64)<=2),values.join());
  const bars=await page.evaluate(()=>{
    const source=channelA.frame,ctx=source.getContext("2d");
    ctx.fillStyle="white";ctx.fillRect(0,0,960,540);
    ctx.fillStyle="red";ctx.fillRect(0,0,1,1);
    const target=document.createElement("canvas");
    target.style.cssText="position:fixed;left:0;top:0;width:2000px;height:1200px";
    document.body.append(target);
    const show=createProgramSurface(target);
    show(source,engine.raster(),meter);
    const gl=target.getContext("webgl2");
    function sample(x,y){
      const p=new Uint8Array(4);
      gl.readPixels(x,1199-y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);
      return Array.from(p.slice(0,3));
    }
    const result=[[39,60],[40,59],[40,60],[41,61],[42,62],[1959,1139],[1960,1140]].map(([x,y])=>sample(x,y));
    target.remove();
    return result;
  });
  const black=[0,0,0],white=[255,255,255],red=[255,0,0];
  assert.deepEqual(bars,[black,black,red,red,white,white,black]);
  console.log("4:1 input average, nearest x2 and centred black bars OK");
}

async function withoutTimer(browser){
  const page=await open(browser);
  const stats=await page.evaluate(()=>{
    const original=WebGL2RenderingContext.prototype.getExtension;
    WebGL2RenderingContext.prototype.getExtension=function(name){
      return name==="EXT_disjoint_timer_query_webgl2"?null:original.call(this,name);
    };
    let ms=0;
    performance.now=()=>ms;
    for(ms of [0,20,40,240]) render();
    const first=engine.stats();
    ms+=2100;
    const expired=engine.stats();
    return [first.gpuMs,first.gpuP99Ms,first.skipped,expired.skipped];
  });
  assert.deepEqual(stats,[null,null,8,0]);
  console.log("No timer, overload and window expiration OK");
  await page.close();
}

async function displayScaling(page){
  const result=await page.evaluate(async()=>{
    await engine.setRaster({mode:"native",filter:"pixels",size:"2160p"});
    const source=channelA.frame,ctx=source.getContext("2d");
    const target=document.createElement("canvas");
    target.style.cssText="position:fixed;left:0;top:0;width:480px;height:270px";
    document.body.append(target);
    const show=createProgramSurface(target);
    const gl=target.getContext("webgl2");
    const read=(x,y,w=1,h=1)=>{
      const data=new Uint8Array(w*h*4);
      gl.readPixels(x,y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
      if(gl.getError()) throw Error("display GL");
      return data.filter((_,i)=>!(i%4));
    };
    // Moving one-pixel lines at 8:1 should stay grey at both phases.
    const ranges=[];
    for(const phase of [0,1]){
      ctx.fillStyle="black";
      ctx.fillRect(0,0,source.width,source.height);
      ctx.fillStyle="white";
      for(let y=phase;y<source.height;y+=2) ctx.fillRect(0,y,source.width,1);
      show(source,engine.raster(),meter);
      const red=read(0,0,480,270);
      ranges.push([red.reduce((a,b)=>Math.min(a,b),255),red.reduce((a,b)=>Math.max(a,b),0)]);
    }
    await engine.setRaster({mode:"native",filter:"pixels",size:"720p"});
    ctx.fillStyle="white";
    ctx.fillRect(0,0,1280,720);
    target.style.width="1280px";
    target.style.height="800px";
    show(source,engine.raster(),meter);
    const bars=[0,39,40,759,760,799].map(y=>read(600,y)[0]);
    // Full mode ignores the remembered SD Pixels setting even on enlargement.
    ctx.fillStyle="black";
    ctx.fillRect(640,0,640,720);
    target.style.width="2560px";
    target.style.height="1440px";
    show(source,engine.raster(),meter);
    const edge=Array.from(read(1278,500,4));
    target.remove();
    return {ranges,bars,edge};
  });
  assert.ok(result.ranges.every(([lo,hi])=>lo>=126&&hi<=129),JSON.stringify(result));
  assert.deepEqual(result.bars,[0,0,255,255,0,0]);
  assert.ok(result.edge[1]<255&&result.edge[1]>result.edge[2]&&result.edge[2]>0);
  console.log("8:1 preview, 1280x800 projector, soft enlargement",result);
}

async function gpuLimit(page){
  const ok=await page.evaluate(async()=>{
    const gl=gpuCanvas.getContext("webgl2"),get=gl.getParameter;
    const before=engine.raster(),draw=videoEngine.render;
    gl.getParameter=function(key){return key===gl.MAX_TEXTURE_SIZE?2048:get.call(this,key);};
    try{
      const supported=engine.supportsRaster("1080p")&&!engine.supportsRaster("1440p");
      try{await engine.setRaster({mode:"native",filter:"soft",size:"1440p"});}
      catch{
        return supported&&videoEngine.render===draw&&JSON.stringify(engine.raster())===JSON.stringify(before);
      }
    }finally{delete gl.getParameter;}
    return false;
  });
  assert.ok(ok,"MAX_TEXTURE_SIZE should reject without disposing histories");
}

// Same deterministic feedback sequence with and without changing displays.
async function continuity(browser){
  const page=await open(browser,{viewport:{width:1280,height:800}});
  const start=()=>page.evaluate(async()=>{
    await engine.setRaster({mode:"native",filter:"soft"});
    if(engine.raster().width!==1920||engine.raster().size!=="1080p") throw Error("legacy default");
    byId("scene-picker").value=sceneCatalog[1].id;
    await byId("scene-picker").onchange();
    window.initialDraw=videoEngine.render;
  });
  const field=n=>page.evaluate(async n=>{
    if(videoEngine.render!==initialDraw||gpuCanvas.width!==1920) throw Error("working raster rebuilt");
    const hz=60000/1001;
    renderField({number:n,parity:n%2,time:n/hz,dtMs:1000/hz});
    videoEngine.present();
    const gl=gpuCanvas.getContext("webgl2"),rgba=new Uint8Array(1920*1080*4);
    gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    if(gl.getError()||!rgba.some((v,i)=>i%4===0&&v)) throw Error("empty field");
    return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",rgba)));
  },n);
  await start();
  const baseline=[];
  for(let n=1;n<=6;n++) baseline.push(await field(n));
  await page.reload();
  await start();
  const check=async n=>assert.deepEqual(await field(n),baseline[n-1],"history field "+n);
  await check(1);
  const [popup]=await Promise.all([page.waitForEvent("popup"),page.click("#popout")]);
  await popup.setViewportSize({width:1280,height:800});
  await page.waitForFunction(()=>engine.raster().outputHeight===720);
  await check(2);
  await popup.setViewportSize({width:960,height:540});
  await page.waitForFunction(()=>engine.raster().outputHeight===540);
  await check(3);
  await popup.close();
  await page.waitForFunction(()=>!detachedOutput&&engine.raster().outputHeight<540);
  await check(4);
  await page.click("#fullscreen");
  await page.waitForFunction(()=>document.fullscreenElement&&engine.raster().outputHeight===720);
  await check(5);
  await page.evaluate(()=>document.exitFullscreen());
  await page.waitForFunction(()=>!document.fullscreenElement&&engine.raster().outputHeight<540);
  await check(6);
  await page.close();
  console.log("6/6 feedback fields unchanged on Program open, resize, close, fullscreen and exit");
}

async function controls(browser){
  const page=await open(browser);
  const initial=await page.evaluate(()=>engine.raster());
  assert.equal(initial.mode,"sd");
  assert.equal(initial.filter,"soft");
  assert.equal(initial.size,"1080p");
  await surface(page,1080);
  await page.evaluate(async()=>{
    window.events=[];
    engine.on("raster",r=>events.push(r));
    for(const settings of [{mode:"wrong",filter:"soft"},{mode:"sd",filter:"wrong"},
      {mode:"native",filter:"soft",size:"900p"},{mode:"sd",filter:"soft",size:null}]){
      await engine.setRaster(settings).then(()=>{throw Error("accepted bad setting");},()=>{});
    }
    const original=videoEngine.render;
    await engine.setRaster({mode:"sd",filter:"pixels",size:"720p"});
    if(original!==videoEngine.render||events.at(-1)?.filter!=="pixels"||
      events.at(-1)?.size!=="720p"||engine.raster().width!==960) throw Error("SD changed history");
  });
  await gpuLimit(page);
  for(const height of [540,720,1080,1440]){
    const result=await page.evaluate(chart,{height,mode:height===540?"sd":"native"});
    console.log(height,result);
    assert.deepEqual(result,{analog:270,profile:540,columns:240});
  }
  await page.waitForTimeout(380);
  await page.evaluate(()=>events.length=0);
  for(const h of [720,900,720]) await page.setViewportSize({width:h*16/9,height:h});
  assert.equal(await page.evaluate(()=>engine.raster().height),1440);
  await page.waitForFunction(()=>engine.raster().outputHeight===720);
  assert.deepEqual(await page.evaluate(()=>events.map(e=>[e.size,e.height,e.outputHeight])),
    [["1440p",1440,720]]);
  await displayScaling(page);
  await sampling(page);
  await withoutTimer(browser);
  await page.close();

  await continuity(browser);
  const display=await open(browser,{viewport:{width:1280,height:720},deviceScaleFactor:1.5});
  const [popup]=await Promise.all([display.waitForEvent("popup"),display.click("#popout")]);
  await popup.setViewportSize({width:1280,height:720});
  await display.evaluate(()=>engine.setRaster({mode:"native",filter:"soft"}));
  await display.waitForFunction(()=>engine.raster().height===1080);
  const exact=()=>display.evaluate(()=>{
    const gl=gpuCanvas.getContext("webgl2");
    const {width:w,height:h}=engine.raster();
    renderField({number:1,time:.02,dtMs:20,parity:1});
    videoEngine.present();
    const pixels=g=>{
      const a=new Uint8Array(w*h*4);
      g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,a);
      if(g.getError()) throw Error("surface GL");
      return a;
    };
    const source=pixels(gl);
    showMonitor(gpuCanvas,engine.raster(),meter);
    detachedOutput?.show(gpuCanvas,engine.raster(),meter);
    const canvas=detachedOutput?.canvas??monitorCanvas;
    const dest=pixels(canvas.getContext("webgl2"));
    if(!source.some((v,i)=>i%4===0&&v)) throw Error("empty source");
    const box=monitorCanvas.getBoundingClientRect();
    if(monitorCanvas.width!==Math.round(box.width*devicePixelRatio)||
       monitorCanvas.height!==Math.round(box.height*devicePixelRatio)) throw Error("monitor DPR");
    return [canvas.width,canvas.height,source.findIndex((v,i)=>v!==dest[i])];
  });
  assert.deepEqual(await exact(),[1920,1080,-1]);
  await popup.close();
  await display.click("#fullscreen");
  await display.waitForFunction(()=>document.fullscreenElement===monitorCanvas&&!detachedOutput);
  await display.waitForTimeout(380);
  assert.deepEqual(await exact(),[1920,1080,-1]);
  await display.evaluate(()=>document.exitFullscreen());
  await display.close();
  console.log("API, debounce, monitor, Program and fullscreen 1:1 OK");
}

const shotDir=path.join(root,"test-results","raster");
async function shots(browser){
  fs.mkdirSync(shotDir,{recursive:true});
  for(const height of [1080,1440]) for(const index of [1,2,3]){
    const page=await open(browser);
    const pair={};
    for(const mode of ["sd","native"]){
      if(mode==="native") await page.reload();
      await surface(page,height);
      const images=await page.evaluate(async({index,mode,height})=>{
        await engine.setRaster({mode,filter:"soft",size:mode==="sd"?"1080p":height+"p"});
        const row=sceneCatalog[index];
        byId("scene-picker").value=row.id;
        await byId("scene-picker").onchange();
        if(byId("scene-picker").value!==row.id||scene.params("profil").profile!=="ntsc") throw Error(row.name);
        const shots={},hz=60000/1001;
        for(let n=1;n<=240;n++){
          renderField({time:n/hz,number:n,parity:n%2,dtMs:1000/hz});
          if(n!==60&&n!==240) continue;
          videoEngine.present();
          showMonitor(gpuCanvas,engine.raster(),meter);
          if(monitorCanvas.height!==height||gpuCanvas.height!==(mode==="sd"?540:height))
            throw Error("wrong raster");
          for(const canvas of [gpuCanvas,monitorCanvas]){
            const gl=canvas.getContext("webgl2");
            if(gl.isContextLost()||gl.getError()) throw Error("GL");
          }
          shots[n]=monitorCanvas.toDataURL();
        }
        return shots;
      },{index,mode,height});
      pair[mode]=images;
    }
    for(const n of [60,240]){
      const {png,levels}=await page.evaluate(async([sd,native])=>{
        const c=document.createElement("canvas");
        const images=await Promise.all([sd,native].map(async src=>{
          const img=new Image();
          img.src=src;
          await img.decode();
          return img;
        }));
        c.width=2*images[0].width;
        c.height=images[0].height;
        const ctx=c.getContext("2d",{alpha:false});
        images.forEach((img,i)=>ctx.drawImage(img,i*img.width,0));
        const levels=images.map((img,i)=>{
          const data=ctx.getImageData(i*img.width,0,img.width,img.height).data;
          let sum=0,sq=0;
          for(let j=0;j<data.length;j+=4){
            const y=.299*data[j]+.587*data[j+1]+.114*data[j+2];
            sum+=y;
            sq+=y*y;
          }
          const count=data.length/4,mean=sum/count;
          return [mean,Math.sqrt(sq/count-mean**2)].map(Math.round);
        });
        return {png:c.toDataURL().split(",")[1],levels};
      },[pair.sd[n],pair.native[n]]);
      const name="raster-"+names[index]+"-"+height+"-"+n+".png";
      fs.writeFileSync(path.join(shotDir,name),Buffer.from(png,"base64"));
      console.log(name,levels);
      // Catch a blown-out feedback loop without pinning native pixel hashes
      // before visual acceptance. Compare mean luma and RMS contrast.
      if(index===1){
        assert.ok(Math.abs(levels[0][0]-levels[1][0])<30,name);
        assert.ok(levels[1][1]>.65*levels[0][1],name);
      }
    }
    await page.close();
  }
}

// Keep full-size evidence local. Extract the same 1:1 rectangle from
// each half; copy pixel bytes without scaling, interpolation or labels.
async function crops(browser){
  const page=await browser.newPage();
  for(const height of [1080,1440]) for(const scene of names.slice(1)) for(const field of [60,240]){
    const stem="raster-"+scene+"-"+height+"-"+field;
    const input=fs.readFileSync(path.join(shotDir,stem+".png"));
    const data=await page.evaluate(async src=>{
      const image=new Image();
      image.src="data:image/png;base64,"+src;
      await image.decode();
      const half=image.width/2,w=320,h=192;
      if(half*9!==image.height*16) throw Error("Unexpected pair dimensions");
      const canvas=document.createElement("canvas");
      canvas.width=2*w;
      canvas.height=h;
      const ctx=canvas.getContext("2d",{alpha:false});
      for(const side of [0,1]){
        ctx.drawImage(image,side*half+(half-w)/2,(image.height-h)/2,w,h,side*w,0,w,h);
      }
      return canvas.toDataURL().split(",")[1];
    },input.toString("base64"));
    const crop=Buffer.from(data,"base64");
    assert.ok(crop.length<=500000,stem);
    fs.writeFileSync(path.join(root,"docs",stem+"-crop.png"),crop);
    console.log(stem,crop.length);
  }
  await page.close();
}

async function cost(browser){
  const rows=[];
  for(const [mode,height] of [["sd",1440],["native",1080],["native",1440],["native",2160]]){
    const page=await open(browser,{},true);
    await surface(page,height);
    await page.evaluate(async({mode,height})=>{
      await engine.setRaster({mode,filter:"soft",size:mode==="sd"?"1080p":height+"p"});
      byId("scene-picker").value=sceneCatalog[1].id;
      await byId("scene-picker").onchange();
      if(scene.params("profil").profile!=="ntsc") throw Error("scene");
    },{mode,height});
    await page.waitForTimeout(3000);
    const row=await page.evaluate(async()=>{
      const gl=gpuCanvas.getContext("webgl2");
      const gpu=gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
      const start=performance.now(),before=signalClock.dropped;
      const samples=[engine.stats()];
      for(let i=0;i<5;i++){
        await new Promise(resolve=>setTimeout(resolve,2000));
        samples.push(engine.stats());
      }
      return {gpu,raster:engine.raster(),history:videoEngine.historyFormat,samples,
        ms:performance.now()-start,lost:signalClock.dropped-before};
    });
    console.log(JSON.stringify(row));
    assert.equal(row.raster.outputHeight,height);
    assert.equal(row.raster.height,mode==="sd"?540:height);
    rows.push(row);
    await page.close();
  }
  fs.mkdirSync(path.join(root,"test-results"),{recursive:true});
  fs.writeFileSync(path.join(root,"test-results/raster-cost.json"),JSON.stringify(rows,null,2));
  assert.equal(rows.find(r=>r.raster.height===1440).lost,0);
}

(async()=>{
  const browser=await launch();
  try{
    console.log(browser.version(),process.version);
    if(process.argv.includes("--shots")) await shots(browser);
    else if(process.argv.includes("--crops")) await crops(browser);
    else if(process.argv.includes("--cost")) await cost(browser);
    else await controls(browser);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
