"use strict";

function createMixerPresets(desk, snapshotMix, maskFields) {
  const get = id => document.getElementById(id);
  const picker = get("mixer-preset");
  const undo = get("mixer-undo");
  const notice = get("analog-feedback");
  const groups = { a: analogInputFields, b: analogInputFields, loop: analogLoopFields, erase: eraseFields };
  function snapshot() {
    return { analog:desk.savePreset(), ...snapshotMix() };
  }
  function applyVariation(data) {
    const {a,b,loop,erase,...other}=data.analog;
    const named=key=>Object.fromEntries(groups[key].map((f,i)=>[f[5],data.analog[key][i]]));
    const changes={
      kanalA:named("a"),kanalB:named("b"),
      petla:{...named("loop"),...named("erase"),...other},
      mikser:{...data.maskSettings,mask:data.mask,crossfade:data.crossfade}
    };
    const modules=Object.fromEntries(Object.entries(changes).map(([id,params])=>
      [id,{type:scene.modules[id].type,version:1,params}]));
    scene.apply({format:"poswiata-scene",version:3,scope:"partial",panel:"mixer",modules},
      {remember:false,gesture:true});
  }
  const library=presetLibrary.attach({
    kind:"mixer",prefix:"Mój miks",picker,group:get("mixer-saved"),notice,
    input:get("mixer-name"),save:get("mixer-save"),rename:get("mixer-rename"),copy:get("mixer-copy")
  });
  for (const row of mixerCatalog) {
    get(row.scope==="mixer" ? "mixer-factory" : "loop-factory").append(new Option(row.name,row.id));
  }
  let previous;
  function clearUndo() { previous = undefined; undo.disabled = true; }
  scene.on("*",(ids,{remember,undoing})=>{
    if((remember||undoing) && ids.some(id=>["kanalA","kanalB","petla","mikser"].includes(id))) clearUndo();
  });
  picker.onchange = () => {
    if (!picker.value) return;
    // A v3 preset with the loop CV oscillator sets slot M3 (phase 6 migration).
    const slot=JSON.stringify(scene.modulators.slots[2]);
    if (!library.recall()) {
      const row=mixerCatalog.find(item=>item.id===picker.value);
      scene.apply(row.payload,{locks:scene.locks});
    }
    clearUndo();
    notice.textContent = "Wczytano „" + picker.selectedOptions[0].text + "”." +
      (slot===JSON.stringify(scene.modulators.slots[2]) ? "" : " Oscylator CV z presetu ustawił M3 jako LFO.");
  };
  const getSeed=variationSeed(get("mixer-seed"),get("mixer-fixed-seed"));
  function vary(mutate) {
    let seed;
    try {seed=getSeed();} catch(err) {notice.textContent=err.message;return;}
    const before = snapshot();
    const locks = {fader:get("lock-fader").checked, mask:get("lock-mask").checked, tempo:get("lock-tempo").checked};
    const selection = picker.value;
    applyVariation(varyMixer(before,groups,maskFields,locks,seed,mutate));
    library.reset();
    previous = { before, after:snapshot(), selection };
    undo.disabled = false;
    picker.value = "";
    notice.textContent = variationMessage(mutate ? "Mutuj" : "Losuj",seed,{fader:locks.fader,maska:locks.mask,tempo:locks.tempo});
  }
  get("mixer-random").onclick = () => vary(false);
  get("mixer-mutate").onclick = () => vary(true);
  undo.onclick = () => {
    if (!previous) return;
    applyVariation(undoMixerVariation(snapshot(),previous.before,previous.after));
    picker.value = previous.selection;
    clearUndo();
    notice.textContent = "Cofnięto ostatnią wariację.";
  };
  get("mixer-export").onclick = () => downloadPreset(library.export(),"poswiata-mikser.json");
  get("mixer-import").onchange = async event => {
    const input = event.target, file = input.files[0];
    input.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      library.import(data);
      clearUndo();
      picker.value = "";
      notice.textContent = "Wczytano preset miksera.";
    } catch { notice.textContent = "Wybierz plik wyeksportowany z karty Mikser."; }
  };
}
