"use strict";

// Only the range and rate belong to the scene. The player owns time and pause.
function createClipControls(parent,video,id,feedback){
  const params=scene.params(id);
  const controls=document.createElement("div");
  controls.className="clip-controls";
  controls.innerHTML=`
    <div class="clip-axis">
      <input type="range" class="clip-position" aria-label="Pozycja klipu">
      <input type="range" class="clip-in" aria-label="Początek zakresu">
      <input type="range" class="clip-out" aria-label="Koniec zakresu">
    </div>
    <div class="clip-times"><span></span><output></output><span></span></div>
    <div class="clip-buttons">
      <button title="Skocz na początek zakresu">⏮</button><button class="clip-play"></button>
      <button>[ Początek</button><button>Koniec ]</button>
      <span><button aria-pressed="true" title="Do przodu">▶</button><button aria-disabled="true" title="Wstecz">◀</button><button aria-disabled="true" title="Ping-pong">⇄</button></span>
    </div>
    <label>Prędkość <input type="range" min="-2" max="2" step="0.01"><output></output></label>
    <small>Dźwięk klipu · w Audio wybierz „Klip ${id.slice(-1)}”</small>`;
  parent.append(controls);
  const [position,left,right,rate]=controls.querySelectorAll("input");
  const [back,play,markIn,markOut,forward,reverse,ping]=controls.querySelectorAll("button");
  const [low,clock,high]=controls.querySelector(".clip-times").children;
  const speed=controls.querySelector("label output");
  const time=t=>Math.floor(t/60)+":"+String(Math.floor(t%60)).padStart(2,"0")+","+Math.floor(t*10%10);
  const set=(key,value)=>scene.set(id,key,value,{fromUI:true});
  let start,end,duration,paused=video.paused,scrubbing=false;
  function paint(){
    const t=video.currentTime;
    if(!scrubbing) position.value=t;
    const label=time(t)+" / "+time(duration);
    if(clock.value!==label) clock.value=label;
  }
  const emptyRange="Pusty zakres. Odtwarzam cały klip.";
  function update(){
    // A replacement may be shorter. Its duration must not rewrite the saved range.
    duration=Number.isFinite(video.duration)?video.duration:0;
    start=Math.min(params.clipIn,duration);
    end=Math.min(params.clipOut||duration,duration);
    if(duration && start>=end){
      start=0;end=duration;
      feedback.textContent=emptyRange;
    }else if(feedback.textContent===emptyRange) feedback.textContent="";
    for(const input of [position,left,right]){
      input.min=0;input.max=duration;input.step=.001;input.disabled=!duration;
    }
    left.value=start;right.value=end;
    low.textContent=time(start);high.textContent=time(end);
    controls.style.setProperty("--in",100*start/(duration||1)+"%");
    controls.style.setProperty("--out",100*end/(duration||1)+"%");
    video.preservesPitch=true;
    video.playbackRate=params.clipSpeed;
    rate.value=Math.log2(params.clipSpeed);
    speed.value=params.clipSpeed.toFixed(2).replace(".",",")+"×";
    if(duration && (video.currentTime<start || video.currentTime>=end)) video.currentTime=start;
    paint();
  }
  function resume(){
    video.play().catch(()=>{paused=true;labelPlay();feedback.textContent="Nie udało się wznowić klipu.";});
  }
  function tick(){
    if(!paused && !scrubbing && end && !video.seeking && (video.ended || video.currentTime>=end)){
      video.currentTime=start;
      if(video.paused) resume();
    }
    paint();
  }
  function labelPlay(){
    play.textContent=paused?"▶":"❚❚";
    play.title=paused?"Wznów":"Pauza";
    play.setAttribute("aria-label",play.title);
  }
  function mark(key,value){
    const t=Math.round(value*1000)/1000;
    if(key==="clipIn" ? t<end : t>start){
      // Commit the visible pair atomically, including after an empty-range fallback.
      const clipIn=key==="clipIn"?t:start;
      const out=key==="clipOut"?t:end;
      scene.edit(id,m=>Object.assign(m.params,{clipIn,clipOut:out>=duration?0:out}));
    }
    update();
  }
  rate.oninput=()=>{
    const s=rate.valueAsNumber;
    const value=Math.abs(s)<.05?1:Math.round(1000*2**s)/1000;
    set("clipSpeed",value);
    video.playbackRate=value;
    speed.value=value.toFixed(2).replace(".",",")+"×";
  };
  rate.onchange=()=>{rate.value=Math.log2(params.clipSpeed);};
  rate.ondblclick=()=>{set("clipSpeed",1);update();};
  left.oninput=()=>mark("clipIn",left.valueAsNumber);
  right.oninput=()=>mark("clipOut",right.valueAsNumber);
  markIn.onclick=()=>mark("clipIn",video.currentTime);
  markOut.onclick=()=>mark("clipOut",video.currentTime);
  position.onpointerdown=()=>{
    scrubbing=true;
    window.addEventListener("pointerup",()=>{scrubbing=false;},{once:true});
  };
  position.oninput=()=>{video.currentTime=position.valueAsNumber;};
  position.onchange=position.onpointercancel=position.onlostpointercapture=()=>{scrubbing=false;};
  back.onclick=()=>{video.currentTime=start;};
  play.onclick=()=>{
    paused=!paused;
    if(paused) video.pause();
    else{
      if(video.currentTime<start || video.currentTime>=end) video.currentTime=start;
      resume();
    }
    labelPlay();
  };
  reverse.onclick=ping.onclick=()=>{feedback.textContent="Odtwarzanie wstecz i ping-pong jeszcze niedostępne.";};
  forward.onclick=()=>{feedback.textContent="";};
  video.onended=tick;
  video.ondurationchange=update;
  labelPlay();
  update();
  return {update,tick,dispose(){
    video.onended=video.ondurationchange=null;
    controls.remove();
  }};
}
