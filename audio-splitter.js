"use strict";

function createAudioSplitter(input){
  const {audioFields, audioBands, audioEdges, audioBounds}=PoswiataModules;
  const panel=byId("audio-chart"),canvas=panel.querySelector("canvas");
  const ctx=canvas.getContext("2d"),tip=byId("audio-tip");
  const params=()=>scene.params("audio");
  const x=hz=>Math.log10(hz/20)/3;
  const hz=pos=>20*1000**pos;
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const format=f=>f<1000?f+" Hz":(f/1000).toLocaleString("pl-PL",{maximumFractionDigits:2})+" kHz";
  const names=["Bas","Środek","Góra"];
  const colors=["#d8fa61","#eeeede","#fd89c6"];
  const grid=byId("audio-bands"),meters=[];
  let drag,visible=false,metersVisible=false,last=-Infinity,dirty=true;
  const cards=[],handles=[],sliders=[];
  function element(tag,parent,cls,text){
    const el=document.createElement(tag);
    if(cls) el.className=cls;
    if(text) el.textContent=text;
    parent.append(el);
    return el;
  }
  function display(values){
    const bounds=audioEdges.map(key=>values[key]);
    handles.forEach(({button,label,field},i)=>{
      const value=bounds[i],{min,max}=audioBounds(field,values);
      button.style.left=x(value)*100+"%";
      label.textContent=format(value);
      button.setAttribute("aria-valuenow",value);
      button.setAttribute("aria-valuemin",min);
      button.setAttribute("aria-valuemax",max);
      button.setAttribute("aria-valuetext",field.label+" · "+format(value));
    });
    cards.forEach(({low,high},i)=>{
      low.textContent=format(bounds[i]);
      high.textContent=format(bounds[i+1]);
    });
    for(const {slider,output,field} of sliders){
      slider.value=values[field.key];
      output.value=values[field.key]+" "+field.unit;
      slider.setAttribute("aria-valuetext",output.value);
    }
    dirty=true;
  }
  function preview(field,value){
    const {min,max}=audioBounds(field,params());
    const next={...params(),[field.key]:clamp(Math.round(value),min,max)};
    input.tune(next);
    display(next);
    return next[field.key];
  }
  function cancel(){
    const current=drag;
    drag=undefined;
    if(current?.button.hasPointerCapture(current.id)) current.button.releasePointerCapture(current.id);
    tip.hidden=true;
    input.tune();
    display(params());
  }
  function commit(field,value){
    if(value===params()[field.key]) return cancel();
    scene.set("audio",field.key,value,{fromUI:true});
  }
  const axis=element("div",panel,"split-axis");
  function positionLabels(){
    let lastRight=-1,level=0;
    for(const {button,label} of handles){
      const size=label.offsetWidth;
      const start=clamp(button.offsetLeft+button.offsetWidth/2-size/2,0,axis.clientWidth-size);
      level=start<lastRight+4?1-level:0;
      label.style.left=start-button.offsetLeft+"px";
      label.style.top=(5+level*23)+"px";
      lastRight=start+size;
    }
  }
  for(const [i,key] of audioEdges.entries()){
    const field=audioFields.find(f=>f.key===key);
    const button=element("button",axis,"split-handle"+(i===0||i===3?" edge":""));
    button.type="button";
    button.id="audio-"+key;
    button.setAttribute("role","slider");
    button.setAttribute("aria-label",field.label);
    const label=element("span",button);
    handles.push({button,label,field});
    button.onpointerdown=e=>{
      if(e.button!==0 || drag) return;
      button.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,button,value:params()[key],origin:x(params()[key]),start:e.clientX};
    };
    button.onpointermove=e=>{
      if(drag?.button!==button || e.pointerId!==drag.id) return;
      const position=drag.origin+(e.clientX-drag.start)/axis.clientWidth;
      drag.value=preview(field,hz(position));
      tip.textContent=cards.map(({range},j)=>j===i-1 || j===i?names[j]+" "+range.textContent:"").filter(Boolean).join("  ·  ");
      tip.hidden=false;
      tip.style.left=axis.offsetLeft+clamp(x(drag.value)*axis.clientWidth-tip.offsetWidth/2,0,Math.max(0,axis.clientWidth-tip.offsetWidth))+"px";
    };
    button.onpointerup=e=>{
      if(drag?.button!==button || drag.id!==e.pointerId) return;
      const value=drag.value;
      drag=undefined;
      tip.hidden=true;
      commit(field,value);
    };
    button.onlostpointercapture=()=>{if(drag?.button===button) cancel();};
    button.ondblclick=()=>commit(field,field.default);
    button.onkeydown=e=>{
      if(e.key==="Escape"){cancel();return;}
      if(drag) return;
      const {min,max}=audioBounds(field,params());
      const step=2**(e.shiftKey?1:1/12),v=params()[key];
      const next={ArrowLeft:v/step,ArrowDown:v/step,ArrowRight:v*step,ArrowUp:v*step,Home:min,End:max}[e.key];
      if(next===undefined) return;
      e.preventDefault();e.stopPropagation();
      commit(field,clamp(Math.round(next),min,max));
    };
  }
  function bandRange(heading,i){
    const range=element("span",heading);
    // A second way to select tightly spaced handles without dragging a neighbour.
    function endpoint(index){
      const link=element("button",range),handle=handles[index];
      link.type="button";
      link.title="Wybierz granicę · "+handle.field.label;
      link.onclick=()=>{handle.button.focus({preventScroll:true});panel.scrollIntoView({block:"nearest"});};
      return link;
    }
    const low=endpoint(i);
    range.append(" – ");
    const high=endpoint(i+1);
    return {range,low,high};
  }
  for(const [i,suffix] of [...audioBands,"Level"].entries()){
    const card=element("section",grid,"band-card");
    card.style.setProperty("--band",colors[i]??"var(--level)");
    const name=names[i]??"Głośność";
    const heading=element("h3",card,"",name);
    if(suffix==="Level") element("span",heading,"","Cały sygnał");
    else cards.push({...bandRange(heading,i),name:suffix.toLowerCase()});
    const meter=element("div",card,"band-meter");
    const fill=element("span",meter),peak=element("span",meter,"peak");
    meters.push({fill,peak,name:suffix.toLowerCase(),max:0,until:0});
    for(const field of audioFields.filter(f=>f.key.endsWith(suffix))){
      const label=element("label",card,"",field.label);
      const slider=element("input",label);
      slider.type="range";
      slider.id="audio-"+field.key;
      slider.min=field.min;slider.max=field.max;slider.step=field.step;
      slider.setAttribute("aria-label",name+" · "+field.label);
      const output=element("output",label);
      output.htmlFor.add(slider.id);
      sliders.push({slider,output,field});
      slider.oninput=()=>preview(field,slider.valueAsNumber);
      slider.onchange=()=>commit(field,slider.valueAsNumber);
      slider.ondblclick=()=>commit(field,field.default);
      slider.onpointercancel=cancel;
    }
  }
  scene.on("audio",cancel);
  display(params());
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.target===panel) visible=entry.isIntersecting;
      else metersVisible=entry.isIntersecting;
    }
    dirty=true;
  });
  observer.observe(panel);
  observer.observe(grid);
  new ResizeObserver(()=>{dirty=true;}).observe(canvas);

  // Both axes share frequency. Spectrum height is in dB, CV lines use 0–1.
  let peaks,holds,frequencies,previousDpr,lastLive=false;
  function paint(now){
    if(!(visible || metersVisible) || document.hidden || now-last<1000/30 || byId("inputs-workspace").hidden) return;
    last=now;
    // The cards can stay in view when the chart has scrolled off the laptop.
    if(metersVisible) for(const meter of meters){
      const level=input.signals[meter.name];
      if(level>=meter.max || now>=meter.until){meter.max=level;meter.until=now+1000;}
      meter.fill.style.transform="scaleX("+level+")";
      meter.peak.style.left=meter.max*99+"%";
    }
    if(!visible) return;
    const spectrum=input.spectrum();
    const dpr=window.devicePixelRatio;
    if(!dirty && !spectrum && !lastLive && previousDpr===dpr) return;
    if(dirty || previousDpr!==dpr) positionLabels();
    dirty=false;
    const full=canvas.clientWidth,w=axis.clientWidth,h=canvas.clientHeight,top=31,bottom=h-28;
    if(!w) return;
    if(canvas.width!==Math.round(full*dpr) || canvas.height!==Math.round(h*dpr) || !peaks){
      canvas.width=Math.round(full*dpr);canvas.height=Math.round(h*dpr);
      peaks=new Float32Array(w);holds=new Float64Array(w);
      frequencies=Float32Array.from({length:w+1},(_,i)=>hz(i/w));
      previousDpr=dpr;
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.fillStyle="#10110f";ctx.fillRect(0,0,full,h);
    ctx.save();
    ctx.translate(axis.offsetLeft,0);
    const y=n=>bottom-n*(bottom-top);
    // The canvas edges in axis coordinates: background, grid and tints fill the margins too.
    const L=-axis.offsetLeft,R=full-axis.offsetLeft;
    const limits=handles.map(({button})=>x(Number(button.getAttribute("aria-valuenow")))*w);
    // An edge at 20 Hz or 20 kHz hands its margin to the outer band instead of the hatch.
    const spans=[limits[0]<=0?L:limits[0],limits[1],limits[2],limits[3]>=w?R:limits[3]];
    const line=(x1,y1,x2,y2,c)=>{
      ctx.strokeStyle=c;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
    };
    ctx.font="11px ui-monospace,Consolas,monospace";
    ctx.textAlign="center";
    const ticks=[30,50,100,200,500,1000,2000,5000,10000].filter(f=>w>=470 || ![30,200,2000].includes(f));
    for(const f of ticks){
      const xx=Math.round(x(f)*w)+.5;
      line(xx,top,xx,h,"#ffffff0d");
    }
    for(let i=0;i<=6;i++) line(L,Math.round(y(i/6))+.5,R,Math.round(y(i/6))+.5,"#ffffff14");
    const bin=input.binHz();
    const trace=new Path2D(),peakLine=new Path2D();
    for(let i=0;i<w;i++){
      let level=0;
      if(spectrum){
        const lo=frequencies[i]/bin,hi=frequencies[i+1]/bin;
        const k=Math.floor(lo),a=Math.max(-120,spectrum[k]??-120),b=Math.max(-120,spectrum[k+1]??-120);
        let db=a+(lo-k)*(b-a);
        for(let j=k+1;j<=hi && j<spectrum.length;j++) db=Math.max(db,spectrum[j]);
        level=clamp(1+db/72,0,1);
      }
      if(!spectrum || level>=peaks[i] || now>=holds[i]){
        peaks[i]=level;holds[i]=now+1000;
      }
      trace.lineTo(i,y(level));peakLine.lineTo(i,y(peaks[i]));
    }
    const area=new Path2D(trace);
    area.lineTo(w,bottom);area.lineTo(0,bottom);area.closePath();
    for(let i=-1;i<=3;i++){
      const left=limits[i]??0,right=limits[i+1]??w;
      const fillLeft=spans[i]??L,fillRight=spans[i+1]??R;
      if(fillRight<=fillLeft) continue;
      const card=cards[i],color=colors[i]??"#919286";
      ctx.save();
      ctx.beginPath();ctx.rect(fillLeft,0,fillRight-fillLeft,h);ctx.clip();
      ctx.fillStyle=color+"0b";ctx.fillRect(fillLeft,0,fillRight-fillLeft,h);
      if(!card){
        for(let s=Math.floor((fillLeft-h)/8)*8;s<fillRight;s+=8) line(s,h,s+h,0,"#ffffff12");
      }
      if(spectrum){
        const gradient=ctx.createLinearGradient(0,top,0,bottom);
        gradient.addColorStop(0,color+"90");gradient.addColorStop(1,color+"11");
        ctx.fillStyle=gradient;ctx.fill(area);
        ctx.strokeStyle=color;ctx.stroke(trace);
        ctx.setLineDash([3,4]);ctx.strokeStyle=color+"80";ctx.stroke(peakLine);ctx.setLineDash([]);
      }
      if(card){
        const level=input.signals[card.name];
        const title=names[i].toLocaleUpperCase("pl-PL"),tw=ctx.measureText(title).width+14;
        ctx.lineWidth=2;
        line(left+3,y(level),right-3,y(level),color);
        if(tw<right-left){
          ctx.fillStyle="#0e0f0cdd";ctx.fillRect((left+right-tw)/2,bottom-27,tw,19);
          ctx.fillStyle=color;ctx.fillText(title,(left+right)/2,bottom-14);
        }
      }
      ctx.restore();
    }
    // Hz labels go last so the tints and hatch that now reach the bottom strip stay behind them.
    ctx.fillStyle="#a9aa99";
    for(const f of ticks) ctx.fillText(f>=1000?f/1000+"k":String(f),Math.round(x(f)*w)+.5,h-9);
    ctx.restore();
    ctx.font="11px ui-monospace,Consolas,monospace";
    ctx.textAlign="right";
    ctx.fillStyle="#a9aa99";
    for(let i=1;i<6;i++) ctx.fillText("−"+12*i+" dB",full-6,y(1-i/6)-3);
    lastLive=!!spectrum;
  }
  return {paint};
}
