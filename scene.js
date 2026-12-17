"use strict";

// A rack parameter cell: base value and up to two modulation entries (scene v4).
const legacyModulationSource={lfo1:"m1",lfo2:"m2"};
const modulatedCell=(base,mods=[])=>({base,mods});
// Plain cells { base, source, depth } (bench probes, older code) become one entry.
function cellOf(param) {
  if(param?.mods) return modulatedCell(param.base,param.mods.map(e=>({...e})));
  const legacy=param && param.source && param.source!=="off";
  return modulatedCell(param.base,legacy?[{source:legacyModulationSource[param.source]??param.source,depth:param.depth}]:[]);
}

// Live rack parameters are addressed by key. The ordered view shares the same
// cells and remains stable for the renderer and gesture undo.
function identifyEffect(effect,id=crypto.randomUUID()) {
  const {effectParams}=PoswiataModules;
  effect.params=effect.params.map(cellOf);
  const values=Object.fromEntries(effectKeys[effect.type].map((key,i)=>[key,effect.params[i]]));
  for(const field of effectParams[effect.type]) {
    // A new parameter may have no shader slot.
    values[field.key]??=modulatedCell(field.default);
  }
  Object.defineProperties(effect,{id:{value:id},values:{value:values}});
  return effect;
}
function serializeEffect(effect) {
  const {id,type,enabled,values}=effect;
  const params={},modulation={};
  for(const [key,p] of Object.entries(values)){
    params[key]=p.base;
    if(p.mods.length) modulation[key]=p.mods.map(e=>({...e}));
  }
  // An expanded card is remembered with the scene (interface only); no field = collapsed.
  return {id,type,enabled,params,modulation,...effect.open?{open:true}:{}};
}
function decodeEffect(raw,warnings) {
  const {requireScene,isRecord,effectParams,checkedValue}=PoswiataModules;
  requireScene(isRecord(raw) && typeof raw.id==="string" && raw.id.length &&
    Object.hasOwn(effectParams,raw.type) && typeof raw.enabled==="boolean" &&
    isRecord(raw.params) && isRecord(raw.modulation??{}),"efekt");
  const effect=effectInstance(raw.type,undefined,raw.id);
  effect.enabled=raw.enabled;
  requireScene(raw.open===undefined || typeof raw.open==="boolean","efekt.open");
  effect.open=raw.open===true;
  for(const key of Object.keys(raw.params)) if(!Object.hasOwn(effect.values,key)) warnings.push(raw.type+"."+key);
  for(const p of effectParams[raw.type]){
    const cell=effect.values[p.key];
    if(Object.hasOwn(raw.params,p.key)) cell.base=checkedValue(p,raw.params[p.key]);
    const mod=raw.modulation?.[p.key];
    if(mod!==undefined) cell.mods.splice(0,cell.mods.length,...validateModulationEntries(p,mod,raw.type+"."+p.key));
  }
  return effect;
}

// Scene v3 → v4 (faza6-wytyczne B.1). LFO 1/2 become slots m1/m2, Glitcher
// modulation becomes the first entry of a list, and the loop CV becomes
// entries on hue and resonance; its oscillator takes the free slot m3.
const legacySignalNames={"lfo.lfo1":"m1","lfo.lfo2":"m2","audio.bass":"bass","audio.mid":"mid",
  "audio.treble":"treble","audio.level":"level"};
