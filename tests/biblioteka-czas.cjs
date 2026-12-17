"use strict";
const launch=require("./browser.cjs");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const url=pathToFileURL(require("node:path").resolve(__dirname,"../index.html")).href;
(async()=>{
  const browser=await launch();
  try{
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    await page.goto(url);
    const size=await page.evaluate(()=>{
      const templates=glitchCatalog.map(item=>{
        byId("preset").value=item.id;
        byId("preset").onchange();
        return scene.serialize();
      });
      const rows=Array.from({length:500},(_,i)=>presetLibrary.record("scene","Scena "+i,
        {...templates[i%templates.length],tags:["Łódź","grupa "+i%5]}));
      const data=JSON.stringify(rows);
      localStorage.setItem("poswiata-library-v1",data);
      return data.length;
    });
    await page.reload();
    const result=await page.evaluate(async()=>{
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const toggle=byId("library-toggle"),query=byId("library-query");
      if(byId("scene-user").children.length!==500) throw Error("missing rows");
      const original=renderField;
      let fields=0;
      renderField=field=>{fields++;original(field);};
      const measure=async action=>{
        const start=performance.now();
        action();
        await frame();
        if(!document.querySelector(".library-row")?.getBoundingClientRect().height) throw Error("not visible");
        // End after a paint opportunity with matching rows on screen.
        await frame();
        return performance.now()-start;
      };
      const open=()=>measure(()=>toggle.click());
      const filter=q=>measure(()=>{query.value=q;query.dispatchEvent(new Event("input"));});
      // Measure with Program already rendering, before opening the library once.
      for(let n=0;n<200 && fields<3;n++) await frame();
      if(fields<3) throw Error("Program did not start");
      const first=await open();
      if(!byId("library-count").textContent.includes("508")) throw Error("count");
      const openings=[],queries=[];
      for(let n=0;n<35;n++){
        toggle.click();
        const ms=await open();
        const queryMs=await filter(n%2?"lodz":"grupa 3");
        if(!byId("library-count").textContent.endsWith(n%2?" 500":" 100")) throw Error("filter count");
        if(n>=5){openings.push(ms);queries.push(queryMs);}
        await filter("");
      }
      const rows=byId("library-rows");
      for(let n=0;n<32 && rows.childElementCount<508;n++){
        rows.scrollTop=rows.scrollHeight;
        await frame();
      }
      if(rows.childElementCount!==508) throw Error("incomplete list");
      function stats(samples){
        samples.sort((a,b)=>a-b);
        return {median:samples[14],p95:samples[28]};
      }
      const gl=byId("gpu").getContext("webgl2");
      return {gpu:gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL),
        first,open:stats(openings),filter:stats(queries),fields,loadMs:performance.getEntriesByType("navigation")[0].loadEventEnd};
    });
    console.log({version:browser.version(),size,...result});
    assert.ok(result.fields>0 && result.first<50 && result.open.p95<50 && result.filter.p95<50);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
