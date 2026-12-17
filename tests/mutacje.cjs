"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs/promises"),path=require("node:path");
const {execFileSync}=require("node:child_process");
const {pathToFileURL}=require("node:url");
const launch=require("./browser.cjs"), measure=require("./wariacje.cjs");
const root=path.join(__dirname,".."), results=path.join(root,"test-results");
const checkpoints=[1,5,10,20];
async function baseline() {
  const dir=path.join(results,"n-base");
  await fs.mkdir(dir,{recursive:true});
  for(const name of execFileSync("git",["ls-tree","--name-only","6ef72cd"],{cwd:root,encoding:"utf8"}).split(/\r?\n/)) {
    if(/^[\w-]+\.(js|css|html)$/.test(name)) {
      await fs.writeFile(path.join(dir,name),execFileSync("git",["show","6ef72cd:"+name],{cwd:root}));
    }
  }
  return dir;
}
function sequence({kind,series,base}) {
  const ui=id=>document.getElementById(id);
  const glitch=kind==="glitcher";
  if(glitch) {
    ui("program-route").value="glitch";
    ui("program-route").dispatchEvent(new Event("change"));
    for(const lane of [0,2]) {
      const row=document.querySelectorAll(".lane")[lane];
      row.querySelector(".add-effect select").value="feedback";
      row.querySelector(".add-effect button").click();
      const knob=(i,v)=>{
        const el=row.querySelectorAll(".effect-card .param-row")[i].querySelector('input[type="number"]');
        el.value=v;el.dispatchEvent(new Event("input"));
      };
      knob(0,lane===0 ? .7 : .57);knob(7,.025);knob(3,lane===0 ? .45 : -.7);
      knob(2,lane===0 ? 1.012 : .995);knob(12,lane===0 ? .4 : .3);
    }
  }
  const rng=mixerRandomSource(series);
  const states=[];
  const download=downloadPreset;
  downloadPreset=data=>states.push(data.kind==="module"?liveState(kind):structuredClone(data.payload??data));
  try {
    for(let i=1;i<=20;i++) {
      const seed=Math.floor(rng()*4294967296);
      if(!glitch || !base) {
        ui(glitch ? "glitch-fixed" : "mixer-fixed-seed").checked=true;
        ui(glitch ? "glitch-seed" : "mixer-seed").value=seed;
        ui(glitch ? "mutate-glitch" : "mixer-mutate").click();
      }
      if([1,5,10,20].includes(i)) ui(glitch ? "save-patch" : "mixer-export").click();
    }
  } finally {downloadPreset=download;}
  return states;
}
async function load(page,kind,state) {
  const mix=kind==="mixer";
  await page.locator(mix ? "#mixer-import" : "#load-patch").setInputFiles({
    name:"take.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(state))});
  await page.waitForFunction(id=>document.getElementById(id).textContent.includes("Wczytano"),mix ? "analog-feedback" : "patch-feedback");
}
(async()=>{
  const baseDir=await baseline(), browser=await launch(), rows=[];
  try {
    const page=await browser.newPage();
    await page.addInitScript(require("./panel-state.cjs"));
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    for(const base of [true,false]) for(const kind of ["mixer","glitcher"]) {
      const url=pathToFileURL(path.join(base ? baseDir : root,"index.html")).href;
      // M has no Glitcher mutation. The same unmutated control applies to all series.
      const controls=new Map();
      for(let series=1;series<=32;series++) {
        await page.goto(url);
        const states=await page.evaluate(sequence,{kind,series,base});
        for(const [j,state] of states.entries()) for(const board of [0,1]) {
          const fixed=base && kind==="glitcher";
          let stats=fixed && controls.get(board);
          if(!stats) {
            await page.goto(url);
            await load(page,kind,state);
            const {png,mean,sd,motion}=await page.evaluate(measure,{board,prepared:true,glitch:kind==="glitcher"});
            const loops=kind==="mixer" ? [[state.analog.loop.rotation,state.analog.loop.zoom,50*state.analog.speed/state.analog.divider]] :
              state.racks.flat().filter(f=>f.type==="feedback").map(f=>[f.params[3].base,f.params[2].base,25*f.params[12].base/f.params[13].base]);
            stats={mean,sd,motion,loops:loops.map(([angle,zoom,hz])=>({rotation:angle*hz,zoom:zoom**hz}))};
            if(fixed) controls.set(board,stats);
            if(series===1 && j===3) await fs.writeFile(path.join(results,"seria-"+(base?"M":"N")+"-"+kind+"-"+board+".png"),Buffer.from(png.split(",")[1],"base64"));
          }
          rows.push({base,kind,series,step:checkpoints[j],board,...stats});
        }
      }
      console.log(base?"M":"N",kind,"32 × 20 zakończone");
    }
    await fs.writeFile(path.join(results,"serie-mutacji.json"),JSON.stringify(rows));
    const high=(base,step)=>rows.filter(r=>r.base===base&&r.kind==="mixer"&&r.step===step&&!r.board&&Math.abs(r.loops[0].rotation)>90).length;
    console.log("Serie |obrót| > 90°/s, M / N",checkpoints.map(s=>[high(true,s),high(false,s)]));
    assert.equal(high(true,20),12);assert.ok(high(false,20)<12);
    for(const kind of ["mixer","glitcher"]) assert.equal(new Set(rows.filter(r=>!r.base&&r.kind===kind&&r.step===20&&!r.board).map(r=>r.mean)).size,32);
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
