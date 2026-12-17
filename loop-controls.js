"use strict";

// Cubic travel gives fine control on either side of the neutral position.
// Keep the exact loaded value separately from the thumb position.
function motionControl(slider, index, stride, base, parent, tempo) {
  const min = Number(slider.min), max = Number(slider.max);
  const center = index === 2 ? 1 : 0;
  const unit = index === 2 ? "×/s" : index === 4 || index === 5 ? "%/s" : "°/s";
  const output = document.createElement("output");
  output.className = "motion-rate";
  output.title = "Ruch bazowy przy 1×/1 oraz średni ruch przy obecnych nastawach";
  parent.append(output);
  slider.min = -1000;
  slider.max = 1000;
  slider.step = 1;
  output.refresh = () => {
    const hz = (document.getElementById("signal-profile").value === "ntsc" ? 60000 / 1001 : 50) / stride;
    const {speed, divider} = tempo();
    const rate = f => Number((index === 2 ? base ** f : base * f * (unit === "%/s" ? 100 : 1)).toFixed(4));
    output.value = rate(hz) + " → " + rate(hz * speed / divider) + " " + unit;
    slider.setAttribute("aria-valuetext", base + " · " + output.value);
  };
  function set(value) {
    base = value;
    const span = value < center ? center - min : max - center;
    slider.value = 1000 * Math.cbrt((value - center) / span);
    output.refresh();
  }
  set(base);
  return {
    set, read: () => base,
    move() {
      const t = slider.valueAsNumber / 1000;
      base = Number((center + t ** 3 * (t < 0 ? center - min : max - center)).toFixed(9));
      output.refresh();
      return base;
    }
  };
}
