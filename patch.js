"use strict";

const blendModes = ["fade", "screen", "multiply", "difference", "add", "overlay", "lighten", "darken", "subtract"];
const maskModes = ["none", "circle", "diamond", "bars", "luma", "wipe", "chroma", "shape-a", "shape-b"];
const signalFields = [
  ["Miękkość luma · px", 0, 7, .1], ["Miękkość chromy · px", 0, 24, .1],
  ["Opóźnienie chromy · px", -24, 24, .1], ["Przeciek Y/C", 0, 1, .01],
  ["Szum sygnału", 0, .2, .001], ["Błąd trackingu", 0, .12, .001],
  ["Linie obrazu", 0, .65, .01], ["Poziom czerni", 0, .16, .001],
  ["Nasycenie", 0, 2, .01]
];
const signalProfiles = {
  pal: [1.2, 4, 1.8, .14, .011, .001, .14, .025, .86],
  ntsc: [1.0, 5, 2.8, .23, .017, .001, .18, .032, .9],
  vhs: [2.4, 10.5, 5.2, .33, .033, .013, .25, .038, .74]
};

const maskFields = [
  ["size", "Rozmiar / próg", 0, 1, .001],
  ["softness", "Miękkość", 0, .35, .001],
  ["x", "Środek X", -.9, .9, .001],
  ["y", "Środek Y", -.5, .5, .001],
  ["stripes", "Liczba pasów", 1, 40, 1],
  ["speed", "Ruch pasów", -4, 4, .01]
];

function randomParameterValue([, min, max, , step],rng) {
  const steps = Math.round((max - min) / step);
  const value = min + Math.floor(rng() * (steps + 1)) * step;
  return Number(Math.min(max, value).toFixed(6));
}

function randomPreset(rng) {
  const types = Object.keys(effects);
  // The order of the former source list keeps the variations of each seed.
  const sources = ["m1", "m2", "level", "bass", "mid", "treble"];
  return Array.from({ length: 3 }, () => {
    const available = [...types];
    return Array.from({ length: 1 + Math.floor(rng() * 3) }, () => {
      const [type] = available.splice(Math.floor(rng() * available.length), 1);
      const effect = effectInstance(type);
      effects[type].params.forEach((definition, index) => {
        const param = effect.params[index];
        if (type === "feedback" && index === 13) {
          param.base = writeDivisors[Math.floor(rng() * writeDivisors.length)];
          return;
        }
        param.base = randomParameterValue(definition,rng);
        if (rng() < .18) {
          const source = sources[Math.floor(rng() * sources.length)];
          param.mods.splice(0, Infinity, { source, depth: (Math.floor(rng() * 81) - 40) / 100 });
        }
      });
      return effect;
    });
  });
}