const legacyLoopCv=[["rate",.02,4,.01,.16],["hueDepth",-16,16,.1,4],["resonanceDepth",-.65,.65,.01,.24]];
function migrateScene(data,slots,full=data?.scope==="full") {
  const {requireScene,isRecord,checkedValue,moduleTypes}=PoswiataModules;
  requireScene(isRecord(data?.modules),"v3");
  const out=structuredClone(data);
  out.version=4;
  const modules=out.modules;
  let next;
  const slot=index=>(next??=structuredClone(slots))[index];
  for(const m of Object.values(modules)){
    if(!isRecord(m) || !Array.isArray(m.effects)) continue;
    for(const effect of m.effects){
      if(!isRecord(effect) || !isRecord(effect.modulation)) continue;
      for(const [key,mod] of Object.entries(effect.modulation)){
        effect.modulation[key]=isRecord(mod)?[{source:legacySignalNames[mod.source]??mod.source,depth:mod.depth}]:mod;
      }
    }
  }
  // Shape motion named the first two slots LFO 1 and LFO 2.
  for(const id of ["zrodloA","zrodloB"]){
    for(const layer of Array.isArray(modules[id]?.layers)?modules[id].layers:[]){
      if(isRecord(layer) && Object.hasOwn(legacyModulationSource,layer.motion)) layer.motion=legacyModulationSource[layer.motion];
    }
  }
  if(Object.hasOwn(modules,"lfo")){
    const lfo=modules.lfo;
    delete modules.lfo;
    requireScene(isRecord(lfo) && lfo.type==="lfo" && (lfo.params===undefined || isRecord(lfo.params)),"lfo");
    const p=lfo.params??{};
    for(const n of [1,2]){
      const gain=p["gain"+n]??100;
      requireScene(Number.isFinite(gain),"lfo.gain"+n);
      Object.assign(slot(n-1),{type:"lfo",rate:p["rate"+n]??[.2,.73][n-1],phase:p["phase"+n]??0,
        level:Math.max(0,Math.min(100,gain))/100,shape:p["shape"+n]??"sine"});
    }
  }
  const loop=modules.petla?.params;
  if(isRecord(loop) && ["cvSource",...legacyLoopCv.map(f=>f[0])].some(k=>Object.hasOwn(loop,k))){
    const source=loop.cvSource??"off";
    requireScene(["off","osc","bass","level"].includes(source),"cvSource");
    // The same validation and snapping as the v3 fields had on recall.
    const [rate,hue,resonance]=legacyLoopCv.map(([key,min,max,step,initial])=>checkedValue(
      {key,min,max,step,default:initial,type:"ciagly",slot:null,snap:true,flags:{modulowany:false}},loop[key]??initial));
    for(const key of ["cvSource",...legacyLoopCv.map(f=>f[0])]) delete loop[key];
    const modulation={};
    if(source!=="off" && (hue || resonance)){
      const fields=moduleTypes.get("petla").params, size=key=>{
        const f=fields.find(p=>p.key===key);
        return f.max-f.min;
      };
      if(source==="osc") Object.assign(slot(2),{type:"lfo",shape:"sine",rate,phase:0,level:1});
      const id=source==="osc"?"m3":source;
      if(hue) modulation.hueStep=[{source:id,depth:hue/size("hueStep")}];
      if(resonance) modulation.resonance=[{source:id,depth:resonance/size("resonance")}];
    }
    // The CV was the loop's only modulation, so a v3 loop replaces the entries.
    modules.petla.modulation=modulation;
  }
  // A full scene is complete v4; a partial one carries slots only when it changed them.
  if(full) out.modulators={slots:next??modulatorDefaults().slots,macros:modulatorDefaults().macros};
  else if(next) out.modulators={slots:next};
  return out;
}

