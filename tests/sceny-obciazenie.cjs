"use strict";
const launch=require("./browser.cjs");
const assert=require("node:assert/strict");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const root=path.resolve(__dirname,"..");
const base=path.join(root,"test-results/51b04e900364b1f22f1fb5d8fea8a345a28d1a45");
const median=a=>a.toSorted((a,b)=>a-b)[Math.floor(a.length/2)];

async function load(){
  const choose=(id,value)=>{
    byId(id).value=value;
    byId(id).dispatchEvent(new Event("change"));
  };
  choose("program-route","serial");
  choose("preset","comet");
  await byId("scene-save").onclick();
  const recall=()=>byId("scene-picker").onchange();
  const frame=window.nextFrame;
  const clock=createSignalClock();
  let elapsed=0, fields=0, recalls=0;
  const costs=[];
  function present(ms,slow){
    clock.advance(ms,50,field=>{
      const end=performance.now()+(slow?75:0);
      while(performance.now()<end){ /* same workload as obciazenie.cjs */ }
      renderField(field);
      fields++;
    });
    sceneBar.paint();
    videoEngine.present();
  }
  await recall();
  await frame();
  const start=performance.now();
  present(0,true);
  while(elapsed<1600){
    await frame();
    if(recalls<2 && performance.now()-start>=[300,900][recalls]){
      const begin=performance.now();
      await recall();
      costs.push(performance.now()-begin);
      recalls++;
    }
    elapsed=Math.min(1600,performance.now()-start);
    present(elapsed,true);
  }
  const end=performance.now();
  const result={fields,dropped:clock.dropped,warning:clock.overloaded,recalls,costs};
  while(clock.overloaded && performance.now()-end<2200){
    await frame();
    present(1600+performance.now()-end,false);
  }
  return {...result,recovery:Math.round(performance.now()-end),cleared:!clock.overloaded};
}

(async()=>{
  const browser=await launch(),stats=[[],[]];
  try{
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",err=>errors.push(err.message));
    await page.addInitScript(()=>{
      const raf=window.requestAnimationFrame.bind(window);
      window.nextFrame=()=>new Promise(resolve=>raf(resolve));
      window.requestAnimationFrame=()=>0;
    });
    for(let i=0;i<5;i++) for(const n of i%2?[1,0]:[0,1]){
      await page.goto(pathToFileURL(path.join(n?root:base,"index.html")).href);
      const sample=await page.evaluate(load);
      assert.equal(sample.fields+sample.dropped,80);
      assert.ok(sample.recalls===2 && sample.warning && sample.cleared);
      stats[n].push(sample);
    }
    assert.deepEqual(errors,[]);
    const rows=stats.map(series=>({
      drops:series.map(r=>r.dropped),
      median:median(series.map(r=>r.dropped)),
      recoveryMs:median(series.map(r=>r.recovery)),
      recallMs:median(series.flatMap(r=>r.costs))
    }));
    console.log({v04:rows[0],scenes:rows[1]});
    assert.ok(rows[1].median<=rows[0].median,"extra drops on recall");
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
