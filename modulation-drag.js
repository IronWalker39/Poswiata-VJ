"use strict";

// Phase 6 interface (faza6-wytyczne C.4–C.5). Every slider of a parameter
// that may be modulated gets a band of the reachable range, a dot at the
// value after modulation and, below its row, one pill per source with a ±
// depth bar. Sources (slot handles, audio chips, macros, the mini waves)
// are dragged onto those rows. All changes go through the A.3 API.
// Source colours (Iron, K-030): one per slot, audio as in the splitter, macros
// in violet from light to dark. The only definition: CSS reads --m1…, --macro1….
const modulationColors = {
  m1: "#ffa24c", m2: "#ff5f6d", m3: "#5b8cff", m4: "#57f0a8",
  bass: "#d8fa61", mid: "#eeeede", treble: "#fd89c6", level: "#5ee3ff",
  macro1: "#e6ddff", macro2: "#d2c2ff", macro3: "#bea8ff", macro4: "#b494ff",
  macro5: "#a17dff", macro6: "#9168ff", macro7: "#8257f2", macro8: "#7448e0"
};
const modulationSourceColor = id => modulationColors[id] ?? "#b494ff";
for (const [id, color] of Object.entries(modulationColors)) document.documentElement.style.setProperty("--" + id, color);
const modulationTypeNames = { lfo: "LFO", drawn: "Rysowany", sh: "S&H", random: "Random" };

// Thumb position of a cubic motion slider (loop-controls.js) for a value.
function motionFraction(center, min, max) {
  return value => {
    const span = value < center ? center - min : max - center;
    return (Math.cbrt((value - center) / span) + 1) / 2;
  };
}

function modulationSourceLabel(id) {
  const slot = modulatorSlotIds.indexOf(id);
  if (slot >= 0) return "M" + (slot + 1) + " · " + modulationTypeNames[scene.modulators.slots[slot].type];
  return modulation.sources().find(s => s.id === id)?.label ?? id;
}

// Entries of one parameter, read from the scene (effects by their instance id).
function modulationEntries(moduleId, key) {
  for (const rack of PoswiataModules.rackIds) {
    const effect = scene.modules[rack].effects.find(e => e.id === moduleId);
    if (effect) return effect.values[key]?.mods ?? [];
  }
  return scene.modules[moduleId]?.modulation?.[key] ?? [];
}

