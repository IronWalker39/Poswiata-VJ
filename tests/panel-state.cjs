"use strict";

// Live parameter cells and knob groups for gesture-distance assertions.
// Panel imports and downloads use the actual scene payloads.
module.exports=function panelState(){
  window.liveState=kind=>{
    const {maskDefaults,rackIds}=PoswiataModules;
    const m=scene.params("mikser"), p=scene.params("profil"),loop=scene.params("petla");
    const maskSettings=Object.fromEntries(Object.keys(maskDefaults).map(k=>[k,m[k]]));
    if(kind==="mixer"){
      const analog=analogDesk.savePreset();
      for(const [key,defs] of Object.entries({a:analogInputFields,b:analogInputFields,loop:analogLoopFields,erase:eraseFields}))
        analog[key]=Object.fromEntries(defs.map((f,i)=>[f[5],analog[key][i]]));
      return {analog,maskSettings,mask:m.mask,crossfade:m.crossfade};
    }
    return {analogTempo:{speed:loop.speed,divider:loop.divider},
      // The first modulation entry also reads as source/depth for the distance checks.
      racks:rackIds.map(id=>scene.modules[id].effects.map(({type,enabled,open,params})=>({type,enabled,open,
        params:params.map(c=>({base:c.base,source:c.mods[0]?.source??"off",depth:c.mods[0]?.depth??0,mods:structuredClone(c.mods)}))}))),
      outputSignal:{profile:p.profile}};
  };
};
