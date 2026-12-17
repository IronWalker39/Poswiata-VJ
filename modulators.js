"use strict";

// Phase 6 modulation (faza6-wytyczne A, B.2). Four fixed modulator slots and
// eight macros live in the scene; this file validates them, computes their
// values once per field from the field clock and offers the interface API.
// The value formula for a modulated parameter is modulatedValue in engine.js.
const modulatorTypes = ["lfo", "drawn", "sh", "random"];
const modulatorSlotIds = ["m1", "m2", "m3", "m4"];
const macroIds = Array.from({ length: 8 }, (_, i) => "macro" + (i + 1));
const audioSourceIds = ["bass", "mid", "treble", "level"];
const modulationSourceIds = [...modulatorSlotIds, ...audioSourceIds, ...macroIds];
const modulatorGrids = [8, 16, 32, 0];
const modulatorLimits = {
  rate: [.01, 12], phase: [0, 360], level: [0, 1], smooth: [0, 1]
};

// m1 and m2 keep the defaults of the former LFO 1 and LFO 2; m3 and m4 start silent.
function modulatorSlotDefaults(index) {
  return {
    type: ["lfo", "lfo", "random", "sh"][index], rate: [.2, .73, 1, 2][index], phase: 0,
    level: index < 2 ? 1 : 0, shape: "sine",
    points: [[0, 0], [.25, 1], [.5, 0], [.75, -1], [1, 0]], grid: 16,
    smooth: 0, sample: "noise", seed: index + 1
  };
}
const macroDefaults = index => ({ name: "Makro " + (index + 1), value: 0 });
function modulatorDefaults() {
  return {
    slots: modulatorSlotIds.map((_, i) => modulatorSlotDefaults(i)),
    macros: macroIds.map((_, i) => macroDefaults(i))
  };
}

function validateModulatorSlot(raw, index) {
  const { requireScene, isRecord } = PoswiataModules;
  const where = "modulator " + modulatorSlotIds[index];
  requireScene(isRecord(raw), where);
  const slot = modulatorSlotDefaults(index);
  if (raw.type !== undefined) {
    requireScene(modulatorTypes.includes(raw.type), where + ".type");
    slot.type = raw.type;
  }
  for (const [key, [min, max]] of Object.entries(modulatorLimits)) {
    if (raw[key] === undefined) continue;
    requireScene(Number.isFinite(raw[key]), where + "." + key);
    slot[key] = Math.max(min, Math.min(max, raw[key])) + 0;
  }
  if (raw.shape !== undefined) {
    requireScene(Object.hasOwn(lfoShapes, raw.shape), where + ".shape");
    slot.shape = raw.shape;
  }
  if (raw.points !== undefined) {
    requireScene(Array.isArray(raw.points) && raw.points.length >= 2 && raw.points.length <= 64 &&
      raw.points.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) &&
        p[0] >= 0 && p[0] <= 1 && p[1] >= -1 && p[1] <= 1) &&
      raw.points.every((p, i) => i === 0 || p[0] >= raw.points[i - 1][0]), where + ".points");
    slot.points = raw.points.map(([x, y]) => [x + 0, y + 0]);
  }
  if (raw.grid !== undefined) {
    requireScene(modulatorGrids.includes(raw.grid), where + ".grid");
    slot.grid = raw.grid;
  }
  if (raw.sample !== undefined) {
    requireScene(["noise", "bass", "mid", "treble", ...modulatorSlotIds].includes(raw.sample) &&
      raw.sample !== modulatorSlotIds[index], where + ".sample");
    slot.sample = raw.sample;
  }
  if (raw.seed !== undefined) {
    requireScene(Number.isInteger(raw.seed) && raw.seed >= 0 && raw.seed <= 4294967295, where + ".seed");
    slot.seed = raw.seed;
  }
  return slot;
}

function validateMacro(raw, index) {
  const { requireScene, isRecord } = PoswiataModules;
  requireScene(isRecord(raw), "makro " + (index + 1));
  const macro = macroDefaults(index);
  if (raw.name !== undefined) {
    requireScene(typeof raw.name === "string" && raw.name.trim().length > 0 && raw.name.length <= 40, "nazwa makra");
    macro.name = raw.name;
  }
  if (raw.value !== undefined) {
    requireScene(Number.isFinite(raw.value), "wartość makra");
    macro.value = Math.max(0, Math.min(1, raw.value)) + 0;
  }
  return macro;
}

