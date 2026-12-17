"use strict";

const presetLibrary = (() => {
  const key = "poswiata-library-v1";
  function read() {
    const rows = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(rows)) throw Error("Nieczytelna biblioteka lokalna");
    return rows;
  }
  function envelope(raw) {
    return raw?.schemaVersion === 1 && typeof raw.id === "string" && raw.id.length > 0 &&
      typeof raw.name === "string" && raw.name.trim() && typeof raw.kind === "string" &&
      typeof raw.created === "string" && typeof raw.updated === "string" && Object.hasOwn(raw,"payload");
  }
  function unpack(raw,kind) {
    if (!raw || typeof raw !== "object") throw Error("Niepoprawny dokument");
    if (!("schemaVersion" in raw)) return raw;
    if (!envelope(raw) || raw.kind !== kind) throw Error("Nieobsługiwany rekord");
    return raw.payload;
  }
  const panels=new Map(), listeners=[], validation=new Map();
  const subscribe=fn=>listeners.push(fn);
  const tagsOf=row=>row?.tags??row?.payload?.tags??[];
  const parseTags=value=>[...new Set(value.split(",").map(tag=>tag.trim()).filter(Boolean))];
  const timestamp=value=>typeof value==="string" && Number.isFinite(Date.parse(value));
  const serial=row=>JSON.stringify(row);
  function validHeader(row){
    return envelope(row) && timestamp(row.updated) && timestamp(row.created) &&
      (!("deleted" in row) || timestamp(row.deleted)) && Array.isArray(tagsOf(row)) &&
      tagsOf(row).every(t=>typeof t==="string");
  }
  function classify(row){
    if(!validHeader(row)) return;
    if(row.kind==="scene"){
      if(row.payload?.scope!=="full" || row.payload.panel!==undefined || row.id.startsWith("factory-scene-")) return;
      scene.apply(row.payload,{validateOnly:true});
      return "scene";
    }
    const kind=row.payload?.panel;
    const panel=panels.get(kind);
    if(!panel || !panel.matches(row) || panel.reserved.has(row.id)) return;
    panel.validate(row.payload);
    return kind;
  }
  // An imported backup can reuse a timestamp, so compare the actual bytes
  // before reusing validation. Never validate the library during a keystroke.
  function kindOf(row){
    if(!row?.id) return;
    const value=serial(row);
    const cached=validation.get(row.id);
    if(cached?.value===value) return cached.kind;
    let kind;
    try{kind=classify(row);}catch{ /* keep unknown and damaged records opaque */ }
    validation.set(row.id,{value,kind});
    return kind;
  }
  function publish(rows){
    const ids=new Set(rows.map(r=>r?.id));
    for(const id of validation.keys()) if(!ids.has(id)) validation.delete(id);
    for(const fn of listeners) fn(rows);
  }
  // All mutations reread inside one lock. Without Web Locks an IndexedDB
  // read/write transaction serializes the synchronous storage action across tabs.
  function locked(action) {
    if(navigator.locks) return navigator.locks.request(key,action);
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open(key+"-mutex",1);
      request.onupgradeneeded=()=>request.result.createObjectStore("mutex");
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{
        const db=request.result;
        const tx=db.transaction("mutex","readwrite");
        tx.objectStore("mutex").get(0).onsuccess=()=>{
          try{resolve(action());}catch(err){reject(err);}
        };
        tx.onabort=()=>reject(tx.error);
        db.close();
      };
    });
  }
  function commit(rows){
    localStorage.setItem(key,serial(rows));
    publish(rows);
  }
  function purge(all=false,now=Date.now()){
    return locked(()=>{
      const rows=read();
      const keep=rows.filter(row=>!row?.deleted || !kindOf(row) ||
        (!all && now-Date.parse(row.deleted)<=30*86400000));
      if(keep.length!==rows.length) commit(keep);
      return rows.length-keep.length;
    });
  }
  function backup(){
    return {format:"poswiata-library",version:1,rows:read()};
  }
  // Backups may have been reserialized with a different property order.
  const comparable=row=>JSON.stringify(row,(_,v)=>v && typeof v==="object" && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v);
  function merge(data){
    if(data?.format!=="poswiata-library" || data.version!==1 || !Array.isArray(data.rows))
      throw Error("Niepoprawna kopia biblioteki");
    return locked(()=>{
      const rows=read(), index=new Map(), known=new Set(rows.map(serial));
      let added=0, conflicts=0, skipped=0;
      rows.forEach((row,i)=>{if(row?.id) index.set(row.id,i);});
      for(const row of data.rows){
        if(known.has(serial(row))) continue;
        const i=index.get(row?.id);
        if(i===undefined){
          if(row?.id) index.set(row.id,rows.length);
          rows.push(row);
          known.add(serial(row));
          added++;
          continue;
        }
        const current=rows[i];
        if(comparable(current)===comparable(row)) continue;
        if(!(kindOf(current) && kindOf(row))){
          // Preserve the local opaque record. Do not assign new identities
          // to a schema we cannot interpret.
          skipped++;
          continue;
        }
        const newer=Date.parse(row.updated)>Date.parse(current.updated);
        const loser=newer?current:row;
        const exists=rows.some(copy=>{
          if(copy?.conflictOf!==loser.id) return false;
          const {conflictOf,conflictDeleted,conflictUpdated,deleted,...rest}=copy;
          if(conflictDeleted) rest.deleted=conflictDeleted;
          return comparable({...rest,id:conflictOf,updated:conflictUpdated})===comparable(loser);
        });
        if(!exists){
          const copy={...loser,id:crypto.randomUUID(),conflictOf:loser.id,
            conflictDeleted:loser.deleted??null,conflictUpdated:loser.updated,deleted:new Date().toISOString()};
          rows.push(copy);
          index.set(copy.id,rows.length-1);
          conflicts++;
        }
        if(newer){rows[i]=row;added++;}
        known.add(serial(row));
      }
      if(added || conflicts) commit(rows);
      return {added,conflicts,skipped};
    });
  }
  function toggleStar(row,isFactory){
    if(!isFactory){
      const updated=record(row.kind,row.name,row.payload,{...row,favorite:!row.favorite});
      return write(updated,row).then(result=>{
        panels.get(kindOf(row))?.starred(row,updated);
        return result;
      });
    }
    return locked(()=>{
      const rows=read(),id="star:"+row.id;
      const i=rows.findIndex(r=>r?.id===id);
      if(i<0) rows.push({...record("favorite",row.name,{target:row.id}),id});
      else if(envelope(rows[i]) && rows[i].kind==="favorite" && rows[i].payload?.target===row.id) rows.splice(i,1);
      else throw Error("Zajęty identyfikator");
      commit(rows);
    });
  }
  function record(kind,name,payload,prior){
    const stamp=new Date().toISOString();
    return {...prior,schemaVersion:1,id:prior?.id??crypto.randomUUID(),kind,name,
      created:prior?.created??stamp,updated:stamp,payload};
  }

  // Capture the payload at click time, then compare against the latest
  // revision under the same lock shared by scenes and panels.
  function write(row,prior,{importing=false}={}){
    return locked(()=>{
      const rows=read();
      const index=rows.findIndex(r=>r?.id===row.id);
      const duplicate=importing && (index>=0 || row.id.startsWith("factory-scene-"));
      if(duplicate) row={...row,...record(row.kind,row.name+" (kopia)",row.payload)};
      if(prior && (index<0 || JSON.stringify(rows[index])!==JSON.stringify(prior)))
        throw Error("Rekord zmienił się. Zapisz kopię");
      if(prior) rows[index]=row;
      else {
        if(rows.some(r=>r?.id===row.id)) throw Error("Zajęty identyfikator");
        rows.push(row);
      }
      commit(rows);
      return {rows,row,duplicate};
    });
  }
  function trash(prior,restore=false){
    const updated=new Date().toISOString();
    const row={...prior,updated};
    if(restore) delete row.deleted;
    else row.deleted=updated;
    return write(row,prior);
  }
  function attach(panel) {
    const {kind,picker,group,input,notice,save,rename,copy} = panel;
    const prefix=kind==="mixer"?"mixer":"glitch";
    const tags=document.getElementById(prefix+"-tags");
    const remove=document.getElementById(prefix+"-delete");
    const validate=payload=>scene.validatePanel(payload,kind);
    const apply=payload=>scene.apply(payload,{locks:scene.locks});
    const snapshot=()=>scene.panelSnapshot(kind);
    const matches=row=>(row.kind==="module" && row.payload?.format==="poswiata-scene" && row.payload.panel===kind);
    const catalog=kind==="mixer"?mixerCatalog:glitchCatalog;
    panels.set(kind,{matches,validate,reserved:new Set(catalog.map(r=>r.id)),
      starred(prior,row){if(recalled && serial(recalled)===serial(prior)) recalled=row;}
    });
    let visible = new Map(), imported, recalled;
    const selected=()=>recalled && recalled.id===picker.value ? recalled :
      visible.get(picker.value) ?? (picker.value==="" ? imported : undefined);
    const updateButtons=()=>{remove.disabled=!visible.has(picker.value);};
    function refresh(rows) {
      const choice = picker.value;
      visible = new Map();
      group.replaceChildren();
      for (const row of rows) {
        if (!envelope(row) || row.deleted || !matches(row) || visible.has(row.id)) continue;
        if(kindOf(row)!==kind) continue;
        visible.set(row.id,row);
        group.append(new Option(row.name,row.id));
      }
      group.hidden = !visible.size;
      picker.value = choice;
      updateButtons();
    }
    subscribe(refresh);
    const warn = err => { notice.textContent = "Nie zapisano presetu. "+err.message+". Użyj Eksportuj."; };
    const ready = locked(()=>{
      const rows = read();
      refresh(rows);
    }).catch(warn);
    async function persist(action) {
      const prior = selected();
      const name = input.value.trim() || prior?.name || panel.prefix;
      if (action === "rename" && !prior) {
        notice.textContent = "Wybierz zapis do zmiany nazwy.";
        return;
      }
      const renaming=action==="rename";
      const payload=renaming?prior.payload:snapshot();
      const fresh=action==="copy" || !prior || prior===imported;
      const row=record(renaming?prior.kind:"module",name,payload,fresh?undefined:prior);
      if(tags.value.trim() || prior?.tags) row.tags=parseTags(tags.value);
      await ready;
      try {
        await write(row,fresh?undefined:prior);
        recalled=row;
        picker.value=row.id;
        updateButtons();
        input.value=name;
        imported=undefined;
        notice.textContent="Zapisano „"+name+"” lokalnie.";
      } catch (err) { warn(err); }
    }
    remove.onclick=async()=>{
      const row=selected();
      if(!row || !visible.has(row.id)) return;
      try{
        await trash(row);
        recalled=undefined;
        input.value=tags.value="";
        notice.textContent="Usunięto „"+row.name+"”. Przywróć w koszu biblioteki.";
      }catch(err){warn(err);}
    };
    save.onclick=()=>persist("save");
    rename.onclick=()=>persist("rename");
    copy.onclick=()=>persist("copy");
    for(const field of [input,tags]) field.addEventListener("keydown",event=>event.stopPropagation());
    picker.addEventListener("change",updateButtons);
    return {
      recall() {
        imported=undefined;
        const row=visible.get(picker.value);
        recalled=row;
        tags.value=tagsOf(row).join(", ");
        updateButtons();
        if (!row) { input.value=""; return false; }
        apply(row.payload);
        input.value=row.name;
        return true;
      },
      reset() { imported=recalled=undefined;tags.value="";updateButtons(); },
      import(raw) {
        if(envelope(raw) && !matches(raw)) throw Error("Niepoprawny typ presetu");
        const payload=unpack(raw,"module");
        validate(payload);
        apply(payload);
        picker.value="";
        imported=envelope(raw) ? raw : undefined;
        recalled=undefined;
        tags.value=tagsOf(imported).join(", ");
        updateButtons();
        input.value=imported?.name ?? "";
      },
      export() {
        const row=selected();
        const name=input.value.trim()||row?.name||panel.prefix;
        const exported=row ? {...row,kind:"module",name,payload:snapshot()} : record("module",name,snapshot());
        if(tags.value.trim() || row?.tags) exported.tags=parseTags(tags.value);
        return exported;
      }
    };
  }
  return {attach,envelope,unpack,record,read,write,trash,validHeader,subscribe,kindOf,tagsOf,parseTags,purge,backup,merge,toggleStar};
})();
