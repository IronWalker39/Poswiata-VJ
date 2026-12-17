"use strict";

const lfoShapes = {
  sine: ["Sinus", (phase) => Math.sin(phase * Math.PI * 2)],
  triangle: ["Trójkąt", (phase) => 1 - 4 * Math.abs(phase - .5)],
  ramp: ["Piła ↑", (phase) => phase * 2 - 1],
  reverse: ["Piła ↓", (phase) => 1 - phase * 2],
  square: ["Prostokąt", (phase) => phase < .5 ? 1 : -1]
};
