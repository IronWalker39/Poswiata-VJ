"use strict";

// LR4 at both ends of each band. Web Audio takes Q in dB for low/highpass.
function createAudioAnalysis(context,params){
  const bus=context.createGain();
  const whole=meter(bus,2048),spectrum=meter(bus,8192);
  spectrum.analyser.smoothingTimeConstant=.6;
  spectrum.analyser.minDecibels=-72;
  spectrum.analyser.maxDecibels=0;
  const bins=new Float32Array(4096);
  function meter(input,size){
    const analyser=context.createAnalyser();
    analyser.fftSize=size;
    input.connect(analyser);
    const data=new Float32Array(size);
    return {analyser,rms(){
      analyser.getFloatTimeDomainData(data);
      let energy=0;
      for(let i=0;i<size;i++) energy+=data[i]*data[i];
      return Math.sqrt(energy/size);
    }};
  }
  const filters=[];
  const bands=PoswiataModules.audioBands.map((suffix,i)=>{
    let input=bus;
    for(let j=0;j<4;j++){
      const section=context.createBiquadFilter();
      section.type=j<2?"highpass":"lowpass";
      section.Q.value=-10*Math.log10(2);
      const key=PoswiataModules.audioEdges[i+(j>>1)];
      section.frequency.value=params[key];
      filters.push({key,section});
      input.connect(section);
      input=section;
    }
    // Calibration at -18 dBFS pink noise, see docs/faza4-weryfikacja.md.
    return {suffix,name:suffix.toLowerCase(),scale:[8.4053,7.6176,10.36][i],...meter(input,1024)};
  });
  const meters=[...bands,{suffix:"Level",name:"level",scale:5,...whole}];
  return {bus,
    tune(values){
      for(const {key,section} of filters)
        section.frequency.setTargetAtTime(values[key],context.currentTime,.005);
    },
    read(signals,values,dt){
      for(const {suffix,name,scale,rms} of meters){
        const input=Math.min(1,scale*rms()*values["gain"+suffix]/100);
        signals[name]=followEnvelope(signals[name],input,dt,{
          attackMs:values["attack"+suffix],releaseMs:values["release"+suffix]
        });
      }
    },
    spectrum(){
      spectrum.analyser.getFloatFrequencyData(bins);
      return bins;
    }
  };
}

