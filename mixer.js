"use strict";

const byId = (id) => document.getElementById(id);
const output = byId("output");
const ctx = output.getContext("2d", { alpha: false });
let {width,height}=signalRaster;
output.width=width;
output.height=height;
const gpuCanvas = byId("gpu");
gpuCanvas.width=width;
gpuCanvas.height=height;
const monitorCanvas=gpuCanvas.cloneNode(false);
monitorCanvas.id="program-monitor";
monitorCanvas.style.aspectRatio="16 / 9";
gpuCanvas.after(monitorCanvas);
const showMonitor=createProgramSurface(monitorCanvas);
const meter=createRasterMeter();
let videoEngine;
let patch;
let analogDesk;
let programCanvas = output;
let activeWorkspace = "inputs";
let refreshChain;

const brand=document.querySelector(".brand");
const logoMotion=matchMedia("(hover:hover) and (prefers-reduced-motion:no-preference)");
brand.addEventListener("pointerenter",()=>{
  if(logoMotion.matches) brand.classList.add("glitching");
});
brand.addEventListener("animationend",event=>{
  if(event.animationName==="brand-split") brand.classList.remove("glitching");
});
logoMotion.addEventListener("change",()=>brand.classList.remove("glitching"));

const workspaceTabs = [
  { button: byId("inputs-tab"), panel: byId("inputs-workspace"), id: "inputs" },
  { button: byId("mixer-tab"), panel: byId("mixer-workspace"), id: "mixer" },
  { button: byId("glitch-tab"), panel: byId("glitch-workspace"), id: "glitch" }
];
const workspaceNav = workspaceTabs[0].button.parentElement;

function selectWorkspace(id) {
  activeWorkspace = id;
  workspaceNav.dispatchEvent(new Event("workspacechange"));
  for (const tab of workspaceTabs) {
    const active = tab.id === id;
    tab.button.setAttribute("aria-selected", String(active));
    tab.button.tabIndex = active ? 0 : -1;
    tab.panel.hidden = !active;
  }
}

workspaceTabs.forEach(({ button, id }, index) => {
  button.onclick = () => selectWorkspace(id);
  button.onkeydown = (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const count = workspaceTabs.length;
    const next = event.key === "Home" ? 0 : event.key === "End" ? count - 1 :
      (index + (event.key === "ArrowRight" ? 1 : -1) + count) % count;
    selectWorkspace(workspaceTabs[next].id);
    workspaceTabs[next].button.focus();
  };
});

function useFallback(message) {
  patch = undefined;
  byId("scene-bar").hidden=true;
  byId("scene-notice").textContent="Tryb 2D · sceny wymagają WebGL2.";
  programCanvas = output;
  output.hidden = false;
  monitorCanvas.hidden = true;
  byId("patch").hidden = true;
  workspaceNav.hidden = true;
  byId("analog-desk").hidden = true;
  selectWorkspace("inputs");
  refreshChain?.();
  byId("blend-label").hidden = false;
  byId("signal-panel").hidden = true;
  byId("mask-controls").hidden = true;
  byId("fallback-controls").hidden = false;
  byId("engine-feedback").textContent = message;
  for (const [id, limit] of [["blend", 4], ["mask", 4]]) {
    const select = byId(id);
    [...select.options].slice(limit).forEach((option) => { option.disabled = true; });
    if (select.selectedIndex >= limit) select.selectedIndex = 0;
  }
  for (const picker of document.querySelectorAll(".source-type")) {
    for (const option of picker.querySelectorAll('[value="program"],[value="copy-a"]')) {
      if (picker.value === option.value) {
        picker.value = "generator";
        picker.dispatchEvent(new Event("change"));
      }
      option.remove();
    }
  }
}

function createWorkingEngine(){
  const core=createVideoEngine(gpuCanvas,{
    units:signalRaster,meter,
    forceRGBA8: new URLSearchParams(location.search).get("history") === "rgba8"
  });
  return Object.assign(core,window.engine);
}

