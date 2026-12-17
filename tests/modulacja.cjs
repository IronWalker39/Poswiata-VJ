"use strict";
// Phase 6 part B (faza6-wytyczne B): scene v4, migration from v3, modulator
// slots, macros and modulation of every module through the A.3 API.
const launch=require("./browser.cjs"),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path");
const url=pathToFileURL(path.resolve(__dirname,"../index.html")).href;
const near=(a,b,what,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,what+": "+a+" ≠ "+b);

(async()=>{
  const browser=await launch();
  try{
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",err=>errors.push(err.message));
    await page.goto(url);
    await page.waitForFunction(()=>typeof modulation==="object" && !!scene.modules.mikser);

    // Migration v3 → v4 on the factory scene with the loop CV oscillator.
    const migrated=await page.evaluate(()=>{
      const row=sceneCatalog.find(r=>r.name==="Broken RAM Ball");
      const lfo=row.payload.modules.lfo.params,cv=row.payload.modules.petla.params;
      scene.apply(row.payload);
      const data=scene.serialize();
      const again=(scene.apply(data),scene.serialize());
      return {lfo,cv,data,again,displace:data.modules.rackB.effects.find(e=>e.type==="displace").modulation,
        injection:data.modules.rackA.effects.find(e=>e.type==="injection").modulation};
    });
    const {data}=migrated;
    assert.equal(data.version,4);
    assert.ok(!("lfo" in data.modules));
    assert.deepEqual(data.modulators.slots.slice(0,2).map(s=>[s.type,s.rate,s.phase,s.level,s.shape]),
      [1,2].map(n=>["lfo",migrated.lfo["rate"+n],migrated.lfo["phase"+n],migrated.lfo["gain"+n]/100,migrated.lfo["shape"+n]]));
    assert.deepEqual([data.modulators.slots[2].type,data.modulators.slots[2].rate,data.modulators.slots[2].level],["lfo",migrated.cv.rate,1]);
    assert.deepEqual([data.modulators.slots[3].type,data.modulators.slots[3].level],["sh",0]);
    assert.equal(data.modulators.macros.length,8);
    assert.deepEqual(data.modules.petla.modulation,{
      hueStep:[{source:"m3",depth:migrated.cv.hueDepth/60}],resonance:[{source:"m3",depth:migrated.cv.resonanceDepth/1.8}]});
    for(const key of ["cvSource","rate","hueDepth","resonanceDepth"]) assert.ok(!(key in data.modules.petla.params),key);
    assert.deepEqual(migrated.displace.source,[{source:"m1",depth:-.38}]);
    assert.deepEqual(migrated.injection.luma,[{source:"bass",depth:.29}]);
    assert.deepEqual(migrated.again,data,"v4 round trip");
    console.log("Migracja v3 → v4: LFO → m1/m2, CV oscylator → m3 i wpisy na Barwie i Rezonansie, efekty → listy: OK");

    // An audio CV becomes entries without touching the slots; a v3 Glitcher preset keeps m3/m4.
    const partial=await page.evaluate(()=>{
      const bass=structuredClone(sceneCatalog.find(r=>r.name==="Broken Matrix").payload);
      Object.assign(bass.modules.petla.params,{cvSource:"bass",hueDepth:-6,resonanceDepth:0});
      scene.apply(bass);
      const loop=scene.serialize().modules.petla.modulation;
      scene.setSlot(2,{type:"random",level:.4,seed:7});
      scene.apply({format:"poswiata-scene",version:3,scope:"partial",panel:"glitcher",modules:{
        rackA:{type:"glitcherRack",version:1,enabled:true,effects:[]},
        lfo:{type:"lfo",version:1,params:{rate1:3,phase1:90,gain1:50,shape1:"square",rate2:1,phase2:0,gain2:100,shape2:"ramp"}}}});
      return {loop,slots:structuredClone(scene.modulators.slots)};
    });
    assert.deepEqual(partial.loop,{hueStep:[{source:"bass",depth:-.1}]});
    assert.deepEqual([partial.slots[0].rate,partial.slots[0].phase,partial.slots[0].level,partial.slots[0].shape],[3,90,.5,"square"]);
    assert.deepEqual([partial.slots[2].type,partial.slots[2].level,partial.slots[2].seed],["random",.4,7]);
    console.log("CV z basu, częściowy preset v3 z LFO zachowuje m3/m4: OK");

    // Two sources, refusal of a third and of a duplicate, flags, effective value, range and undo.
    const assigned=await page.evaluate(async()=>{
      const errorOf=async f=>{try{await f();return null;}catch(e){return e.message;}};
      scene.apply({...scene.serialize(),modulators:undefined});
      scene.set("mikser","crossfade",45);
      scene.setMacro(0,{value:.5,name:"Pchnięcie"});
      scene.setMacro(1,{value:1});
      modulation.advance(1,{});
      const before=scene.serialize();
      await modulation.assign("mikser","crossfade","macro1",.2);
      const one=modulation.effective("mikser","crossfade");
      await modulation.assign("mikser","crossfade","macro2",-.1);
      const result={one,two:modulation.effective("mikser","crossfade"),range:modulation.range("mikser","crossfade"),
        can:modulation.canModulate("mikser","crossfade"),
        third:await errorOf(()=>modulation.assign("mikser","crossfade","m1")),
        duplicate:await errorOf(()=>modulation.assign("mikser","size","m1").then(()=>modulation.assign("mikser","size","m1"))),
        choice:await errorOf(()=>modulation.assign("mikser","blend","m1")),
        tempo:modulation.canModulate("petla","speed"),
        uniforms:modulateModule([.45,.38,.035,0,0,0,8,.4],scene.modules.mikser,"mikser",{macro1:.5,macro2:1},
          f=>mixerSlots[f.key],f=>f.key==="crossfade"?.01:1),
        saved:scene.serialize().modules.mikser.modulation,
        sources:modulation.sources().map(s=>s.kind+":"+s.label)};
      // One drag is one undo step.
      modulation.setDepth("mikser","crossfade","macro1",.3);
      modulation.setDepth("mikser","crossfade","macro1",.4,{continues:true});
      scene.undo();
      result.afterUndo=scene.serialize().modules.mikser.modulation.crossfade;
      modulation.remove("mikser","crossfade","macro2");
      result.removed=scene.serialize().modules.mikser.modulation.crossfade;
      scene.apply(before);
      return result;
    });
    near(assigned.one,55,"jedno źródło");
    near(assigned.two,45,"dwa źródła");
    near(assigned.range[0],35,"zakres od");
    near(assigned.range[1],65,"zakres do");
    assert.equal(assigned.can,false);
    assert.match(assigned.third,/dwa źródła/);
    assert.match(assigned.duplicate,/już moduluje/);
    assert.match(assigned.choice,/bez modulacji/);
    assert.equal(assigned.tempo,false);
    assert.ok(Math.abs(assigned.uniforms[0]-.45)<1e-12 && assigned.uniforms[1]===.38,JSON.stringify(assigned.uniforms));
    assert.deepEqual(assigned.saved,{crossfade:[{source:"macro1",depth:.2},{source:"macro2",depth:-.1}],size:[{source:"m1",depth:.25}]});
    assert.equal(assigned.sources.length,16);
    assert.ok(assigned.sources.includes("macro:Pchnięcie") && assigned.sources.includes("slot:M4") && assigned.sources.includes("audio:Bas"));
    assert.deepEqual(assigned.afterUndo,[{source:"macro1",depth:.2},{source:"macro2",depth:-.1}]);
    assert.deepEqual(assigned.removed,[{source:"macro1",depth:.2}]);
    console.log("Dwa źródła, odrzucenie trzeciego i duplikatu, flagi, wartość efektywna, zakres, jedno Cofnij na gest: OK");

    // Cyclic parameters wrap (proc amp hue), others clamp; a Glitcher effect takes two entries.
    const wrap=await page.evaluate(async()=>{
      scene.set("kanalA","hue",170);
      scene.setMacro(1,{value:1});
      modulation.advance(2,{});
      await modulation.assign("kanalA","hue","macro2",.1);
      await modulation.assign("kanalA","saturation","macro2",1);
      const hue=modulation.effective("kanalA","hue"),saturation=modulation.effective("kanalA","saturation");
      const [type,fields]=Object.entries(PoswiataModules.effectParams).find(([,f])=>f.some(p=>p.cyclic && p.flags.modulowany));
      const fx=effectInstance(type);
      scene.edit("rackA",()=>scene.modules.rackA.effects.push(fx));
      const cyclic=fields.find(p=>p.cyclic && p.flags.modulowany),key=cyclic.key;
      scene.setEffect("rackA",fx.id,key,300);
      await modulation.assign(fx.id,key,"macro2",.25);
      const effect=modulation.effective(fx.id,key);
      await modulation.assign(fx.id,key,"m1",.1);
      const saved=scene.serialize().modules.rackA.effects.find(e=>e.id===fx.id).modulation[key];
      // 300 + 0,25·360 is past the end of the range, so the value wraps inside it.
      return {hue,saturation,effect,min:cyclic.min,max:cyclic.max,
        expected:cyclic.min+((Math.min(cyclic.max,300)+.25*360-cyclic.min)%360),saved,first:fx.values[key].mods[0].source};
    });
    assert.equal(wrap.hue,-154);
    assert.equal(wrap.saturation,2);
    assert.ok(wrap.effect>=wrap.min && wrap.effect<=wrap.max,String(wrap.effect));
    near(wrap.effect,wrap.expected,"zawinięty efekt");
    assert.deepEqual(wrap.saved,[{source:"macro2",depth:.25},{source:"m1",depth:.1}]);
    assert.equal(wrap.first,"macro2");
    console.log("Zawijanie parametrów cyklicznych, przycinanie pozostałych, efekt Glitchera z dwoma źródłami: OK");

    // Modulators: LFO slot equals the former LFO, S&H and Random are deterministic, drawn curve.
    const bank=await page.evaluate(()=>{
      const times=Array.from({length:400},(_,i)=>i/50);
      const run=(slots,signalsAt=()=>({}))=>{
        const b=createModulatorBank(),m={slots,macros:[]};
        return times.map((t,i)=>{const s=signalsAt(i);b.advance(t,s,m);return [s.m1,s.m2,s.m3,s.m4];});
      };
      const base=i=>({...modulatorSlotDefaults(i),level:1});
      const slots=[{...base(0),rate:.73,phase:40,shape:"triangle",level:.6},{...base(1),type:"sh",rate:3,seed:11},
        {...base(2),type:"random",rate:2,seed:5,smooth:.5},{...base(3),type:"sh",rate:2,sample:"bass",smooth:.25}];
      const bass=i=>({bass:(i%17)/16});
      const a=run(slots,bass),b=run(structuredClone(slots),bass);
      const other=run(slots.map((s,i)=>i===1||i===2?{...s,seed:s.seed+1}:s),bass);
      // Former LFO: phase accumulation and value formula of lfo.js before phase 6.
      let phase=0,last;const former=times.map(t=>{const d=Math.min(.25,t-(last??t));last=t;
        phase=(phase+d*.73)%1;return lfoShapes.triangle[1]((phase+40/360)%1)*.6;});
      const sh=a.map(v=>v[1]),steps=new Set(sh).size;
      const drawn=createModulatorBank(),slot={...base(0),type:"drawn",rate:1,points:[[0,0],[.25,1],[.5,0],[.75,-1],[1,0]]};
      const curve=[];
      for(let i=0;i<=40;i++){drawn.advance(i/40,{},{slots:[slot,base(1),base(2),base(3)],macros:[]});curve.push(drawn.values[0]);}
      return {same:JSON.stringify(a)===JSON.stringify(b),differs:JSON.stringify(a.map(v=>v[1]))!==JSON.stringify(other.map(v=>v[1]))
        && JSON.stringify(a.map(v=>v[2]))!==JSON.stringify(other.map(v=>v[2])),
        lfo:a.map(v=>v[0]).every((v,i)=>v===former[i]),steps,sh:sh.slice(0,40),random:a.map(v=>v[2]),
        bassHeld:a.map(v=>v[3]),curve};
    });
    assert.ok(bank.lfo,"LFO slot = former LFO");
    assert.ok(bank.same && bank.differs,"determinism and seed");
    // 3 Hz at 50 fields/s: a new value every 16–17 fields, about 24 steps in 8 s.
    assert.ok(bank.steps>=20 && bank.steps<=26,String(bank.steps));
    assert.ok(bank.sh.slice(1,16).every(v=>v===bank.sh[1]));
    assert.ok(bank.random.every(v=>v>=-1 && v<=1) && new Set(bank.random).size>50,"smooth random");
    assert.ok(bank.bassHeld.every(v=>v>=0 && v<=1),"S&H of the bass stays in 0…1");
    assert.ok(Math.abs(bank.curve[10]-1)<1e-12 && Math.abs(bank.curve[30]+1)<1e-12 && Math.abs(bank.curve[20])<1e-12,JSON.stringify(bank.curve));
    assert.ok(bank.curve.every(v=>v>=-1 && v<=1));
    console.log("LFO jak dawniej, S&H i Random deterministyczne z ziarnem, rysowany przez punkty: OK");

    // Validation: no third entry, no unknown source, no modulation on a choice, 4 slots and 8 macros.
    const refused=await page.evaluate(()=>{
      const reject=change=>{const d=scene.serialize();change(d);try{scene.apply(d,{validateOnly:true});return null;}catch(e){return e.message;}};
      return [
        reject(d=>{d.modules.mikser.modulation={crossfade:[{source:"m1",depth:.1},{source:"m2",depth:.1},{source:"m3",depth:.1}]};}),
        reject(d=>{d.modules.mikser.modulation={crossfade:[{source:"lfo.lfo1",depth:.1}]};}),
        reject(d=>{d.modules.mikser.modulation={blend:[{source:"m1",depth:.1}]};}),
        reject(d=>{d.modules.mikser.modulation={crossfade:[{source:"m1",depth:.1},{source:"m1",depth:.2}]};}),
        reject(d=>{d.modulators.slots.pop();}),
        reject(d=>{d.modulators.macros.push({name:"9",value:0});}),
        reject(d=>{d.modulators.slots[3].sample="m4";}),
        reject(d=>{d.modulators.slots[0].points=[[.5,0]];})
      ];
    });
    assert.ok(refused.every(m=>/Niepoprawna scena/.test(m)),JSON.stringify(refused));
    console.log("Odrzucenie niepoprawnych wpisów, slotów i makr: OK");

    assert.deepEqual(errors,[]);

    // The renderer: one macro drives the crossfader, proc amp A and the loop resonance.
    const traced=await browser.newPage();
    traced.on("pageerror",err=>errors.push(err.message));
    await traced.addInitScript(require("./slad-webgl.cjs"));
    await traced.goto(url);
    const uniforms=await traced.evaluate(()=>{
      const draw=n=>{
        takeTrace();
        renderField({time:n/50,number:n,parity:n%2,dtMs:20});
        const rows=takeTrace().filter(r=>r[0]==="draw").map(r=>r[3]);
        const mode=m=>rows.find(u=>u.mode[0]===m);
        return {mix:mode(20).a[0],saturation:mode(24).a[1],resonance:mode(23).e[0]};
      };
      scene.set("mikser","crossfade",0);
      scene.set("kanalA","saturation",1);
      scene.set("petla","resonance",0);
      const before=draw(1);
      scene.setMacro(4,{value:1});
      for(const [id,key,depth] of [["mikser","crossfade",.5],["kanalA","saturation",.25],["petla","resonance",-.25]])
        scene.setModulation(id,key,[{source:"macro5",depth}]);
      const after=draw(2);
      scene.setMacro(4,{value:.5});
      return {before,after,half:draw(3)};
    });
    assert.deepEqual(uniforms.before,{mix:0,saturation:1,resonance:0});
    near(uniforms.after.mix,.5,"crossfader",1e-6);
    near(uniforms.after.saturation,1.5,"nasycenie A",1e-6);
    near(uniforms.after.resonance,-.45,"rezonans pętli",1e-6);
    near(uniforms.half.mix,.25,"crossfader przy połowie makra",1e-6);
    assert.deepEqual(errors,[]);
    console.log("Render: makro na crossfaderze, proc amp A i rezonansie Pętli zmienia uniformy pola: OK");
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
