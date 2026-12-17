"use strict";

const PoswiataModules = (() => {
const {instances:graphInstances,signalIds,validateGraph}=PoswiataGraph;
// The modulator node carries no module state: slots and macros are scene.modulators.
const moduleInstances=Object.fromEntries(Object.entries(graphInstances).filter(([id])=>id!=="modulatory"));
const moduleTypes = new Map();
const rackIds = ["rackA","rackB","rackProgram"];
const sourceIds = ["zrodloA","zrodloB"];
const profileKeys = ["lumaBlur","chromaBlur","chromaDelay","leakage","noise","tracking","scanlines","black","saturation"];
const maskDefaults = {size:.38,softness:.035,invert:false,x:0,y:0,stripes:8,speed:.4};
const effectParams = {};
const parameter = (key,label,min,max,step,initial,options={}) => ({
  key,label,min,max,step,default:initial,type:step===1?"calkowity":"ciagly",
  unit:label.match(/Hz|px|°|%/)?.[0]??"",cyclic:false,slot:null,
  flags:{modulowany:false,losowanie:"zachowaj",performance:false},...options
});
function choice(key,label,values,initial=values[0],labels=values) {
  return parameter(key,label,0,values.length-1,1,initial,{
    type:"wybor",options:values.map((value,i)=>({value,label:String(labels[i])}))
  });
}
const toggle=(key,label,value=false)=>parameter(key,label,0,1,1,value,{type:"przelacznik"});
const shapeParams=[
  choice("type","Kształt",Object.keys(shapeTypes)),
  choice("motion","Sterowanie",Object.keys(shapeMotionSources)),
  toggle("visible","Widoczność",true),
  ...[...shapeFields,...shapeMovement].map(([key,label,min,max,step])=>
    parameter(key,label,min,max,step,shapeState({},0,false)[key],{cyclic:key==="angle"}))
];
const optionsByKey = {
  "feedback.divider":writeDivisors,
  "displace.source":["A","B"], "keyer.source":["A","B"], "wipe.source":["A","B"],
  "keyer.mode":["luma","chroma"], "keyer.fill":["A","B","kolor"],
  "wipe.pattern":["linia","koło","romb","pasy"],
  "injection.waveform":["sinus","prostokąt","piła"], "injection.standard":["PAL","NTSC"],
  "bitcrush.space":["RGB","YUV"], "bitcrush.dither":["brak","Bayer 4×4","Bayer 8×8","szum"],
  "macroblock.block":["8","16","32"], "pixelsort.direction":["poziomo","pionowo"],
  "pixelsort.key":["jasność","barwa","nasycenie"], "pixelsort.order":["rosnąco","malejąco"],
  "pixelsort.edge":["zawinięcie","rozciągnięcie"],
  "pixelsortBlocks.direction":["poziomo","pionowo"], "pixelsortBlocks.key":["jasność","barwa","nasycenie"],
  "pixelsortBlocks.order":["rosnąco","malejąco"],
  "slitscan.axis":["poziomo","pionowo","promieniowo","luma A","luma B"], "slitscan.reverse":["nie","tak"],
  "slitscan.curve":["liniowa","sinus"], "datamosh.block":["8","16","32"]
};
// Parameters that set the amount of GPU memory are kept by Losuj and not modulated (faza7-wytyczne A.4).
const memoryKeys = ["slitscan.depth"];
for (const [type,keys] of Object.entries(effectKeys)) {
  effectParams[type]=keys.map((key,slot)=>{
    const [label,min,max,initial,step]=effects[type].params[slot];
    const divider=type==="feedback" && key==="divider";
    const tempo=divider || (type==="feedback" && key==="speed");
    const options=optionsByKey[type+"."+key];
    const binary=key==="invert" || key==="freeze";
    const fixed=options || binary || key.endsWith("Xor");
    const p=parameter(key,label,min,max,step,initial,{
      slot,cyclic:max-min===360 && label.includes("°"),
      // Phase 7: choices of the new effects are not modulated (faza7-wytyczne A.3).
      flags:{modulowany:!divider && !(effects[type].nowy && fixed) && !memoryKeys.includes(type+"."+key),
        losowanie:tempo?"osobno":fixed || memoryKeys.includes(type+"."+key)?"zachowaj":"zmieniaj",performance:!fixed}
    });
    if (binary) p.type="przelacznik";
    if (options) {
      p.type="wybor";
      p.options=options.map((name,i)=>({value:divider?name:i,label:String(name)}));
    }
    return p;
  });
}

function requireScene(condition,where) {
  if (!condition) throw Error("Niepoprawna scena: "+where);
}
function checkedValue(p,value) {
  // Quantized controls keep their snapping even when they can be modulated.
  if (p.slot!==null && typeof p.default==="number" && p.flags.modulowany && !p.snap) {
    requireScene(Number.isFinite(value),p.key);
    return Math.max(p.min,Math.min(p.max,value))+0;
  }
  if (p.type==="wybor") requireScene(p.options.some(o=>o.value===value),p.key);
  else if (p.type==="przelacznik") {
    requireScene(typeof p.default==="boolean" ? typeof value==="boolean" : [0,1].includes(value),p.key);
  } else {
    requireScene(Number.isFinite(value),p.key);
    value=Math.min(p.max,Math.max(p.min,value));
    // Preserve range-control quantization on recall, without reading the DOM.
    if(p.snap) value=Number((p.min+Math.round((value-p.min)/p.step+1e-10)*p.step).toFixed(9));
    // Rounding a tiny negative number gives -0, which JSON writes as 0: keep the scene equal to its export.
    value+=0;
  }
  return value;
}
const isRecord=v=>v!==null && typeof v==="object" && !Array.isArray(v);
const defaults=fields=>Object.fromEntries(fields.map(p=>[p.key,p.default]));
function registerModuleType(type,name,params=[]) {
  const contract=PoswiataGraph.types[type];
  const definition={
    name,params,version:1,
    createState(id) {
      const state={type,version:1,enabled:true,params:defaults(params)};
      // Phase 6: entries { key: [{source, depth}] } for parameters with the flag.
      if(params.some(p=>p.flags.modulowany)) state.modulation={};
      if(type==="glitcherRack") state.effects=[];
      if(type==="zrodlo"){
        const b=id==="zrodloB";
        Object.assign(state.params,{generator:b?"rings":"tunnel",hue:b?329:76});
        state.layers=[shapeState(b?{type:"bar",size:.78,aspect:1.65,angle:-22,x:.08,color:"#b1463f"}:
          {type:"circle",size:.6,x:-.09,color:"#e5ccb0"},0,b)];
      }
      return state;
    },
    migrateState(raw,version) {
      requireScene(version===1 && raw.type===type,type);
      return raw;
    },
    validateState(raw,id) {
      const state=this.createState(id);
      this.migrateState(raw,raw.version);
      if(Object.hasOwn(raw,"enabled")){
        requireScene(typeof raw.enabled==="boolean" && (raw.enabled || contract.bypass!==null || type==="zrodlo"),id);
        state.enabled=raw.enabled;
      }
      requireScene(raw.params===undefined || isRecord(raw.params),id);
      for(const p of params) if(Object.hasOwn(raw.params??{},p.key)) {
        state.params[p.key]=checkedValue(p,raw.params[p.key]);
      }
      if(type==="audio") for(let i=1;i<audioEdges.length;i++){
        requireScene(state.params[audioEdges[i]]>=state.params[audioEdges[i-1]]*thirdOctave,"kolejność pasm");
      }
      if(type==="zrodlo" && raw.layers!==undefined) {
        requireScene(Array.isArray(raw.layers) && raw.layers.every(isRecord),id);
        state.layers=raw.layers.map((l,i)=>{
          for(const p of shapeParams) if(Object.hasOwn(l,p.key)) checkedValue(p,l[p.key]);
          if(l.color!==undefined) requireScene(typeof l.color==="string" && /^#[0-9a-f]{6}$/i.test(l.color),"kolor");
          return shapeState(l,i,id==="zrodloB");
        });
      }
      if(type==="zrodlo"){
        const {media,device,display}=raw;
        if(display!==undefined){
          requireScene(state.params.source==="screen" && isRecord(display) &&
            typeof display.label==="string" && display.label.trim().length>0,"ekran");
          state.display={label:display.label};
        }
        if(media!==undefined){
          requireScene(["file","image"].includes(state.params.source) && isRecord(media) && typeof media.name==="string" &&
            media.name.length && !/[\\/]/.test(media.name) && !media.name.startsWith("blob:") &&
            Number.isSafeInteger(media.size) && media.size>=0 && Number.isFinite(media.lastModified),"plik");
          state.media={name:media.name,size:media.size,lastModified:media.lastModified};
        }
        if(device!==undefined){
          requireScene(state.params.source==="camera" && isRecord(device) && typeof device.label==="string","kamera");
          state.device={label:device.label};
        }
      }
      requireScene(id!=="zrodloA" || state.params.source!=="copy-a",id);
      if(state.modulation) state.modulation=validateModulationMap(params,raw.modulation,id);
      else requireScene(raw.modulation===undefined,id+".modulation");
      return state;
    }
  };
  requireScene(!moduleTypes.has(type) && new Set(params.map(p=>p.key)).size===params.length,type);
  moduleTypes.set(type,Object.assign(contract,definition));
}

const audioEdges=["edgeLow","split1","split2","edgeHigh"];
const audioBands=["Bass","Mid","Treble"];
const audioFields=[
  ["edgeLow","Dolna krawędź",20,200,40],["split1","Bas / Środek",60,1000,250],
  ["split2","Środek / Góra",500,8000,2400],["edgeHigh","Górna krawędź",2000,20000,10000],
  ...[...audioBands,"Level"].flatMap(name=>{
    const envelope=name==="Level"?levelEnvelope:bandEnvelope;
    return [
      ["gain"+name,"Czułość",0,200,100],["attack"+name,"Narastanie",1,200,envelope.attackMs],
      ["release"+name,"Opadanie",10,600,envelope.releaseMs]
    ];
  })
].map(([key,label,min,max,value])=>parameter(key,label,min,max,1,value,{
  unit:audioEdges.includes(key)?"Hz":key.startsWith("gain")?"%":"ms",
  snap:true,flags:{losowanie:"zachowaj",modulowany:false,performance:true}
}));
const thirdOctave=2**(1/3);
function audioBounds(field,values){
  const i=audioEdges.indexOf(field.key);
  const min=i>0?Math.max(field.min,Math.ceil(values[audioEdges[i-1]]*thirdOctave)):field.min;
  const max=i>=0 && i<3?Math.min(field.max,Math.floor(values[audioEdges[i+1]]/thirdOctave)):field.max;
  return {min,max};
}
registerModuleType("audio","Audio",audioFields);
registerModuleType("zrodlo","Źródło",[
    choice("source","Źródło",["shapes","generator","file","image","camera","screen","black","program","copy-a"]),
    choice("generator","Kształt",["tunnel","rings","stripes","polygon"]),toggle("overlay","Nałóż kształty"),
    parameter("hue","Barwa °",0,360,1,76,{cyclic:true}),parameter("speed","Prędkość",-4,4,.01,1),
    parameter("scale","Skala",.1,3,.01,1),parameter("angle","Obrót °",-180,180,1,0,{cyclic:true}),
    parameter("sides","Boki wielokąta",3,16,1,6),
    parameter("clipIn","Początek",0,Number.MAX_SAFE_INTEGER,.001,0,{unit:"s"}),
    parameter("clipOut","Koniec",0,Number.MAX_SAFE_INTEGER,.001,0,{unit:"s"}),
    parameter("clipSpeed","Prędkość klipu",.25,4,.001,1,{unit:"×"})
  ]);
moduleTypes.get("zrodlo").layerParams=shapeParams;
registerModuleType("glitcherRack","Glitcher");
moduleTypes.get("glitcherRack").effectParams=effectParams;
const analogParams=defs=>defs.map(([label,lo,hi,step,value,key],slot)=>
  parameter(key,label,lo,hi,step,value,{slot,cyclic:hi-lo===360,flags:{modulowany:false,losowanie:"zmieniaj",performance:true}}));
registerModuleType("procAmp","Proc amp",analogParams(analogInputFields));
registerModuleType("mikser","Mikser",[
  parameter("glitch","Glitch",0,100,1,15),parameter("scan","Linie skanowania",0,100,1,34),
  parameter("crossfade","Crossfader",0,100,1,45,{snap:true}),choice("blend","Tryb",blendModes),choice("mask","Maska",maskModes),
  toggle("invert","Odwróć maskę"),...maskFields.map(([key,label,min,max,step])=>parameter(key,label,min,max,step,maskDefaults[key]))
]);
registerModuleType("petla","Pętla",[
  ...analogParams([...analogLoopFields.slice(0,9),...eraseFields,...analogLoopFields.slice(9)]),
  choice("returnTap","Punkt powrotu",Object.keys(analogReturnTaps),"mixer",Object.values(analogReturnTaps)),
  choice("eraseSource","Obszar",[0,1,2,3,4]),
  parameter("speed","Prędkość pętli",.1,2,.01,.25),choice("divider","Dzielnik zapisu",writeDivisors)
]);
for (const [type,keys] of [["mikser",["crossfade","mask",...Object.keys(maskDefaults)]],
    ["petla",["eraseSource","speed","divider"]]]) {
  for (const p of moduleTypes.get(type).params) if(keys.includes(p.key)){
    p.flags.losowanie=type==="petla" && ["speed","divider"].includes(p.key) ? "osobno":"zmieniaj";
    p.flags.performance=true;
  }
}
registerModuleType("profilWyjscia","Profil wyjścia",[
  choice("profile","Profil",["digital","pal","ntsc","vhs"],"pal"),
  ...signalFields.map(([label,min,max,step],i)=>parameter(profileKeys[i],label,min,max,step,signalProfiles.pal[i],{slot:i}))
]);
for(const type of ["procAmp","profilWyjscia","petla"]){
  const precise=["rotation","zoom","shiftX","shiftY","hueStep"];
  for(const p of moduleTypes.get(type).params){
    if(["calkowity","ciagly"].includes(p.type) && !precise.includes(p.key)) p.snap=true;
  }
}
registerModuleType("wyjscie","Program");

// Phase 6 (faza6-wytyczne B.3): continuous parameters of the Mixer, proc amp,
// loop and output processing may be modulated. Choices, dividers, the return
// tap and the loop tempo may not; Glitcher effects keep their own flags.
const modulated={
  mikser:["crossfade","size","softness","x","y","speed"],
  procAmp:analogInputFields.map(f=>f[5]),
  petla:[...analogLoopFields,...eraseFields].map(f=>f[5]),
  profilWyjscia:profileKeys
};
for(const [type,keys] of Object.entries(modulated)){
  for(const p of moduleTypes.get(type).params) if(keys.includes(p.key)) p.flags.modulowany=true;
}

return {moduleTypes,moduleInstances,audioEdges,audioBands,audioFields,audioBounds,rackIds,sourceIds,profileKeys,maskDefaults,signalIds,
  effectParams,requireScene,checkedValue,isRecord,validateGraph};
})();
