"use strict";
const path=require("node:path"), assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const launch=require("./browser.cjs");
(async()=>{
  const browser=await launch();
  try {
    const page=await browser.newPage();
    await page.addInitScript(require("./panel-state.cjs"));
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    const url=pathToFileURL(path.resolve(__dirname,"../index.html")).href;
    async function run(clear) {
      await page.goto(url);
      return page.evaluate(clear=>{
        const ui=id=>document.getElementById(id);
        const snapshot=()=>liveState().racks;
        function same(a,b,msg){if(JSON.stringify(a)!==JSON.stringify(b)) throw Error(msg);}
        const mutate=()=>ui("mutate-glitch").click();
        ui("glitch-seed").value=732;ui("glitch-fixed").checked=true;
        const empty=snapshot();
        mutate();same(snapshot(),empty,"Pusty rack");
        ui("program-route").value="glitch";ui("program-route").dispatchEvent(new Event("change"));
        ui("preset").value="comet";ui("preset").dispatchEvent(new Event("change"));
        const lanes=[...document.querySelectorAll(".lane")];
        for(const lane of [0,1]) {
          lanes[lane].querySelector(".add-effect select").value="feedback";
          lanes[lane].querySelector(".add-effect button").click();
        }
        lanes[1].querySelector(".effect-card:last-of-type .effect-actions button").click();
        const original=snapshot();
        for(const key of ["A","B","Program"]) ui("lock-"+key).checked=true;
        for(const id of ["mutate-glitch","randomize"]) {ui(id).click();same(snapshot(),original,"Blokada wszystkich torów");}
        for(const key of ["A","B","Program"]) {
          ui("lock-"+key).checked=false;
          mutate();
          const after=snapshot(),idx=["A","B","Program"].indexOf(key);
          for(let lane=0;lane<3;lane++) {
            if(lane!==idx) same(after[lane],original[lane],"Ochrona toru");
            else {
              if(JSON.stringify(after[lane])===JSON.stringify(original[lane])) throw Error("Tor nie zmienił się");
              after[lane].forEach((fx,i)=>{
                const old=original[lane][i];
                same([fx.type,fx.enabled],[old.type,old.enabled],"Struktura");
                if(!fx.enabled) same(fx,old,"Wyłączony efekt");
                if(fx.type==="feedback") same(fx.params.slice(12),old.params.slice(12),"Tempo");
                same(fx.params.map(p=>[p.source,p.depth]),old.params.map(p=>[p.source,p.depth]),"Modulacja");
              });
            }
          }
          ui("undo-random").click();same(snapshot(),original,"Cofnij");
          mutate();same(snapshot(),after,"Powtarzalność");
          ui("undo-random").click();ui("lock-"+key).checked=true;
        }
        ui("lock-Program").checked=false;
        ui("lock-mod").checked=false;
        mutate();const mod=snapshot()[2][0].params;
        if(!mod.some((p,i)=>p.source!=="off" && p.depth!==original[2][0].params[i].depth)) throw Error("Głębokość");
        same(mod.map(p=>p.source),original[2][0].params.map(p=>p.source),"Przypisania");
        const edit=lanes[0].querySelector(".param-row input[type=number]");
        edit.value=.31;edit.dispatchEvent(new Event("input"));
        ui("undo-random").click();
        const live=snapshot();same(live[0][0].params[0].base,.31,"Ręczny gest po mutacji");
        ui("randomize").click();const random=snapshot();
        same(random.slice(0,2),live.slice(0,2),"Losuj, chronione tory");
        ui("undo-random").click();same(snapshot(),live,"Cofnij losowanie");
        ui("randomize").click();same(snapshot(),random,"Powtarzalne losowanie");
        ui("undo-random").click();
        function render(n) {
          renderField({number:n,parity:n%2,time:n/50,dtMs:20});videoEngine.present();
        }
        for(let n=1;n<=40;n++) render(n);
        ui("lock-A").checked=false;
        mutate();
        if(clear) videoEngine.clearFeedback();
        render(41);render(42);
        const canvas=document.createElement("canvas");canvas.width=160;canvas.height=90;
        canvas.getContext("2d").drawImage(ui("gpu"),0,0,160,90);
        return canvas.toDataURL();
      },clear);
    }
    const warm=await run(false);
    assert.equal(await run(false),warm);
    assert.notEqual(await run(true),warm);
    await page.goto(url);
    await page.evaluate(()=>scene.apply(sceneCatalog[1].payload));
    const extreme=await page.evaluate(()=>{
      const ui=id=>document.getElementById(id);
      const patchState=()=>liveState();
      const before=patchState(),a=analogDesk.savePreset();
      for(const [seed,fixed,button] of [["glitch-seed","glitch-fixed","mutate-glitch"],["mixer-seed","mixer-fixed-seed","mixer-mutate"]]){
        ui(seed).value=27;ui(fixed).checked=true;ui(button).click();
      }
      const after=patchState(),b=analogDesk.savePreset();
      const pins=s=>s.racks.flat().find(f=>f.type==="ram").params.slice(2,6).map(p=>p.base);
      const positions=state=>state.racks.flat().flatMap(f=>f.params.map((p,i)=>{
        const [,lo,hi]=effects[f.type].params[i];return (p.base-lo)/(hi-lo);
      }));
      const start=positions(before),end=positions(after);
      return {gain:[a.loop[1],b.loop[1]],rotation:[a.loop[3],b.loop[3]],
        pins:[pins(before),pins(after)],max:Math.max(...end.map((v,i)=>Math.abs(v-start[i])))};
    });
    assert.equal(extreme.gain[0],1.17);
    assert.ok(Math.abs(extreme.gain[0]-extreme.gain[1])<.1 && extreme.gain[1]>1.05);
    assert.ok(Math.abs(extreme.rotation[0]-extreme.rotation[1])<1);
    assert.deepEqual(...extreme.pins);
    assert.ok(extreme.max>0 && extreme.max<.07);
    console.log("Broken RAM Ball, jeden gest z ziarnem 27:",extreme);
    console.log("Losuj/Mutuj, blokady A/B/Program, tempo, modulacje, bypass, cofnięcie, piksele z zachowaną historią: OK");
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
