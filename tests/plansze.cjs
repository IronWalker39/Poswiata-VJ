const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const launch = require("./browser.cjs");

(async () => {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    const url = pathToFileURL(path.join(__dirname, "tor-wideo.html")).href;
    for (const query of ["", "?history=rgba8"]) {
      await page.goto(url + query);
      const results = await page.locator("#results").textContent();
      console.log(browser.version(), results);
      assert.match(results, /Trasa szeregowa/);
      assert.doesNotMatch(results, /BŁĄD/);
      console.log(await page.evaluate(() => {
        const gl = document.querySelector("canvas").getContext("webgl2");
        const info = gl.getExtension("WEBGL_debug_renderer_info");
        return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      }));
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