// A missing list keeps `fallback` (partial scenes), otherwise exactly 4 slots and 8 macros.
function validateModulators(raw, fallback) {
  const { requireScene, isRecord } = PoswiataModules;
  const result = structuredClone(fallback);
  if (raw === undefined) return result;
  requireScene(isRecord(raw), "modulatory");
  if (raw.slots !== undefined) {
    requireScene(Array.isArray(raw.slots) && raw.slots.length === 4, "sloty modulatorów");
    result.slots = raw.slots.map(validateModulatorSlot);
  }
  if (raw.macros !== undefined) {
    requireScene(Array.isArray(raw.macros) && raw.macros.length === 8, "makra");
    result.macros = raw.macros.map(validateMacro);
  }
  return result;
}

// Entries for one parameter: 0–2 different sources, depth −1…1.
function validateModulationEntries(field, raw, where) {
  const { requireScene } = PoswiataModules;
  requireScene(field?.flags.modulowany && Array.isArray(raw) && raw.length <= 2, "modulacja " + where);
  const seen = new Set();
  return raw.map(entry => {
    requireScene(entry !== null && typeof entry === "object" && modulationSourceIds.includes(entry.source) &&
      !seen.has(entry.source) && Number.isFinite(entry.depth), "modulacja " + where);
    seen.add(entry.source);
    return { source: entry.source, depth: Math.max(-1, Math.min(1, entry.depth)) + 0 };
  });
}

// A module's map { key: entries }; parameters without entries are left out.
function validateModulationMap(fields, raw, where) {
  const { requireScene, isRecord } = PoswiataModules;
  requireScene(raw === undefined || isRecord(raw), "modulacja " + where);
  const result = {};
  for (const [key, entries] of Object.entries(raw ?? {})) {
    const valid = validateModulationEntries(fields.find(p => p.key === key), entries, where + "." + key);
    if (valid.length) result[key] = valid;
  }
  return result;
}

