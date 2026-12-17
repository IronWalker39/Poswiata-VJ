"use strict";
// Phase 7 stage 1 (faza7-wytyczne D): Bitcrush, Makrobloki and Pixel sort on a
// known picture, their resources and the temporary turquoise marker.
// With --shots the effect cards are saved for both reference screens.
const launch=require("./browser.cjs"),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path"),fs=require("node:fs");
const bench=pathToFileURL(path.resolve(__dirname,"efekty-cyfrowe.html")).href;
const app=pathToFileURL(path.resolve(__dirname,"../index.html")).href;
const shots=process.argv.includes("--shots");

async function pixels(browser){
  const page=await browser.newPage(),errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  await page.goto(bench);
  const result=await page.evaluate(async()=>{
    const b=digitalBench();
    const out={};
    // Bitcrush: exactly 2^bits levels per channel; the spread moves R and B.
    b.paint("gradient");
    const levels=(data,channel)=>new Set(Array.from({length:data.length/4},(_,i)=>data[i*4+channel])).size;
    out.levels={};
    for(const bits of [1,3,5,8]){
      const data=b.render([b.effect("bitcrush",{0:bits,3:0})]);
      out.levels[bits]=[0,1,2].map(c=>levels(data,c));
    }
    const spread=b.render([b.effect("bitcrush",{0:4,1:2,3:0})]);
    out.spread=[0,1,2].map(c=>levels(spread,c));
    const dithered=b.render([b.effect("bitcrush",{0:2,3:2})]);
    out.dither=levels(dithered,0);

    // Pixel sort (classic): natural runs of in-range keys of any length are sorted,
    // pixels outside the thresholds stay, each row keeps its pixels (no band shift).
    const key=(d,i)=>.2126*d[i]/255+.7152*d[i+1]/255+.0722*d[i+2]/255;
    const pixelAt=(d,i)=>Array.from(d.slice(i,i+3)).join();
    function runs(input,output,line,limit,low=.25,high=.8){
      // line(k) gives the byte index of the k-th pixel along the sorted line.
      const stats={untouched:0,changedOutside:0,runs:0,long:0,broken:0,mismatch:0};
      let run=[];
      const close=()=>{
        for(let from=0;from<run.length;from+=limit){
          const piece=run.slice(from,from+limit);
          if(piece.length<2) continue;
          stats.runs++;
          if(piece.length>64) stats.long++;
          const keys=piece.map(k=>key(output,line(k)));
          if(keys.some((k,i)=>i && k<keys[i-1]-.003)) stats.broken++;
          const set=d=>piece.map(k=>pixelAt(d,line(k))).sort().join("|");
          if(set(input)!==set(output)) stats.mismatch++;
        }
        run=[];
      };
      return {stats,feed(k){
        const i=line(k),value=key(input,i);
        if(value<low || value>high){
          close();
          if(pixelAt(input,i)===pixelAt(output,i)) stats.untouched++; else stats.changedOutside++;
        } else run.push(k);
      },close};
    }
    const input=b.paint("sortable");
    const total=(output,vertical,limit,low,high)=>{
      const sum={untouched:0,changedOutside:0,runs:0,long:0,broken:0,mismatch:0};
      const lines=vertical?b.width:b.height,length=vertical?b.height:b.width;
      for(let l=0;l<lines;l+=vertical?13:7){
        const r=runs(input,output,k=>((vertical?k:l)*b.width+(vertical?l:k))*4,limit,low,high);
        for(let k=0;k<length;k++) r.feed(k);
        r.close();
        for(const name of Object.keys(sum)) sum[name]+=r.stats[name];
      }
      return sum;
    };
    out.sort=total(b.render([b.effect("pixelsort",{2:.25,3:.8,4:960,6:0})]),false,Infinity);
    // Thresholds 0–1: every row is one run, sorted over its whole length or in 16 px pieces.
    out.sortWhole=total(b.render([b.effect("pixelsort",{2:0,3:1,4:960,6:0})]),false,Infinity,0,1);
    out.sortPieces=total(b.render([b.effect("pixelsort",{2:0,3:1,4:16,6:0})]),false,16,0,1);
    out.sortVertical=total(b.render([b.effect("pixelsort",{0:1,2:.25,3:.8,4:960,6:0})]),true,Infinity);
    // Miks (14, last) fades from the effect input to the full result. "Przenikanie
    // smug" (13) runs from 0 = the clean sort to 1 = the strongest streaks.
    const unsorted=b.render([{...b.effect("pixelsort"),enabled:false}],9);
    const mixed=values=>b.render([b.effect("pixelsort",{2:0,3:1,6:80,9:1,12:4,...values})],9);
    const full=mixed({}),half=mixed({14:.5});
    let outside=0;
    for(let i=0;i<half.length;i+=4) for(let c=0;c<3;c++){
      const lo=Math.min(unsorted[i+c],full[i+c]),hi=Math.max(unsorted[i+c],full[i+c]);
      if(half[i+c]<lo-1 || half[i+c]>hi+1) outside++;
    }
    const distance=(x,y)=>{let sum=0;for(let i=0;i<x.length;i+=4) for(let c=0;c<3;c++) sum+=Math.abs(x[i+c]-y[i+c]);return sum/x.length;};
    const streaks=[0,.25,.5,.75,1].map(v=>distance(mixed({13:v}),full));
    out.mix={zero:await b.digest(mixed({14:0}))===await b.digest(unsorted),
      clean:await b.digest(mixed({13:0}))===await b.digest(full),
      rising:streaks.every((d,i)=>i===0 ? d===0 : d>streaks[i-1]),
      half:outside===0 && await b.digest(half)!==await b.digest(full) && await b.digest(half)!==await b.digest(unsorted),
      order:effects.pixelsort.params.slice(-2).map(p=>p[0])};
    out.streaks=streaks.map(d=>d.toFixed(2));

    // Shifted bands: the same seed and field repeat, another seed differs.
    const banded=values=>b.digest(b.render([b.effect("pixelsort",{6:80,9:1,...values})],9));
    out.bands={same:await banded({12:4})===await banded({12:4}),seed:await banded({12:4})!==await banded({12:5}),
      shifted:await banded({12:4})!==await b.digest(b.render([b.effect("pixelsort",{6:0})],9))};

    // Makrobloki: no damage, no quantization, no freezing gives the input picture.
    b.paint("random");
    const bypass=b.render([{...b.effect("macroblock"),enabled:false}]);
    const clean=b.render([b.effect("macroblock",{1:0,3:0,5:0})]);
    const damaged=b.render([b.effect("macroblock",{1:.6,3:.5,5:.2})]);
    out.macro={same:await b.digest(bypass)===await b.digest(clean),differs:await b.digest(bypass)!==await b.digest(damaged)};

    // A failed allocation bypasses the effect and reports it.
    const failing=b.effect("macroblock",{1:.6});
    b.engine.faultAllocations(1);
    const skipped=b.render([failing]);
    out.fault={problem:failing.problem,same:await b.digest(skipped)===await b.digest(bypass)};
    b.render([failing],8);
    out.fault.after=failing.problem??"";

    // Slit-scan: grey frames carry their number; with the vertical axis row y
    // shows frame N − delay(y). Small arrays (8 frames) spread 30 frames over 4.
    const frameBytes=960*540*4;
    const s=digitalBench(960,540,{historyBankBytes:8*frameBytes});
    const slit=s.effect("slitscan",{0:30,1:1});
    let last;
    for(let n=1;n<=40;n++){s.paint(n);last=s.render([slit],n);}
    let wrong=0;
    for(let y=0;y<540;y++){
      const delay=Math.floor((y+.5)/540*29+.5);
      if(last[(y*960+480)*4]!==40-delay) wrong++;
    }
    out.slit={wrong,top:last[480*4],bottom:last[(539*960+480)*4],problem:slit.problem??""};
    // A failing third array leaves 16 frames and says so on the card.
    const t=digitalBench(960,540,{historyBankBytes:8*frameBytes});
    const cut=t.effect("slitscan",{0:30,1:1});
    t.engine.faultAllocations(1,2);
    t.paint(7);
    const first=t.render([cut],1);
    out.cut={problem:cut.problem,current:first[(270*960+480)*4]};

    // Datamosh: a still picture stays still, an I-frame gives the input, motion moshes.
    const m=digitalBench();
    m.paint("moving",0);
    const still=m.effect("datamosh");
    const frames=[];
    for(let n=1;n<=6;n++) frames.push(await m.digest(m.render([still],n)));
    const plain=await m.digest(m.render([{...m.effect("datamosh"),enabled:false}],7));
    const fresh=m.effect("datamosh",{6:1}),moving=m.effect("datamosh");
    // A cut to another picture without an I-frame keeps the old picture moving (the mosh).
    // Each effect runs its own sequence: memory of an effect absent from the racks is released.
    const run=async fx=>{
      let digest;
      for(let n=1;n<=6;n++){
        if(n<6) m.paint("moving",8*n); else m.paint("random");
        digest=await m.digest(m.render([fx],10+n));
      }
      return digest;
    };
    const iframe=await run(fresh),moshed=await run(moving);
    const latest=await m.digest(m.render([{...m.effect("datamosh"),enabled:false}],17));
    out.mosh={stable:new Set(frames).size===1 && frames[0]===plain,iframe:iframe===latest,moshed:moshed!==latest};
    return out;
  });
  for(const [bits,counts] of Object.entries(result.levels)) assert.deepEqual(counts,[2**bits,2**bits,2**bits],"bity "+bits);
  assert.deepEqual(result.spread,[64,16,4]);
  assert.equal(result.dither,4);
  for(const name of ["sort","sortWhole","sortPieces","sortVertical"]){
    const r=result[name];
    assert.ok(r.runs>50 && (name==="sortWhole" || name==="sortPieces" || r.untouched>1000),name+" "+JSON.stringify(r));
    assert.deepEqual([r.changedOutside,r.broken,r.mismatch],[0,0,0],name+" "+JSON.stringify(r));
  }
  assert.ok(result.sortWhole.long===result.sortWhole.runs && result.sortPieces.long===0,JSON.stringify([result.sortWhole,result.sortPieces]));
  assert.deepEqual(result.bands,{same:true,seed:true,shifted:true});
  assert.deepEqual(result.mix,{zero:true,clean:true,rising:true,half:true,order:["Przenikanie smug","Miks"]},JSON.stringify(result.streaks));
  console.log("Przenikanie smug: odległość od czystego sortowania przy 0 / ¼ / ½ / ¾ / 1:",result.streaks.join(" / "));
  assert.deepEqual(result.macro,{same:true,differs:true});
  assert.deepEqual(result.fault,{problem:"Za mało pamięci GPU: efekt pominięty.",same:true,after:""});
  assert.deepEqual(result.slit,{wrong:0,top:40,bottom:11,problem:""});
  assert.deepEqual(result.cut,{problem:"Za mało pamięci GPU: historia przycięta do 16 klatek.",current:7});
  assert.deepEqual(result.mosh,{stable:true,iframe:true,moshed:true});
  assert.deepEqual(errors,[]);
  console.log("Bitcrush 2^bity poziomów i rozjazd R/B, pixel sort w naturalnych odcinkach dowolnej długości (poziomo, pionowo,",
    "z limitem długości), ten sam zbiór pikseli i bez zmian poza progami, przesunięcia pasm deterministyczne z ziarna,",
    "Miks od wejścia do wyniku, Przenikanie smug nad Miksem rośnie od 0,");
  console.log(
    "makrobloki przy zerach równe wejściu, brak pamięci → bypass z komunikatem: OK");
  console.log("Slit-scan: wiersz y = klatka N − opóźnienie z krzywej przez 4 tablice, przycięcie do 16 klatek z komunikatem;",
    "Datamosh: nieruchome wejście stabilne, I-klatka = wejście, ruch daje mosh: OK");

  // Pixel hashes at a fixed seed and field, SD and 1080p; each repeated in a fresh engine.
  const hashes={};
  for(const [width,height] of [[960,540],[1920,1080]]){
    for(const run of [0,1]){
      await page.goto(bench);
      const row=await page.evaluate(async([width,height])=>{
        const b=digitalBench(width,height);
        const out={};
        // One effect object over seven fields of a moving picture, so memory effects show.
        for(const [type,values] of [["bitcrush",{3:3}],["macroblock",{1:.5,5:.2}],["pixelsort",{}],["slitscan",{1:2}],["datamosh",{}]]){
          const fx=b.effect(type,values);
          let last;
          for(let n=1;n<=7;n++){b.paint(n<7?"moving":"random",6*n);last=b.render([fx],n);}
          out[type]=await b.digest(last);
        }
        return out;
      },[width,height]);
      const key=width+"×"+height;
      if(run) assert.deepEqual(row,hashes[key],"powtarzalność "+key);
      hashes[key]=row;
    }
  }
  for(const [size,row] of Object.entries(hashes)) console.log(size,Object.entries(row).map(([t,h])=>t+" "+h.slice(0,12)).join(", "));

  // The legacy pixel sort gives exactly the stage 1 pictures (hashes of 7489895).
  const legacy={};
  for(const [width,height] of [[960,540],[1920,1080]]){
    await page.goto(bench);
    legacy[width]=(await page.evaluate(async([width,height])=>{
      const b=digitalBench(width,height);
      b.paint("random");
      b.render([b.effect("pixelsortBlocks")],6);
      return b.digest(b.render([b.effect("pixelsortBlocks")],7));
    },[width,height])).slice(0,12);
  }
  assert.deepEqual(legacy,{960:"ce29fa09a84f",1920:"473b2b10f1bb"});
  console.log("Pixel sort · bloki (legacy): skróty jak w etapie 1 (SD i 1080p): OK");
  await page.close();
}

