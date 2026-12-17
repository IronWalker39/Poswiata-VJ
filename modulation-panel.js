"use strict";

// The Modulators panel (faza6-wytyczne C.1–C.3), under "Tor wyjściowy".
// Collapsed: one bar with M1–M4 mini waves and the audio levels. Expanded:
// the four slots, the editor of the selected one, audio sources and macros.
// Open/closed is a program setting, not part of the scene.
const modulationPanel = (() => {
  const byIdOf = id => document.getElementById(id);
  const panel = byIdOf("modulation-panel"), body = byIdOf("modulation-body"), minis = byIdOf("modulation-minis");
  const storageKey = "poswiata-modulatory";
  const audio = [["bass", "Bas"], ["mid", "Środek"], ["treble", "Góra"], ["level", "Głośność"]];
  const decimal = (n, digits = 2) => n.toLocaleString("pl-PL", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const slots = () => scene.modulators.slots;
  let selected = 0;

  function element(tag, className, parent, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    parent?.append(node);
    return node;
  }
  function button(label, parent, handler, className = "") {
    const node = element("button", className, parent, label);
    node.type = "button";
    node.onclick = handler;
    return node;
  }
  function canvas(parent, width, height, className) {
    const node = element("canvas", className, parent);
    node.width = width;
    node.height = height;
    node.setAttribute("aria-hidden", "true");
    return node;
  }

  // Recent values for the stepped types, drawn as a scrolling trace.
  const history = modulatorSlotIds.map(() => new Float32Array(120));
  const position = index => slots()[index].type === "lfo" || slots()[index].type === "drawn" ? modulation.position(index) : undefined;
  // The editor shows the curve itself; slot rows and minis show it at its level.
  function cycleValue(slot, x, raw) {
    const value = slot.type === "lfo" ? lfoShapes[slot.shape][1]((x + slot.phase / 360) % 1) :
      drawnValue(slot.points, (x + slot.phase / 360) % 1);
    return raw ? value : value * slot.level;
  }
  function drawWave(node, index, { grid = false, points = false } = {}) {
    const ctx = node.getContext("2d"), w = node.width, h = node.height, pad = Math.max(3, h * .1);
    const slot = slots()[index], y = v => h / 2 - v * (h / 2 - pad);
    const color = modulationSourceColor(modulatorSlotIds[index]);
    ctx.clearRect(0, 0, w, h);
    if (grid) {
      ctx.strokeStyle = "#2c2833";
      ctx.lineWidth = 1;
      const lines = slot.type === "drawn" && slot.grid ? slot.grid : 8;
      for (let i = 0; i <= lines; i++) {
        const x = Math.round(i / lines * (w - 1)) + .5;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(0, h / 2 + .5); ctx.lineTo(w, h / 2 + .5); ctx.stroke();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, h / 50);
    ctx.beginPath();
    const stepped = slot.type === "sh" || slot.type === "random";
    const samples = stepped ? history[index] : null;
    const n = stepped ? samples.length : Math.max(64, w / 2);
    for (let i = 0; i < n; i++) {
      const x = i / (n - 1) * w;
      const v = stepped ? samples[i] : cycleValue(slot, i / (n - 1), points);
      if (i) ctx.lineTo(x, y(v)); else ctx.moveTo(x, y(v));
    }
    ctx.stroke();
    if (!stepped) {
      ctx.lineTo(w, h / 2);
      ctx.lineTo(0, h / 2);
      ctx.fillStyle = color + "22";
      ctx.fill();
      const at = position(index);
      ctx.strokeStyle = color + "aa";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(at * w, pad); ctx.lineTo(at * w, h - pad); ctx.stroke();
    }
    if (points && slot.type === "drawn") {
      for (const [px, py] of slot.points) {
        // The phase shifts the curve; the points stay where they were drawn.
        if (slot.phase) continue;
        ctx.beginPath();
        ctx.arc(px * w, y(py), 5, 0, Math.PI * 2);
        ctx.fillStyle = "#1a1720";
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  // Collapsed bar: mini waves (drag sources too) and a four-bar audio meter.
  const miniWaves = modulatorSlotIds.map((id, i) => {
    const holder = element("span", "mod-mini", minis);
    holder.dataset.modSource = id;
    holder.style.setProperty("--pill", modulationSourceColor(id));
    holder.title = "Przeciągnij M" + (i + 1) + " na suwak";
    element("span", "", holder, "M" + (i + 1));
    return canvas(holder, 44, 18);
  });
  const miniAudio = canvas(element("span", "mod-mini mod-mini-audio", minis), 22, 18);

  element("p", "mod-hint", body, "⠿ Przeciągnij na suwak · do 2 źródeł na parametr");
  const slotList = element("div", "mod-slots", body);
  const slotRows = modulatorSlotIds.map((id, i) => {
    const row = element("div", "mod-slot", slotList);
    row.style.setProperty("--pill", modulationSourceColor(id));
    const handle = element("span", "mod-handle", row, "⠿");
    handle.dataset.modSource = id;
    handle.title = "Przeciągnij M" + (i + 1) + " na suwak";
    element("b", "", row, "M" + (i + 1));
    const type = element("select", "", row);
    type.setAttribute("aria-label", "M" + (i + 1) + " · typ");
    for (const [value, name] of Object.entries(modulationTypeNames)) type.add(new Option(name, value));
    type.onchange = () => {
      const value = type.value;
      selected = i;
      scene.setSlot(i, { type: value });
    };
    const wave = canvas(row, 240, 26, "mod-wave");
    const rate = element("output", "", row);
    row.onclick = event => { if (!event.target.closest("select")) select(i); };
    return { row, type, wave, rate };
  });

  // Editor of the selected slot. All four type editors stay in the page and
  // are shown in turn, so their controls keep their identity.
  const editor = element("section", "mod-editor", body);
  const heading = element("div", "mod-editor-head", editor);
  const title = element("h3", "", heading);
  const help = element("small", "", heading);
  const scope = canvas(editor, 640, 110, "mod-scope");
  const blocks = {};
  const controls = [];
  function control(block, label, key, min, max, step, scale = 1, digits = 0) {
    const row = element("label", "mod-control", block, label);
    const input = element("input", "", row);
    Object.assign(input, { type: "range", min, max, step });
    input.setAttribute("aria-label", label);
    const out = element("output", "", row);
    const show = () => {
      const value = slots()[selected][key] * scale;
      input.value = value;
      out.value = decimal(value, digits) + (scale === 100 ? " %" : "");
    };
    // Several type editors show the same field (Hz, level): refresh them all.
    input.oninput = () => {
      scene.setSlot(selected, { [key]: input.valueAsNumber / scale }, { fromUI: true });
      for (const refresh of controls) refresh();
    };
    controls.push(show);
    return input;
  }
  function choices(block, label, options, key) {
    const row = element("div", "mod-choices", block);
    element("span", "", row, label);
    const group = element("span", "raster-choice", row);
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", label);
    const buttons = options.map(([value, name]) => {
      const node = button(name, group, () => scene.setSlot(selected, { [key]: value }));
      node.dataset.value = String(value);
      return node;
    });
    controls.push(() => {
      for (const node of buttons) {
        const value = options.find(o => String(o[0]) === node.dataset.value)[0];
        node.hidden = key === "sample" && value === modulatorSlotIds[selected];
        node.setAttribute("aria-pressed", String(slots()[selected][key] === value));
      }
    });
    return row;
  }

  blocks.lfo = element("div", "mod-block", editor);
  {
    const row = element("label", "mod-control", blocks.lfo, "Kształt");
    const shape = element("select", "", row);
    shape.setAttribute("aria-label", "Kształt");
    for (const [key, [name]] of Object.entries(lfoShapes)) shape.add(new Option(name, key));
    shape.onchange = () => scene.setSlot(selected, { shape: shape.value });
    controls.push(() => { shape.value = slots()[selected].shape; });
    control(blocks.lfo, "Hz", "rate", .01, 12, .01, 1, 2);
    control(blocks.lfo, "Faza °", "phase", 0, 360, 1);
    control(blocks.lfo, "Poziom %", "level", 0, 100, 1, 100);
    button("Restart fazy", blocks.lfo, () => modulation.restart(selected), "mod-restart");
  }
  blocks.drawn = element("div", "mod-block", editor);
  {
    const tools = element("div", "mod-tools", blocks.drawn);
    choices(tools, "Siatka", [[8, "8"], [16, "16"], [32, "32"], [0, "Wolna"]], "grid");
    const actions = element("span", "mod-actions", tools);
    button("Odbij ↕", actions, () => scene.setSlot(selected, { points: slots()[selected].points.map(([x, y]) => [x, -y + 0]) }));
    button("Wyczyść", actions, () => scene.setSlot(selected, { points: [[0, 0], [1, 0]] }));
    control(blocks.drawn, "Hz", "rate", .01, 12, .01, 1, 2);
    control(blocks.drawn, "Faza °", "phase", 0, 360, 1);
    control(blocks.drawn, "Wygładz. %", "smooth", 0, 100, 1, 100);
    control(blocks.drawn, "Poziom %", "level", 0, 100, 1, 100);
  }
  blocks.sh = element("div", "mod-block", editor);
  choices(blocks.sh, "Próbkuje", [["noise", "Szum"], ["bass", "Bas"], ["mid", "Środek"], ["treble", "Góra"],
    ...modulatorSlotIds.map((id, i) => [id, "M" + (i + 1)])], "sample");
  control(blocks.sh, "Zegar Hz", "rate", .01, 12, .01, 1, 2);
  control(blocks.sh, "Wygładz. %", "smooth", 0, 100, 1, 100);
  control(blocks.sh, "Poziom %", "level", 0, 100, 1, 100);
  control(blocks.sh, "Ziarno", "seed", 0, 9999, 1);
  blocks.random = element("div", "mod-block", editor);
  control(blocks.random, "Tempo Hz", "rate", .01, 12, .01, 1, 2);
  control(blocks.random, "Schodki ↔ płynnie %", "smooth", 0, 100, 1, 100);
  control(blocks.random, "Poziom %", "level", 0, 100, 1, 100);
  control(blocks.random, "Ziarno", "seed", 0, 9999, 1);

  const helps = {
    lfo: "", sh: "", random: "",
    drawn: "klik: punkt · przeciągnij: przesuń · dwuklik: usuń"
  };
  const titles = { lfo: "LFO", drawn: "PRZEBIEG RYSOWANY", sh: "SAMPLE & HOLD", random: "RANDOM" };
  function showEditor() {
    const slot = slots()[selected];
    title.textContent = "M" + (selected + 1) + " · " + titles[slot.type];
    editor.style.setProperty("--pill", modulationSourceColor(modulatorSlotIds[selected]));
    help.textContent = helps[slot.type];
    scope.classList.toggle("editable", slot.type === "drawn");
    for (const [type, block] of Object.entries(blocks)) block.hidden = type !== slot.type;
    slotRows.forEach(({ row, type }, i) => {
      row.classList.toggle("selected", i === selected);
      row.setAttribute("aria-current", String(i === selected));
      type.value = slots()[i].type;
    });
    for (const show of controls) show();
  }
  function select(index) {
    selected = index;
    showEditor();
  }

  // Drawn curve editing: click adds, drag moves, double click removes.
  let dragged;
  const toCurve = event => {
    const box = scope.getBoundingClientRect(), slot = slots()[selected];
    let x = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width));
    if (slot.grid) x = Math.round(x * slot.grid) / slot.grid;
    const y = Math.max(-1, Math.min(1, 1 - 2 * (event.clientY - box.top) / box.height));
    return [x, Math.round(y * 1000) / 1000];
  };
  const nearest = event => {
    const box = scope.getBoundingClientRect(), points = slots()[selected].points;
    let best = -1, distance = 10;
    points.forEach(([x, y], i) => {
      const d = Math.hypot(box.left + x * box.width - event.clientX, box.top + (1 - y) / 2 * box.height - event.clientY);
      if (d < distance) { distance = d; best = i; }
    });
    return best;
  };
  const sorted = points => points.slice().sort((a, b) => a[0] - b[0]);
  scope.onpointerdown = event => {
    if (slots()[selected].type !== "drawn" || event.button !== 0) return;
    event.preventDefault();
    const points = slots()[selected].points;
    let index = nearest(event);
    if (index < 0) {
      if (points.length >= 64) return modulationUi.status("Przebieg ma już 64 punkty.");
      const point = toCurve(event);
      const next = sorted([...points, point]);
      scene.setSlot(selected, { points: next });
      index = next.indexOf(next.find(p => p[0] === point[0] && p[1] === point[1]));
    }
    dragged = index;
    scope.setPointerCapture(event.pointerId);
  };
  scope.onpointermove = event => {
    if (dragged === undefined) return;
    const points = slots()[selected].points.map(p => p.slice());
    const [x, y] = toCurve(event);
    // A point stays between its neighbours, so the order never changes.
    const low = points[dragged - 1]?.[0] ?? 0, high = points[dragged + 1]?.[0] ?? 1;
    points[dragged] = [Math.max(low, Math.min(high, x)), y];
    scene.setSlot(selected, { points }, { fromUI: true });
  };
  scope.onpointerup = scope.onlostpointercapture = () => { dragged = undefined; };
  scope.ondblclick = event => {
    const points = slots()[selected].points, index = nearest(event);
    if (slots()[selected].type !== "drawn" || index < 0) return;
    if (points.length <= 2) return modulationUi.status("Przebieg potrzebuje co najmniej dwóch punktów.");
    scene.setSlot(selected, { points: points.filter((_, i) => i !== index) });
  };

  // Audio sources with live meters.
  element("h4", "", body, "AUDIO");
  const audioRow = element("div", "mod-audio", body);
  const meters = audio.map(([id, name]) => {
    const chip = element("span", "mod-audio-chip", audioRow);
    chip.dataset.modSource = id;
    chip.style.setProperty("--pill", modulationSourceColor(id));
    chip.title = "Przeciągnij " + name + " na suwak";
    element("span", "", chip, "⠿ " + name);
    const meter = element("span", "mod-level", chip);
    return element("i", "", meter);
  });

  // Macros: knob changes the value, the tile is a drag source, the name
  // is renamed by double click, the dot marks a macro in use.
  element("h4", "", body, "MAKRA · W SCENIE");
  const macroGrid = element("div", "mod-macros", body);
  const macros = macroIds.map((id, i) => {
    const tile = element("div", "mod-macro", macroGrid);
    tile.dataset.modSource = id;
    tile.style.setProperty("--pill", modulationSourceColor(id));
    tile.title = "Przeciągnij makro na suwak · dwuklik na nazwie: zmień nazwę";
    const knob = element("span", "mod-knob", tile);
    knob.tabIndex = 0;
    knob.setAttribute("role", "slider");
    knob.setAttribute("aria-valuemin", "0");
    knob.setAttribute("aria-valuemax", "100");
    const name = element("span", "mod-macro-name", tile);
    const used = element("span", "mod-used", tile);
    used.setAttribute("aria-hidden", "true");
    const set = (value, options) => scene.setMacro(i, { value: Math.round(Math.max(0, Math.min(1, value)) * 1000) / 1000 }, options);
    let start;
    knob.onpointerdown = event => {
      if (event.button !== 0) return;
      event.preventDefault();
      knob.setPointerCapture(event.pointerId);
      start = { y: event.clientY, value: scene.modulators.macros[i].value };
    };
    knob.onpointermove = event => {
      if (start) set(start.value + (start.y - event.clientY) / 150, { fromUI: true });
    };
    knob.onpointerup = knob.onlostpointercapture = () => { start = undefined; };
    knob.ondblclick = () => set(0);
    knob.onkeydown = event => {
      const step = event.shiftKey ? .1 : .01;
      const delta = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step }[event.key];
      if (delta === undefined) return;
      event.preventDefault();
      set(scene.modulators.macros[i].value + delta);
    };
    name.ondblclick = () => {
      const input = document.createElement("input");
      input.type = "text";
      input.className = "mod-rename";
      input.value = scene.modulators.macros[i].name;
      input.maxLength = 40;
      input.setAttribute("aria-label", "Nazwa makra " + (i + 1));
      name.replaceWith(input);
      input.focus();
      input.select();
      let done = false;
      const finish = commit => {
        if (done) return;
        done = true;
        input.replaceWith(name);
        const value = input.value.trim();
        if (commit && value && value !== scene.modulators.macros[i].name) scene.setMacro(i, { name: value });
        else paintMacros();
      };
      input.onkeydown = event => {
        if (event.key === "Enter") finish(true);
        else if (event.key === "Escape") { event.stopPropagation(); finish(false); }
      };
      input.onblur = () => finish(true);
    };
    return { tile, knob, name, used };
  });
  function usedSources() {
    const data = scene.serialize(), found = new Set();
    for (const m of Object.values(data.modules)) {
      for (const list of Object.values(m.modulation ?? {})) for (const e of list) found.add(e.source);
      for (const fx of m.effects ?? []) for (const list of Object.values(fx.modulation ?? {})) for (const e of list) found.add(e.source);
    }
    return found;
  }
  function paintMacros() {
    const used = usedSources();
    macros.forEach(({ tile, knob, name, used: dot }, i) => {
      const { name: label, value } = scene.modulators.macros[i];
      name.textContent = label;
      knob.style.setProperty("--value", value);
      knob.setAttribute("aria-label", label);
      knob.setAttribute("aria-valuenow", String(Math.round(value * 100)));
      dot.hidden = !used.has(macroIds[i]);
      tile.classList.toggle("in-use", !dot.hidden);
    });
  }

  element("p", "mod-status", body).id = "modulation-status";
  byIdOf("modulation-status").setAttribute("role", "status");

  // Open state: on the laptop (low window) the panel starts collapsed; on a
  // monitor the last state is remembered.
  function restore() {
    let stored = null;
    try { stored = localStorage.getItem(storageKey); } catch { /* storage off */ }
    panel.open = innerHeight >= 900 && stored !== "0";
  }
  panel.addEventListener("toggle", () => {
    try { localStorage.setItem(storageKey, panel.open ? "1" : "0"); } catch { /* storage off */ }
  });

  function paintRows() {
    slotRows.forEach(({ rate, wave }, i) => {
      const slot = slots()[i];
      rate.value = decimal(slot.rate) + " Hz";
      wave.parentElement.classList.toggle("silent", slot.level === 0);
    });
  }
  scene.on("modulators", (_, { key, fromUI } = {}) => {
    if (!fromUI) showEditor();
    paintRows();
    if (!key || key.startsWith("macro")) paintMacros();
  });
  modulation.on("change", () => paintMacros());

  function frame() {
    requestAnimationFrame(frame);
    modulationUi.paint();
    if (panel.hidden) return;
    modulatorSlotIds.forEach((id, i) => {
      history[i].copyWithin(0, 1);
      history[i][history[i].length - 1] = modulation.value(id);
    });
    miniWaves.forEach((node, i) => drawWave(node, i));
    const ctx = miniAudio.getContext("2d");
    ctx.clearRect(0, 0, miniAudio.width, miniAudio.height);
    audio.forEach(([id], i) => {
      const v = Math.max(0, Math.min(1, modulation.value(id)));
      ctx.fillStyle = modulationSourceColor(id);
      ctx.fillRect(i * 5 + 1, miniAudio.height * (1 - v), 4, miniAudio.height * v);
    });
    if (!panel.open) return;
    slotRows.forEach(({ wave }, i) => drawWave(wave, i));
    drawWave(scope, selected, { grid: true, points: true });
    meters.forEach((bar, i) => { bar.style.width = Math.max(0, Math.min(1, modulation.value(audio[i][0]))) * 100 + "%"; });
  }

  // Shown together with the output chain (WebGL only).
  function attach() {
    panel.hidden = byIdOf("signal-panel").hidden;
    restore();
    showEditor();
    paintRows();
    paintMacros();
    requestAnimationFrame(frame);
  }
  attach();
  return { select, get selected() { return selected; } };
})();
