"use strict";
const launch=require("./browser.cjs"),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path");
(async()=>{
  const b=await launch();
  try{
    for(const [width,height,deviceScaleFactor] of [[1280,650,1.5],[2560,1440,1]]){
      const p=await b.newPage({viewport:{width,height},deviceScaleFactor}),errors=[];
      p.on("pageerror",err=>errors.push(err.message));
      p.on("console",msg=>{if(msg.type()==="error") errors.push(msg.text());});
      await p.goto(pathToFileURL(path.resolve(__dirname,"../index.html")).href);
      const sources=p.locator(".source-type");
      await sources.first().selectOption("file");
      await p.locator(".media-row input").setInputFiles(path.join(__dirname,"pasma.webm"));
      await sources.nth(1).selectOption("screen");
      await p.waitForSelector(".clip-play");
      const layout=await p.evaluate(()=>({
        width:document.documentElement.scrollWidth,
        bottom:document.querySelector(".monitor").getBoundingClientRect().bottom,
        fits:[...document.querySelectorAll(".source,.clip-controls,.clip-buttons,.media-row,.media-row button,.display-actions,.display-actions button,.monitor")].every(el=>el.scrollWidth<=el.clientWidth+1)
      }));
      assert.ok(layout.width===width && layout.bottom<=height && layout.fits,JSON.stringify(layout));
      await p.evaluate(()=>document.querySelector(".clip-controls").scrollIntoView({block:"end"}));
      await p.click(".clip-play");
      const box=await p.locator(".clip-axis").boundingBox(),y=box.y+box.height/2;
      for(const [a,z] of [[0,.21],[1,.77]]){
        await p.mouse.move(box.x+box.width*a,y);
        await p.mouse.down();
        await p.mouse.move(box.x+box.width*z,y,{steps:10});
        await p.mouse.up();
      }
      const read=()=>p.evaluate(()=>{
        const {clipIn,clipOut}=scene.params("zrodloA");
        const t=document.querySelector(".clip-position");
        return [clipIn/t.max,clipOut/t.max,t.valueAsNumber/t.max];
      });
      const range=await read();
      console.log(width,layout,range);
      assert.ok(Math.abs(range[0]-.21)<.015 && Math.abs(range[1]-.77)<.015);
      await p.mouse.click(box.x+box.width*.42,y);
      await p.waitForTimeout(100);
      assert.ok(Math.abs((await read())[2]-.42)<.015);
      await p.locator(".clip-buttons button").nth(2).click();
      assert.ok(Math.abs((await read())[0]-.42)<.015);
      await p.mouse.click(box.x+box.width*.69,y);
      await p.locator(".clip-buttons button").nth(3).click();
      assert.ok(Math.abs((await read())[1]-.69)<.015);
      await p.locator(".clip-buttons button").first().click();
      await p.waitForTimeout(100);
      assert.ok(Math.abs((await read())[2]-.42)<.015);
      assert.deepEqual(errors,[]);
      await p.close();
    }
  }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