function bounded(value, min, max, fallback) {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function effectInstance(type, values, id) {
  return identifyEffect({
    type, enabled: true, open: true,
    params: effects[type].params.map(([, , , initial], index) => ({
      base: values?.[index] ?? (values && type === "feedback" && index === 12 ? 1 : initial), source: "off", depth: 0
    }))
  }, id);
}

function downloadPreset(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function createPatchControls(engine, analogDesk) {
  const root = document.getElementById("lanes");
  const feedback = document.getElementById("patch-feedback");
  const get = (id) => document.getElementById(id);
  const {rackIds,effectParams,profileKeys,maskDefaults}=PoswiataModules;
  // Ordered view for engine.render and gesture undo.
  const racks = [];
  rackIds.forEach((id,index)=>Object.defineProperty(racks,index,{
    enumerable:true,
    get:()=>scene.modules[id].effects,
    set:effects=>{scene.modules[id].effects=effects;}
  }));
  const profile=scene.params("profil");
  const settings=scene.params("mikser");
  const laneNames = ["Glitcher A", "Glitcher B", "Glitcher Program"];
  const maskInputs = {};
  const undoRandom = get("undo-random");
  let previousRandom;

  function element(tag, label, parent) {
    const node = document.createElement(tag);
    if (label) node.textContent = label;
    parent?.append(node);
    return node;
  }

  function button(label, parent, handler, title) {
    const node = element("button", label, parent);
    node.type = "button";
    node.onclick = handler;
    if (title) node.setAttribute("aria-label", title);
    return node;
  }

  function numeric(type, label, min, max, step, value, parent) {
    const input = element("input", "", parent);
    input.type = type;
    input.min = min;
    input.max = max;
    input.step = step;
    input.value = value;
    input.setAttribute("aria-label", label);
    return input;
  }

  const signalProfile = get("signal-profile");
  const signalControls = get("signal-controls");
  const signalTitle = get("signal-panel").querySelector("summary");
  const signalKnobs = signalFields.map(([name, min, max, step], i) => {
    const row = element("label", name, signalControls);
    const knob = numeric("range", name, min, max, step, signalProfiles.pal[i], row);
    const display = element("output", "", row);
    modulationSlider(knob, "profil", profileKeys[i], "Obróbka wyjścia · " + name);
    knob.oninput=()=>scene.set("profil",profileKeys[i],knob.valueAsNumber);
    return {knob,display};
  });
  function showSignal() {
    signalProfile.value=profile.profile;
    signalTitle.textContent = "Tor wyjściowy · " + signalProfile.selectedOptions[0].textContent;
    signalControls.hidden = profile.profile === "digital";
    document.querySelectorAll(".motion-rate").forEach(output => output.refresh());
    signalKnobs.forEach(({knob,display},i)=>{
      knob.value=profile[profileKeys[i]];
      display.value=knob.value;
    });
  }
  signalProfile.onchange=()=>scene.set("profil","profile",signalProfile.value);
  showSignal();
  scene.on("profil",showSignal);

  const maskControls = get("mask-controls");
  for (const [key, title, min, max, step] of maskFields) {
    const label = element("label", title, maskControls);
    const input = numeric("range", title, min, max, step, settings[key], label);
    maskInputs[key] = label;
    input.oninput = () => scene.set("mikser",key,input.valueAsNumber,{fromUI:true});
    modulationSlider(input, "mikser", key, "Mikser · " + title);
  }
  modulationSlider(get("crossfade"), "mikser", "crossfade", "Mikser · Crossfader");
  const invertLabel = element("label", "Odwróć maskę", maskControls);
  const invert = element("input", "", invertLabel);
  invert.type = "checkbox";
  invert.onchange = () => scene.set("mikser","invert",invert.checked,{fromUI:true});

  function updateMaskControls() {
    const mask = get("mask").value;
    maskControls.hidden = mask === "none";
    maskInputs.size.hidden = mask.startsWith("shape-");
    maskInputs.x.hidden = maskInputs.y.hidden = !["circle", "diamond"].includes(mask);
    maskInputs.stripes.hidden = maskInputs.speed.hidden = mask !== "bars";
  }
  get("mask").addEventListener("change",updateMaskControls);
  scene.on("mikser",(_,{fromUI})=>{
    if(fromUI) return;
    for(const [key] of maskFields) maskInputs[key].querySelector("input").value=settings[key];
    get("mask").value=settings.mask;
    get("crossfade").value=settings.crossfade;
    get("mix-value").value=settings.crossfade+"%";
    invert.checked=settings.invert;
    updateMaskControls();
  });
  updateMaskControls();

  function editParams(effect, body, rackId, laneName) {
    const refreshRates = () => body.querySelectorAll(".motion-rate").forEach(out => out.refresh());
    const rows = element("div", "", body);
    if (effect.type === "feedback") element("small", "Ruch na sekundę: bazowy → efektywny", body);
    rows.className = "effect-rows";
    let pins;
    if (effect.type === "ram") {
      pins = element("details", "", body);
      pins.className = "mod-params";
      element("summary", "Patchbay bitów RAM", pins);
    }

    effectParams[effect.type].forEach(({key,label,min,max,default:initial,step,slot:i}) => {
      const row = element("div", "", rows);
      row.className = "param-row";
      element("span", label, row);
      const param = effect.values[key];
      const edit=value=>scene.setEffect(rackId,effect.id,key,value,{fromUI:true});
      if (effect.type === "feedback" && i === 13) {
        const select = element("select", "", row);
        select.setAttribute("aria-label", label);
        for (const n of writeDivisors) select.add(new Option(n,n));
        select.value = param.base;
        select.onchange = () => { edit(Number(select.value)); refreshRates(); };
        return;
      }
      const slider = numeric("range", label, min, max, step, param.base, row);
      const number = numeric("number", label + " · wartość", min, max, step, param.base, row);
      const motion = effect.type === "feedback" && i >= 2 && i <= 6 ?
        motionControl(slider, i, 2, param.base, row, () => ({speed:effect.values.speed.base, divider:effect.values.divider.base})) : null;
      modulationSlider(slider, effect.id, key, laneName + " · " + effects[effect.type].name + " · " + label,
        motion ? motionFraction(i === 2 ? 1 : 0, min, max) : undefined);
      const toggles = [];
      function updatePins() {
        toggles.forEach((pin, bit) => {
          pin.setAttribute("aria-pressed", String(Boolean(Math.round(param.base) & (1 << bit))));
        });
      }
      function setBase(value) {
        edit(value);
        number.value = value;
        if (motion) motion.set(value);
        else slider.value = value;
        updatePins();
      }
      if (effect.type === "feedback" && i === 12) {
        row.addEventListener("input",refreshRates);
        row.addEventListener("dblclick",refreshRates);
      }
      slider.oninput = () => setBase(motion ? motion.move() : slider.valueAsNumber);
      number.oninput = () => {
        edit(bounded(number.valueAsNumber, min, max, param.base));
        if (motion) motion.set(param.base);
        else slider.value = param.base;
        updatePins();
      };
      number.onchange = () => { number.value=param.base; };
      slider.ondblclick = () => setBase(initial);
      if (pins && i >= 2 && i <= 5) {
        const group = element("div", "", pins);
        group.className = "ram-pins";
        group.setAttribute("role", "group");
        group.setAttribute("aria-label", label);
        element("span", label, group);
        for (let bit = 0; bit < (i === 2 ? 16 : 8); bit++) {
          toggles.push(button(String(bit), group, () => {
            setBase(Math.round(param.base) ^ (1 << bit));
          }, label + " · bit " + bit));
        }
        updatePins();
      }

    });
  }

  function updateLane(index) {
    const lane = laneNodes[index];
    const rack = racks[index];
    for (const card of lane.querySelectorAll(".effect-card")) card.remove();
    rack.forEach((effect, position) => {
      const card = element("details", "");
      card.className = "effect-card";
      card.dataset.disabled = String(!effect.enabled);
      card.dataset.effect = effect.id;
      // Phase 7 marker (temporary): new effects are shown in turquoise.
      if (effects[effect.type].nowy) card.dataset.nowy = "";
      card.open = effect.open;
      card.ontoggle = () => { effect.open = card.open; paintFold(index); };
      lane.insertBefore(card, lane.lastElementChild);
      // Header in one row: ▶/▼ (CSS), name, modulation source dots, power on the right.
      const summary = element("summary", "", card);
      element("span", effects[effect.type].name, summary).className = "effect-name";
      const dots = element("span", "", summary);
      dots.className = "effect-dots";
      dots.setAttribute("aria-hidden", "true");
      paintDots(dots, effect);
      const power = button("", summary, event => {
        // The power switch must not fold or unfold the card.
        event.preventDefault();
        scene.edit(rackIds[index],()=>{effect.enabled = !effect.enabled;});
        paintPower(power, card, effect);
        if (!effect.enabled) engine.clearFeedback(effect);
      }, "Bypass");
      power.className = "effect-power";
      power.append(get("power-icon").content.cloneNode(true));
      paintPower(power, card, effect);
      if (effects[effect.type].help) {
        element("p", effects[effect.type].help, card).className = "effect-help";
      }
      const problem = element("p", effect.problem ?? "", card);
      problem.className = "effect-problem";
      problem.setAttribute("role", "status");
      if (effect.type === "slitscan") {
        // Estimated GPU memory of the frame history at the working raster.
        const note = element("p", "", card);
        note.className = "effect-note";
        note.dataset.history = effect.id;
        historyNote(note, effect);
        card.addEventListener("input", () => historyNote(note, effect));
      }
      const actions = element("div", "", card);
      actions.className = "effect-actions";
      const move = (offset) => {
        scene.edit(rackIds[index],()=>{
          rack.splice(position, 1);
          rack.splice(position + offset, 0, effect);
        });
        updateLane(index);
      };
      button("↑", actions, () => move(-1), "Przenieś efekt wcześniej").disabled = position === 0;
      button("↓", actions, () => move(1), "Przenieś efekt później").disabled = position === rack.length - 1;
      button("Usuń", actions, () => {
        engine.clearFeedback(effect);
        scene.edit(rackIds[index],()=>rack.splice(position,1));
        updateLane(index);
      });
      editParams(effect, card, rackIds[index], laneNames[index]);
    });
    paintFold(index);
  }

  // Power switch in the card header: pressed = bypassed, as the former button.
  function paintPower(power, card, effect) {
    power.setAttribute("aria-pressed", String(!effect.enabled));
    power.dataset.on = String(effect.enabled);
    power.title = effect.enabled ? "Wyłącz efekt (bypass)" : "Włącz efekt";
    card.dataset.disabled = String(!effect.enabled);
  }
  // One dot per modulation source of the effect, in the source colour (phase 6).
  function paintDots(dots, effect) {
    const sources = [...new Set(Object.values(effect.values).flatMap(cell => cell.mods.map(e => e.source)))];
    dots.replaceChildren(...sources.map(source => {
      const dot = element("i", "");
      dot.style.background = modulationSourceColor(source);
      dot.title = modulationSourceLabel(source);
      return dot;
    }));
  }
  modulation.on("change", () => {
    for (const dots of document.querySelectorAll("#lanes .effect-card .effect-dots")) {
      const id = dots.closest(".effect-card").dataset.effect;
      const effect = rackIds.flatMap(r => scene.modules[r].effects).find(e => e.id === id);
      if (effect) paintDots(dots, effect);
    }
  });
  // "Zwiń wszystkie / Rozwiń wszystkie" in each rack header.
  const folds = [];
  function paintFold(index) {
    const fold = folds[index];
    if (!fold) return;
    const rack = racks[index];
    fold.hidden = !rack.length;
    fold.textContent = rack.some(effect => effect.open) ? "Zwiń wszystkie" : "Rozwiń wszystkie";
  }

  // The raster API appears after the controls; subscribe on the first note.
  let watchingRaster = false;
  function historyNote(note, effect) {
    if (!watchingRaster && window.engine?.on) {
      watchingRaster = true;
      window.engine.on("raster", () => {
        for (const other of document.querySelectorAll(".effect-note[data-history]")) {
          const owner = rackIds.flatMap(id => scene.modules[id].effects).find(e => e.id === other.dataset.history);
          if (owner) historyNote(other, owner);
        }
      });
    }
    const raster = window.engine?.raster?.() ?? { width: 960, height: 540 };
    const depth = Math.round(effect.values.depth.base);
    const gb = depth * raster.width * raster.height * 4 / 1e9;
    note.textContent = "Historia: " + depth + " × " + raster.width + " × " + raster.height + " · " +
      gb.toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " GB";
  }
  // The engine reports an effect it had to bypass (GPU memory) on its card.
  addEventListener("poswiata-effect-problem", ({ detail: effect }) => {
    const note = document.querySelector('.effect-card[data-effect="' + effect.id + '"] .effect-problem');
    if (note) note.textContent = effect.problem ?? "";
  });

  const laneNodes = laneNames.map((name, index) => {
    const lane = element("section", "", root);
    lane.className = "lane";
    const heading = element("h3", name, lane);
    const fold = button("", heading, () => {
      const open = !racks[index].some(effect => effect.open);
      for (const effect of racks[index]) effect.open = open;
      for (const card of lane.querySelectorAll(".effect-card")) card.open = open;
      paintFold(index);
    });
    fold.className = "effect-fold";
    folds[index] = fold;
    const add = element("div", "", lane);
    add.className = "add-effect";
    const select = element("select", "", add);
    select.setAttribute("aria-label", "Efekt · " + name);
    for (const [id, definition] of Object.entries(effects)) select.add(new Option((definition.nowy ? "◆ " : "") + definition.name,id));
    button("Dodaj", add, () => {
      scene.edit(rackIds[index],()=>racks[index].push(effectInstance(select.value)));
      updateLane(index);
    });
    return lane;
  });

  rackIds.forEach((id,index)=>scene.on(id,(module,{before,key,fromUI})=>{
    if(fromUI) return;
    if(key) { updateLane(index);return; }
    for(const effect of before[id]){
      const position=module.effects.findIndex(next=>next.id===effect.id && next.type===effect.type);
      if(position<0) {engine.clearFeedback(effect);continue;}
      const next=module.effects[position];
      if(!next.enabled) engine.clearFeedback(effect);
      // Keep the object key used by the 1A renderer for a surviving instance.
      effect.enabled=next.enabled;
      effect.open=next.open;
      for(const key of Object.keys(effect.values)) if(!Object.hasOwn(next.values,key)) delete effect.values[key];
      for(const [name,value] of Object.entries(next.values)){
        Object.assign(effect.values[name]??={},value);
      }
      module.effects[position]=effect;
    }
    updateLane(index);
    clearRandomUndo();
  }));

  function applyPreset(recipe) {
    // A factory recipe creates new instances. Recalling a saved scene keeps its IDs.
    const data=structuredClone(recipe);
    for(const id of rackIds) for(const fx of data.modules[id].effects) fx.id=crypto.randomUUID();
    scene.apply(data,{locks:scene.locks});
  }

  function clearRandomUndo() {
    previousRandom = undefined;
    undoRandom.disabled = true;
  }

  const presetPicker = get("preset");
  const library=presetLibrary.attach({
    kind:"glitcher",prefix:"Mój preset",picker:presetPicker,
    group:get("saved-presets"),input:get("glitch-name"),notice:feedback,save:get("save-local-preset"),
    rename:get("glitch-rename"),copy:get("glitch-copy")
  });
  presetPicker.onchange = () => {
    if (!presetPicker.value) return;
    clearRandomUndo();
    if (!library.recall()) applyPreset(glitchCatalog.find(row=>row.id===presetPicker.value).payload);
  };
  const getSeed=variationSeed(get("glitch-seed"),get("glitch-fixed"));
  const laneKeys=["A","B","Program"];
  function varyGlitch(mutate) {
    let seed;
    try {seed=getSeed();} catch(err) {feedback.textContent=err.message;return;}
    const rng=mixerRandomSource(seed);
    const locks=Object.fromEntries(laneKeys.map(key=>[key,get("lock-"+key).checked]));
    const modLocked=get("lock-mod").checked, tempoLocked=get("lock-fx-tempo").checked;
    // A locked chain keeps every effect, its order and bypass, and draws fresh values only.
    const chainLocked=!mutate && get("lock-chain").checked;
    if (chainLocked) locks["łańcuch"]=true;
    if (mutate || chainLocked) Object.assign(locks,{modulacja:modLocked,tempo:tempoLocked});
    const message=variationMessage(mutate ? "Mutuj" : chainLocked ? "Losuj wartości" : "Losuj",seed,locks);
    const selection=presetPicker.value, changes=[], changedLanes=[];
    const generated=mutate || chainLocked ? null : randomPreset(rng);
    // Stage ranges keep a freshly drawn feedback loop out of white-out and whirl.
    const feedbackStage={0:[.3,.9],1:[.85,.99],7:[0,.5],8:[-.05,.05],9:[.7,1.4],10:[.5,1.8],12:[.15,.85]};
    function redraw(type,i,old,lo,hi,step) {
      if (type==="feedback") {
        if (i>=2 && i<=6) {
          const center=i===2 ? 1 : 0, t=(rng()*2-1)*.4;
          return Number((center+t**3*(t<0 ? center-lo : hi-center)).toFixed(9));
        }
        if (i===13) return writeDivisors[Math.floor(rng()*writeDivisors.length)];
        if (i===11 && old===0) return 0;
        if (feedbackStage[i]) {
          const [low,high]=feedbackStage[i], sampled=low+(high-low)*rng();
          return Number(Math.max(lo,Math.min(hi,lo+Math.round((sampled-lo)/step)*step)).toFixed(9));
        }
      }
      return randomParameterValue(effects[type].params[i],rng);
    }
    function change(target,key,next) {
      if (target[key]===next) return;
      const before=target[key];
      changes.push(()=>{target[key]=before;});
      target[key]=next;
    }
    scene.batch(mark=>{
      for (const [lane,key] of laneKeys.entries()) {
        if (locks[key]) continue;
        const rack=racks[lane], start=changes.length;
        if (!mutate && !chainLocked) {
          for(const effect of rack) engine.clearFeedback(effect);
          const replacement=generated[lane];
          changes.push(()=>{
            for(const effect of replacement) engine.clearFeedback(effect);
            racks[lane]=rack;
          });
          racks[lane]=replacement;
        } else for(const effect of rack) {
          if (!effect.enabled) continue;
          const feedbackLoop=effect.type==="feedback";
          effect.params.forEach((p,i)=>{
            if(feedbackLoop && i>=12 && tempoLocked) return;
            const [,lo,hi,initial,step]=effects[effect.type].params[i];
            let next;
            if (effectParams[effect.type].find(field=>field.slot===i).flags.losowanie==="zachowaj") {
              // Pin wiring and mode switches are part of the patch's character.
              next=p.base;
            } else if (chainLocked) next=redraw(effect.type,i,p.base,lo,hi,step);
            else if(feedbackLoop && i>=2 && i<=6) next=mutateMotion(p.base,lo,hi,i===2 ? 1 : 0,rng);
            else if(feedbackLoop && i===13) {
              const j=writeDivisors.indexOf(p.base)+Math.round((rng()-.5)*2);
              next=writeDivisors[Math.max(0,Math.min(3,j))];
            } else if (feedbackLoop && i===11 && p.base===0) {
              // Zero bypasses the luminance gate. Crossing it switches modes.
              next=0;
            } else if (feedbackLoop && [0,1,7,8,9].includes(i)) {
              const targets={0:.65,1:.94,7:.045,8:0,9:1};
              next=mutateValue(p.base,lo,hi,step,targets[i],rng,.014);
            } else next=mutateValue(p.base,lo,hi,step,initial,rng);
            change(p,"base",next);
            if(!modLocked) for(const entry of p.mods) {
              change(entry,"depth",chainLocked ? (Math.floor(rng()*81)-40)/100 : mutateValue(entry.depth,-1,1,.01,0,rng));
            }
          });
        }
        if(changes.length!==start) {changedLanes.push(lane);mark(rackIds[lane]);updateLane(lane);}
      }
    });
    if (!changes.length) {feedback.textContent=message+" Brak zmian.";return;}
    previousRandom={selection,changes,changedLanes};
    library.reset();
    undoRandom.disabled=false;
    presetPicker.value="";
    feedback.textContent=message;
  }
  get("randomize").onclick=()=>varyGlitch(false);
  get("mutate-glitch").onclick=()=>varyGlitch(true);
  undoRandom.onclick=()=>{
    if(!previousRandom) return;
    scene.batch(mark=>{
      previousRandom.changes.forEach(restore=>restore());
      previousRandom.changedLanes.forEach(i=>{mark(rackIds[i]);updateLane(i);});
    });
    presetPicker.value=previousRandom.selection;
    clearRandomUndo();
    feedback.textContent="Cofnięto wariację Glitchera.";
  };
  get("clear-feedback").onclick = () => {
    engine.clearFeedback();
    feedback.textContent = "Wyczyszczono pamięć sprzężenia.";
  };

  function snapshotMix() {
    const maskSettings=Object.fromEntries(Object.keys(maskDefaults).map(key=>[key,settings[key]]));
    return {maskSettings,mask:settings.mask,crossfade:settings.crossfade};
  }
  get("save-patch").onclick = () => downloadPreset(library.export(), "poswiata-preset.json");

  get("load-patch").onchange = async (event) => {
    const input = event.target;
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      library.import(data);
      presetPicker.value = "";
      feedback.textContent = "Wczytano racki i nastawy Glitchera.";
    } catch {
      feedback.textContent = "Plik nie jest poprawnym presetem Poświaty.";
    }
  };

  racks.forEach((_,i)=>updateLane(i));
  createMixerPresets(analogDesk, snapshotMix, maskFields);
  get("patch").hidden = false;

  return {
    render(frames, time, signals, shapeMatte, analog, field, live) {
      const tap=analog?.returnTap??scene.params("petla").returnTap;
      const matte=settings.mask==="shape-a"?"zrodloA":settings.mask==="shape-b"?"zrodloB":undefined;
      const plan=PoswiataGraph.select(tap,matte??(shapeMatte?"zrodloA":undefined));
      const mix = {
        blend: blendModes.indexOf(settings.blend),
        analog,
        mask: maskModes.indexOf(settings.mask),
        shapeMatte,
        outputSignal: profile.profile === "digital" ? undefined :
          [...profileKeys.map(key=>profile[key]), profile.profile === "ntsc" ? 1 : 0],
        params: [settings.crossfade / 100, settings.size, settings.softness, Number(settings.invert),
          settings.x, settings.y, settings.stripes, settings.speed]
      };
      engine.render(frames,racks,mix,time,signals,field,{plan,modules:scene.modules,live});
    }
  };
}