function createAudioInput(){
  const ui=id=>byId("audio-"+id);
  const picker=ui("source"),devices=ui("device"),listen=ui("listen"),gain=ui("gain");
  const storageKey="poswiata-audio-setup";
  const signals={level:0,bass:0,mid:0,treble:0};
  const clips=new Map(),nodes=new WeakMap();
  const noProcessing={autoGainControl:false,echoCancellation:false,noiseSuppression:false};
  let context,analysis,active,monitor,preview,request=0,pending=false;
  let setup={};
  try{setup=JSON.parse(localStorage.getItem(storageKey))||{};}catch{}
  const params=()=>preview??scene.params("audio");
  const message=text=>ui("feedback").textContent=text;
  const clipKind=kind=>kind==="clipA" || kind==="clipB";
  const stop=stream=>stream?.getTracks().forEach(track=>track.stop());
  if([...picker.options].some(o=>o.value===setup.source)) picker.value=setup.source;
  if(Number.isFinite(setup.gain)) gain.value=setup.gain;
  let preferred=typeof setup.device==="string"?setup.device:"";

  function save(){
    try{localStorage.setItem(storageKey,JSON.stringify({source:picker.value,device:preferred,gain:gain.valueAsNumber}));}
    catch{message("Ustawienia audio obowiązują tylko w tej sesji.");}
  }
  function applyGain(){
    const db=gain.valueAsNumber;
    ui("db").value=(db>0?"+":"")+db.toLocaleString("pl-PL",{minimumFractionDigits:1})+" dB";
    if(analysis) analysis.bus.gain.value=10**(db/20);
  }
  gain.oninput=applyGain;
  gain.onchange=save;
  gain.ondblclick=()=>{gain.value=0;applyGain();save();};

  async function listDevices(){
    try{
      const list=await navigator.mediaDevices.enumerateDevices();
      devices.replaceChildren(new Option("Domyślne wejście",""));
      for(const d of list) if(d.kind==="audioinput" && d.deviceId){
        devices.add(new Option(d.label||"Wejście "+devices.length,d.deviceId));
      }
      if(preferred && [...devices.options].some(o=>o.value===preferred)) devices.value=preferred;
    }catch{message("Lista urządzeń niedostępna. Spróbuj włączyć wejście domyślne.");}
  }
  function paint(){
    const kind=picker.value;
    for(const option of picker.options) if(clipKind(option.value)){
      option.disabled=!clips.has(option.value);
      option.title=option.disabled?"Wybierz plik wideo w źródle "+option.value.at(-1):"";
    }
    const waiting=active && clipKind(active.kind) && !active.node;
    ui("status").classList.toggle("live",!!active && !waiting);
    ui("status").textContent=waiting?"Oczekuję na klip "+active.kind.at(-1):
      active?.label??"Wyłączone";
    ui("devices").hidden=kind!=="input";
    ui("monitor").hidden=!clipKind(active?.kind);
    listen.disabled=!active?.video;
    ui("start").disabled=pending || (clipKind(kind) && !clips.has(kind));
    ui("start").textContent=pending?"Łączenie…":active?"Zmień…":"Włącz";
    ui("stop").hidden=!active && !pending;
  }
  function cancel(){
    request++;
    pending=false;
  }
  picker.onchange=()=>{cancel();message("");save();paint();};
  devices.onchange=()=>{cancel();preferred=devices.value;save();paint();};
  function monitorClip(){
    monitor?.disconnect();
    if(active?.video && listen.checked) monitor.connect(context.destination);
  }
  listen.onchange=monitorClip;
  function detach(){
    if(!active) return;
    if(active.video) active.video.muted=true;
    active.node?.disconnect();
    monitor?.disconnect();
    stop(active.stream);
    active=undefined;
  }
  function clear(){
    for(const key of Object.keys(signals)) signals[key]=0;
    byId("level").value=0;
  }
  function off(reason=""){
    cancel();
    detach();
    clear();
    listen.checked=false;
    message(reason);
    paint();
  }
  ui("stop").onclick=()=>off();
  function install(next){
    const keepMonitor=active?.kind===next.kind && listen.checked;
    detach();
    active=next;
    listen.checked=keepMonitor;
    next.node.connect(analysis.bus);
    if(next.video){
      next.node.connect(monitor);
      monitorClip();
      next.video.muted=false;
    }
    if(next.stream){
      next.stream.getAudioTracks()[0].addEventListener("ended",()=>{
        if(active===next) off("Źródło dźwięku zakończyło transmisję.");
      },{once:true});
    }
    message("");
    paint();
  }
  function clipSource(kind){
    const clip=clips.get(kind);
    if(!clip) throw Error("Wybierz plik wideo w źródle "+kind.at(-1)+".");
    const {video,label}=clip;
    if(!nodes.has(video)) nodes.set(video,context.createMediaElementSource(video));
    return {kind,video,label,node:nodes.get(video)};
  }
  // Called on the synchronous channel swap, including a prepared scene recall.
  function setClip(lane,video,label){
    const kind="clip"+lane;
    if(video) clips.set(kind,{video,label:"Klip "+lane+" · "+label});
    else clips.delete(kind);
    if(active?.kind===kind){
      if(video){
        try{install(clipSource(kind));}
        catch{off("Nie można podłączyć dźwięku klipu.");}
      }else{
        detach();clear();listen.checked=false;
        active={kind};
      }
    }
    paint();
  }
  async function start(){
    const kind=picker.value,ticket=++request;
    pending=true;paint();message("");
    let stream;
    try{
      if(!context){
        context=new AudioContext();
        monitor=context.createGain();
        analysis=createAudioAnalysis(context,params());
        applyGain();
      }
      // Start display capture in the same user activation, before any await.
      const resume=context.resume();
      const capture=kind==="system"?
        navigator.mediaDevices.getDisplayMedia({video:true,systemAudio:"include",
          audio:noProcessing}):
        kind==="input"?navigator.mediaDevices.getUserMedia({video:false,audio:{
          ...noProcessing,...(devices.value?{deviceId:{exact:devices.value}}:{})
        }}):null;
      stream=await capture;
      stream?.getVideoTracks().forEach(track=>track.stop());
      await resume;
      if(ticket!==request){stop(stream);return;}
      if(clipKind(kind)) install(clipSource(kind));
      else{
        const track=stream.getAudioTracks()[0];
        if(!track || track.readyState==="ended") throw Error("Wybierz kartę lub cały ekran i zaznacz udostępnianie dźwięku.");
        const label=kind==="input"?track.label||"Wejście audio":
          (/^web-contents|^screen:|^window:/.test(track.label)?"Dźwięk systemu · udostępnianie":track.label||"Dźwięk systemu");
        install({kind,stream,label,node:context.createMediaStreamSource(stream)});
        if(kind==="input") listDevices();
      }
      save();
    }catch(error){
      stop(stream);
      if(ticket===request) message(error.name==="Error"?error.message:
        "Nie udało się podłączyć dźwięku. Sprawdź urządzenie i uprawnienia.");
    }finally{
      if(ticket===request){
        pending=false;paint();
      }
    }
  }
  ui("start").onclick=start;
  navigator.mediaDevices?.addEventListener("devicechange",listDevices);
  window.addEventListener("pagehide",()=>off());
  function tune(values){
    preview=values;
    analysis?.tune(params());
  }
  scene.on("audio",()=>tune());
  applyGain();paint();listDevices();
  return {setClip,tune,signals,
    read(dt){
      if(active?.node) analysis.read(signals,params(),dt);
      byId("level").value=signals.level;
      return {...signals};
    },
    spectrum:()=>active?.node?analysis.spectrum():null,
    binHz:()=>context?.sampleRate/8192
  };
}