// Monotone cubic interpolation (Fritsch–Carlson) through a periodic curve.
const drawnCurves = new WeakMap();
function drawnCurve(points) {
  let curve = drawnCurves.get(points);
  if (curve) return curve;
  const first = points[0], last = points[points.length - 1];
  const xs = [last[0] - 1, ...points.map(p => p[0]), first[0] + 1];
  const ys = [last[1], ...points.map(p => p[1]), first[1]];
  const n = xs.length, slopes = [], tangents = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) {
    const dx = xs[i + 1] - xs[i];
    slopes.push(dx > 0 ? (ys[i + 1] - ys[i]) / dx : 0);
  }
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];
  for (let i = 1; i < n - 1; i++) {
    const a = slopes[i - 1], b = slopes[i];
    tangents[i] = a * b <= 0 ? 0 : 3 * (xs[i + 1] - xs[i - 1]) /
      ((2 * xs[i + 1] - xs[i] - xs[i - 1]) / a + (xs[i + 1] + xs[i] - 2 * xs[i - 1]) / b);
  }
  curve = { xs, ys, tangents };
  drawnCurves.set(points, curve);
  return curve;
}
function drawnValue(points, position) {
  const { xs, ys, tangents } = drawnCurve(points);
  let i = 0;
  while (i < xs.length - 2 && position >= xs[i + 1]) i++;
  const h = xs[i + 1] - xs[i];
  if (h <= 0) return ys[i + 1];
  const t = (position - xs[i]) / h, t2 = t * t, t3 = t2 * t;
  const value = (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * tangents[i] +
    (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * tangents[i + 1];
  return Math.max(-1, Math.min(1, value));
}

// Deterministic value in [0, 1) for a seed and a step number.
function modulatorHash(seed, step) {
  let h = Math.imul((seed >>> 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(step | 0, 0xc2b2ae35);
  h = Math.imul(h ^ h >>> 16, 0x7feb352d);
  h = Math.imul(h ^ h >>> 15, 0x846ca68b);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}

// Field-clocked evaluation. Phases accumulate like the former LFOs, so an
// LFO slot gives the same numbers as LFO 1/2 and the loop CV oscillator did.
function createModulatorBank() {
  const states = modulatorSlotIds.map(() => ({}));
  const values = modulatorSlotIds.map(() => 0);
  let lastTime;
  function reset(index) {
    for (const [i, state] of states.entries()) {
      if (index !== undefined && i !== index) continue;
      Object.assign(state, { cycles: 0, wraps: 0, step: undefined, held: undefined, previous: undefined, smoothed: undefined });
    }
  }
  reset();
  function sample(slot, index, step, signals) {
    if (slot.sample === "noise") return modulatorHash(slot.seed, step) * 2 - 1;
    const slotIndex = modulatorSlotIds.indexOf(slot.sample);
    // A lower slot is already computed for this field, a higher one gives the previous field.
    if (slotIndex >= 0) return values[slotIndex];
    return signals[slot.sample] ?? 0;
  }
  function evaluate(slot, index, delta, signals) {
    const state = states[index];
    // Same expression as the former LFO phase, so LFO slots stay bit-identical.
    const advanced = state.cycles + delta * slot.rate;
    state.cycles = advanced % 1;
    state.wraps += Math.floor(advanced);
    if (slot.type === "lfo") return lfoShapes[slot.shape][1]((state.cycles + slot.phase / 360) % 1) * slot.level;
    if (slot.type === "drawn") {
      const target = drawnValue(slot.points, (state.cycles + slot.phase / 360) % 1);
      const tau = slot.smooth * .25 / slot.rate;
      state.smoothed = state.smoothed === undefined || tau <= 0 ? target :
        state.smoothed + (target - state.smoothed) * -Math.expm1(-Math.max(0, delta) / tau);
      return state.smoothed * slot.level;
    }
    // S&H and Random hold one value per cycle; `wraps` counts the cycles since the restart.
    const position = state.cycles + slot.phase / 360;
    const total = state.wraps + Math.floor(position);
    const fraction = position - Math.floor(position);
    if (slot.type === "sh") {
      if (total !== state.step) {
        state.previous = state.held ?? sample(slot, index, total, signals);
        state.held = sample(slot, index, total, signals);
        state.step = total;
      }
      const glide = slot.smooth > 0 ? Math.min(1, fraction / slot.smooth) : 1;
      return (state.previous + (state.held - state.previous) * glide) * slot.level;
    }
    const a = modulatorHash(slot.seed, total) * 2 - 1;
    if (slot.smooth <= 0) return a * slot.level;
    const b = modulatorHash(slot.seed, total + 1) * 2 - 1;
    const t = Math.max(0, Math.min(1, (fraction - (1 - slot.smooth)) / slot.smooth));
    return (a + (b - a) * t * t * (3 - 2 * t)) * slot.level;
  }
  return {
    reset,
    values,
    position(slot, index) { return (states[index].cycles + slot.phase / 360) % 1; },
    advance(time, signals, modulators) {
      const delta = Math.min(.25, time - (lastTime ?? time));
      lastTime = time;
      modulators.slots.forEach((slot, i) => {
        values[i] = evaluate(slot, i, delta, signals);
        signals[modulatorSlotIds[i]] = values[i];
      });
      modulators.macros.forEach((macro, i) => { signals[macroIds[i]] = macro.value; });
    }
  };
}

// Interface API (faza6-wytyczne A.3). A Glitcher effect is addressed by its
// instance id, every other module by its scene id.
function createModulation(scene) {
  const bank = createModulatorBank();
  const latest = Object.fromEntries(modulationSourceIds.map(id => [id, 0]));
  const audioLabels = { bass: "Bas", mid: "Środek", treble: "Góra", level: "Głośność" };
  scene.on("modulators", (_, { key, fromUI } = {}) => {
    // A recalled scene restarts all phases, as LFO 1/2 did; slot edits keep them.
    if (!key && !fromUI) bank.reset();
  });
  function target(moduleId, key) {
    const { effectParams, rackIds, moduleTypes } = PoswiataModules;
    for (const rack of rackIds) {
      const effect = scene.modules[rack].effects.find(e => e.id === moduleId);
      if (effect) {
        const field = effectParams[effect.type].find(p => p.key === key);
        return field && { field, base: () => effect.values[key].base, entries: () => effect.values[key].mods };
      }
    }
    const module = scene.modules[moduleId];
    const field = module && moduleTypes.get(module.type).params.find(p => p.key === key);
    return field && module.modulation && {
      field, base: () => module.params[key], entries: () => module.modulation[key] ?? []
    };
  }
  function requireTarget(moduleId, key) {
    const found = target(moduleId, key);
    if (!found?.field.flags.modulowany) throw Error("Parametr bez modulacji: " + moduleId + "." + key);
    return found;
  }
  function change(moduleId, key, update, options) {
    const found = requireTarget(moduleId, key);
    scene.setModulation(moduleId, key, update(found.entries().map(e => ({ ...e }))), options);
  }
  const span = id => {
    const slot = modulatorSlotIds.indexOf(id);
    if (slot >= 0) {
      const level = scene.modulators.slots[slot].level;
      return [-level, level];
    }
    return [0, 1];
  };
  return {
    advance(time, signals) {
      bank.advance(time, signals, scene.modulators);
      for (const id of modulationSourceIds) latest[id] = signals[id] ?? 0;
    },
    restart(index) { bank.reset(index); },
    position(index) { return bank.position(scene.modulators.slots[index], index); },
    sources() {
      return [
        ...modulatorSlotIds.map((id, i) => ({ id, label: "M" + (i + 1), kind: "slot" })),
        ...audioSourceIds.map(id => ({ id, label: audioLabels[id], kind: "audio" })),
        ...macroIds.map((id, i) => ({ id, label: scene.modulators.macros[i].name, kind: "macro" }))
      ];
    },
    value: id => latest[id],
    // The flag alone: a dimmed control differs from a full one (two sources).
    flag(moduleId, key) { return !!target(moduleId, key)?.field.flags.modulowany; },
    canModulate(moduleId, key) {
      const found = target(moduleId, key);
      return !!found?.field.flags.modulowany && found.entries().length < 2;
    },
    async assign(moduleId, key, source, depth = .25) {
      const found = requireTarget(moduleId, key), entries = found.entries();
      if (!modulationSourceIds.includes(source)) throw Error("Nieznane źródło: " + source);
      if (entries.some(e => e.source === source)) throw Error("To źródło już moduluje ten parametr");
      if (entries.length >= 2) throw Error("Parametr ma już dwa źródła");
      change(moduleId, key, list => [...list, { source, depth }]);
    },
    // `continues` marks later steps of one drag, so the gesture has one undo.
    setDepth(moduleId, key, source, depth, { continues = false } = {}) {
      change(moduleId, key, list => {
        const entry = list.find(e => e.source === source);
        if (!entry) throw Error("Brak źródła " + source);
        entry.depth = depth;
        return list;
      }, { continues });
    },
    remove(moduleId, key, source) {
      change(moduleId, key, list => list.filter(e => e.source !== source));
    },
    effective(moduleId, key) {
      const { field, base, entries } = requireTarget(moduleId, key);
      return modulatedValue(base(), field.min, field.max, field.cyclic, entries(), latest);
    },
    // With `source`, the range that this one entry reaches on its own.
    range(moduleId, key, only) {
      const { field, base, entries } = requireTarget(moduleId, key);
      const size = field.max - field.min;
      let low = base(), high = base();
      for (const { source, depth } of entries().filter(e => only === undefined || e.source === only)) {
        const [a, b] = span(source).map(v => v * depth * size);
        low += Math.min(a, b);
        high += Math.max(a, b);
      }
      if (field.cyclic && (low < field.min || high > field.max)) {
        return high - low >= size ? [field.min, field.max] : [low, high];
      }
      return [Math.max(field.min, low), Math.min(field.max, high)];
    },
    on(name, fn) {
      if (name !== "change" || typeof fn !== "function") throw TypeError("Nieznane zdarzenie modulacji");
      scene.on("*", (ids, options) => fn(ids, options));
    }
  };
}
