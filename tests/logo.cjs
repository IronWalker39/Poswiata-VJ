"use strict";
const launch=require("./browser.cjs"),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path");
(async()=>{
  const browser=await launch();
  try{
    for(const [width,height,deviceScaleFactor] of [[1280,650,1.5],[2560,1440,1]]){
      const page=await browser.newPage({viewport:{width,height},deviceScaleFactor});
      await page.goto(pathToFileURL(path.resolve(__dirname,"../index.html")).href);
      const brand=page.locator(".brand");
      const layout=()=>page.evaluate(()=>["header",".brand","#scene-bar"].map(s=>{
        const {x,y,width,height}=document.querySelector(s).getBoundingClientRect();
        return [x,y,width,height,document.documentElement.scrollWidth];
      }));
      const base=await layout(),box=await brand.boundingBox();
      assert.equal(base[0][4],width);
      assert.equal(await page.getByRole("heading",{name:"POŚWIATA",exact:true}).count(),1);
      const snapshots=[];
      async function record(){
        assert.deepEqual(await layout(),base);
        if(process.argv.includes("--shots")){
          const x=Math.floor(box.x)-18;
          const png=await page.screenshot({clip:{x,y:0,width:Math.ceil(box.width)+48,height:base[0][3]}});
          snapshots.push(png.toString("base64"));
        }
      }
      await brand.hover();
      // Step the CSS timeline for the contact sheet. Measure real time separately.
      for(const ms of [0,150,300,450]){
        if(ms===150){
          await brand.evaluate(el=>{
            for(const a of el.getAnimations({subtree:true})) a.currentTime=50;
          });
          await page.mouse.move(0,0);
        }
        const count=await brand.evaluate((el,t)=>{
          const list=el.getAnimations({subtree:true});
          for(const a of list){a.pause();a.currentTime=a.animationName?t:Math.max(0,t-50);}
          return list.filter(a=>a.animationName).length;
        },ms);
        assert.equal(count,3);
        await record();
      }
      if(snapshots.length){
        const sheet=await page.evaluate(async rows=>{
          const canvas=document.createElement("canvas");
          for(const [i,row] of rows.entries()){
            const img=new Image();img.src="data:image/png;base64,"+row;await img.decode();
            if(!i){canvas.width=img.width;canvas.height=img.height*rows.length;}
            canvas.getContext("2d").drawImage(img,0,i*img.height);
          }
          return canvas.toDataURL();
        },snapshots);
        require("node:fs").writeFileSync(path.resolve(__dirname,"../docs/logo-glitch-"+width+".png"),Buffer.from(sheet.split(",")[1],"base64"));
      }
      await brand.evaluate(el=>el.getAnimations({subtree:true}).forEach(a=>a.finish()));
      await page.waitForFunction(()=>!document.querySelector(".brand").classList.contains("glitching"));
      assert.deepEqual(await layout(),base);
      await page.emulateMedia({reducedMotion:"reduce"});
      await brand.hover();
      assert.ok(await brand.evaluate(el=>!el.classList.contains("glitching") && !el.getAnimations({subtree:true}).some(a=>a.animationName) &&
        getComputedStyle(el.querySelector(".brand-slices"),"::after").content==="none"));
      await page.mouse.move(0,0);
      await page.emulateMedia({reducedMotion:"no-preference"});
      await page.waitForTimeout(800);
      const sample=()=>page.evaluate(()=>[performance.now(),signalClock.dropped]);
      await brand.evaluate(el=>{
        window.cycles=[];
        el.addEventListener("pointerenter",()=>{if(!el.matches(".glitching") || !cycles.at(-1) || cycles.at(-1).end) cycles.push({enter:performance.now()});});
        el.addEventListener("pointerleave",()=>{cycles.at(-1).leave??=performance.now();});
        for(const type of ["animationstart","animationend"]) el.addEventListener(type,e=>{
          if(e.animationName!=="brand-split") return;
          const cycle=cycles.at(-1);
          if(type==="animationstart") cycle.starts=(cycle.starts||0)+1;
          else cycle.end=performance.now();
        });
      });
      const start=await sample();
      for(let i=0;i<4;i++){
        await brand.hover();await page.waitForTimeout(50);await page.mouse.move(0,0);
        await page.waitForTimeout(110);
        assert.ok(await brand.evaluate(el=>el.matches(".glitching") && !el.matches(":hover")));
        if(i%2){await brand.hover();await page.mouse.move(0,0);}
        await page.waitForTimeout(430);
        assert.ok(await brand.evaluate(el=>!el.matches(".glitching")));
      }
      const cycles=await page.evaluate(()=>window.cycles.map(c=>[c.starts,Math.round(c.leave-c.enter),Math.round(c.end-c.enter)]));
      console.log("starts, leave ms, end ms",cycles);
      assert.equal(cycles.length,4);
      assert.ok(cycles.every(([n,out,end])=>n===1 && out<120 && end>=480 && end<590));
      const end=await sample();
      console.log(width,height,deviceScaleFactor,base[0],"ms",Math.round(end[0]-start[0]),"dropped",end[1]-start[1]);
      assert.equal(end[1],start[1]);
      await page.close();
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
