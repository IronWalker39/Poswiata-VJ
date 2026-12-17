"use strict";

// Uniform order for Glitcher effects. Neither UI order nor v3
// object enumeration determines these positions.
const effectKeys = {
  color: "hue saturation contrast brightness",
  transform: "zoom rotation x y",
  kaleido: "segments phase zoom",
  wave: "waveX waveY frequency speed",
  rgb: "shiftX shiftY",
  pixel: "columns rows",
  poster: "levels solarization threshold",
  edge: "intensity radius mix",
  analog: "jitter grain scanlines bandHeight",
  feedback: "amount decay zoom rotation shiftX shiftY hueStep addition black contrast saturation traceThreshold speed divider",
  mirror: "tilesX tilesY phaseX phaseY",
  blur: "radius angle mix",
  displace: "shiftX shiftY source",
  ram: "mix coverage addressXor lumaXor cbXor crXor blockSize writeRate freeze randomRate",
  composite: "syncError verticalShift burstPhase chromaDelay saturation syncRecovery leakage speed",
  keyer: "level threshold softness invert source fill hue saturation brightness mode keyHue",
  wipe: "level size softness pattern x y rotation stripes source invert",
  enhancer: "gain black resonance spacing fold threshold leakage mix invert",
  injection: "frequency amplitude phase drift waveform luma chroma sync standard",
  bitcrush: "bits spread space dither scale mix",
  macroblock: "block damage shift quantize chroma hold rate seed mix",
  pixelsort: "direction key low high length order shift bandMin bandMax bandChance edge rate seed streak mix",
  pixelsortBlocks: "direction key low high length order mix",
  slitscan: "depth axis reverse curve scroll mix",
  datamosh: "mosh block range gain memory chroma iframe mix"
};
for (const type of Object.keys(effectKeys)) effectKeys[type] = Object.freeze(effectKeys[type].split(" "));
Object.freeze(effectKeys);