const modulationUi = (() => {
  const records = new Map();
  const rows = new Map();
  const status = text => {
    const out = document.getElementById("modulation-status");
    if (out) out.textContent = text;
  };
  const percent = depth => (depth > 0 ? "+" : depth < 0 ? "−" : "") + Math.abs(Math.round(depth * 100)) + " %";

  function pill(record, { source, depth }) {
    const { moduleId, key, label } = record;
    const node = document.createElement("span");
    node.className = "mod-pill";
    node.style.setProperty("--pill", modulationSourceColor(source));
    const name = document.createElement("span");
    name.className = "mod-pill-name";
    name.textContent = modulationSourceLabel(source);
    const bar = document.createElement("span");
    bar.className = "mod-pill-depth";
    bar.tabIndex = 0;
    bar.setAttribute("role", "slider");
    bar.setAttribute("aria-label", name.textContent + " → " + label + " · głębokość");
    bar.setAttribute("aria-valuemin", "-100");
    bar.setAttribute("aria-valuemax", "100");
    bar.title = "Przeciągnij: głębokość ± · dwuklik: zero";
    const fill = document.createElement("i");
    bar.append(fill);
    const value = document.createElement("output");
    // Depth changes update the pill in place, so a drag keeps its pointer.
    const show = next => {
      depth = next;
      fill.style.left = Math.min(50, 50 + depth * 50) + "%";
      fill.style.width = Math.abs(depth * 50) + "%";
      value.textContent = percent(depth);
      bar.setAttribute("aria-valuenow", String(Math.round(depth * 100)));
      bar.setAttribute("aria-valuetext", percent(depth));
    };
    show(depth);
    node.show = show;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Usuń " + name.textContent + " z " + label);
    remove.onclick = () => modulation.remove(moduleId, key, source);
    node.append(name, bar, value, remove);

    // One drag is one undo step: later moves continue the gesture.
    let dragging = false, moved = false;
    const at = event => {
      const box = bar.getBoundingClientRect();
      return Math.round(Math.max(-1, Math.min(1, (event.clientX - box.left) / box.width * 2 - 1)) * 100) / 100;
    };
    bar.onpointerdown = event => {
      if (event.button !== 0) return;
      event.preventDefault();
      bar.setPointerCapture(event.pointerId);
      dragging = true;
      moved = false;
    };
    bar.onpointermove = event => {
      if (!dragging) return;
      modulation.setDepth(moduleId, key, source, at(event), { continues: moved });
      moved = true;
    };
    bar.onpointerup = bar.onlostpointercapture = () => { dragging = false; };
    bar.ondblclick = () => modulation.setDepth(moduleId, key, source, 0);
    bar.onkeydown = event => {
      const step = event.shiftKey ? .1 : .01;
      const next = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step }[event.key];
      if (next !== undefined) {
        event.preventDefault();
        modulation.setDepth(moduleId, key, source, Math.round(Math.max(-1, Math.min(1, depth + next)) * 100) / 100);
      } else if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        modulation.remove(moduleId, key, source);
      }
    };
    return node;
  }

  function refresh(record) {
    const entries = modulationEntries(record.moduleId, record.key);
    const signature = JSON.stringify(entries.map(e => [e.source, modulationSourceLabel(e.source)]));
    if (signature === record.signature) {
      [...record.pills.children].forEach((node, i) => node.show(entries[i].depth));
      return;
    }
    // Keep keyboard focus on the same pill across the rebuild.
    const focused = record.pills.contains(document.activeElement) ?
      [...record.pills.querySelectorAll(".mod-pill-depth")].indexOf(document.activeElement) : -1;
    record.signature = signature;
    record.sources = entries.map(e => e.source);
    record.bands.forEach((band, i) => {
      if (record.sources[i]) band.style.background = modulationSourceColor(record.sources[i]);
    });
    record.pills.replaceChildren(...entries.map(entry => pill(record, entry)));
    record.pills.hidden = !entries.length;
    record.row.classList.toggle("mod-active", entries.length > 0);
    if (focused >= 0) record.pills.querySelectorAll(".mod-pill-depth")[focused]?.focus();
  }

  function register(slider, moduleId, key, label, fraction) {
    if (!modulation.flag(moduleId, key)) return;
    const row = slider.closest(".param-row, label, .fader") ?? slider.parentElement;
    const wrap = document.createElement("span");
    wrap.className = "mod-slider";
    slider.before(wrap);
    // One thin band per source in its colour (two stacked), a light dot for the result.
    const bands = [0, 1].map(i => {
      const band = document.createElement("span");
      band.className = "mod-band mod-band-" + i;
      band.hidden = true;
      return band;
    });
    const dot = document.createElement("span");
    dot.className = "mod-dot";
    dot.hidden = true;
    wrap.append(slider, ...bands, dot);
    const pills = document.createElement("div");
    pills.className = "mod-pills";
    pills.setAttribute("role", "group");
    pills.setAttribute("aria-label", "Modulacja · " + label);
    pills.hidden = true;
    row.after(pills);
    row.classList.add("mod-able");
    const min = Number(slider.min), max = Number(slider.max);
    const record = { slider, moduleId, key, label, row, wrap, bands, dot, pills, sources: [], shown: false,
      fraction: fraction ?? (value => (value - min) / (max - min)) };
    records.set(slider, record);
    rows.set(row, record);
    refresh(record);
  }

  function prune(record) {
    if (record.slider.isConnected) return false;
    records.delete(record.slider);
    rows.delete(record.row);
    return true;
  }

  // Positions inside the track: the thumb never reaches the outer 7 px.
  const place = (node, from, to) => {
    node.style.left = "calc(7px + (100% - 14px) * " + from + ")";
    if (to !== undefined) node.style.width = "calc((100% - 14px) * " + Math.max(0, to - from) + ")";
  };
  // All layout reads first, then all style writes, so a frame lays out once.
  function paint() {
    const clamp = f => Math.max(0, Math.min(1, f));
    const frame = [];
    for (const record of records.values()) {
      if (prune(record)) continue;
      const active = !record.pills.hidden && record.wrap.offsetParent !== null;
      if (!active) {
        if (record.shown) frame.push({ record, active });
        continue;
      }
      const bands = record.sources.map(source => {
        const [low, high] = modulation.range(record.moduleId, record.key, source).map(v => clamp(record.fraction(v)));
        return [Math.min(low, high), Math.max(low, high)];
      });
      frame.push({ record, active, bands, dot: clamp(record.fraction(modulation.effective(record.moduleId, record.key))) });
    }
    for (const { record, active, bands, dot } of frame) {
      record.shown = active;
      record.dot.hidden = !active;
      record.bands.forEach((band, i) => {
        band.hidden = !active || !bands[i];
        if (!band.hidden) place(band, ...bands[i]);
      });
      if (active) place(record.dot, dot);
    }
  }
  modulation.on("change", () => { for (const record of records.values()) if (!prune(record)) refresh(record); });

  // Dragging a source onto a parameter row.
  let pending, drag, swallowClick = false;
  const ghost = document.createElement("div"), tip = document.createElement("div");
  ghost.className = "mod-ghost";
  tip.className = "mod-tip";
  ghost.hidden = tip.hidden = true;
  ghost.setAttribute("aria-hidden", "true");
  document.body.append(ghost, tip);

  function verdict(record, source) {
    const entries = modulationEntries(record.moduleId, record.key);
    if (entries.some(e => e.source === source)) return "To źródło już moduluje ten parametr";
    if (entries.length >= 2) return "Parametr ma już dwa źródła";
    return "";
  }
  function hover(record) {
    if (drag.over === record) return;
    drag.over?.row.classList.remove("mod-hover");
    drag.over = record;
    tip.hidden = !record;
    if (!record) return;
    record.row.classList.add("mod-hover");
    const refusal = verdict(record, drag.source);
    tip.textContent = refusal || "Upuść: " + modulationSourceLabel(drag.source).split(" · ")[0] + " → " + record.label;
    tip.classList.toggle("refused", !!refusal);
    const box = record.row.getBoundingClientRect();
    tip.style.left = Math.max(4, Math.min(innerWidth - tip.offsetWidth - 4, box.right - tip.offsetWidth)) + "px";
    tip.style.top = Math.max(4, box.top - tip.offsetHeight - 4) + "px";
  }
  function begin(source, event) {
    drag = { source, over: undefined };
    document.body.classList.add("mod-dragging");
    document.body.style.setProperty("--drag", modulationSourceColor(source));
    for (const record of records.values()) {
      if (prune(record)) continue;
      record.row.classList.toggle("mod-full", !!verdict(record, source));
    }
    ghost.textContent = "⠿ " + modulationSourceLabel(source);
    ghost.style.setProperty("--pill", modulationSourceColor(source));
    ghost.hidden = false;
    move(event);
  }
  // A collapsed effect card opens after the ghost rests on it for 0.6 s,
  // like a folder in a file manager (K-032).
  let folded, unfold;
  function rest(card) {
    if (card === folded) return;
    clearTimeout(unfold);
    folded = card;
    if (card) unfold = setTimeout(() => { card.open = true; folded = undefined; }, 600);
  }
  function move(event) {
    ghost.style.left = event.clientX + 12 + "px";
    ghost.style.top = event.clientY + 10 + "px";
    const under = document.elementFromPoint(event.clientX, event.clientY);
    rest(under?.closest("details[data-effect]:not([open])") ?? undefined);
    const row = under?.closest(".mod-able");
    hover(rows.get(row));
  }
  function end(message) {
    rest(undefined);
    if (drag) {
      swallowClick = true;
      setTimeout(() => { swallowClick = false; }, 300);
      drag.over?.row.classList.remove("mod-hover");
      for (const record of records.values()) record.row.classList.remove("mod-full");
      document.body.classList.remove("mod-dragging");
    }
    ghost.hidden = tip.hidden = true;
    pending = drag = undefined;
    if (message !== undefined) status(message);
  }
  function drop() {
    const { source, over } = drag;
    if (!over) return end("Upuść źródło na suwaku parametru.");
    const refusal = verdict(over, source);
    if (refusal) return end(refusal + ": " + over.label + ".");
    const name = modulationSourceLabel(source).split(" · ")[0];
    end();
    modulation.assign(over.moduleId, over.key, source)
      .then(() => status("Przypisano: " + name + " → " + over.label + "."))
      .catch(error => status(error.message));
  }
  document.addEventListener("pointerdown", event => {
    const handle = event.target.closest?.("[data-mod-source]");
    if (!handle || event.button !== 0 || event.target.closest(".mod-knob, select, input, button")) return;
    event.preventDefault();
    pending = { source: handle.dataset.modSource, x: event.clientX, y: event.clientY };
  });
  document.addEventListener("pointermove", event => {
    if (drag) return move(event);
    if (pending && Math.hypot(event.clientX - pending.x, event.clientY - pending.y) > 4) begin(pending.source, event);
  });
  document.addEventListener("pointerup", () => {
    if (drag) drop();
    else pending = undefined;
  });
  // A finished drag must not also toggle the panel or select a slot.
  document.addEventListener("click", event => {
    if (!swallowClick) return;
    swallowClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && drag) {
      event.preventDefault();
      end("Przerwano przeciąganie.");
    }
  });
  return { register, paint, status, refresh: () => { for (const r of records.values()) refresh(r); } };
})();

const modulationSlider = (...args) => modulationUi.register(...args);
