"use strict";

function createLibraryView({recall,remove,active,restoreSelection,notice}){
  const ui=id=>document.getElementById("library-"+id);
  const panel=document.getElementById("library"), toggle=ui("toggle");
  const list=ui("rows"), search=ui("query"), type=ui("kind"), sort=ui("sort");
  const {kindOf,tagsOf,trash,toggleStar,purge,merge,backup}=presetLibrary;
  const collator=new Intl.Collator("pl",{sensitivity:"base"});
  const fold=s=>s.toLowerCase().replaceAll("ł","l").normalize("NFD").replace(/\p{M}/gu,"");
  const recentKey="poswiata-recent";
  let recent=[];
  try{
    const saved=JSON.parse(localStorage.getItem(recentKey));
    if(Array.isArray(saved)) recent=saved.filter(id=>typeof id==="string").slice(0,20);
  }catch{ /* optional workstation preference */ }
  const pickers={glitcher:document.getElementById("preset"),mixer:document.getElementById("mixer-preset")};
  const catalogs={scene:sceneCatalog,mixer:mixerCatalog,glitcher:glitchCatalog};
  let view="all", tag="", entries=[], results=[], cursor, shown=0;
  const status=text=>{ui("status").textContent=text;};
  const failure=err=>status(err.message+". Użyj Eksportuj wszystko.");
  const keyOf=(kind,id)=>kind+"/"+id;
  function describe(row,kind,factory,star){
    const tags=tagsOf(row);
    const scope=kind==="scene"?"Pełna scena":kind==="glitcher"?
      (factory?"Racki A/B/Program":"Racki + LFO"):
      row.scope==="loop"?"Tylko pętla":"Mikser";
    return {row,kind,factory,star,scope,tags,key:keyOf(kind,row.id),
      date:Date.parse(row.updated)||0,search:fold([row.name,...tags].join(" "))};
  }
  function refresh(rows){
    const stars=new Set(rows.filter(r=>r?.kind==="favorite" && r.schemaVersion===1).map(r=>r.payload?.target));
    entries=Object.entries(catalogs).flatMap(([kind,rows])=>rows.map(r=>describe(r,kind,true,stars.has(r.id))));
    const used=new Set(entries.map(e=>e.key));
    const users=[];
    for(const row of rows){
      const kind=kindOf(row);
      if(!kind || used.has(keyOf(kind,row.id))) continue;
      used.add(keyOf(kind,row.id));
      users.push(describe(row,kind,false,row.favorite===true));
    }
    entries.push(...users.sort((a,b)=>collator.compare(a.row.name,b.row.name)));
    filter();
  }
  function navigate(){
    const i=results.findIndex(item=>item.key===cursor);
    document.getElementById("scene-prev").disabled=view==="trash" || i<=0;
    document.getElementById("scene-next").disabled=view==="trash" || i>=results.length-1;
  }
  function select(row,used=false,kind="scene"){
    cursor=row && keyOf(kind,row.id);
    if(kind==="scene") toggle.querySelector("span").textContent=row?.name??"Wybierz scenę";
    if(used && row){
      recent=[cursor,...recent.filter(id=>id!==cursor)].slice(0,20);
      try{localStorage.setItem(recentKey,JSON.stringify(recent));}catch{ /* keep in session */ }
    }
    // Keep the order seen by the operator while stepping with the arrows.
    if(!panel.hidden && (view==="recent" || sort.value==="recent")) filter();
    else navigate();
  }
  for(const [kind,picker] of Object.entries(pickers)){
    picker.addEventListener("change",()=>{
      const entry=entries.find(e=>e.kind===kind && e.row.id===picker.value);
      if(entry) select(entry.row,true,kind);
    });
  }
  function activate(entry){
    if(!entry || entry.row.deleted) return;
    close();
    if(entry.kind==="scene") return recall(entry.row);
    const picker=pickers[entry.kind];
    picker.value=entry.row.id;
    picker.dispatchEvent(new Event("change"));
    notice("Wczytano „"+entry.row.name+"”.");
  }
  function jump(direction){
    if(view==="trash") return;
    return activate(results[results.findIndex(e=>e.key===cursor)+direction]);
  }
  function filter(){
    const query=fold(search.value.trim());
    results=entries.filter(item=>{
      if(type.value!=="all" && item.kind!==type.value) return false;
      if(!!item.row.deleted!==(view==="trash")) return false;
      if(view==="factory" && !item.factory || view==="mine" && item.factory ||
        view==="stars" && !item.star || view==="recent" && !recent.includes(item.key)) return false;
      return (!tag || item.tags.includes(tag)) && item.search.includes(query);
    });
    const rank=e=>{const i=recent.indexOf(e.key);return i<0?Infinity:i;};
    if(sort.value==="name") results.sort((a,b)=>collator.compare(a.row.name,b.row.name));
    else if(sort.value==="date") results.sort((a,b)=>b.date-a.date);
    else if(sort.value==="recent" || view==="recent") results.sort((a,b)=>rank(a)-rank(b));
    navigate();
    if(panel.hidden) return;
    for(const btn of ui("views").children) btn.setAttribute("aria-pressed",btn.dataset.view===view);
    ui("tag").hidden=!tag;
    ui("tag").textContent=tag+" ×";
    ui("empty").hidden=view!=="trash";
    ui("count").textContent=results.length?"Wyniki · "+results.length:"Brak wyników";
    shown=0;
    list.replaceChildren();
    list.scrollTop=0;
    append();
  }
  function button(text,label,action){
    const el=document.createElement("button");
    el.textContent=text;
    el.setAttribute("aria-label",label);
    el.title=label;
    el.onclick=async()=>{try{await action();}catch(err){failure(err);}};
    return el;
  }
  function renderRow(entry){
    const {row,kind,scope,star,factory}=entry;
    const line=document.createElement("div");
    line.className="library-row";
    line.dataset.id=row.id;
    if(cursor===entry.key) line.classList.add("current");
    const title=document.createElement("div");
    const name=button(row.name,row.name,()=>activate(entry));
    name.disabled=!!row.deleted;
    name.title=typeof row.payload?.notes==="string"?row.payload.notes:row.name;
    title.append(name);
    const meta=document.createElement("small");
    meta.textContent=scope+" · "+(factory?"Fabryczne":"Moje")+(entry.date?" · "+row.updated.slice(0,10):"");
    title.append(meta);
    const tags=document.createElement("div");
    tags.className="row-tags";
    for(const value of entry.tags) tags.append(button(value,"Tag "+value,()=>{tag=value;filter();}));
    const favorite=button(star?"★":"☆","Ulubione · "+row.name,async()=>{
      const result=await toggleStar(row,factory);
      if(result && active()?.id===row.id && JSON.stringify(active())===JSON.stringify(row)) restoreSelection(result.row);
    });
    favorite.setAttribute("aria-pressed",String(star));
    favorite.disabled=!!row.deleted;
    line.append(favorite,title,tags);
    if(!factory){
      const label=row.deleted?"Przywróć":"Usuń";
      const action=button(label,label+" · "+row.name,async()=>{
        if(row.deleted) await trash(row,true);
        else if(kind==="scene" && active()?.id===row.id){await remove();close();return;}
        else await trash(row);
        status((row.deleted?"Przywrócono":"Usunięto")+" „"+row.name+"”.");
      });
      action.className="row-action";
      line.append(action);
    }
    return line;
  }
  // Start with more than a viewport. Append on demand without replacing
  // focused buttons when the operator scrolls or tabs through long lists.
  function append(){
    const end=Math.min(results.length,shown+32);
    const fragment=document.createDocumentFragment();
    while(shown<end) fragment.append(renderRow(results[shown++]));
    list.append(fragment);
  }
  list.onscroll=()=>{
    if(list.scrollTop+list.clientHeight>=list.scrollHeight-200 && shown<results.length) append();
  };
  search.oninput=type.onchange=sort.onchange=filter;
  ui("tag").onclick=()=>{tag="";filter();};
  let beforeTrash;
  ui("views").onclick=e=>{
    const next=e.target.dataset.view;
    if(!next || next===view) return;
    if(next==="trash"){beforeTrash=type.value;type.value="all";}
    else if(view==="trash") type.value=beforeTrash;
    view=next;
    tag="";
    filter();
  };
  function close(){
    panel.hidden=true;
    toggle.setAttribute("aria-expanded","false");
  }
  function position(){
    const box=toggle.getBoundingClientRect();
    panel.style.left=Math.max(8,Math.min(box.left-30,innerWidth-panel.offsetWidth-12))+"px";
    panel.style.top=box.bottom-panel.offsetParent.getBoundingClientRect().top+6+"px";
    panel.style.maxHeight=Math.max(140,innerHeight-box.bottom-16)+"px";
  }
  toggle.onclick=()=>{
    if(!panel.hidden){close();return;}
    document.getElementById("scene-menu").open=false;
    status("");
    panel.hidden=false;
    toggle.setAttribute("aria-expanded","true");
    filter();
    position();
    search.focus({preventScroll:true});
  };
  toggle.onkeydown=e=>{if(e.key==="Escape") close();};
  ui("close").onclick=()=>{close();toggle.focus();};
  panel.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==="Escape") ui("close").click();
    if(e.key==="Enter" && e.target===search && results.length) activate(results[0]);
  };
  document.addEventListener("pointerdown",e=>{
    if(!panel.contains(e.target) && !toggle.contains(e.target)) close();
  });
  window.addEventListener("resize",()=>{if(!panel.hidden) position();});
  ui("empty").onclick=async()=>{
    if(!confirm("Usunąć na stałe wszystkie wpisy z kosza, także poza filtrem?")) return;
    try{status("Usunięto na stałe: "+await purge(true)+".");}catch(err){failure(err);}
  };
  ui("export").onclick=()=>{
    try{downloadPreset(backup(),"poswiata-biblioteka.json");}catch(err){failure(err);}
  };
  ui("import").onclick=()=>ui("backup").click();
  ui("backup").onchange=async e=>{
    const file=e.target.files[0];
    e.target.value="";
    if(!file) return;
    try{
      const {added,conflicts,skipped}=await merge(JSON.parse(await file.text()));
      status("Wczytano: "+added+" · konflikty w koszu: "+conflicts+" · pominięto: "+skipped);
    }catch(err){failure(err);}
  };
  const clips=document.getElementById("clips-input");
  document.getElementById("clips-load").onclick=()=>clips.click();
  clips.onchange=()=>{
    sceneMedia.add(clips.files);
    clips.value="";
  };
  sceneMedia.watch(()=>{
    const files=sceneMedia.list();
    document.getElementById("clips-list").replaceChildren(...files.map(file=>
      button(file.name+" ×","Usuń z puli · "+file.name,()=>sceneMedia.remove(file))));
  });
  return {refresh,select,jump};
}
