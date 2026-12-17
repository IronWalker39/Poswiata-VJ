"use strict";

function measureSignal() {
  const screen = document.querySelector("canvas");
  const engine = createVideoEngine(screen, { forceRGBA8: location.search === "?history=rgba8" });
  const gl = screen.getContext("webgl2");
  // The same charts can also be run against the original engine from 0d3b26a.
  const legacy = typeof createSignalClock === "undefined";
  const source = document.createElement("canvas");
  source.width = screen.width;
  source.height = screen.height;
  const brush = source.getContext("2d");
  const racks = [[], [], []];
  const neutral = [0, 1, 1, 0];
  const analog = { channels: [neutral, neutral], loop: [0, .98, 1, 0, 0, 0, 0, 0, 0, 0, .5, .01, 0, 0, 0], eraseSource: 0, seed: false };
  const mix = { analog, blend: 0, mask: 0, params: [0, .5, .01, 0, 0, 0, 1, 0] };
  const out = document.getElementById("results");
  function print(line) { out.textContent += line + "\n"; }
  function check(condition, message) { if (!condition) throw new Error(message); }
  function keepImage(label) {
    const image = document.createElement("canvas");
    image.width = screen.width;
    image.height = screen.height;
    image.getContext("2d").drawImage(screen, 0, 0);
    const figure = document.createElement("figure");
    const caption = document.createElement("figcaption");
    caption.textContent = label;
    figure.append(image, caption);
    document.getElementById("charts").append(figure);
  }
  function paint(color, x = 0, width = source.width) {
    brush.fillStyle = color;
    brush.fillRect(x, 0, width, source.height);
  }
  function render(field) {
    engine.render([source, source], racks, mix, field.time, {}, field);
    engine.present?.();
  }
  function row() {
    const data = new Uint8Array(screen.width * 4);
    gl.readPixels(0, 16, screen.width, 1, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return Array.from({ length: screen.width }, (_, x) => Array.from(data.slice(x * 4, x * 4 + 3)));
  }
  const luma = ([r, g, b]) => .299 * r + .587 * g + .114 * b;
  const first = { number: 0, parity: 0, time: 0, dtMs: 20 };
  print("Format pamięci: " + (engine.historyFormat ?? "RGBA8 (wersja wyjściowa)"));
  let reference;
  for (const hz of [30, 60, 120, 320]) {
    engine.clearAnalog();
    paint("black");
    paint("white", 12, 8);
    analog.loop[0] = 0;
    render(first);
    paint("black");
    analog.loop[0] = 1;
    const clock = legacy ? null : createSignalClock();
    let fields = 0;
    let level = 0, peak = 0, band = 0;
    function advance(field) {
      fields++;
      const input = field.time <= .5 + 1e-9 ? 1 : 0;
      level = legacy ? level + (input - level) * (input > level ? .45 : .1) :
        followEnvelope(level, input, field.dtMs, levelEnvelope);
      band = legacy ? band + (input - band) * (input > band ? .4 : .14) :
        followEnvelope(band, input, field.dtMs, bandEnvelope);
      peak = Math.max(peak, level);
      engine.render([source, source], racks, mix, field.time, {}, field);
    }
    for (let i = 0; i <= hz; i++) {
      if (clock) {
        clock.advance(i * 1000 / hz, 50, advance);
        engine.present();
      } else if (i) advance({ time: i / hz });
    }
    const pixels = row();
    const echo = pixels[15][0];
    const x = pixels.findIndex(rgb => rgb[0] > 0);
    keepImage("Echo po 1 s · " + hz + " Hz");
    print(hz + " Hz: " + fields + " obiegów, echo " + echo + "/255, x=" +
      x + ", audio szczyt/koniec " + peak.toFixed(5) + "/" + level.toFixed(5) + ", pasmo " + band.toFixed(5));
    if (!legacy) {
      reference ??= { echo, level, band };
      check(fields === 50 && x === 12 && echo > 0 && echo === reference.echo &&
        level === reference.level && band === reference.band,
        "Niezgodny stan po sekundzie");
    }
  }
  for (let i = 1; i <= 150; i++) render({ number: 50 + i, parity: i % 2, time: 1 + i / 50, dtMs: 20 });
  print("Ogon, po kolejnych 150 polach: " + row()[15][0] + "/255");
  if (engine.historyFormat === "RGBA16F") check(row()[15][0] < 24, "Zanik zatrzymał się za wcześnie");
  analog.loop[0] = 0;
  paint("rgb(64 64 64)");
  paint("rgb(200 112 112)", 32);
  function edge(label) {
    render(first);
    keepImage(label);
    const pixels = row();
    const colorX = pixels.findIndex(([r, , b]) => r - b > 60);
    const lumaX = pixels.findIndex(rgb => luma(rgb) > 100);
    print(label + ": chroma x=" + colorX + ", Y′ x=" + lumaX);
    if (!legacy) check(colorX === 40 && lumaX === 32, "Błędne położenie krawędzi");
  }
  mix.analog = undefined;
  racks[0].push({ type: "composite", enabled: true, params: [0, 0, 0, 8, 1, 1, 0, 0].map(base => ({ base, depth: 0 })) });
  edge("Efekt Composite +8");
  racks[0] = [];
  mix.outputSignal = [0, 0, 8, 0, 0, 0, 0, 0, 1, 0];
  edge("Wyjście Composite +8");
  mix.outputSignal = undefined;
  mix.analog = analog;
  paint("rgb(166 100 100)");
  for (const angle of [0, 120]) {
    analog.channels[0] = [angle, 1, 1, 0];
    render(first);
    keepImage("Barwa " + angle + "°");
    const rgb = row()[15];
    print("Barwa " + angle + "°: RGB " + rgb.join(", ") + ", Y′ " + luma(rgb).toFixed(3));
    if (!legacy) check(Math.abs(luma(rgb) - 119.734) <= 1, "Zmiana Y′ przekracza jeden poziom");
  }
  if (!legacy) {
    for (const interval of [200, 201, 250]) {
      const slowClock = createSignalClock();
      let total = 0, maximum = 0;
      for (let i = 0; i <= 10; i++) {
        let steps = 0;
        slowClock.advance(i * interval, 50, field => {
          steps++;
          total++;
          check(field.number === total && field.parity === total % 2, "Numer/parzystość pola");
        });
        if (i) check(steps === 2, "Przeciążenie zegara");
        maximum = Math.max(maximum, steps);
      }
      const expectedDrops = Math.floor(10 * interval / 20) - 20;
      check(total === 20 && slowClock.dropped === expectedDrops && slowClock.overloaded, "Bilans przeciążenia");
      print("10 × " + interval + " ms: " + total + " pól PAL, maks. " + maximum + " na wywołanie");
      print("Pominięte pola: " + slowClock.dropped);
    }
    const stall = createSignalClock();
    let simulated = 0;
    for (const ms of [0, 211, 220]) stall.advance(ms, 50, field => { simulated = field.time; });
    check(simulated === .06 && stall.dropped === 8 && !stall.overloaded, "Reszta lub pojedyncze zacięcie");
    const clock = createSignalClock();
    let field;
    const tick = ms => clock.advance(ms, 60000 / 1001, next => { field = next; });
    for (let ms = 0; ms <= 1001; ms++) tick(ms);
    check(field.number === 60 && field.parity === 0, "Zegar NTSC");
    clock.pause();
    tick(5000);
    check(field.number === 60, "Nadrobiono pauzę");
    tick(5017);
    check(field.number === 61 && field.parity === 1, "Wznowienie pola NTSC");
    print("NTSC: 60 pól w 1001 ms. Po pauzie: pole 61.");

    // At 50 fields/s, a frame feedback with gain 0.5 must halve only every two fields.
    mix.analog = undefined;
    paint("white");
    const values = [1, .5, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0];
    racks[2] = [{ type: "feedback", enabled: true, params: values.map(base => ({ base, depth: 0 })) }];
    const readings = [];
    for (let n = 1; n <= 4; n++) {
      render({ number: n, parity: n % 2, time: n / 50, dtMs: 20 });
      readings.push(row()[15][0]);
      paint("black");
    }
    check(readings[0] === readings[1] && readings[2] === readings[3] &&
      Math.abs(readings[0] / 2 - readings[2]) <= 1 && readings[2] > 0, "Zegar pamięci klatkowej");
    print("Feedback klatkowy, cztery kolejne pola: " + readings.join(", "));

    // A=0.2, B=0.4, fader 25% -> 0.25. Then lift Program by 0.1 and add a 0.1 output pedestal.
    const lift = amount => ({ type: "color", enabled: true,
      params: [0, 1, 1, amount].map(base => ({ base, depth: 0 })) });
    racks[0] = [lift(.2)];
    racks[1] = [lift(.4)];
    racks[2] = [lift(.1)];
    mix.analog = analog;
    mix.route = "serial";
    mix.params[0] = .25;
    mix.outputSignal = [0,0,0,0,0,0,0,.1,1,0];
    analog.channels = [neutral, neutral];
    analog.loop[1] = 1;
    render(first);
    const serial = row()[15][0];
    analog.loop[0] = 1;
    racks[2][0].enabled = false;
    render(first);
    const loop = row()[15][0];
    analog.loop[0] = 0;
    racks[1] = [];
    mix.params[0] = 1;
    mix.outputSignal = undefined;
    engine.render([source, null], racks, mix, first.time, {}, first);
    engine.present();
    const returned = row()[15][0];
    check(Math.abs(serial - 106) <= 1 && Math.abs(loop - 83) <= 1 && Math.abs(returned - loop) <= 1,
      "Trasa szeregowa / punkty powrotu");
    print("Trasa szeregowa: " + serial + ", powrót miksera z obejściem Program: " + loop +
      ", poprzedni Program na B: " + returned);
    // Predict the center pixel from each write, independently of the GPU.
    // The Program lift adds .1; the output pedestal maps x to .1 + .9*x.
    racks[0]=[];racks[1]=[];racks[2]=[lift(.1)];
    mix.params[0]=0;
    mix.outputSignal=[0,0,0,0,0,0,0,.1,1,0];
    const pedestal=x=>.1+.9*x;
    const testField=n=>({number:n,parity:n%2,time:n/50,dtMs:20});
    const close=(byte,expected,label)=>check(Math.abs(byte-255*expected)<3,label+" "+byte+" / "+expected);
    for(const tap of ["mixer","program","output"]) for(const divider of [1,2,4,8]) {
      engine.clearAnalog();
      analog.returnTap=tap;analog.divider=divider;
      paint("rgb(51 51 51)");
      let history=0;
      const samples=[];
      for(let n=0;n<=2*divider+1;n++){
        analog.loop[0]=n===0 ? 0 : 1;
        const pre=n===0 ? .2 : history, post=pre+.1, final=pedestal(post);
        render(testField(n));
        const byte=row()[15][0];
        samples.push(byte);
        close(byte,final,tap+" N="+divider+" pole "+n);
        if(n%divider===0) history=tap==="mixer" ? pre : tap==="program" ? post : final;
      }
      if(divider===1) print("Punkt "+tap+" · pierwsze cztery pola: "+samples.join(", "));
    }

    // Switching the point or performing in Glitcher alone must keep the last
    // analog field. Program on B always reads the previous final output.
    engine.clearAnalog();paint("rgb(51 51 51)");
    analog.returnTap="output";analog.loop[0]=0;analog.divider=1;
    render(testField(1));
    const retained=pedestal(.3);
    analog.returnTap="mixer";analog.loop[0]=1;mix.analog=undefined;
    paint("black");render(testField(2));render(testField(3));
    mix.analog=analog;render(testField(4));
    const previous=row()[15][0]/255;
    close(previous*255,pedestal(retained+.1),"Zachowany ślad po przełączeniu punktu i trasy");
    racks[2]=[];mix.outputSignal=undefined;mix.params[0]=1;analog.loop[0]=0;
    engine.render([source,null],racks,mix,.1,{},testField(5));engine.present();
    close(row()[15][0],previous,"Poprzednie końcowe pole na wejściu B");
    measureLoopTempo(print, check);
  }
  if (gl.getError() !== gl.NO_ERROR) throw new Error("Błąd WebGL podczas pomiaru");
}

try { measureSignal(); }
catch (error) { document.getElementById("results").textContent += "\nBŁĄD: " + error.stack; }
