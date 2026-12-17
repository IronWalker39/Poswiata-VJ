"use strict";

const analogReturnTaps = {
  mixer: "Wyjście miksera",
  program: "Po efektach Program",
  output: "Po profilu wyjściowym"
};

const analogInputFields = [
  ["Barwa °", -180, 180, 1, 0, "hue"],
  ["Nasycenie", 0, 2, .01, 1, "saturation"],
  ["Kontrast", 0, 2, .01, 1, "contrast"],
  ["Poziom czerni", -.3, .3, .005, 0, "black"]
];
const analogLoopFields = [
  ["Powrót", 0, 1, .01, 0, "returnLevel"],
  ["Wzmocnienie", 0, 1.65, .005, .98, "gain"],
  ["Zoom", .84, 1.16, .001, 1.015, "zoom"],
  ["Obrót °/pole", -12, 12, .05, .6, "rotation"],
  ["Przesunięcie X", -.06, .06, .001, 0, "shiftX"],
  ["Przesunięcie Y", -.06, .06, .001, 0, "shiftY"],
  ["Barwa powrotu °", -30, 30, .1, 2.8, "hueStep"],
  ["Poziom czerni", -.15, .15, .001, 0, "black"],
  ["Rozmycie linii · px", 0, 30, .1, 3.5, "blur"],
  ["Rezonans krawędzi", -.9, .9, .01, 0, "resonance"],
  ["Opóźniona chroma · 1H", 0, 1, .01, 0, "chroma1H"],
  ["Niestabilność burst °", 0, 22, .1, 0, "burst"]
];
const eraseFields = [
  ["Siła kasowania", 0, 1, .01, 0, "amount"], ["Próg luminancji", 0, 1, .01, .4, "threshold"],
  ["Miękkość", .001, .5, .001, .04, "softness"]
];

