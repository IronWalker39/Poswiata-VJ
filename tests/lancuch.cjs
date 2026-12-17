"use strict";
// Losuj with "Zablokuj łańcuch efektów": same effects, order, bypass, switches and
// modulation routing; fresh values only, with feedback kept inside its stage ranges.
const path=require("node:path"), assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const launch=require("./browser.cjs");
(async()=>{
  const browser=await launch();
  try {
    const page=await browser.newPage();
    await page.addInitScript(require("./panel-state.cjs"));
    const errors=[];
    page.on("pageerror",err=>errors.push(String(err)));
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(pathToFileURL(path.resolve(__dirname,"../index.html")).href);
    await page.evaluate(()=>scene.apply(sceneCatalog[1].payload));
    const result=await page.evaluate(()=>{
      const ui=id=>document.getElementById(id);
      const snapshot=()=>liveState().racks;
      const same=(a,b,msg)=>{if(JSON.stringify(a)!==JSON.stringify(b)) throw Error(msg);};
      const isSwitch=(type,i)=>PoswiataModules.effectParams[type].find(p=>p.slot===i).flags.losowanie==="zachowaj";
      // Effects with mode switches and a second feedback, one of them bypassed.
      const lanes=[...document.querySelectorAll(".lane")];
      for (const [lane,type] of [[0,"keyer"],[0,"wipe"],[1,"injection"],[1,"feedback"],[1,"enhancer"]]) {
        lanes[lane].querySelector(".add-effect select").value=type;
        lanes[lane].querySelector(".add-effect button").click();
      }
      lanes[1].querySelector(".effect-card:last-of-type .effect-actions button").click();
      for (const key of ["A","B","Program"]) ui("lock-"+key).checked=false;
      ui("glitch-seed").value=4242;ui("glitch-fixed").checked=true;
      ui("lock-chain").checked=true;
      const before=snapshot();
      ui("randomize").click();
      const after=snapshot();
      const message=ui("patch-feedback").textContent;
      let continuous=0, changed=0;
      after.forEach((lane,l)=>{
        same(lane.map(f=>[f.type,f.enabled]),before[l].map(f=>[f.type,f.enabled]),"Struktura toru "+l);
        lane.forEach((fx,e)=>{
          const old=before[l][e];
          if (!fx.enabled) { same(fx,old,"Efekt w bypassie"); return; }
          same(fx.params.map(p=>[p.source,p.depth]),old.params.map(p=>[p.source,p.depth]),"Modulacja przy blokadzie");
          fx.params.forEach((p,i)=>{
            if (isSwitch(fx.type,i)) { same(p.base,old.params[i].base,"Przełącznik "+fx.type+" #"+i); return; }
            if (fx.type==="feedback" && i>=12) { same(p.base,old.params[i].base,"Tempo feedbacku"); return; }
            continuous++; if (p.base!==old.params[i].base) changed++;
            if (fx.type!=="feedback") return;
            const [,lo,hi]=effects.feedback.params[i];
            if (i===0 && (p.base<.3 || p.base>.9)) throw Error("Ilość feedbacku "+p.base);
            if (i===1 && (p.base<.85 || p.base>.99)) throw Error("Zanik feedbacku "+p.base);
            if (i>=2 && i<=6) {
              const center=i===2 ? 1 : 0;
              const t=Math.cbrt((p.base-center)/(p.base<center ? center-lo : hi-center));
              if (Math.abs(t)>.4+1e-6) throw Error("Ruch feedbacku #"+i+" t="+t);
            }
          });
        });
      });
      if (changed<continuous*.8) throw Error("Za mało nowych wartości: "+changed+"/"+continuous);
      ui("undo-random").click();same(snapshot(),before,"Cofnij");
      ui("randomize").click();same(snapshot(),after,"Powtarzalność ziarna");
      ui("undo-random").click();

      // Unlocked modulation and tempo: new depths and tempo, same routing.
      ui("lock-mod").checked=false;ui("lock-fx-tempo").checked=false;
      ui("randomize").click();
      const free=snapshot();
      const routed=before.flat().filter(f=>f.enabled).flatMap(f=>f.params).filter(p=>p.source!=="off").length;
      same(free.map(l=>l.map(f=>f.params.map(p=>p.source))),before.map(l=>l.map(f=>f.params.map(p=>p.source))),"Źródła modulacji");
      const depths=s=>s.flat().filter(f=>f.enabled).flatMap(f=>f.params).filter(p=>p.source!=="off").map(p=>p.depth);
      if (routed && JSON.stringify(depths(free))===JSON.stringify(depths(before))) throw Error("Głębokości modulacji bez zmian");
      for (const fx of free.flat().filter(f=>f.type==="feedback" && f.enabled)) {
        if (!writeDivisors.includes(fx.params[13].base)) throw Error("Dzielnik "+fx.params[13].base);
        if (fx.params[12].base<.15 || fx.params[12].base>.85) throw Error("Prędkość "+fx.params[12].base);
      }
      ui("undo-random").click();ui("lock-mod").checked=true;ui("lock-fx-tempo").checked=true;

      // All lanes locked: nothing to draw.
      for (const key of ["A","B","Program"]) ui("lock-"+key).checked=true;
      ui("randomize").click();same(snapshot(),before,"Wszystkie tory zablokowane");
      const idle=ui("patch-feedback").textContent;
      for (const key of ["A","B","Program"]) ui("lock-"+key).checked=false;

      // Without the chain lock Losuj still rebuilds the racks.
      ui("lock-chain").checked=false;
      ui("randomize").click();
      const rebuilt=snapshot();
      if (JSON.stringify(rebuilt.map(l=>l.map(f=>f.type)))===JSON.stringify(before.map(l=>l.map(f=>f.type)))) {
        throw Error("Losuj bez blokady nie zmienił łańcucha");
      }
      return {message,idle,continuous,changed,routed};
    });
    assert.deepEqual(errors,[]);
    assert.match(result.message,/Losuj wartości · ziarno 4242 · blokady: .*łańcuch/);
    assert.match(result.idle,/Brak zmian/);
    console.log("Zablokowany łańcuch:",result);
    console.log("Losuj wartości: struktura, bypass, przełączniki, modulacja, tempo, zakresy feedbacku, cofnięcie, ziarno: OK");
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
