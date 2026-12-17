"use strict";
const launch=require("./browser.cjs"),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path");

// Random phase, 1/sqrt(f) amplitude from 20 Hz to 20 kHz. Transform to PCM
// with a radix-2 FFT and normalize RMS to -18 dBFS (independent seed 24).
async function measure(){
  const sr=48000,N=1<<18;
  const rms=x=>{let s=0;for(let i=0;i<x.length;i++)s+=x[i]*x[i];return Math.sqrt(s/x.length)};
  function pink(seed){
   const re=new Float64Array(N),im=new Float64Array(N);
   for(let k=Math.ceil(20*N/sr);k<=20000*N/sr;k++){
     let f=(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296*2*Math.PI;
     re[N-k]=re[k]=Math.cos(f)/Math.sqrt(k);im[N-k]=-(im[k]=Math.sin(f)/Math.sqrt(k));
   }
   for(let i=1,j=0;i<N;i++){
    let b=N>>1;while(j&b){j^=b;b>>=1}j^=b;
    if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}
   }
   for(let len=2;len<=N;len*=2){
    let h=len/2;
    for(let j=0;j<h;j++){const c=Math.cos(2*Math.PI*j/len),s=Math.sin(2*Math.PI*j/len);
      for(let i=j;i<N;i+=len){
        const k=i+h,a=c*re[k]-s*im[k],b=c*im[k]+s*re[k];
        re[k]=re[i]-a;re[i]+=a;im[k]=im[i]-b;im[i]+=b;
      }
    }
   }
   const scale=10**(-18/20)/rms(re);
   return Float32Array.from(re,x=>x*scale)
  }
  const a=new OfflineAudioContext(1,N,sr);
  const source=a.createBufferSource(),params=scene.params("audio");
  source.buffer=a.createBuffer(1,N,sr);
  source.buffer.copyToChannel(pink(24),0);
  const graph=createAudioAnalysis(a,params);
  source.connect(graph.bus);source.start();
  const values={level:0,bass:0,mid:0,treble:0};
  const sums={level:0,bass:0,mid:0,treble:0};
  let count=0;
  // Suspend at each PAL field boundary to read real Biquad and Analyser nodes.
  for(let n=1;n<=260;n++){
    a.suspend(n/50).then(()=>{
      graph.read(values,params,20);
      if(n>50){
        count++;
        for(const key of Object.keys(sums)) sums[key]+=values[key];
      }
      a.resume();
    });
  }
  await a.startRendering();
  for(const key of Object.keys(sums)) sums[key]/=count;
  const times=[];
  for(const dt of [20,1001/60]){
    for(const attackMs of [1,params.attackBass,200]){
      let v=0,t=0;
      while(v<.9 && t<1000){v=followEnvelope(v,1,dt,{attackMs});t+=dt;}
      times.push([dt,attackMs,t]);
    }
  }
  // Hold a known 1/16 RMS sample in a real AnalyserNode. Step only the
  // envelope clock so decoder and RMS window latency cannot bias T90.
  const dc=new OfflineAudioContext(1,8192,sr),constant=dc.createConstantSource();
  const levelGraph=createAudioAnalysis(dc,params);
  constant.offset.value=1/16;
  constant.connect(levelGraph.bus);
  constant.start();
  const ready=dc.suspend(.1),done=dc.startRendering();
  await ready;
  const levels=[];
  for(const dt of [20,1001/60]){
    for(const attackLevel of [1,params.attackLevel,100,200]){
      const read=(gainLevel,level,releaseLevel=params.releaseLevel)=>{
        const signal={level,bass:0,mid:0,treble:0};
        levelGraph.read(signal,{...params,gainLevel,attackLevel,releaseLevel},dt);
        return signal.level;
      };
      let level=0,t=0;
      while(level<.9*5/16 && t<1000){level=read(100,level);t+=dt;}
      levels.push({dt,attackLevel,t,normal:read(100,0),double:read(200,0),
        decay:read(0,1),slow:read(0,1,600)});
    }
  }
  await dc.resume();
  await done;
  return {count,sums,times,levels};
}
(async()=>{
  const browser=await launch();
  try{
    const page=await browser.newPage();
    await page.goto(pathToFileURL(path.resolve(__dirname,"../index.html")).href);
    const result=await page.evaluate(measure);
    console.log("Pink RMS PAL, T90",result);
    assert.equal(result.count,210);
    // Measured on aa020b6 before exposing the whole-signal envelope.
    assert.ok(Math.abs(result.sums.level-.6555957717464277)<.00001);
    for(const key of ["bass","mid","treble"]) assert.ok(Math.abs(result.sums[key]-.5)<.03);
    for(const {dt,attackLevel,t,normal,double,decay,slow} of result.levels){
      assert.ok(Math.abs(normal+5/16*Math.expm1(-dt/attackLevel))<1e-7);
      assert.ok(Math.abs(double-2*normal)<1e-7);
      assert.ok(Math.abs(t-attackLevel*Math.log(10))<=dt);
      assert.ok(Math.abs(decay-Math.exp(-dt/158))<1e-7);
      assert.ok(Math.abs(slow-Math.exp(-dt/600))<1e-7);
    }
    for(const [dt,tau,t] of result.times) assert.ok(Math.abs(t-tau*Math.log(10))<=dt);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
