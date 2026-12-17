"use strict";

// Raster mode is a program setting, not part of the scene (faza5-wytyczne B.0, B.2, B.4).
// The engine owns the raster; this file only reads and stores the choice and
// shows the field-time meter. It waits for an engine that offers the API, so it
// also works with a substituted engine and after the GPU context is recreated.
// The full raster is chosen by hand (B.4): the output may be a projector, not
// the screen with the preview, so window sizes never pick the raster.
const rasterSettings = (() => {
  const storageKey = "poswiata-raster";
  const defaults = { mode: "sd", filter: "soft", size: "1080p" };
  const modes = ["sd", "native"], filters = ["soft", "pixels"];
  const sizes = { "720p": "1280 × 720", "1080p": "1920 × 1080", "1440p": "2560 × 1440", "2160p": "3840 × 2160" };
  const get = id => document.getElementById(id);
  const panel = get("raster-settings"), status = get("raster-status"), meter = get("raster-meter");
  const modeButtons = [...panel.querySelectorAll("[data-mode]")];
  const filterButtons = [...panel.querySelectorAll("[data-filter]")];
  const sizeButtons = [...panel.querySelectorAll("[data-size]")];
  const filterRow = get("raster-filter-row"), sizeRow = get("raster-size-row"), sizeNote = get("raster-size-note");
  const decimal = (n, digits = 1) => n.toLocaleString("pl-PL", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const same = (a, b) => a.mode === b.mode && a.filter === b.filter && a.size === b.size;
  // The engine reports a size in SD too; a missing or unknown one means the default.
  const settings = ({ mode, filter, size }) => ({ mode, filter, size: Object.hasOwn(sizes, size) ? size : defaults.size });
  let engine, busy = false;

  function stored() {
    try {
      const value = JSON.parse(localStorage.getItem(storageKey));
      // A setting stored before B.4 has no size: the full raster starts at 1080p.
      if (modes.includes(value?.mode) && filters.includes(value?.filter)) return settings(value);
    } catch { /* unreadable value: use defaults */ }
    return { ...defaults };
  }
  function save(value) {
    try { localStorage.setItem(storageKey, JSON.stringify(settings(value))); }
    catch { /* private mode or full storage: the choice lasts until reload */ }
  }
  const current = () => typeof videoEngine === "undefined" ? undefined : videoEngine;
  const ready = e => e && typeof e.raster === "function" && typeof e.setRaster === "function";
  // An engine without the check (B.0 shape) is taken to support every size.
  const supported = size => typeof engine.supportsRaster !== "function" || engine.supportsRaster(size);
  const now = () => settings(engine.raster());

  function show() {
    const raster = now();
    const press = (list, key) => { for (const b of list) b.setAttribute("aria-pressed", String(b.dataset[key] === raster[key])); };
    press(modeButtons, "mode");
    press(filterButtons, "filter");
    press(sizeButtons, "size");
    filterRow.hidden = raster.mode !== "sd";
    sizeRow.hidden = raster.mode === "sd";
    for (const button of [...modeButtons, ...filterButtons]) button.disabled = busy;
    const missing = [];
    for (const button of sizeButtons) {
      const name = sizes[button.dataset.size], available = supported(button.dataset.size);
      button.disabled = busy || !available;
      button.toggleAttribute("data-unavailable", !available);
      button.title = available ? "" : "Raster " + name + " niedostępny na tym GPU";
      if (!available) missing.push(name);
    }
    sizeNote.hidden = sizeRow.hidden || !missing.length;
    sizeNote.textContent = missing.length ? "Niedostępne na tym GPU: " + missing.join(", ") : "";
    paintMeter();
  }

  async function apply(next, message) {
    if (busy || !engine || same(next, now())) return;
    busy = true;
    show();
    status.classList.remove("error");
    try {
      await engine.setRaster(next);
      save(next);
      status.textContent = message ?? "";
    } catch (error) {
      status.classList.add("error");
      status.textContent = "Nie udało się zmienić rastra: " + (error?.message ?? error);
    } finally {
      busy = false;
      show();
    }
  }

  function attach(next) {
    engine = next;
    engine.on?.("raster", () => { if (engine === next) show(); });
    panel.hidden = false;
    show();
    const saved = stored();
    // Starting in the stored mode is not a change the user made: no message.
    if (!same(saved, now())) apply(saved);
  }

  // A new working raster releases the loop histories; the filter only changes the display.
  const cleared = "Zmieniono raster: pamięć pętli wyczyszczona";
  for (const button of modeButtons) button.onclick = () => apply({ ...now(), mode: button.dataset.mode }, cleared);
  for (const button of filterButtons) button.onclick = () => apply({ ...now(), filter: button.dataset.filter });
  for (const button of sizeButtons) button.onclick = () => apply({ ...now(), size: button.dataset.size }, cleared);

  function paintMeter() {
    if (!engine || get("signal-panel").hidden) { meter.hidden = true; return; }
    const raster = engine.raster();
    const label = raster.mode === "sd" ? "SD" : raster.height + "p";
    const name = (raster.mode === "sd" ? "SD" : "Pełny") + " · " + raster.width + " × " + raster.height;
    const shown = raster.outputWidth && raster.outputHeight ? "\nWyświetlanie " + raster.outputWidth + " × " + raster.outputHeight : "";
    const stats = typeof engine.stats === "function" ? engine.stats() : undefined;
    meter.hidden = false;
    if (!stats || stats.gpuMs == null) {
      meter.textContent = label;
      meter.classList.remove("over");
      meter.title = "Raster " + name + shown + (stats ? "\nPominięte pola: " + stats.skipped : "") + "\nBrak pomiaru czasu GPU";
      return;
    }
    const over = stats.skipped > 0 || (stats.gpuP99Ms != null && stats.gpuP99Ms > .8 * stats.budgetMs);
    meter.textContent = label + " · " + decimal(stats.gpuMs) + " ms";
    meter.classList.toggle("over", over);
    meter.title = "Raster " + name + shown + "\nGPU średnio " + decimal(stats.gpuMs, 2) + " ms, P99 " +
      (stats.gpuP99Ms == null ? "–" : decimal(stats.gpuP99Ms, 2)) + " ms\nBudżet pola " + decimal(stats.budgetMs, 2) +
      " ms\nPominięte pola: " + stats.skipped + " w ostatnich " + decimal(stats.windowS, 0) + " s";
  }

  // Polling covers a recreated engine (context restore) and the meter refresh.
  function tick() {
    const next = current();
    if (next !== engine) {
      if (ready(next)) attach(next);
      else { engine = undefined; panel.hidden = true; meter.hidden = true; }
    } else paintMeter();
  }
  tick();
  setInterval(tick, 500);
  // refresh re-reads the engine at once, also when only its GPU limits changed.
  return { storageKey, refresh() { tick(); if (engine && !busy) show(); } };
})();
