const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const launch = require("./browser.cjs");

(async () => {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(path.join(__dirname, "../index.html")).href);
    if(process.argv.includes("--audio")){
      await page.locator(".source-type").first().selectOption("file");
      await page.locator(".source-options input[type=file]").first().setInputFiles(path.join(__dirname,"pasma.webm"));
      await page.waitForFunction(()=>!document.querySelector('[value=clipA]').disabled);
      await page.selectOption("#audio-source","clipA");
      await page.click("#audio-start");
      await page.evaluate(()=>byId("audio-chart").scrollIntoView({block:"start"}));
      await page.waitForFunction(()=>audioInput.signals.level>.1);
    }
    const samples = await page.evaluate(async () => {
      const original = renderField;
      let fields = 0;
      let delay = 0;
      renderField = field => {
        const until = performance.now() + delay;
        while (performance.now() < until) { /* simulate synchronous rendering work */ }
        fields++;
        original(field);
      };
      async function sample(ms) {
        const start = performance.now(), before = fields, drops = signalClock.dropped;
        await new Promise(resolve => setTimeout(resolve, ms));
        return { ms: Math.round(performance.now() - start), fields: fields - before,
          dropped: signalClock.dropped - drops, warning: !byId("overload").hidden };
      }
      await sample(1000);
      delay = 75;
      const slow = await sample(1600);
      delay = 0;
      return { slow, recovery: await sample(2200) };
    });
    console.log(samples);
    assert.ok(samples.slow.warning && samples.slow.dropped > 0 && samples.slow.fields > 0);
    assert.ok(!samples.recovery.warning && samples.recovery.fields > 0);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
