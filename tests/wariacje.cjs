"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const launch = require("./browser.cjs");
const root = path.join(__dirname,"..");
const baseline = process.argv.includes("--m0");
const output = path.join(root,"test-results",baseline ? "wariacje-m0" : "wariacje-m3");
const url = pathToFileURL(path.join(baseline ? path.join(root,"test-results/m0") : root,"index.html")).href;

// Executed in the production page with a fresh PAL signal path for each take.
function measure({board,recipe,seed,baseline,glitch,prepared}) {
  const ui = id => document.getElementById(id);
  if (!prepared && glitch) {
    ui("program-route").value = "glitch";
    ui("program-route").dispatchEvent(new Event("change"));
    ui("preset").value = glitch;
    ui("preset").dispatchEvent(new Event("change"));
  } else if (!prepared && recipe !== null) {
    const picker = ui("mixer-preset");
    picker.value = ui("mixer-factory").children[recipe].value;
    picker.dispatchEvent(new Event("change"));
  } else if (!prepared && baseline) {
    const saved = Math.random;
    let state = seed;
    Math.random = () => {
      state = (state+0x6d2b79f5)>>>0;
      let bits = Math.imul(state ^ state>>>15,1|state);
      bits ^= bits+Math.imul(bits ^ bits>>>7,61|bits);
      return ((bits ^ bits>>>14)>>>0)/4294967296;
    };
    try { ui("mixer-random").click(); } finally { Math.random=saved; }
  } else if (!prepared) {
    ui("mixer-seed").value = seed;
    ui("mixer-fixed-seed").checked = true;
    ui("mixer-random").click();
  }
  const w=160, h=90;
  function canvas() {
    const c=document.createElement("canvas");
    c.width=w; c.height=h;
    return c;
  }
  // Opposing scans of two detailed plates. The second board reverses which
  // channel carries the chart and uses a different palette and spatial scale.
  const plates = [0,1].map(ch=>{
    const c=canvas(), ctx=c.getContext("2d"), image=ctx.createImageData(w,h);
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
      const i=4*(y*w+x);
      let rgb;
      if (ch===board) {
        const checker = ((x>>3)+(y>>3))%2;
        const ramp = .12+.72*x/(w-1);
        rgb = [ramp,.15+.66*checker,.13+.75*y/h];
      } else {
        const wave = .5+.37*Math.sin((x+y*2)/(board ? 4 : 7));
        const grid = x%19 < 2 || y%15 < 2;
        rgb = grid ? [.95,.9,.82] : [wave,.9-wave,.22+.48*(y/h)];
      }
      for(let k=0;k<3;k++) image.data[i+k]=Math.round(255*rgb[k]);
      image.data[i+3]=255;
    }
    ctx.putImageData(image,0,0);
    return c;
  });
  const frames=plates.map(()=>{
    const c=document.createElement("canvas");
    c.width=ui("gpu").width; c.height=ui("gpu").height;
    return c;
  });
  const screen=canvas(), ctx=screen.getContext("2d",{willReadFrequently:true});
  const signals={level:0,bass:0,mid:0,treble:0};
  const shots=[];
  for(let n=1;n<=100;n++) {
    for(let ch=0;ch<2;ch++) {
      const offset=(ch ? w-n%w : n%w);
      const frame=frames[ch].getContext("2d");
      frame.setTransform(frames[ch].width/w,0,0,frames[ch].height/h,0,0);
      frame.drawImage(plates[ch],offset,0);
      frame.drawImage(plates[ch],offset-w,0);
    }
    const field={number:n, time:n/50, parity:n%2, dtMs:20};
    const analog=analogDesk.read(field.time,signals,20);
    const matte=ui("mask").value==="shape-b" ? frames[1] : frames[0];
    patch.advance(field.time,signals);
    patch.render(frames,field.time,signals,matte,glitch ? undefined : analog,field);
    if(n>=99) {
      videoEngine.present();
      ctx.drawImage(ui("gpu"),0,0,w,h);
      const pixels=ctx.getImageData(0,0,w,h).data;
      shots.push(Array.from({length:w*h},(_,i)=>(.299*pixels[4*i]+.587*pixels[4*i+1]+.114*pixels[4*i+2])/255));
    }
  }
  const y=shots[1], mean=y.reduce((a,b)=>a+b)/y.length;
  const sd=Math.sqrt(y.reduce((a,v)=>a+(v-mean)**2,0)/y.length);
  const motion=y.reduce((a,v,i)=>a+Math.abs(v-shots[0][i]),0)/y.length;
  const p=analogDesk.savePreset(), hz=50*p.speed/p.divider;
  return {mean,sd,motion,rotation:p.loop[3]*hz,zoom:p.loop[2]**hz,png:screen.toDataURL(),history:videoEngine.historyFormat};
}

module.exports=measure;
if(require.main===module) (async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser=await launch();
  try {
    const page=await browser.newPage();
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    const rows=[];
    for(const board of [0,1]) {
      for(let i=0;i<40;i++) {
        const recipe=i<8 ? i : null, seed=i<8 ? null : i-7;
        await page.goto(url);
        const {png,...stats}=await page.evaluate(measure,{board,recipe,seed,baseline});
        const file=board+"-"+(recipe===null ? "seed-"+seed : "preset-"+recipe)+".png";
        await fs.writeFile(path.join(output,file),Buffer.from(png.split(",")[1],"base64"));
        rows.push({board,recipe,seed,...stats,file});
      }
      const seeds=rows.filter(r=>r.board===board && r.seed!==null);
      const failures=seeds.filter(r=>r.mean<.03||r.mean>.97||r.sd<.02);
      console.log("Plansza",board,"skrajna jasność lub utrata kontrastu:",failures.map(r=>r.seed));
    }
    await fs.writeFile(path.join(output,"pomiary.json"),JSON.stringify(rows,null,2));
    if (!baseline) {
      for (const glitch of ["echo","comet","phosphor","loopProc","spectrum","v4","afterglow","drift"]) {
        await page.goto(url);
        const {png,mean,sd,motion}=await page.evaluate(measure,{board:0,glitch});
        await fs.writeFile(path.join(output,"glitch-"+glitch+".png"),Buffer.from(png.split(",")[1],"base64"));
        assert.ok(sd>.02 && motion>0,glitch+" zachowuje detal i ruch po 2 s");
        console.log(glitch,{mean,sd,motion});
      }
    }
    assert.equal(rows.length,80);
    assert.ok(rows.every(r=>Number.isFinite(r.mean)&&Number.isFinite(r.zoom)));
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