function createAnalogDesk(clearHistory) {
  const panel = document.getElementById("analog-desk");
  const sections = document.getElementById("analog-sections");
  const notice = document.getElementById("analog-feedback");
  let seedMs = 0;
  let eraseMs = 0;
  let erasing = false;

  function group(title) {
    const fieldset = document.createElement("fieldset");
    const legend = document.createElement("legend");
    legend.textContent = title;
    fieldset.append(legend);
    sections.append(fieldset);
    return fieldset;
  }

  const loopState=scene.params("petla");
  let tempo = () => ({speed:.25, divider:1});
  const moduleNames = { kanalA: "Proc amp A", kanalB: "Proc amp B", petla: "Pętla" };
  function knobs(parent, fields, id="petla") {
    const state=scene.params(id);
    return fields.map(([name, min, max, step, initial, key], i) => {
      const row = document.createElement("label");
      row.textContent = name;
      const slider = document.createElement("input");
      slider.type = "range";
      slider.setAttribute("aria-label", name);
      slider.min = min;
      slider.max = max;
      slider.step = step;
      const value = document.createElement("output");
      row.append(slider, value);
      parent.append(row);
      if (fields === analogLoopFields && i >= 2 && i <= 6) {
        value.remove();
        const motion = motionControl(slider, i, 1, initial, row, () => tempo());
        modulationSlider(slider, id, key, moduleNames[id] + " · " + name, motionFraction(i === 2 ? 1 : 0, min, max));
        slider.oninput = () => { scene.set(id,key,motion.move(),{fromUI:true}); };
        const set = motion.set;
        slider.ondblclick = () => scene.set(id,key,initial);
        return {read:()=>state[key],set,key};
      }
      modulationSlider(slider, id, key, moduleNames[id] + " · " + name);
      slider.oninput = () => { value.value = slider.value; scene.set(id,key,slider.valueAsNumber,{fromUI:true}); };
      const set = (next) => {
        slider.value = next;
        value.value=slider.value;
      };
      slider.ondblclick = () => scene.set(id,key,initial);
      set(initial);
      return { read: () => state[key], set, key };
    });
  }

  const a = knobs(group("PROC AMP · A"), analogInputFields, "kanalA");
  const b = knobs(group("PROC AMP · B"), analogInputFields, "kanalB");
  const loopPanel = group("PĘTLA WYJŚCIOWA");
  const tapLabel = document.createElement("label");
  tapLabel.className = "analog-select";
  tapLabel.style.flexWrap = "wrap";
  const tap = document.createElement("select");
  tap.id = "return-tap";
  const titles = {
    mixer: "Obraz prosto z miksera",
    program: "Efekty toru Program wracają do pętli przy włączonym Glitcherze Program",
    output: "Profil PAL/NTSC/VHS wraca do pętli i kumuluje się"
  };
  for (const [value,name] of Object.entries(analogReturnTaps)) {
    const option = new Option(name,value);
    option.title = titles[value];
    tap.add(option);
  }
  const programOption = tap.querySelector('option[value="program"]');
  const tapHint = document.createElement("small");
  tapHint.id = "return-tap-hint";
  function describeProgramTap() {
    programOption.text=analogReturnTaps.program+
      (scene.modules.rackProgram.enabled?"":" (jak wyjście miksera)");
    tap.disabled=!scene.modules.petla.enabled;
    tap.title=tapHint.textContent=tap.disabled?"Włącz Pętlę w torze, aby wybrać punkt powrotu.":
      "Skąd pętla bierze obraz do następnego obiegu";
  }
  scene.on("route",describeProgramTap);
  describeProgramTap();
  tap.setAttribute("aria-describedby", tapHint.id);
  tapLabel.append("Punkt powrotu pętli",tap);
  loopPanel.append(tapLabel,tapHint);
  const loop = knobs(loopPanel, analogLoopFields);
  const hint = document.createElement("small");
  hint.textContent = "Ruch na sekundę: bazowy → efektywny";
  loopPanel.append(hint);
  const [speed] = knobs(loopPanel, [["Prędkość pętli", .1, 2, .01, .25,"speed"]]);
  const label = document.createElement("label");
  const divider = document.createElement("select");
  divider.setAttribute("aria-label", "Dzielnik zapisu");
  for (const n of writeDivisors) divider.add(new Option(n, n));
  label.append("Dzielnik zapisu", divider);
  loopPanel.append(label);
  tempo = () => ({speed:speed.read(), divider:loopState.divider});
  const refreshRates = () => loopPanel.querySelectorAll(".motion-rate").forEach(out => out.refresh());
  loopPanel.addEventListener("input", refreshRates);
  loopPanel.addEventListener("dblclick", refreshRates);
  divider.onchange = () => {scene.set("petla","divider",Number(divider.value));};
  const keyGroup = group("KASOWANIE PĘTLI");
  const target = document.createElement("select");
  ["Pełny kadr", "Jasne A", "Ciemne A", "Jasne B", "Ciemne B"].forEach((label, index) => {
    target.add(new Option(label, index));
  });
  const keyLabel = document.createElement("label");
  keyLabel.className = "analog-select";
  keyLabel.append("Obszar", target);
  keyGroup.append(keyLabel);
  // The return CV of v3 is now modulation on hue and resonance (phase 6).
  const key = knobs(keyGroup, eraseFields);

  tap.onchange=()=>{scene.set("petla","returnTap",tap.value);};
  target.onchange=()=>{scene.set("petla","eraseSource",Number(target.value));};
  for (const [id,knobs] of [["kanalA",a],["kanalB",b],["petla",[...loop,...key,speed]]]) {
    scene.on(id,({params},{fromUI})=>{
      if(fromUI) return;
      for(const knob of knobs) knob.set(params[knob.key]);
      if(id==="petla"){
        tap.value=params.returnTap;
        divider.value=params.divider;
        target.value=params.eraseSource;
        refreshRates();
      }
    });
  }

  document.getElementById("analog-seed").onclick = () => {
    seedMs = 55;
    if (loop[0].read() === 0) scene.set("petla",loop[0].key,.84);
    notice.textContent = "Podano jasny impuls do powrotu.";
  };
  document.getElementById("analog-clear").onclick = () => {
    seedMs = eraseMs = 0;
    clearHistory();
    notice.textContent = "Wyczyszczono pamięć pętli.";
  };
  const erase = document.getElementById("analog-wipe");
  erase.onpointerdown = (event) => {
    if (event.button !== 0) return;
    erase.setPointerCapture(event.pointerId);
    erasing = true;
  };
  erase.onlostpointercapture = erase.onblur = () => { erasing = false; };
  erase.onclick = () => { eraseMs = 60; };

  panel.hidden = false;
  const groups = { a, b, loop, erase: key };
  return {
    savePreset() {
      return { ...Object.fromEntries(Object.entries(groups).map(([name, controls]) =>
        [name, controls.map(control => control.read())])),
        returnTap: loopState.returnTap, speed: speed.read(), divider: loopState.divider, eraseSource: loopState.eraseSource };
    },
    channel:lane=>(lane===0?a:b).map(knob=>knob.read()),
    read(time, signals, dtMs) {
      return {...this.readLoop(time,signals,dtMs),channels:[this.channel(0),this.channel(1)]};
    },
    // Base values only: the engine applies the loop's modulation entries.
    readLoop(time, signals, dtMs) {
      const values = key.map((knob) => knob.read());
      if (erasing || eraseMs > 0) values[0] = 1;
      const seed = seedMs > 0;
      seedMs = Math.max(0, seedMs - dtMs);
      eraseMs = Math.max(0, eraseMs - dtMs);
      const returnSignal = loop.map((knob) => knob.read());
      return {
        returnTap: loopState.returnTap,
        speed: speed.read(), divider: loopState.divider,
        loop: [...returnSignal.slice(0, 9), ...values, ...returnSignal.slice(9)],
        eraseSource: loopState.eraseSource,
        seed
      };
    }
  };
}