function createScene() {
  const {moduleTypes,moduleInstances,rackIds,sourceIds,profileKeys,maskDefaults,
    effectParams,requireScene,checkedValue,isRecord}=PoswiataModules;
  const definition=id=>moduleTypes.get(moduleInstances[id]);
  const modules=Object.fromEntries(Object.keys(moduleInstances).map(id=>[id,definition(id).createState(id)]));
  const params=id=>modules[id].params;
  const subscribers=new Map();
  const {switches,layouts,layout}=PoswiataGraph;
  let metadata={}, extras={}, undo, audioUndo;
  // Slot and macro objects keep their identity, so views may hold them.
  const modulators=modulatorDefaults();
  function setLayout(name){
    requireScene(Object.hasOwn(layouts,name),"route");
    batch(mark=>{
      for(const id of switches){
        const enabled=!layouts[name].includes(id);
        if(modules[id].enabled!==enabled){
          modules[id].enabled=enabled;
          mark(id);
        }
      }
      mark("route");
    });
  }
  setLayout("mixer");
  function on(id,callback) {
    if(!subscribers.has(id)) subscribers.set(id,[]);
    subscribers.get(id).push(callback);
  }
  // Module views update once each. Scene observers see one completed gesture,
  // even when a variation replaces all three racks.
  function publish(ids,options) {
    if(!ids.length) return;
    for(const id of ids) for(const fn of subscribers.get(id)??[]) fn(modules[id],options);
    for(const fn of subscribers.get("*")??[]) fn(ids,options);
  }
  function batch(action) {
    const changed=new Set();
    action(id=>changed.add(id));
    publish([...changed],{fromUI:true});
  }
  function edit(id,action) {
    batch(mark=>{action(modules[id]);mark(id);});
  }
  function set(id,key,value,{fromUI=false}={}) {
    if(id==="route") return setLayout(value);
    if(key==="enabled"){
      requireScene((switches.includes(id) || sourceIds.includes(id)) && typeof value==="boolean",id);
      modules[id].enabled=value;
      publish([id,"route"],{key,fromUI});
      return;
    } else {
      const field=definition(id)?.params.find(p=>p.key===key);
      requireScene(field,id+"."+key);
      requireScene(id!=="zrodloA" || key!=="source" || value!=="copy-a",key);
      if(id==="audio"){
        const {min,max}=PoswiataModules.audioBounds(field,params(id));
        value=Math.max(min,Math.min(max,checkedValue(field,value)));
        if(params(id)[key]===value) return;
        audioUndo=fromUI?{key,value:params(id)[key]}:undefined;
      }
      params(id)[key]=checkedValue(field,value);
      if(key==="source"){
        delete modules[id].media;
        delete modules[id].device;
        delete modules[id].display;
      }
      if(id==="profil" && key==="profile"){
        const values=signalProfiles[value]??signalProfiles.pal;
        profileKeys.forEach((name,i)=>{params(id)[name]=values[i];});
      }
    }
    publish([id],{key,fromUI});
  }
  function setEffect(id,instance,key,value,{fromUI=false}={}) {
    const effects=modules[id]?.effects;
    const fx=effects?.find(e=>e.id===instance);
    const field=fx && effectParams[fx.type].find(p=>p.key===key);
    requireScene(field,id+"."+key);
    // The existing number editor permits fractional values even on integer
    // sliders. The shader performs the same rounding.
    fx.values[key].base=fromUI ? bounded(value,field.min,field.max,fx.values[key].base) : checkedValue(field,value);
    publish([id],{key,fromUI});
  }
  function serialize() {
    // Source locks can remove and reinsert extras. Serialize known modules in graph order.
    const states={...modules,...extras};
    for(const [id,m] of Object.entries(modules)){
      const retained=extras[id];
      const data={...retained,...m,params:{...retained?.params,...m.params}};
      // Only validated references travel with a source. Never retain a
      // previous file after switching the input away from it.
      if(m.layers){
        if(!m.media) delete data.media;
        if(!m.device) delete data.device;
        if(!m.display) delete data.display;
      }
      if(m.effects) data.effects=m.effects.map(e=>{
        const prior=retained?.effects?.find(v=>v.id===e.id && v.type===e.type);
        const live=serializeEffect(e);
        const unknown=Object.entries(prior?.modulation??{}).filter(([k])=>!Object.hasOwn(e.values,k));
        const merged={...prior,...live,params:{...prior?.params,...live.params},
          modulation:{...Object.fromEntries(unknown),...live.modulation}};
        // A card collapsed after loading drops the stored expanded state.
        if(!e.open) delete merged.open;
        return merged;
      });
      states[id]=data;
    }
    return structuredClone({...metadata,format:"poswiata-scene",version:4,scope:"full",
      signal:{profile:params("profil").profile},route:layout(modules),modulators,modules:states});
  }
  function replaceContents(target,source){
    for(const key of Object.keys(target)) delete target[key];
    Object.assign(target,source);
  }
  function setSlot(index,changes,{fromUI=false}={}) {
    requireScene(Number.isInteger(index) && index>=0 && index<4,"slot");
    replaceContents(modulators.slots[index],validateModulatorSlot({...modulators.slots[index],...changes},index));
    publish(["modulators"],{key:modulatorSlotIds[index],fromUI});
  }
  function setMacro(index,changes,{fromUI=false}={}) {
    requireScene(Number.isInteger(index) && index>=0 && index<8,"makro");
    replaceContents(modulators.macros[index],validateMacro({...modulators.macros[index],...changes},index));
    publish(["modulators"],{key:macroIds[index],fromUI});
  }
  // One modulation gesture is one undo step; later steps of a drag pass `continues`.
  function setModulation(targetId,key,entries,{continues=false}={}) {
    let field,write,id=targetId;
    for(const rack of rackIds){
      const effect=modules[rack].effects.find(e=>e.id===targetId);
      if(!effect) continue;
      id=rack;
      field=effectParams[effect.type].find(p=>p.key===key);
      write=valid=>{effect.values[key].mods.splice(0,Infinity,...valid);};
    }
    if(!write && modules[targetId]?.modulation){
      const map=modules[targetId].modulation;
      field=definition(targetId).params.find(p=>p.key===key);
      write=valid=>{if(valid.length) map[key]=valid; else delete map[key];};
    }
    requireScene(write,"modulacja "+targetId+"."+key);
    const valid=validateModulationEntries(field,entries,targetId+"."+key);
    if(!continues){
      undo=serialize();
      audioUndo=undefined;
    }
    write(valid);
    publish([id],{key,modulation:true});
  }

  const locks={fader:false,maska:false,tempo:false,zrodla:false};
  const panelIds={glitcher:[...rackIds],mixer:["kanalA","kanalB","petla","mikser"]};
  const mixKeys=["crossfade","mask",...Object.keys(maskDefaults)];

  function panelSnapshot(panel) {
    const data=serialize();
    const selected={};
    for(const id of panelIds[panel]){
      const m=data.modules[id];
      if(id==="mikser"){
        m.params=Object.fromEntries(mixKeys.map(k=>[k,m.params[k]]));
        m.modulation=Object.fromEntries(Object.entries(m.modulation).filter(([k])=>mixKeys.includes(k)));
      }
      m.enabled=true;
      selected[id]=m;
    }
    // The Glitcher panel carries the modulator slots, as it carried LFO 1/2.
    const extra=panel==="glitcher"?{modulators:{slots:data.modulators.slots}}:{};
    return {format:data.format,version:4,scope:"partial",panel,...extra,modules:selected};
  }

  function panelInput(data,kind) {
    const ids=panelIds[kind];
    requireScene(Object.hasOwn(panelIds,kind) && data?.panel===kind && data.scope==="partial" &&
      isRecord(data.modules) && !("route" in data) && !("signal" in data) &&
      Object.keys(data.modules).length>0 && Object.keys(data.modules).every(id=>ids.includes(id)),"zakres panelu");
    const selected={};
    for(const [id,m] of Object.entries(data.modules)){
      requireScene(isRecord(m) && (m.params===undefined || isRecord(m.params)),id);
      requireScene((m.enabled===undefined || typeof m.enabled==="boolean") && m.type===modules[id].type,id);
      const values=m.params??{};
      if(id==="mikser") requireScene([...Object.keys(values),...Object.keys(m.modulation??{})]
        .every(k=>mixKeys.includes(k)),"pola miksera");
      selected[id]={...m,enabled:modules[id].enabled,params:{...params(id),...values}};
    }
    return {...data,modules:selected};
  }

  // Reserve exact matches before assigning tempo to replacement effects.
  function keepTempo(before,after){
    const available=new Set(before.filter(e=>e.type==="feedback"));
    const pairs=new Map();
    for(const fx of after) if(fx.type==="feedback"){
      const match=before.find(e=>e.id===fx.id && available.has(e));
      if(match) available.delete(match);
      pairs.set(fx,match);
    }
    for(const [fx,match] of pairs){
      const old=match??available.values().next().value;
      if(!old) continue;
      available.delete(old);
      for(const k of ["speed","divider"]){
        fx.values[k].base=old.values[k].base;
        fx.values[k].mods.splice(0,Infinity,...old.values[k].mods.map(e=>({...e})));
      }
    }
  }

  function apply(data,options={}) {
    const {scope=data?.scope,locks={},remember=true,validateOnly=false}=options;
    requireScene(data?.format==="poswiata-scene" && [3,4].includes(data.version),"v4");
    const full=scope==="full", warnings=[];
    // A v3 scene is read after migration; a partial one keeps the other slots.
    if(data.version===3) data=migrateScene(data,full?modulatorDefaults().slots:modulators.slots,full);
    if(data?.panel!==undefined) data=panelInput(data,data.panel);
    requireScene(["full","partial"].includes(scope) && isRecord(data.modules),"v4");
    const nextModulators=full || data.modulators!==undefined ?
      validateModulators(data.modulators,full?modulatorDefaults():modulators):undefined;
    const nextRoute=data.route===undefined?(full?"mixer":undefined):data.route;
    requireScene(nextRoute===undefined || nextRoute==="custom" || Object.hasOwn(layouts,nextRoute),"trasa");
    if(data.signal!==undefined) requireScene(isRecord(data.signal) &&
      ["digital","pal","ntsc","vhs"].includes(data.signal.profile),"profil");
    const staged=new Map(), ids=new Set();
    for(const id of Object.keys(data.modules)) if(!Object.hasOwn(modules,id)) warnings.push(id);
    for(const [id,current] of Object.entries(modules)){
      const def=definition(id);
      const included=Object.hasOwn(data.modules,id);
      if(!full && !included && !(id==="profil" && data.signal)) continue;
      const raw=included?data.modules[id]:def.createState(id);
      requireScene(isRecord(raw),id);
      if(id==="audio" && !full) requireScene(raw.params===undefined || isRecord(raw.params),id);
      const next=def.validateState(id==="audio" && !full ?
        {...raw,params:{...params(id),...raw.params}}:raw,id);
      for(const key of Object.keys(raw.params??{})) if(!def.params.some(p=>p.key===key)) warnings.push(id+"."+key);
      // A partial module without a modulation list keeps the current one.
      if(!full && next.modulation && raw.modulation===undefined) next.modulation=structuredClone(current.modulation);
      if(id==="profil" && data.signal){
        requireScene(raw.params?.profile===undefined || !included || data.signal.profile===next.params.profile,"sprzeczny profil");
        next.params.profile=data.signal.profile;
      }
      if(next.effects){
        requireScene(Array.isArray(raw.effects??[]),id);
        next.effects=(raw.effects??[]).map(e=>decodeEffect(e,warnings));
        if(locks.tempo) keepTempo(current.effects,next.effects);
      }
      if(id==="mikser"){
        const keep=keys=>{
          for(const k of keys){
            if(current.modulation[k]) next.modulation[k]=structuredClone(current.modulation[k]);
            else delete next.modulation[k];
          }
        };
        if(locks.fader){
          next.params.crossfade=current.params.crossfade;
          keep(["crossfade"]);
        }
        if(locks.maska){
          for(const k of ["mask",...Object.keys(maskDefaults)]) next.params[k]=current.params[k];
          keep(["mask",...Object.keys(maskDefaults)]);
        }
      }
      if(id==="petla" && locks.tempo) for(const k of ["speed","divider"]) next.params[k]=current.params[k];
      if(!(locks.zrodla && sourceIds.includes(id))) staged.set(id,next);
    }
    // Pre-chain full scenes stored all switches on and a separate route.
    // Custom layouts carry the actual states, including explicit false.
    if(nextRoute && nextRoute!=="custom") for(const id of switches){
      if(!staged.has(id)) staged.set(id,{...modules[id]});
      staged.get(id).enabled=!layouts[nextRoute].includes(id);
    }
    for(const id of rackIds) for(const e of (staged.get(id)??modules[id]).effects) {
      requireScene(!ids.has(e.id),"powtórzone ID efektu");
      ids.add(e.id);
    }
    // Publication is synchronous. No setter, GPU clear or UI event runs
    // until the last module has passed validation.
    if(validateOnly) return warnings;
    if(options.acceptSource) for(const id of sourceIds){
      if(staged.has(id) && !options.acceptSource(id,staged.get(id))) staged.delete(id);
    }
    if(staged.has("audio") || remember) audioUndo=undefined;
    if(remember) undo=serialize();
    else if(options.undoing) undo=undefined;
    if(!options.gesture){
      const {modules:raw,modulators:_,...rest}=structuredClone(data);
      if(!data.panel) metadata=full?rest:{...metadata,...rest};
      const retained=full?raw:{...extras,...raw};
      for(const id of sourceIds) if(!staged.has(id)){
        if(extras[id]) retained[id]=extras[id];
        else delete retained[id];
      }
      extras=retained;
    }
    const before={};
    for(const [id,next] of staged){
      const current=modules[id];
      current.enabled=next.enabled;
      Object.assign(current.params,next.params);
      if(next.modulation) current.modulation=next.modulation;
      if(next.effects){
        before[id]=current.effects;
        current.effects=next.effects;
      }
      if(next.layers){
        current.layers.splice(0,current.layers.length,...next.layers);
        for(const key of ["media","device","display"]){
          if(next[key]) current[key]=next[key];
          else delete current[key];
        }
      }
    }
    const context={...options,before,remember,warnings};
    // Resolve live identities and rebuild the controls before dispatching
    // the public change event for the route.
    if(nextModulators){
      nextModulators.slots.forEach((slot,i)=>replaceContents(modulators.slots[i],slot));
      nextModulators.macros.forEach((macro,i)=>replaceContents(modulators.macros[i],macro));
    }
    const idsToPublish=[...staged.keys()];
    if(nextModulators) idsToPublish.push("modulators");
    if(nextRoute!==undefined || (!data.panel && [...switches,...sourceIds].some(id=>staged.has(id)))) idsToPublish.push("route");
    publish(idsToPublish,context);
    return warnings;
  }
  function validatePanel(data,kind){
    requireScene(data?.panel===kind,"panel");
    return apply(data,{validateOnly:true});
  }
  return {modules,params,on,set,setEffect,edit,batch,serialize,apply,locks,modulators,
    setSlot,setMacro,setModulation,
    // A v4 scene needs no migration; v3 is read as the app reads it.
    migrate:data=>data?.version===4?structuredClone(data):
      migrateScene(data,data?.scope==="full"?modulatorDefaults().slots:modulators.slots),
    panelSnapshot,validatePanel,get route(){return layout(modules);},
    get canUndo(){return !!(audioUndo || undo);},
    get undoAudioOnly(){return !!audioUndo;},
    previous:()=>structuredClone(undo),
    undo(options={}){
      if(audioUndo){
        const {key,value}=audioUndo;
        audioUndo=undefined;
        set("audio",key,value);
        return [];
      }
      if(undo) return apply(undo,{...options,remember:false,undoing:true});
    }};
}
const scene=createScene();
const modulation=createModulation(scene);
