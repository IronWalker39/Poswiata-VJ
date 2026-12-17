const assert = require("node:assert/strict");
const path = require("node:path");
const launch = require("./browser.cjs");

async function noiseProbe(forceRGBA8) {
  const width = 128, height = 96;
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const engine = createVideoEngine(canvas, {forceRGBA8});
  const gl = canvas.getContext("webgl2");
  const source = canvas.cloneNode();
  const ctx = source.getContext("2d");
  ctx.fillStyle = "#808080";
  ctx.fillRect(0,0,width,height);
  const mix = {blend:0, mask:0, params:[0,.5,.01,0,0,0,1,0]};
  const racks = [[],[],[]];
  function effect(type, values) {
    racks[2] = [{type, enabled:true, params:values.map(base=>({base,depth:0}))}];
    mix.outputSignal = undefined;
  }
  function sample(tick, hz) {
    // Sample within the tick to avoid rounding on its boundary.
    const time = (tick + .05)/hz;
    const number = Math.floor(time*50);
    engine.render([source,source],racks,mix,time,{}, {number, parity:number%2,time,dtMs:20});
    engine.present();
    const rgba = new Uint8Array(width*height*4);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    return rgba.filter((_,i)=>i%4 === 0);
  }
  function stats(series) {
    let s=0, ss=0, a=0, b=0, aa=0, bb=0, ab=0;
    for (const pixels of series) {
      for (let i=0; i<pixels.length; i++) {
        const x=pixels[i];
        s+=x; ss+=x*x;
        if (i>=pixels.length-width) continue;
        const y=pixels[i+width];
        a+=x; b+=y; aa+=x*x; bb+=y*y; ab+=x*y;
      }
    }
    const n=width*height*series.length, pairs=n-width*series.length;
    return { variance: +(ss/n-(s/n)**2).toFixed(3),
      rho: +((ab-a*b/pairs)/Math.sqrt((aa-a*a/pairs)*(bb-b*b/pairs))).toFixed(5) };
  }
  const changes = (x,y) => x.reduce((n,value,i)=>n+Number(value!==y[i]),0);
  const result = {format:engine.historyFormat, grain:{}, grid:{}};
  for (const hz of [30,50]) {
    if (hz===30) effect("analog",[0,.4,0,1]);
    else { racks[2]=[]; mix.outputSignal=[0,0,0,0,.2,0,0,0,1,0]; }
    const series = {};
    for (const [label,tick] of Object.entries({start:0,h2:7200*hz,before:65532,after:65536})) {
      series[label] = stats([0,1,2,3].map(offset=>sample(tick+offset,hz)));
    }
    series.repeat = changes(sample(101,hz),sample(101,hz));
    series.next = changes(sample(101,hz),sample(102,hz));
    series.wrap = changes(sample(0,hz),sample(65536,hz));
    result.grain[hz===30?"fx9":"out22"] = series;
  }
  for (let y=0;y<height;y+=8) for (let x=0;x<width;x+=8) {
    ctx.fillStyle = (x+y)%16 ? "#ddd" : "#222";
    ctx.fillRect(x,y,8,8);
  }
  for (const [name,hz] of [["jitter9",30],["jitter15",10],["tracking22",50],["ram14",10]]) {
    if (name==="jitter9") effect("analog",[.2,0,0,1]);
    if (name==="jitter15") effect("composite",[.2,0,0,0,1,0,0,10]);
    if (name==="tracking22") { racks[2]=[]; mix.outputSignal=[0,0,0,0,0,.1,0,0,1,0]; }
    if (name==="ram14") effect("ram",[1,.5,0,255,0,0,4,12,1,10]);
    result.grid[name] = [0,7200*hz,65535,65536].map(t=>changes(sample(t,hz),sample(t+1,hz)));
  }
  racks[2][0].params[9].base=0;
  result.frozen=changes(sample(0,10),sample(72000,10));
  if (gl.getError()!==gl.NO_ERROR) throw Error("WebGL readback");
  return result;
}

(async () => {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.addScriptTag({path:path.join(__dirname,"../graph.js")});
    await page.addScriptTag({path:path.join(__dirname,"../engine.js")});
    for (const force of [false,true]) {
      const report = await page.evaluate(noiseProbe,force);
      console.log(JSON.stringify(report));
      for (const grain of Object.values(report.grain)) {
        assert.equal(grain.repeat,0);
        assert.ok(grain.next>0);
        if (!process.argv.includes("--baseline")) {
          assert.equal(grain.wrap,0);
          for (const stats of [grain.start,grain.h2,grain.before,grain.after]) {
            assert.ok(stats.variance>0 && Math.abs(stats.rho)<.05);
          }
        }
      }
      if (!process.argv.includes("--baseline")) {
        for (const changed of Object.values(report.grid)) assert.ok(changed.every(n=>n>0));
      }
      assert.equal(report.frozen,0);
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
