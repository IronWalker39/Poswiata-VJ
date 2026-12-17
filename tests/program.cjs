const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const launch = require("./browser.cjs");
const url = pathToFileURL(path.join(__dirname, "../index.html")).href;

(async () => {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.goto(url);
    await page.locator("#program-route").selectOption("serial");
    await page.locator("#glitch-tab").click();
    await page.evaluate(()=>scene.apply(sceneCatalog[1].payload));
    await page.evaluate(()=>scene.set("profil","profile","pal"));
    const [popup] = await Promise.all([page.waitForEvent("popup"),page.locator("#popout").click()]);
    await popup.setViewportSize({width:1920,height:1080});
    const live = await page.evaluate(async () => {
      const owner = animationWindow;
      const start = performance.now(), before = signalClock.dropped;
      let presentations=0, fields=0;
      const original=renderField;
      renderField = field=>{ fields++; original(field); };
      await new Promise(resolve=>{
        function count() {
          presentations++;
          if (performance.now()-start>=5000) resolve();
          else owner.requestAnimationFrame(count);
        }
        owner.requestAnimationFrame(count);
      });
      renderField=original;
      return {ms:Math.round(performance.now()-start),presentations,fields,dropped:signalClock.dropped-before,
        history:videoEngine.historyFormat};
    });
    console.log("Program 1920 × 1080, raster 960 × 540:",live);
    assert.ok(live.fields>0);
    await popup.close();
    await page.close();

    const fallback=await browser.newPage();
    await fallback.addInitScript(()=>{
      const original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args) {
        return type==="webgl2" ? null : original.call(this,type,...args);
      };
    });
    await fallback.goto(url);
    await fallback.locator("#output").waitFor();
    await fallback.locator("#glitch").evaluate(el=>{el.value=0;el.dispatchEvent(new Event("input"));});
    const frames=await fallback.evaluate(async()=>{
      const fader=byId("crossfade");
      const shots=[];
      for (const value of [0,100]) {
        fader.value=value;
        fader.dispatchEvent(new Event("input"));
        await new Promise(resolve=>setTimeout(resolve,150));
        shots.push(output.toDataURL());
      }
      return shots[0]!==shots[1] && !byId("fallback-controls").hidden;
    });
    assert.ok(frames,"Miks 2D reaguje na crossfader");
    console.log("Fallback 2D: zmiana źródła na wyjściu potwierdzona.");
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
