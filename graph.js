"use strict";

// The video probes can run without the panels or a scene. Both entry points
// use these same port declarations, plans and module dispatch.
const PoswiataGraph = (() => {
  const port=(id,kind="obraz",optional=false)=>({id,kind,optional});
  const delayed=id=>({...port(id),delayed:true});
  const picture=port("obraz"), mask=port("maska","maska",true);
  const ab=[port("a"),port("b")], raw=[port("rawA"),port("rawB")];
  const signal=id=>port(id,"sygnal");
  // Phase 6 sources (faza6-wytyczne A.1): audio bands, four modulator slots
  // and eight macros, one value per field. Every module that may be
  // modulated receives all of them; the names are the scene's source ids.
  const audio=["bass","mid","treble","level"].map(signal);
  const generated=["m1","m2","m3","m4",...Array.from({length:8},(_,i)=>"macro"+(i+1))].map(signal);
  const controls=[...audio,...generated];
  const signalIds=controls.map(p=>p.id);
  const signalSources=Object.fromEntries(controls.map(p=>[p.id,audio.includes(p)?"audio":"modulatory"]));
  const instances={
    zrodloA:"zrodlo", zrodloB:"zrodlo", audio:"audio", modulatory:"modulatory",
    rackA:"glitcherRack", rackB:"glitcherRack", rackProgram:"glitcherRack",
    kanalA:"procAmp", kanalB:"procAmp", mikser:"mikser", petla:"petla",
    profil:"profilWyjscia", wyjscie:"wyjscie"
  };
  function moduleType(type,inputs,outputs,bypass=null) {
    return {type,inputs,outputs,bypass,
      createRuntime(engine,id){return engine[type](id);},
      render(runtime,state,inputs,context){return runtime(state,inputs,context);}
    };
  }
  const types={
    audio:moduleType("audio",[],audio),
    modulatory:moduleType("modulatory",audio,generated),
    zrodlo:moduleType("zrodlo",[port("copy","frame",true),delayed("program"),...controls],[picture,mask,port("frame","frame")]),
    glitcherRack:moduleType("glitcherRack",[picture,...raw,...ab,...controls],[picture],"obraz"),
    procAmp:moduleType("procAmp",[picture,...controls],[picture],"obraz"),
    mikser:moduleType("mikser",[...ab,mask,...controls],[picture],"a"),
    petla:moduleType("petla",[picture,delayed("powrot"),...ab,...controls],[picture],"obraz"),
    profilWyjscia:moduleType("profilWyjscia",[picture,...controls],[picture],"obraz"),
    wyjscie:moduleType("wyjscie",[picture],[])
  };
  function validateGraph(nodes,edges) {
    const incoming=new Map(nodes.map(id=>[id,[]]));
    if(incoming.size!==nodes.length) throw Error("Powtórzony węzeł");
    for(const {from,to,delay=0} of edges) {
      if(!incoming.has(from)||!incoming.has(to)||![0,1].includes(delay)) throw Error("Niepoprawna krawędź");
      if(!delay) incoming.get(to).push(from);
    }
    const visiting=new Set(),done=new Set();
    function visit(id) {
      if(done.has(id)) return;
      if(visiting.has(id)) throw Error("Graf: cykl bez opóźnienia pola");
      visiting.add(id);
      incoming.get(id).forEach(visit);
      visiting.delete(id);
      done.add(id);
    }
    nodes.forEach(visit);
    return [...done];
  }

  const switches=Object.keys(instances).filter(id=>types[instances[id]].bypass);
  const layouts={serial:[],mixer:["rackA","rackB","rackProgram"],glitch:["kanalA","kanalB","petla"]};
  function layout(modules) {
    return Object.keys(layouts).find(key=>switches.every(id=>
      modules[id].enabled===!layouts[key].includes(id)))??"custom";
  }
  function definition(tap,matte) {
    const nodes=["audio","modulatory","zrodloA","zrodloB","rackA","kanalA","rackB","kanalB",
      "mikser","petla","rackProgram","profil","wyjscie"];
    const edges=[];
    const link=(from,to,input="obraz",output="obraz",delay=0)=>edges.push({from,output,to,input,delay});
    for(const id of nodes) {
      for(const p of types[instances[id]].inputs) if(p.kind==="sygnal"){
        link(signalSources[p.id],id,p.id,p.id);
      }
    }
    link("zrodloA","zrodloB","copy","frame");
    for(const letter of ["A","B"]){
      const source="zrodlo"+letter,rack="rack"+letter,channel="kanal"+letter;
      link("profil",source,"program","obraz",1);
      link(source,rack);
      link(rack,channel);
      for(const id of ["rackA","rackB","rackProgram"]) link(source,id,"raw"+letter);
      for(const id of ["rackA","rackB"]) link(source,id,letter.toLowerCase());
      for(const id of ["mikser","petla","rackProgram"]) link(channel,id,letter.toLowerCase());
    }
    if(matte) link(matte,"mikser","maska","maska");
    link("mikser","petla");
    link("petla","rackProgram");
    link("rackProgram","profil");
    link("profil","wyjscie");
    const taps={mixer:"petla",program:"rackProgram",output:"profil"};
    link(taps[tap],"petla","powrot","obraz",1);
    return {nodes,edges};
  }

  function compile({nodes,edges}) {
    const order=validateGraph(nodes,edges);
    const typeOf=id=>types[instances[id]];
    const steps=order.map(id=>{
      const type=typeOf(id),links=edges.filter(e=>e.to===id);
      if(!type) throw Error("Nieznany moduł "+id);
      const connected=new Set();
      for(const e of links){
        const src=typeOf(e.from)?.outputs.find(p=>p.id===e.output);
        const dst=type.inputs.find(p=>p.id===e.input);
        if(!src || src.kind!==dst?.kind || connected.has(e.input) || !!e.delay!==!!dst.delayed)
          throw Error("Niepoprawne gniazdo "+id+"."+e.input);
        connected.add(e.input);
      }
      for(const p of type.inputs) if(!p.optional && !connected.has(p.id)) throw Error("Brak wejścia "+id+"."+p.id);
      return {id,type,links};
    });
    const returns=edges.filter(e=>e.input==="program");
    if(returns.some(e=>e.from!==returns[0].from || e.output!==returns[0].output))
      throw Error("Kanały wymagają wspólnego powrotu Programu");
    return {steps,program:returns[0],history:edges.find(e=>e.input==="powrot")};
  }
  const plans=new Map();
  function select(tap="mixer",matte) {
    const key=[tap,matte].join("/");
    if(!plans.has(key)) plans.set(key,compile(definition(tap,matte)));
    return plans.get(key);
  }
  return {switches,layouts,layout,instances,types,signalIds,validateGraph,definition,compile,select};
})();