function setupEngine() {
  videoEngine=createWorkingEngine();
  meter.reset();
  analogDesk ??= createAnalogDesk(() => videoEngine.clearAnalog());
  patch ??= createPatchControls({
    render: (...args) => videoEngine.render(...args),
    clearFeedback: (...args) => videoEngine.clearFeedback(...args)
  }, analogDesk);
  workspaceNav.hidden = false;
  byId("analog-desk").hidden = false;
  selectWorkspace(activeWorkspace);
  refreshChain?.();
  programCanvas = monitorCanvas;
  output.hidden = true;
  monitorCanvas.hidden = false;
  byId("patch").hidden = false;
  byId("signal-panel").hidden = false;
  byId("fallback-controls").hidden = true;
  byId("engine-feedback").textContent = "";
}

try {
  setupEngine();
  gpuCanvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    byId("engine-feedback").textContent = "Utracono kontekst GPU. Oczekiwanie na przywrócenie.";
  });
  gpuCanvas.addEventListener("webglcontextrestored", () => {
    try {
      setupEngine();
    } catch (error) {
      console.error(error);
      useFallback("Nie udało się przywrócić WebGL2. Działa podstawowy mikser.");
    }
  });
} catch (error) {
  console.warn(error);
  useFallback("WebGL2 jest niedostępny. Działa podstawowy mikser.");
}
const scratch = document.createElement("canvas");
scratch.width = width;
scratch.height = height;
const snapshot = scratch.getContext("2d");
const range = (id) => Number(byId(id).value) / 100;

