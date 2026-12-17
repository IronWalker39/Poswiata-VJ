"use strict";

function createModuleChain(){
  const picker=byId("program-route"),bar=picker.closest(".chain");
  const feeds=bar.querySelector(".chain-feeds"),bus=bar.querySelector(".chain-bus");
  const controls=[];
  let selected;

  function clearSelection(){
    if(!selected) return;
    selected.editor.classList.remove("chain-target");
    selected.open.removeAttribute("aria-current");
    selected=undefined;
  }
  workspaceNav.addEventListener("workspacechange",clearSelection);
  byId("signal-panel").addEventListener("toggle",event=>{
    if(!event.target.open && selected?.id==="profil") clearSelection();
  });

  function select(control){
    const {workspace,editor,open}=control;
    clearSelection();
    if(workspace && patch) selectWorkspace(workspace);
    if(!workspace) editor.open=true;
    selected=control;
    open.setAttribute("aria-current","true");
    editor.classList.add("chain-target");
    editor.tabIndex=-1;
    editor.focus({preventScroll:true});
    editor.scrollIntoView({block:"start",inline:"nearest"});
  }

  function power(id,name){
    const button=document.createElement("button");
    button.type="button";
    button.className="chain-power";
    button.setAttribute("aria-label",name+" w torze");
    button.append(byId("power-icon").content.cloneNode(true));
    button.onclick=()=>scene.set(id,"enabled",!scene.modules[id].enabled,{fromUI:true});
    return button;
  }
  function stage(parent,id,name,workspace,editor){
    const node=document.createElement("div");
    node.className="chain-stage";
    node.dataset.module=id;
    const open=document.createElement("button");
    open.type="button";
    open.className="chain-open";
    open.textContent=name;
    open.title="Edytuj · "+name;
    const toggle=power(id,name);
    const control={id,node,workspace,editor,open,buttons:[toggle]};
    if(editor){
      editor.id ||= "editor-"+id;
      open.setAttribute("aria-controls",editor.id);
      const heading=editor.querySelector("h2,h3,legend");
      if(heading){
        const mirror=power(id,name);
        heading.append(mirror);
        control.buttons.push(mirror);
      }
    }
    open.onclick=()=>select(control);
    node.append(open,toggle);
    if(workspace==="glitch"){
      // Phase 7 marker (temporary): a Glitcher holding a new effect.
      const mark=document.createElement("span");
      mark.className="chain-new";
      mark.title="W łańcuchu jest nowy efekt cyfrowy";
      mark.hidden=true;
      open.append(mark);
      control.mark=mark;
    }
    parent.append(node);
    controls.push(control);
  }

  const sources=document.querySelectorAll(".source");
  const lanes=document.querySelectorAll("#lanes .lane");
  const analog=document.querySelectorAll("#analog-sections fieldset");
  for(const [index,lane] of ["A","B"].entries()){
    stage(feeds,"zrodlo"+lane,"Źródło "+lane,"inputs",sources[index]);
    stage(feeds,"rack"+lane,"Glitcher "+lane,"glitch",lanes[index]);
    stage(feeds,"kanal"+lane,"Kanał "+lane,"mixer",analog[index]);
  }
  stage(bus,"mikser","Mikser","mixer",document.querySelector(".mix"));
  stage(bus,"petla","Pętla","mixer",analog[2]);
  stage(bus,"rackProgram","Glitcher Program","glitch",lanes[2]);
  stage(bus,"profil","Obróbka wyjścia",null,byId("signal-panel"));

  picker.onchange=()=>scene.set("route","route",picker.value);
  function paint(){
    byId("route-label").hidden=!patch;
    picker.value=scene.route;
    const profile=scene.params("profil").profile;
    const format=profile==="digital"?"Cyfrowy":profile.toUpperCase();
    byId("chain-clock").textContent=patch?format+" "+(profile==="ntsc"?"59,94":"50")+" pól/s":"2D · 960 × 540";
    for(const {id,node,open,buttons,editor,mark} of controls){
      if(mark) mark.hidden=!scene.modules[id].effects.some(e=>effects[e.type].nowy);
      const disabled=!patch && id!=="mikser";
      const on=!disabled && scene.modules[id].enabled;
      open.disabled=disabled;
      node.dataset.active=String(on);
      const muted=!disabled && !on;
      editor?.classList.toggle("chain-muted",muted);
      if(id==="petla") for(const part of [...analog].slice(3)) part.classList.toggle("chain-muted",muted);
      const hint=PoswiataModules.sourceIds.includes(id)?" Wyciszenie daje czerń bez zatrzymania źródła.":
        id==="mikser"?" Po wyłączeniu przechodzi tylko gałąź A.":"";
      node.title=disabled?"Wymaga WebGL2":hint.trim();
      open.title=disabled?node.title:"Edytuj · "+open.textContent+hint;
      for(const button of buttons){
        button.disabled=disabled;
        button.setAttribute("aria-pressed",String(on));
        button.title=disabled?node.title:(on?"Wyłącz":"Włącz")+" moduł."+hint;
      }
    }
  }
  scene.on("route",paint);
  for(const id of PoswiataModules.rackIds) scene.on(id,paint);
  scene.on("profil",(_,options)=>{if(!options.key || options.key==="profile") paint();});
  paint();

  // Reserve space for the sticky path, including after a viewport resize.
  const measure=()=>document.documentElement.style.setProperty("--chain-height",bar.offsetHeight+"px");
  new ResizeObserver(measure).observe(bar);
  measure();
  return paint;
}
