"use strict";

function mixerRandomSource(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let bits = Math.imul(state ^ state >>> 15, 1 | state);
    bits ^= bits + Math.imul(bits ^ bits >>> 7, 61 | bits);
    return ((bits ^ bits >>> 14) >>> 0) / 4294967296;
  };
}

function variationSeed(input,fixed) {
  input.oninput=()=>{fixed.checked=true;};
  return ()=>{
    if (!fixed.checked) input.value=crypto.getRandomValues(new Uint32Array(1))[0];
    const seed=input.valueAsNumber;
    if (!Number.isInteger(seed) || !input.validity.valid) throw Error("Podaj całkowite ziarno od 0 do 4294967295.");
    return seed;
  };
}

function variationMessage(operation,seed,locks) {
  const active=Object.keys(locks).filter(name=>locks[name]);
  return operation+" · ziarno "+seed+" · blokady: "+(active.join(", ")||"brak")+".";
}

function mutateValue(old,lo,hi,step,target,rng,jitter=.036) {
  const span=hi-lo;
  const pull=Math.max(-.022,Math.min(.022,(target-old)/span*.12));
  const next=old+span*(pull+(rng()*2-1)*jitter);
  return Number(Math.max(lo,Math.min(hi,lo+Math.round((next-lo)/step)*step)).toFixed(9));
}

function mutateMotion(old,lo,hi,center,rng) {
  const t=Math.cbrt((old-center)/(old<center ? center-lo : hi-center));
  const pull=Math.max(-.035,Math.min(.035,-.16*t));
  const travel=Math.max(-1,Math.min(1,t+pull+(2*rng()-1)*(.09-.065*Math.abs(t))));
  return Number((center+travel**3*(travel<0 ? center-lo : hi-center)).toFixed(9));
}

function varyMixer(current, groups, maskFields, locks, seed, mutate) {
  const next = structuredClone(current);
  const rng = mixerRandomSource(seed);
  const draw = (lo,hi) => lo + (hi-lo)*rng();
  const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
  const stageRange = {
    saturation:[.55,1.65], contrast:[.7,1.4], black:[-.035,.035],
    returnLevel:[.4,.95], gain:[.9,1.05], blur:[0,12], resonance:[-.45,.55],
    amount:[0,.75], burst:[0,10]
  };
  function value(old,lo,hi,step,range) {
    const [low,high]=range ?? [lo,hi];
    if (mutate) return mutateValue(old,lo,hi,step,(low+high)/2,rng);
    const sampled = draw(low,high);
    return Number(clamp(lo + Math.round((sampled-lo)/step)*step,lo,hi).toFixed(9));
  }
  function motion(old,lo,hi,center) {
    if (mutate) return mutateMotion(old,lo,hi,center,rng);
    const t = draw(-.4,.4);
    return Number((center + t**3*(t<0 ? center-lo : hi-center)).toFixed(9));
  }
  function choice(old,options) {
    if (!mutate) return options[Math.floor(rng()*options.length)];
    if (rng() < .6) return old;
    return options[clamp(options.indexOf(old)+(rng()<.5 ? -1 : 1),0,options.length-1)];
  }
  for (const [group,fields] of Object.entries(groups)) {
    next.analog[group] = fields.map(([,lo,hi,step,,id],i) => {
      const old = current.analog[group][i];
      if (group === "loop" && ["zoom","rotation","shiftX","shiftY","hueStep"].includes(id)) {
        return motion(old,lo,hi,id === "zoom" ? 1 : 0);
      }
      return value(old,lo,hi,step,stageRange[id]);
    });
  }
  // Seeds give the same variation as in v0.7: the former loop CV drew three
  // values after the erase group and one choice after the erase area.
  for (let i = 0; i < 3; i++) rng();
  const analog = next.analog;
  analog.eraseSource = choice(analog.eraseSource,[0,1,2,3,4]);
  if (rng() >= .6 && mutate) rng();
  if (!locks.tempo) {
    analog.speed = value(analog.speed,.1,2,.01,[.15,.85]);
    analog.divider = choice(analog.divider,writeDivisors);
  }
  if (!locks.mask) {
    next.mask = choice(next.mask,maskModes);
    for (const [id,,lo,hi,step] of maskFields) {
      next.maskSettings[id] = value(next.maskSettings[id],lo,hi,step);
    }
    next.maskSettings.invert = choice(next.maskSettings.invert,[false,true]);
  }
  if (!locks.fader) next.crossfade = value(next.crossfade,0,100,1);
  return next;
}

// Restore only the leaves actually changed by this gesture. Live controls that
// were locked (or happened to keep their value) can still be played after it.
function undoMixerVariation(current, before, after) {
  for (const key of Object.keys(before)) {
    if (typeof before[key] === "object") undoMixerVariation(current[key],before[key],after[key]);
    else if (before[key] !== after[key]) current[key] = before[key];
  }
  return current;
}
