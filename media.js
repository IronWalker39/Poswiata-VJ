"use strict";

// Only descriptors are serialized. The URLs live for this page session.
const sceneMedia=(()=>{
  const files=new Map();
  const kind=file=>file.type?.startsWith("image/")?"image":"file";
  const key=(file,type=kind(file))=>JSON.stringify([type,file.name,file.size]);
  // One decode per shared file. Only active and pending channels hold pixels.
  const bitmaps=new Map();
  async function picture(file,pooled){
    const cached=files.get(key(file));
    const input=cached?.file.lastModified===file.lastModified?cached.file:file;
    let entry=bitmaps.get(input);
    if(!entry){
      entry={users:0,decode:createImageBitmap(input)};
      bitmaps.set(input,entry);
    }
    entry.users++;
    let bitmap;
    const releaseImage=()=>{
      if(--entry.users===0){
        bitmaps.delete(input);
        bitmap?.close();
      }
    };
    try{
      bitmap=await entry.decode;
      if(!pooled && input!==cached?.file){remember(input);onPoolChange();}
      return {bitmap,releaseImage,ref:descriptor(input)};
    }catch(error){releaseImage();throw error;}
  }
  const descriptor=file=>({media:{name:file.name,size:file.size,lastModified:file.lastModified}});
  function discard(ready){
    ready?.releaseImage?.();
    dispose(ready?.video);
  }
  // A clip can be held by the pool, both channels and a pending recall.
  const refs=new Map();
  function retain(url){
    refs.set(url,(refs.get(url)??0)+1);
    return url;
  }
  function release(url){
    if(!refs.has(url)) return;
    if(refs.get(url)>1) refs.set(url,refs.get(url)-1);
    else {refs.delete(url);URL.revokeObjectURL(url);}
  }
  function remember(file,url){
    const old=files.get(key(file));
    if(!old || old.url!==url || old.file!==file){
      files.set(key(file),{file,url:url && retain(url)});
      release(old?.url);
    }
  }
  const listeners=new Set();
  function onPoolChange(){for(const fn of listeners) fn();}
  function add(filesToAdd){
    for(const file of filesToAdd){
      if(files.get(key(file))?.file!==file) remember(file,kind(file)==="file"?URL.createObjectURL(file):undefined);
    }
    onPoolChange();
  }
  function remove(file){
    const entry=files.get(key(file));
    if(entry?.file!==file) return;
    files.delete(key(file));
    release(entry.url);
    onPoolChange();
  }
  function player(){
    const video=document.createElement("video");
    video.muted=true;
    video.playsInline=true;
    return video;
  }
  function dispose(video){
    if(!video) return;
    if(video.srcObject) for(const track of video.srcObject.getTracks()) track.stop();
    release(video.src);
    video.pause();
    video.srcObject=null;
    video.removeAttribute("src");
    video.load();
  }
  // Start replacements off-screen. A denied camera or undecodable clip must
  // not stop the old player or leave a partially changed source.
  async function prepare({file,deviceId,pooled=false,type="file"}){
    if(file && type!==kind(file)) throw Error("Nieprawidłowy typ pliku");
    if(type==="image") return picture(file,pooled);
    const video=player();
    try{
      let ref;
      if(file){
        const cached=files.get(key(file));
        video.src=retain(cached?.file===file ? cached.url : URL.createObjectURL(file));
      }else if(type==="screen"){
        const stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:60},audio:false,selfBrowserSurface:"include"});
        video.srcObject=stream;
        const track=stream.getVideoTracks()[0];
        const surface=track.getSettings().displaySurface;
        // Browser track labels may contain an ephemeral stream ID.
        ref={display:{label:({browser:"Karta",window:"Okno",monitor:"Ekran"})[surface]||"Ekran"}};
      }else{
        const stream=await navigator.mediaDevices.getUserMedia({
          video:deviceId?{deviceId:{exact:deviceId}}:true,audio:false
        });
        video.srcObject=stream;
        ref={device:{label:stream.getVideoTracks()[0].label}};
      }
      await video.play();
      if(type==="screen" && !video.srcObject.active) throw Error("Koniec udostępniania");
      // A pooled file removed while play() was pending stays removed.
      if(file){
        ref=descriptor(file);
        if(!pooled){remember(file,video.src);onPoolChange();}
      }
      return {video,ref};
    }catch(error){dispose(video);throw error;}
  }
  function matches(video,state,wanted,bitmap){
    if(state.params.source!==wanted.params.source) return false;
    if(["file","image"].includes(wanted.params.source)){
      const loaded=wanted.params.source==="file"?!!video.src && !video.error:!!bitmap;
      return loaded && state.media && wanted.media && key(state.media)===key(wanted.media);
    }
    return video.srcObject?.active && state.device && wanted.device && state.device.label===wanted.device.label;
  }
  async function cameras(select){
    const devices=await navigator.mediaDevices.enumerateDevices();
    const selected=select.value;
    select.replaceChildren(new Option("Kamera domyślna",""));
    devices.filter(d=>d.kind==="videoinput" && d.deviceId).forEach((d,i)=>
      select.add(new Option(d.label||"Kamera "+(i+1),d.deviceId)));
    if([...select.options].some(o=>o.value===selected)) select.value=selected;
  }
  window.addEventListener("pagehide",e=>{
    if(!e.persisted) for(const url of refs.keys()) URL.revokeObjectURL(url);
  });
  return {prepare,discard,player,dispose,matches,cameras,add,remove,
    list:type=>[...files.values()].map(entry=>entry.file).filter(f=>!type || kind(f)===type),
    watch:fn=>listeners.add(fn),find:(ref,type="file")=>ref && files.get(key(ref,type))?.file};
})();
