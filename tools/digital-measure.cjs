"use strict";
// Phase 7 measurement (faza7-wytyczne C.2): GPU time per field (mean, P99),
// skipped fields and the estimated GPU memory of the digital effects, with
// Broken RAM Ball, the Modulators panel open and the effect in Glitcher Program.
// Runs Chrome with a window: node tools/digital-measure.cjs [--seconds 6]
const { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const url = pathToFileURL(path.resolve(__dirname, "../index.html")).href;
const seconds = Number(process.argv[process.argv.indexOf("--seconds") + 1]) || 6;

const rasters = [["SD", { mode: "sd", filter: "soft", size: "1080p" }],
  ["1080p", { mode: "native", filter: "soft", size: "1080p" }],
  ["1440p", { mode: "native", filter: "soft", size: "1440p" }],
  ["2160p", { mode: "native", filter: "soft", size: "2160p" }]];
const cases = [["bez efektu", []], ["Slit-scan 120", [["slitscan", { depth: 120 }]]], ["Datamosh", [["datamosh", {}]]],
  ["Pixel sort", [["pixelsort", {}]]], ["Pixel sort pionowo", [["pixelsort", { direction: 1 }]]]];
// --only name: measure one case (plus the baseline) to save time.
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ?
    { executablePath: process.env.CHROME_PATH, headless: false } : { channel: "chrome", headless: false });
  const rows = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    for (const [name, raster] of rasters) {
      const list = name === "1440p" ? [...cases, ["2 × Slit-scan 120", [["slitscan", { depth: 120 }], ["slitscan", { depth: 120 }]]]] : cases;
      for (const [label, chain] of list.filter(([label]) => !only || label === "bez efektu" || label.startsWith(only))) {
        await page.goto(url);
        const result = await page.evaluate(async ({ raster, chain, seconds }) => {
          const row = sceneCatalog.find(r => r.name === "Broken RAM Ball");
          scene.apply(row.payload);
          byId("modulation-panel").open = true;
          await videoEngine.setRaster(raster);
          scene.set("rackProgram", "enabled", true);
          scene.edit("rackProgram", () => {
            for (const [type, values] of chain) {
              const fx = effectInstance(type);
              for (const [key, value] of Object.entries(values)) fx.values[key].base = value;
              scene.modules.rackProgram.effects.push(fx);
            }
          });
          // Warm up (shader linking, allocation), then one measuring window.
          await new Promise(resolve => setTimeout(resolve, 3000));
          const dropped = signalClock.dropped;
          await new Promise(resolve => setTimeout(resolve, seconds * 1000));
          const stats = videoEngine.stats();
          const r = videoEngine.raster();
          return { stats, skipped: signalClock.dropped - dropped, bytes: videoEngine.digitalBytes(),
            size: r.width + "×" + r.height,
            problems: scene.modules.rackProgram.effects.map(e => e.problem).filter(Boolean) };
        }, { raster, chain, seconds });
        const fmt = v => v == null ? "–" : v.toFixed(2);
        const line = { raster: name, size: result.size, case: label, gpu: fmt(result.stats.gpuMs), p99: fmt(result.stats.gpuP99Ms),
          budget: fmt(result.stats.budgetMs), skipped: result.skipped, memory: (result.bytes / 1e9).toFixed(2) + " GB",
          problems: result.problems.join(" ") };
        rows.push(line);
        console.log(Object.values(line).join(" | "));
      }
    }
  } finally { await browser.close(); }
  console.table(rows);
})().catch(error => { console.error(error); process.exitCode = 1; });