async function interface_(browser,width,height,deviceScaleFactor){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor});
  const page=await context.newPage(),errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  // Live texture count across the whole page, for the release checks. Fields are
  // rendered only by the test, so allocations happen at known moments.
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    const proto=WebGL2RenderingContext.prototype,create=proto.createTexture,remove=proto.deleteTexture;
    window.liveTextures=0;
    proto.createTexture=function(...a){window.liveTextures++;return create.apply(this,a);};
    proto.deleteTexture=function(t){if(t) window.liveTextures--;return remove.call(this,t);};
  });
  await page.goto(app);
  await page.click("#glitch-tab");

  // Marker: "◆" in the add list, turquoise cards, a dot on the Glitcher in TOR.
  const options=await page.evaluate(()=>[...document.querySelector("#lanes .add-effect select").options].map(o=>o.text));
  for(const name of ["◆ Bitcrush · głębia i dither","◆ Makrobloki · błędy kodeka","◆ Pixel sort · sortowanie odcinków",
    "◆ Slit-scan · historia klatek","◆ Datamosh · P-klatki bez I-klatek","◆ Pixel sort · bloki (legacy)"]) assert.ok(options.includes(name),name);
  assert.ok(!options.some(t=>t.startsWith("◆ Kolor")));
  const dot=()=>page.evaluate(()=>!document.querySelector('.chain-stage[data-module="rackA"] .chain-new').hidden);
  assert.equal(await dot(),false);
  const field=async n=>page.evaluate(n=>{renderField({time:n/50,number:n,parity:n%2,dtMs:20});videoEngine.present();},n);
  await field(1);
  const base=await page.evaluate(()=>liveTextures);
  for(const type of ["bitcrush","macroblock","pixelsort","slitscan","datamosh"]){
    await page.locator("#lanes .lane").first().locator(".add-effect select").selectOption(type);
    await page.locator("#lanes .lane").first().getByRole("button",{name:"Dodaj",exact:true}).click();
  }
  await page.evaluate(()=>scene.set("rackA","enabled",true));
  assert.equal(await dot(),true);
  const card=page.locator('.effect-card[data-nowy]').first();
  assert.equal(await card.evaluate(c=>getComputedStyle(c).borderTopColor),"rgb(47, 214, 195)");
  assert.equal(await card.locator("summary").evaluate(s=>getComputedStyle(s).color),"rgb(47, 214, 195)");
  assert.equal(await page.locator(".effect-card:not([data-nowy])").count(),0);

  // Modulation: continuous parameters yes, choices no (faza7-wytyczne A.3).
  const flags=await page.evaluate(async()=>{
    const fx=scene.modules.rackA.effects;
    await modulation.assign(fx[0].id,"bits","m1",.3);
    return {bits:modulation.flag(fx[0].id,"bits"),dither:modulation.flag(fx[0].id,"dither"),
      damage:modulation.flag(fx[1].id,"damage"),block:modulation.flag(fx[1].id,"block"),
      direction:modulation.flag(fx[2].id,"direction"),low:modulation.flag(fx[2].id,"low"),
      depth:modulation.flag(fx[3].id,"depth"),scroll:modulation.flag(fx[3].id,"scroll"),
      iframe:modulation.flag(fx[4].id,"iframe"),moshBlock:modulation.flag(fx[4].id,"block"),
      note:document.querySelector(".effect-note[data-history]")?.textContent,
      pill:!!document.querySelector('.effect-card[data-nowy] .mod-pills:not([hidden])')};
  });
  // Saved values travel by key, so the new order loads the same numbers.
  const kept=await page.evaluate(()=>{
    const fx=scene.modules.rackA.effects[2];
    scene.setEffect("rackA",fx.id,"streak",.3);
    scene.setEffect("rackA",fx.id,"mix",.7);
    scene.apply(scene.serialize());
    const again=scene.modules.rackA.effects.find(e=>e.id===fx.id);
    return [again.values.streak.base,again.values.mix.base,again.params[13].base,again.params[14].base];
  });
  assert.deepEqual(kept,[.3,.7,.3,.7]);
  assert.deepEqual(flags,{bits:true,dither:false,damage:true,block:false,direction:false,low:true,
    depth:false,scroll:true,iframe:true,moshBlock:false,note:"Historia: 30 × 960 × 540 · 0,06 GB",pill:true});

  // Resources: memory appears with the effects and goes with removal, raster change and a scene.
  for(let n=2;n<6;n++) await field(n);
  const withEffects=await page.evaluate(()=>liveTextures);
  assert.ok(withEffects>base,"bufory efektów: "+base+" → "+withEffects);
  const macro=page.locator('.effect-card[data-nowy]').nth(1);
  await macro.evaluate(card=>{card.open=true;});
  await macro.getByRole("button",{name:"Usuń",exact:true}).click();
  await field(6);
  const removed=await page.evaluate(()=>liveTextures);
  assert.ok(removed<withEffects,"usunięcie makrobloków zwalnia pamięć: "+withEffects+" → "+removed);
  await page.evaluate(async()=>{await videoEngine.setRaster({mode:"native",filter:"soft",size:"1080p"});});
  for(let n=7;n<10;n++) await field(n);
  assert.equal(await page.locator(".effect-note[data-history]").textContent(),"Historia: 30 × 1920 × 1080 · 0,25 GB");
  await page.evaluate(async()=>{await videoEngine.setRaster({mode:"sd",filter:"soft",size:"1080p"});});
  for(let n=10;n<13;n++) await field(n);
  const afterRaster=await page.evaluate(()=>liveTextures);
  assert.equal(afterRaster,removed,"zmiana rastra tam i z powrotem bez wycieku");
  const sceneLoad=await page.evaluate(()=>{
    const data=scene.serialize();
    for(let n=0;n<4;n++){scene.apply(data);renderField({time:(13+n)/50,number:13+n,parity:(13+n)%2,dtMs:20});}
    return liveTextures;
  });
  assert.equal(sceneLoad,afterRaster,"wczytanie sceny bez wycieku");

  // A failed allocation shows the note on the card and recovers on the next field.
  const note=page.locator(".effect-problem",{hasText:"Za mało pamięci GPU: efekt pominięty."});
  await page.locator("#lanes .lane").first().locator(".add-effect select").selectOption("macroblock");
  await page.locator("#lanes .lane").first().getByRole("button",{name:"Dodaj",exact:true}).click();
  await page.evaluate(()=>videoEngine.faultAllocations(1));
  await field(20);
  assert.equal(await note.count(),1);
  assert.equal(await page.evaluate(()=>scene.modules.rackA.effects.at(-1).problem),"Za mało pamięci GPU: efekt pominięty.");
  await field(21);
  assert.equal(await page.evaluate(()=>scene.modules.rackA.effects.at(-1).problem),undefined);
  assert.equal(await note.count(),0);

  if(shots){
    await page.evaluate(()=>{
      for(const c of document.querySelectorAll(".effect-card")) c.open=true;
      document.querySelector('.chain-stage[data-module="rackA"]').scrollIntoView({block:"start"});
    });
    await page.locator(".effect-card[data-nowy]").first().evaluate(c=>c.scrollIntoView({block:"start"}));
    await page.mouse.move(0,0);
    fs.writeFileSync(path.resolve(__dirname,"../docs/efekty-cyfrowe-"+width+".jpg"),await page.screenshot({type:"jpeg",quality:82}));
  }
  assert.ok(!(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)),"przewijanie w poziomie");
  assert.deepEqual(errors,[]);
  await context.close();
  console.log(width,height,"znacznik, modulacja, zasoby bez wycieku, komunikat o pamięci: OK");
}

(async()=>{
  const browser=await launch();
  try{
    await pixels(browser);
    for(const [width,height,scale] of [[1280,650,1.5],[2560,1440,1]]) await interface_(browser,width,height,scale);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
