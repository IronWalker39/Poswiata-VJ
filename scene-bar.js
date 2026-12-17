"use strict";

function createSceneBar(channels) {
  const ui=id=>document.getElementById("scene-"+id);
  const bar=ui("bar"), picker=ui("picker"), name=ui("name"), menu=ui("menu");
  const header=bar.closest("header");
  const notice=text=>{ui("notice").textContent=text;};
  const sourceIds=PoswiataModules.sourceIds;
  const preference="poswiata-recall-locks";
  const {record,read,write,validHeader}=presetLibrary;
  const factory=new Map(sceneCatalog.map(row=>[row.id,row]));
  let choices=[], active, baseline, previous, pending={}, changed=false, epoch=0;
  const tags=ui("tags");
  const library=createLibraryView({recall,remove,active:()=>active,restoreSelection:row=>{active=row;},notice});
  let preferences={};
  try {preferences=JSON.parse(localStorage.getItem(preference))??{};} catch {notice("Nie odczytano blokad.");}
  for(const key of Object.keys(scene.locks)){
    const input=ui("lock-"+key);
    input.checked=scene.locks[key]=preferences[key]===true;
    input.onchange=()=>{
      scene.locks[key]=input.checked;
      try{localStorage.setItem(preference,JSON.stringify(scene.locks));}
      catch{notice("Blokada działa tylko w bieżącej sesji.");}
    };
  }

  function signature(data){
    // Module order and property order are irrelevant. Layer and effect order matters.
    // An expanded or collapsed effect card does not make the scene "changed".
    return JSON.stringify({modules:data.modules,route:data.route,signal:data.signal},(key,v)=>
      key==="open" && typeof v==="boolean" ? undefined :
      v && typeof v==="object" && !Array.isArray(v)
        ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v);
  }
  function snapshot(){
    const data=scene.serialize();
    for(const [id,wanted] of Object.entries(pending)) data.modules[id]=wanted;
    return data;
  }
  function paint(){
    if(!changed) return;
    changed=false;
    const dirty=!!baseline && (Object.keys(pending).length>0 || signature(scene.serialize())!==baseline);
    ui("dirty").classList.toggle("changed",dirty);
    ui("dirty").textContent=!baseline?"bez zapisu":dirty?"● zmieniona":"";
  }
  function select(row,used=false) {
    active=row;
    picker.value=row?.id??"";
    name.value=row?.name??"";
    tags.value=presetLibrary.tagsOf(row).join(", ");
    library.select(row,used);
    ui("delete").disabled=ui("rename").disabled=!row || factory.has(row.id);
    changed=true;
  }
  function validate(row){
    if(!validHeader(row) || row.kind!=="scene" || row.deleted ||
      row.payload?.scope!=="full" || row.payload.panel!==undefined) throw Error("Niepoprawna scena");
    scene.apply(row.payload,{validateOnly:true});
  }
  function refresh(rows){
    library.refresh(rows);
    const users=new Map();
    for(const row of rows){
      if(row?.kind!=="scene" || row.deleted || factory.has(row.id) || users.has(row.id)) continue;
      if(presetLibrary.kindOf(row)==="scene") users.set(row.id,row);
    }
    const mine=[...users.values()].sort((a,b)=>a.name.localeCompare(b.name,"pl"));
    choices=[...factory.values(),...mine];
    for(const [id,list] of [["factory",sceneCatalog],["user",mine]]){
      ui(id).replaceChildren(...list.map(r=>new Option(r.name,r.id)));
      ui(id).hidden=!list.length;
    }
    picker.value=active?.id??"";
  }
  function showMissing(){
    const area=ui("missing");
    area.replaceChildren();
    for(const [id,wanted] of Object.entries(pending)){
      const line=document.createElement("div"), camera=wanted.params.source==="camera";
      const channel=id.slice(-1), label=camera?wanted.device?.label:wanted.media?.name;
      line.append("Scena „"+(active?.name??"bez zapisu")+"” · kanał "+channel+" · brak "+(camera?"kamery":"pliku")+
        (label?" „"+label+"”":"")+".");
      const button=document.createElement("button");
      const input=document.createElement(camera?"select":"input");
      if(camera){
        input.setAttribute("aria-label","Kamera "+channel);
        input.add(new Option("Kamera domyślna",""));
        sceneMedia.cameras(input).catch(()=>{});
      }else{
        input.type="file";input.accept=wanted.params.source==="image"?"image/*":"video/*";input.hidden=true;
      }
      button.textContent=camera?"Wybierz kamerę":"Wskaż plik";
      const resolve=async request=>{
        const ticket=epoch;
        button.disabled=true;
        try{
          const ready=await sceneMedia.prepare(request);
          if(ticket!==epoch || pending[id]!==wanted){sceneMedia.discard(ready);return;}
          const module={...wanted,...ready.ref};
          scene.apply({format:"poswiata-scene",version:3,scope:"partial",modules:{[id]:module}},
            {prepared:{[id]:ready},remember:false});
          delete pending[id];
          showMissing();
          notice("Podłączono wejście "+channel+".");
        }catch{notice("Nie można uruchomić wejścia "+channel+". Poprzedni obraz pozostaje aktywny.");}
        finally{button.disabled=false;}
      };
      button.onclick=()=>camera?resolve({deviceId:input.value}):input.click();
      input.onchange=()=>{
        if(!camera && input.files[0]){resolve({file:input.files[0],type:wanted.params.source});input.value="";}
      };
      line.append(input,button);
      area.append(line);
    }
  }

  scene.on("*",(ids,options)=>{
    if(options.remember){
      previous={active,baseline,pending:{...pending}};
      ++epoch;
    }
    if(options.key!=="enabled" && options.fromUI && ids.some(id=>sourceIds.includes(id))) ++epoch;
    if((options.fromUI && options.key!=="enabled") || options.key==="source"){
      for(const id of ids) if(pending[id] && (options.key==="source" || scene.modules[id].media || scene.modules[id].device || scene.modules[id].display)){
        delete pending[id];showMissing();
      }
    }
    ui("undo").disabled=!scene.canUndo;
    changed=true;
  });

  async function recall(row,undoing=false){
    const ticket=++epoch;
    const prepared={}, missing={};
    const locks=undoing?{}:{...scene.locks};
    const data=undoing?scene.previous():row.payload;
    if(!data) return;
    try{
      if(!undoing) validate(row);
      if(!locks.zrodla) for(const [i,id] of sourceIds.entries()){
        const wanted=data.modules[id];
        if(!["file","image","camera"].includes(wanted?.params?.source) || channels[i].matches(wanted)) continue;
        const file=sceneMedia.find(wanted.media,wanted.params.source);
        if(file){
          const timer=setTimeout(()=>{if(ticket===epoch) notice(wanted.params.source==="image"?"Wczytywanie obrazu…":"Wczytywanie klipu…");},200);
          try{prepared[id]=await sceneMedia.prepare({file,pooled:true,type:wanted.params.source});}
          catch{missing[id]=wanted;}
          finally{clearTimeout(timer);}
        }else missing[id]=wanted;
      }
      if(ticket!==epoch){
        for(const ready of Object.values(prepared)) sceneMedia.discard(ready);
        return;
      }
      const options={locks,prepared,screenId:(undoing?previous?.active:row)?.id,acceptSource:id=>!missing[id]};
      const warnings=undoing?scene.undo(options):scene.apply(data,options);
      if(undoing){
        const prior=previous?.active;
        const available=choices.some(item=>item.id===prior?.id);
        select(available?prior:undefined);
        baseline=available?previous.baseline:undefined;
        pending={...previous?.pending,...missing};
        previous=undefined;
      }else{
        select(row,true);
        pending=missing;
        baseline=signature(snapshot());
      }
      showMissing();
      notice(warnings.length?"Pominięto nieznane pola: "+warnings.join(", "):undoing?"Cofnięto przywołanie.":"");
      menu.open=false;
    } catch(err){
      picker.value=active?.id??"";
      notice("Nie wczytano sceny. "+err.message);
    }
  }
  picker.onchange=()=>{
    const row=choices.find(r=>r.id===picker.value);
    if(row) return recall(row);
    else picker.value=active?.id??"";
  };
  ui("prev").onclick=()=>library.jump(-1);
  ui("next").onclick=()=>library.jump(1);
  ui("undo").onclick=()=>{
    if(!scene.undoAudioOnly) return recall(null,true);
    scene.undo();
    notice("Cofnięto zmianę pasma.");
  };

  async function remove(row=active){
    if(!row || factory.has(row.id)) return;
    const saved=baseline;
    try{
      const result=await presetLibrary.trash(row);
      if(active?.id===row.id){
        baseline=undefined;
        select(undefined);
        showMissing();
      }
      menu.open=false;
      notice("Usunięto „"+row.name+"”.");
      const button=document.createElement("button");
      button.textContent="Przywróć";
      button.onclick=async()=>{
        try{
          const restored=await presetLibrary.trash(result.row,true);
          baseline=saved;
          select(restored.row);
          showMissing();
          notice("Przywrócono „"+row.name+"”.");
        }catch(err){notice("Nie przywrócono sceny. "+err.message);}
      };
      ui("notice").append(button);
    }catch(err){notice("Nie usunięto sceny. "+err.message);}
  }
  ui("delete").onclick=()=>remove();

  async function persist(action){
    const prior=active, ticket=epoch;
    const rename=action==="rename", copy=action==="copy" || !prior || factory.has(prior.id);
    if(rename && (copy || !name.value.trim())){notice("Podaj nową nazwę sceny użytkownika.");return;}
    let title=name.value.trim()||prior?.name||"Moja scena";
    if(copy && title===prior?.name) title+=" (kopia)";
    const payload=rename?structuredClone(prior.payload):snapshot();
    if(tags.value.trim() || payload.tags) payload.tags=presetLibrary.parseTags(tags.value);
    try{
      const result=await write(record("scene",title,payload,copy?null:prior),copy?null:prior);
      if(ticket!==epoch){select(active);return;}
      select(result.row);
      if(!rename){
        baseline=signature(payload);
        for(const channel of channels) channel.bindScreen(result.row.id);
      }
      showMissing();
      menu.open=false;
      notice("Zapisano „"+title+"”."+Object.entries(pending).map(([id,m])=>
        " Kanał "+id.slice(-1)+" nadal czeka na „"+(m.media?.name||m.device?.label||"źródło")+"”.").join(""));
    }catch(err){notice("Nie zapisano sceny. "+err.message+". Użyj Eksportuj plik.");}
  }
  for(const action of ["save","copy","rename"]) ui(action).onclick=()=>persist(action);
  ui("export").onclick=()=>{
    const payload=snapshot(), title=name.value.trim()||active?.name||"Moja scena";
    if(tags.value.trim() || payload.tags) payload.tags=presetLibrary.parseTags(tags.value);
    downloadPreset(record("scene",title,payload,active),"poswiata-scena.json");
    menu.open=false;
  };
  ui("load").onclick=()=>ui("import").click();
  ui("import").onchange=async e=>{
    const file=e.target.files[0];
    e.target.value="";
    if(!file) return;
    try{
      const row=JSON.parse(await file.text());
      validate(row);
      const result=await write(row,null,{importing:true});
      await recall(result.row);
      if(result.duplicate) notice("Identyfikator już istnieje. Zapisano kopię.");
    }catch(err){notice("Nie zaimportowano sceny. "+err.message);}
  };
  tags.onkeydown=name.onkeydown=e=>{if(e.key!=="Escape") e.stopPropagation();};
  menu.onkeydown=e=>{if(e.key==="Escape"){menu.open=false;menu.querySelector("summary").focus();}};
  document.addEventListener("pointerdown",e=>{if(!menu.contains(e.target)) menu.open=false;});
  function position(){
    document.documentElement.style.setProperty("--header-height",header.offsetHeight+"px");
    const right=Math.max(12,Math.min(innerWidth-302,innerWidth-menu.getBoundingClientRect().right));
    menu.style.setProperty("--menu-right",right+"px");
  }
  new ResizeObserver(position).observe(header);
  menu.ontoggle=position;
  bar.hidden=false;
  presetLibrary.subscribe(refresh);
  presetLibrary.purge().catch(err=>notice("Nie zaktualizowano kosza. "+err.message));
  try{refresh(read());}catch(err){refresh([]);notice(err.message);}
  select(undefined);
  return {paint};
}