function drawGenerator(context, shape, time, pulse, second, settings) {
  const { width: w, height: h } = context.canvas;
  const color = `hsl(${settings.hue} 92% 67%)`;
  const glow = context.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * .6);
  glow.addColorStop(0, second ? "#44152f" : "#283318");
  glow.addColorStop(1, "#090b09");
  context.fillStyle = glow;
  context.fillRect(0, 0, w, h);
  context.strokeStyle = color;
  context.lineWidth = w / 420;
  context.save();
  context.translate(w / 2, h / 2);
  context.rotate(settings.angle * Math.PI / 180);
  context.scale(settings.scale, settings.scale);
  if (shape === "tunnel") {
    context.rotate(Math.sin(time * .45) * .32);
    for (let i = 0; i < 16; i++) {
      const size = ((((i + time * (1.3 + pulse)) % 16) + 16) % 16) / 16;
      const radius = w * size ** 2 * .7;
      context.globalAlpha = .25 + size * .65;
      context.strokeRect(-radius, -radius * .55, radius * 2, radius * 1.1);
    }
  } else if (shape === "rings") {
    for (let i = 1; i <= 11; i++) {
      const radius = h * i / 21 * (1 + pulse * .32);
      context.beginPath();
      context.ellipse(Math.sin(time + i * .48) * w * .065, 0, radius, radius * .62, time * .24 + i * .12, 0, Math.PI * 2);
      context.stroke();
    }
  } else if (shape === "polygon") {
    const sides = settings.sides;
    context.rotate(time * .35);
    for (let ring = 1; ring <= 7; ring++) {
      const radius = h * ring / 15 * (1 + pulse * .32);
      context.beginPath();
      for (let corner = 0; corner < sides; corner++) {
        const angle = corner / sides * Math.PI * 2;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (corner === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.closePath();
      context.stroke();
    }
  } else {
    context.rotate(-.43 + Math.sin(time) * .13);
    for (let i = -10; i <= 10; i++) {
      const x = (i + (time * .65) % 1) * w / 12;
      context.globalAlpha = .55;
      context.fillStyle = color;
      context.fillRect(x, -w, w * (.025 + pulse * .032), w * 2);
    }
  }
  context.restore();
}

const audioInput=createAudioInput();
const audioSplitter=createAudioSplitter(audioInput);

function setupChannel(panel) {
  const picker = panel.querySelector(".source-type");
  picker.add(new Option("Czarny sygnał", "black"));
  const controls = panel.querySelector(".source-options");
  const feedback = panel.querySelector(".feedback");
  const preview = panel.querySelector("canvas");
  const frame = document.createElement("canvas");
  frame.width = width;
  frame.height = height;
  const frameContext = frame.getContext("2d", { alpha: false });
  const previewContext = preview.getContext("2d", { alpha: false });
  const second = panel.dataset.channel === "b";
  const shapeLayers = createShapeLayers(panel, width, height, second);
  const sourceId=PoswiataModules.sourceIds[Number(second)];
  const sourceState=scene.modules[sourceId];
  const synth=sourceState.params;
  shapeLayers.refresh();
  const overlayLabel = document.createElement("label");
  const overlay = document.createElement("input");
  overlay.type = "checkbox";
  overlayLabel.append("Nałóż kształty na źródło", overlay);
  const editor = panel.querySelector(".shape-editor");
  editor.insertBefore(overlayLabel, editor.children[1]);
  if (patch) {
    picker.add(new Option("Powrót Program", "program"));
    if (second) picker.add(new Option("Kopia wejścia A", "copy-a"));
  }
  let video=sceneMedia.player();
  const editSource=(key,value)=>scene.set(sourceId,key,value,{fromUI:true});
  overlay.onchange=()=>editSource("overlay",overlay.checked);
  let synthTime = 0;
  let previousTime;
  let revision=0,clip,lastFrame,picture,playing;
  // Build half-resolution levels before the final fractional resize.
  // Bilinear sampling at half size averages a 2x2 footprint at each level.
  const levels=[];
  function fit(ctx,image,w,h){
    const scale=Math.min(width/w,height/h);
    const destWidth=w*scale,destHeight=h*scale;
    let level=0;
    while(w>=2*destWidth&&h>=2*destHeight){
      const ctx2=levels[level++]??=document.createElement("canvas").getContext("2d");
      w=Math.ceil(w/2);
      h=Math.ceil(h/2);
      if(ctx2.canvas.width!==w) ctx2.canvas.width=w;
      if(ctx2.canvas.height!==h) ctx2.canvas.height=h;
      ctx2.globalCompositeOperation="copy";
      ctx2.drawImage(image,0,0,w,h);
      image=ctx2.canvas;
    }
    ctx.imageSmoothingQuality=scale<1?"high":"low";
    ctx.drawImage(image,(width-destWidth)/2,(height-destHeight)/2,destWidth,destHeight);
  }
  // A generic display name is not an identity. Bind only the current track
  // to scenes saved with it or explicitly reconnected by the operator.
  let capture,waitingFor;
  function replaceVideo(ready){
    capture=null;
    const next=ready?.video,media=next && ready?.ref.media;
    picture?.releaseImage();
    picture=ready?.bitmap?ready:null;
    playing=ready?.ref;
    revision++;
    clip?.dispose();
    clip=lastFrame=null;
    audioInput.setClip(second?"B":"A",media?next:null,media?.name);
    sceneMedia.dispose(video);
    video=next??sceneMedia.player();
    if(media){
      const cache=document.createElement("canvas");
      cache.width=width;cache.height=height;
      lastFrame=cache.getContext("2d",{alpha:false});
      clip=createClipControls(controls,video,sourceId,feedback);
    }
  }
  async function startMedia(request){
    const current=++revision;
    feedback.textContent="";
    try{
      const ready=await sceneMedia.prepare(request);
      if(current!==revision){sceneMedia.discard(ready);return;}
      replaceVideo(ready);
      if(ready.ref.display){
        const track=video.srcObject.getVideoTracks()[0];
        capture={track,ids:new Set(waitingFor?[waitingFor]:[])};
        waitingFor=null;
        track.onended=()=>{
          if(capture?.track===track) stopScreen();
        };
      }
      scene.edit(sourceId,state=>Object.assign(state,ready.ref));
      refreshPool?.();
      if(capture) screenControls();
    } catch {
      if(current===revision) refreshPool?.();
      if(current===revision) feedback.textContent=request.type==="screen"?"Nie udostępniono ekranu.":request.type==="image"?"Nie udało się otworzyć obrazu.":request.file?"Nie udało się odtworzyć pliku wideo.":
        "Brak dostępu do wejścia wideo. Sprawdź uprawnienia i urządzenie.";
    }
  }

  function stopScreen(){
    const ids=capture?.ids;
    replaceVideo();
    waitingFor=ids?.has(byId("scene-picker").value)?byId("scene-picker").value:null;
    screenControls();
    feedback.textContent="Udostępnianie zakończone. Kanał jest czarny.";
  }
  function screenControls(){
    const label=sourceState.display?.label;
    const status=document.createElement("div"),buttons=document.createElement("div");
    const choose=document.createElement("button"),stop=document.createElement("button");
    const hint=document.createElement("small");
    status.className="display-status";
    buttons.className="display-actions";
    hint.textContent="Scena pamięta tylko nazwę. Przy ponownym wyborze Chrome poprosi o zgodę.";
    status.textContent=capture?"● "+label:label?"Scena oczekuje okna „"+label+"”.":"Brak udostępnionego ekranu.";
    choose.textContent=!capture && label?"Wskaż ekran…":"Wybierz ekran…";
    choose.title=choose.textContent;
    choose.onclick=async()=>{
      choose.disabled=true;
      await startMedia({type:"screen"});
      choose.disabled=false;
    };
    stop.textContent=capture?"Zatrzymaj":"Zostaw czarny";
    stop.onclick=()=>{
      if(capture) stopScreen();
      else{
        scene.edit(sourceId,state=>{delete state.display;state.params.overlay=false;state.params.source="black";});
        picker.value="black";overlay.checked=false;showSource();
      }
    };
    buttons.append(choose);
    if(capture || label) buttons.append(stop);
    controls.replaceChildren(status,buttons,hint);
  }

  let refreshPool;
  sceneMedia.watch(()=>refreshPool?.());
  function filePicker(){
    const row=document.createElement("label"),list=document.createElement("select");
    const add=document.createElement("button"),input=document.createElement("input");
    input.type="file";
    input.hidden=true;
    const type=synth.source,image=type==="image";
    input.accept=image?"image/*":"video/*";
    add.textContent="Dodaj";
    add.title=image?"Dodaj obraz…":"Dodaj klip…";
    add.onclick=()=>input.click();
    input.onchange=()=>{
      const file=input.files[0];
      input.value="";
      if(file) return startMedia({file,type});
    };
    refreshPool=()=>{
      const files=sceneMedia.list(type);
      const selected=files.indexOf(sceneMedia.find(sourceState.media,type));
      list.replaceChildren(new Option(selected<0 && sourceState.media?.name||"Wybierz z puli…",""),
        ...files.map((f,i)=>new Option(f.name,String(i))));
      list.selectedIndex=selected+1;
      list.options[0].disabled=true;
      list.disabled=!files.length;
      list.onchange=()=>startMedia({file:files[list.value],type,pooled:true});
    };
    refreshPool();
    row.className="media-picker";
    row.append(image?"Obraz":"Klip",list);
    const group=document.createElement("div");
    group.className="media-row";
    group.append(row,add,input);
    controls.prepend(group);
  }

  function showSource(ready) {
    refreshPool=null;
    controls.replaceChildren();
    feedback.textContent = "";
    replaceVideo(ready);
    overlayLabel.hidden = ["shapes", "program"].includes(picker.value);
    if (["shapes", "program", "copy-a", "black"].includes(picker.value)) return;
    if (picker.value === "generator") {
      const label = document.createElement("label");
      const select = document.createElement("select");
      select.add(new Option("Tunel", "tunnel"));
      select.add(new Option("Pierścienie", "rings"));
      select.add(new Option("Pasy", "stripes"));
      select.add(new Option("Wielokąty", "polygon"));
      select.value = synth.generator;
      select.onchange = () => { editSource("generator",select.value); };
      label.append("Kształt", select);
      controls.append(label);
      const settings = document.createElement("details");
      const summary = document.createElement("summary");
      summary.textContent = "Parametry syntezatora";
      settings.append(summary);
      for (const [key, title, min, max, step] of [
        ["hue", "Barwa °", 0, 360, 1], ["speed", "Prędkość", -4, 4, .01],
        ["scale", "Skala", .1, 3, .01], ["angle", "Obrót °", -180, 180, 1],
        ["sides", "Boki wielokąta", 3, 16, 1]
      ]) {
        const field = document.createElement("label");
        const knob = document.createElement("input");
        knob.type = "range";
        knob.min = min;
        knob.max = max;
        knob.step = step;
        knob.value = synth[key];
        knob.oninput = () => { editSource(key,knob.valueAsNumber); };
        field.append(title, knob);
        settings.append(field);
      }
      controls.append(settings);
    } else if (picker.value === "file" || picker.value === "image") {
      filePicker();
    } else if(picker.value==="screen") {
      screenControls();
    } else {
      const select = document.createElement("select");
      select.setAttribute("aria-label", "Urządzenie wideo");
      select.add(new Option("Kamera domyślna", ""));
      const button = document.createElement("button");
      button.textContent = "Uruchom wejście";

      sceneMedia.cameras(select).catch(()=>{});
      button.onclick=async()=>{
        button.disabled=true;
        await startMedia({deviceId:select.value});
        button.disabled=false;
        sceneMedia.cameras(select).catch(()=>{});
      };
      controls.append(select,button);
    }
  }

  picker.onchange = () => {waitingFor=null;editSource("source",picker.value);showSource();};
  scene.on(sourceId,(_, {key,fromUI,prepared,screenId})=>{
    if(fromUI || key==="enabled") return;
    if(!key) shapeLayers.refresh();
    overlay.checked=synth.overlay;
    if(!key) revision++;
    const resetScreen=synth.source==="screen" && !key &&
      !(capture?.track.readyState==="live" && capture.ids.has(screenId) && playing.display.label===sourceState.display?.label);
    if(!key || key==="source") waitingFor=resetScreen?screenId:null;
    const changedFile=["file","image"].includes(synth.source) && !key &&
      !sceneMedia.matches(video,{params:synth,...playing},sourceState,picture);
    if(prepared?.[sourceId] || picker.value!==synth.source || synth.source==="generator" || changedFile || resetScreen){
      picker.value=synth.source;
      showSource(prepared?.[sourceId]);
    }else if(clip && (!key || key.startsWith("clip"))) clip.update();
  });
  showSource();

  return {
    resize(){
      levels.length=0;
      for(const canvas of [frame,shapeLayers.mask,lastFrame?.canvas]){
        if(!canvas) continue;
        canvas.width=width;
        canvas.height=height;
      }
      shapeLayers.mask.getContext("2d").setTransform(width/signalRaster.width,0,0,height/signalRaster.height,0,0);
    },
    bindScreen:id=>capture?.ids.add(id),
    matches:wanted=>sceneMedia.matches(video,sourceState,wanted,picture),
    matte: shapeLayers.mask,
    shapeLayers,
    get frame() {
      if (synth.source === "program") return null;
      if (synth.source === "copy-a" && (!synth.overlay || !shapeLayers.hasVisible || !channelA.frame)) return channelA.frame;
      return frame;
    },
    drawReturn(canvas) {
      if (this.frame === null) previewContext.drawImage(canvas, 0, 0, preview.width, preview.height);
    },
    render(time, signals, copy) {
      const delta = Math.min(.25, time - (previousTime ?? time));
      previousTime = time;
      const needsMatte = scene.params("mikser").mask === (second ? "shape-b" : "shape-a");
      if (synth.source === "program") {
        shapeLayers.render(null, delta, signals, needsMatte);
        return;
      }
      if (synth.source === "copy-a") {
        if (!copy || !synth.overlay || !shapeLayers.hasVisible) {
          shapeLayers.render(null, delta, signals, needsMatte);
          if (copy) previewContext.drawImage(copy, 0, 0, preview.width, preview.height);
          return;
        }
        frameContext.drawImage(copy, 0, 0);
      } else if (synth.source === "generator") {
        synthTime += delta * synth.speed;
        drawGenerator(frameContext, synth.generator, synthTime, signals.level, second, synth);
      } else {
        frameContext.fillStyle = "#000";
        frameContext.fillRect(0, 0, width, height);
        if(picture){
          const {bitmap}=picture;
          fit(frameContext,bitmap,bitmap.width,bitmap.height);
        }else if(clip){
          // Keep the clean source, independent of animated overlays, across a seek.
          if(video.readyState>=2 && !video.seeking && video.videoWidth){
            fit(lastFrame,video,video.videoWidth,video.videoHeight);
          }
          frameContext.drawImage(lastFrame.canvas,0,0);
          clip.tick();
        }else if(video.readyState>=2 && video.videoWidth){
          fit(frameContext,video,video.videoWidth,video.videoHeight);
        }
      }
      const offline=synth.source==="screen" && !capture;
      const visibleContext = !offline && (synth.source === "shapes" || synth.overlay) ? frameContext : null;
      // Shapes retain their original logical coordinate space and phases.
      if(visibleContext){
        frameContext.save();
        frameContext.scale(width/signalRaster.width,height/signalRaster.height);
      }
      shapeLayers.render(visibleContext, delta, signals, needsMatte);
      if(visibleContext) frameContext.restore();
      previewContext.drawImage(frame, 0, 0, preview.width, preview.height);
    }
  };
}

const [channelA, channelB] = [...document.querySelectorAll(".source")].map(setupChannel);
refreshChain=createModuleChain();
const sceneBar=patch?createSceneBar([channelA,channelB]):null;
let pulse=0;

const popoutButton = byId("popout");
const outputFeedback = byId("output-feedback");
let detachedOutput;
let animationWindow = window;
let animationFrame;
const signalClock = createSignalClock();

// The popup is the primary output unless the page monitor is fullscreen.
// Resizing either view never changes the scene or rebuilds input controls.
function primaryArea(raster){
  const target=document.fullscreenElement===monitorCanvas||!detachedOutput||detachedOutput.popup.closed
    ?monitorCanvas:detachedOutput.canvas;
  return outputArea(target,raster);
}

function canAllocateRaster({width,height}){
  const gl=gpuCanvas.getContext("webgl2");
  return !!gl&&!gl.isContextLost()&&Math.max(width,height)<=gl.getParameter(gl.MAX_TEXTURE_SIZE);
}

function rebuildRaster(w,h){
  if(!patch) throw Error("Zmiana rastra wymaga WebGL2");
  if(!canAllocateRaster({width:w,height:h}))
    throw Error("Raster niedostępny na tym GPU");
  videoEngine.dispose();
  meter.reset();
  width=gpuCanvas.width=w;
  height=gpuCanvas.height=h;
  for(const channel of [channelA,channelB]) channel.resize();
  // Keep the handle used by raster settings and its subscription stable.
  Object.assign(videoEngine,createWorkingEngine());
  signalClock.pause();
}

const rasterControl=createRasterControl(primaryArea,rebuildRaster,meter.stats,canAllocateRaster);
const engine=window.engine=rasterControl.api;
if(patch){
  Object.assign(videoEngine,engine);
  rasterControl.refresh();
}
function watchOutput(canvas){
  const owner=canvas.ownerDocument.defaultView;
  const observer=new ResizeObserver(rasterControl.changed);
  observer.observe(canvas);
  owner.addEventListener("resize",rasterControl.changed);
  canvas.ownerDocument.addEventListener("fullscreenchange",rasterControl.changed);
  let dpr;
  function followDpr(){
    rasterControl.changed();
    dpr=owner.matchMedia("(resolution: "+owner.devicePixelRatio+"dppx)");
    dpr.addEventListener("change",followDpr,{once:true});
  }
  followDpr();
  return ()=>{
    observer.disconnect();
    owner.removeEventListener("resize",rasterControl.changed);
    canvas.ownerDocument.removeEventListener("fullscreenchange",rasterControl.changed);
    dpr.removeEventListener("change",followDpr);
  };
}
if(patch) watchOutput(monitorCanvas);

async function toggleFullscreen(canvas) {
  const owner = canvas.ownerDocument;
  try {
    if (owner.fullscreenElement) await owner.exitFullscreen();
    else await canvas.requestFullscreen();
  } catch {
    outputFeedback.textContent = "Tryb pełnoekranowy jest niedostępny.";
  }
}

byId("fullscreen").onclick = () => toggleFullscreen(programCanvas);

function forgetOutput(popup) {
  if (detachedOutput?.popup !== popup) return;
  detachedOutput.unwatch?.();
  detachedOutput = undefined;
  if(patch) rasterControl.changed();
  popoutButton.textContent = "Osobne okno ↗";
  scheduleFrame();
}

popoutButton.onclick = () => {
  outputFeedback.textContent = "";
  if (detachedOutput && !detachedOutput.popup.closed) {
    detachedOutput.popup.focus();
    return;
  }

  const popup = window.open("", "_blank", "popup,width=960,height=540");
  if (!popup || popup.closed) {
    outputFeedback.textContent = "Przeglądarka zablokowała osobne okno. Zezwól na wyskakujące okna i spróbuj ponownie.";
    return;
  }

  const doc = popup.document;
  doc.documentElement.lang = "pl";
  doc.title = "Poświata — wyjście programu";
  doc.body.style.cssText = "margin:0;height:100dvh;background:#000;overflow:hidden";
  const canvas = doc.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.style.cssText = "display:block;width:100%;height:100%;object-fit:contain";
  canvas.setAttribute("aria-label", "Wyjście programu Poświaty");
  canvas.title = "Kliknij dwukrotnie, aby przełączyć pełny ekran";
  canvas.ondblclick = () => toggleFullscreen(canvas);
  doc.onkeydown = (event) => {
    if (event.target?.closest?.("input,textarea,[contenteditable=true]")) return;
    if (event.key.toLowerCase() === "f" && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
      toggleFullscreen(canvas);
    }
  };
  doc.body.replaceChildren(canvas);

  const context = patch?canvas.getContext("webgl2",{alpha:false,antialias:false,preserveDrawingBuffer:true})
    :canvas.getContext("2d", { alpha: false });
  if (!context) {
    popup.close();
    outputFeedback.textContent = "Nie udało się uruchomić obrazu w osobnym oknie.";
    return;
  }
  detachedOutput = {popup,canvas,context};
  if(patch){
    detachedOutput.show=createProgramSurface(canvas);
    detachedOutput.unwatch=watchOutput(canvas);
    rasterControl.changed();
  }
  popoutButton.textContent = "Pokaż okno wyjścia ↗";
  popup.addEventListener("pagehide", () => forgetOutput(popup), { once: true });
  doc.addEventListener("visibilitychange", scheduleFrame);
  scheduleFrame();
};

function scheduleFrame() {
  if (animationFrame !== undefined) animationWindow.cancelAnimationFrame(animationFrame);
  const popup = detachedOutput?.popup;
  animationWindow = document.hidden && popup && !popup.closed && !popup.document.hidden ? popup : window;
  if (animationWindow.document.hidden) {
    animationFrame = undefined;
    signalClock.pause();
    return;
  }
  animationFrame = animationWindow.requestAnimationFrame(render);
}

document.addEventListener("visibilitychange", scheduleFrame);
window.addEventListener("pagehide", () => {
  const popup = detachedOutput?.popup;
  if (popup && !popup.closed) popup.close();
});

for (const key of ["glitch","scan"]) {
  byId(key).oninput=event=>{scene.set("mikser",key,event.target.valueAsNumber,{fromUI:true});};
}
for (const key of ["mask","blend"]) {
  byId(key).addEventListener("change",event=>{scene.set("mikser",key,event.target.value,{fromUI:true});});
}
scene.on("mikser",({params},{fromUI})=>{
  if(fromUI) return;
  for(const key of ["crossfade","glitch","scan","mask","blend"]) byId(key).value=params[key];
  byId("mix-value").value=params.crossfade+"%";
});
byId("crossfade").oninput = (event) => {
  scene.set("mikser","crossfade",event.target.valueAsNumber,{fromUI:true});
  byId("mix-value").value = `${event.target.value}%`;
};

function clipMask(mask, time) {
  if (mask === "none") return;
  const radius = height * (.36 + pulse * .19);
  ctx.beginPath();
  if (mask === "circle") {
    ctx.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
  } else if (mask === "diamond") {
    ctx.moveTo(width / 2, height / 2 - radius);
    ctx.lineTo(width / 2 + radius * 1.45, height / 2);
    ctx.lineTo(width / 2, height / 2 + radius);
    ctx.lineTo(width / 2 - radius * 1.45, height / 2);
    ctx.closePath();
  } else {
    const stripe = width / 8;
    for (let i = -1; i < 8; i++) {
      ctx.rect((i + (time * .4) % 1) * stripe, 0, stripe * (.5 + pulse * .4), height);
    }
  }
  ctx.clip();
}

function readAudio(dtMs) {
  const signals=audioInput.read(dtMs);
  pulse=signals.level;
  return signals;
}

const liveInputs={
  audio:readAudio,
  // Modulator slots and macros, on the field clock.
  advance:(time,signals)=>modulation.advance(time,signals),
  channels:[channelA,channelB],
  procAmp:lane=>analogDesk.channel(lane),
  loop:(time,signals,dtMs)=>analogDesk.readLoop(time,signals,dtMs)
};
function renderField(field) {
  const {time,dtMs}=field;
  if (patch) {
    patch.render([channelA.frame,channelB.frame],time,{},undefined,undefined,field,liveInputs);
  } else {
    const signals=readAudio(dtMs);
    channelA.render(time,signals);
    channelB.render(time,signals,channelA.frame);
    renderFallback(time);
  }
}

function render() {
  animationFrame = undefined;
  // Always use the main window's time origin, also when the popup owns rAF.
  const fieldHz = scene.params("profil").profile === "ntsc" ? 60000 / 1001 : 50;
  const now=performance.now(),before=signalClock.dropped;
  if(patch) meter.frame(now,fieldHz);
  const gl=patch&&gpuCanvas.getContext("webgl2");
  let fresh=false;
  signalClock.advance(now,fieldHz,field=>{
    fresh=true;
    if(!patch) return renderField(field);
    meter.begin();
    meter.measure(gl,()=>renderField(field));
  });
  sceneBar?.paint();
  audioSplitter.paint(performance.now());
  byId("overload").hidden = !signalClock.overloaded;
  if (detachedOutput?.popup.closed) forgetOutput(detachedOutput.popup);
  if (patch) {
    meter.measure(gl,()=>videoEngine.present());
    // A preserved display surface already has the last field on fast monitors.
    if(fresh&&!gl.isContextLost()){
      const raster=engine.raster();
      if(!document.hidden) showMonitor(gpuCanvas,raster,meter);
      detachedOutput?.show(gpuCanvas,raster,meter);
      channelA.drawReturn(gpuCanvas);
      channelB.drawReturn(gpuCanvas);
    }
    meter.end(signalClock.dropped-before);
  } else if (detachedOutput) {
    detachedOutput.context.drawImage(programCanvas, 0, 0);
  }
  scheduleFrame();
}

function renderFallback(time) {
  ctx.drawImage(channelA.frame, 0, 0);
  if(!scene.modules.mikser.enabled) return;
  ctx.save();
  const mix=scene.params("mikser");
  clipMask(mix.mask, time);
  ctx.globalAlpha = mix.crossfade/100;
  const blend = mix.blend;
  ctx.globalCompositeOperation = blend === "fade" ? "source-over" : blend;
  ctx.drawImage(channelB.frame, 0, 0);
  ctx.restore();

  const glitch = Math.min(1, mix.glitch/100 + pulse * .6);
  if (glitch > 0 && Math.random() < glitch) {
    snapshot.drawImage(output, 0, 0);
    for (let i = 0; i < Math.ceil(glitch * 7); i++) {
      const strip = 2 + Math.floor(Math.random() * 24);
      const y = Math.floor(Math.random() * (height - strip));
      const offset = Math.round((Math.random() - .5) * 150 * glitch);
      ctx.drawImage(scratch, 0, y, width, strip, offset, y, width, strip);
    }
  }
  const scan = mix.scan/100;
  if (scan > 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${scan * .65})`;
    for (let y = 0; y < height; y += 4) ctx.fillRect(0, y, width, 1);
  }
}

scheduleFrame();
