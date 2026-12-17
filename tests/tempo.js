"use strict";

function measureLoopTempo(print, check) {
  const screen = document.createElement("canvas");
  screen.width = 96;
  screen.height = 64;
  const engine = createVideoEngine(screen, {forceRGBA8: location.search === "?history=rgba8"});
  const gl = screen.getContext("webgl2");
  const source = document.createElement("canvas");
  source.width = screen.width;
  source.height = screen.height;
  const ctx = source.getContext("2d");
  const neutral = [0,1,1,0];
  const mix = { blend:0, mask:0, params:[0,.5,.01,0,0,0,1,0] };
  const racks = [[],[],[]];
  function setup(kind, speed, divider, gain, geometry, marker) {
    engine.clearFeedback();
    engine.clearAnalog();
    const [zoom, angle, dx] = geometry;
    const analog = { channels:[neutral,neutral], loop:[0,gain,zoom,angle,dx,0,0,0,0,0,.5,.01,0,0,0],
      eraseSource:0, seed:false, speed, divider };
    const settings = [0,gain,zoom,angle,dx,0,0,0,0,1,1,0,speed,divider];
    const feedback = { type:"feedback", enabled:true, params:settings.map(base => ({base,depth:0})) };
    mix.analog = kind === "analog" ? analog : undefined;
    racks[2] = mix.analog ? [] : [feedback];
    ctx.fillStyle = "black";
    ctx.fillRect(0,0,96,64);
    ctx.fillStyle = "white";
    if (marker) ctx.fillRect(68,28,8,7);
    else ctx.fillRect(0,0,96,64);
    render(0);
    ctx.fillStyle = "black";
    ctx.fillRect(0,0,96,64);
    analog.loop[0] = feedback.params[0].base = 1;
  }
  function render(n) {
    engine.render([source,source],racks,mix,n/50,{}, {number:n, parity:n%2,time:n/50,dtMs:20});
    engine.present();
  }
  function pixels(w,h) {
    const result = new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,result);
    return result;
  }
  function centroid() {
    const bytes = pixels(96,64);
    let sum=0, x=0, y=0;
    for (let i=0; i<96*64; i++) {
      const weight = bytes[4*i];
      sum += weight;
      x += weight*(i%96+.5);
      y += weight*(Math.floor(i/96)+.5);
    }
    return [x/sum,y/sum];
  }
  for (const kind of ["analog","feedback"]) {
    const f = kind === "analog" ? 50 : 25;
    for (const [label, geometry] of [["obrót",[1,30/f,0]], ["zoom",[1.3**(1/f),0,0]], ["X",[1,0,.12/f]]]) {
      const centers = [1,.5].map(speed => {
        setup(kind,speed,1,1,geometry,true);
        for (let n=1; n<=50/speed; n++) render(n);
        return centroid();
      });
      const error = Math.hypot(centers[0][0]-centers[1][0],centers[0][1]-centers[1][1]);
      check(error < 1.5 && Math.hypot(centers[0][0]-72,centers[0][1]-32.5)>3, "Geometria " + kind + " " + label + ": " + error);
      print(kind + " " + label + " · różnica centroidów " + error.toFixed(3) + " px");
    }
    const decay = [.1,.5,1,2].map(speed => {
      setup(kind,speed,1,.98,[1,0,0],false);
      for (let n=1; n<=50; n++) render(n);
      return pixels(1,1)[0];
    });
    check(new Set(decay).size === 1, "Zanik zależy od prędkości");
    print(kind + " · zanik dla czterech prędkości: " + decay.join("/"));
    for (const hz of [30,60,120,320]) {
      setup(kind,1,4,.98,[1,0,0],false);
      const clock = createSignalClock();
      let writes=0, previous;
      function observe(n) {
        render(n);
        const current = pixels(1,1)[0];
        if (previous !== undefined && current !== previous) writes++;
        previous = current;
      }
      for (let i=0; i<=hz*4; i++) clock.advance(i*1000/hz,50,field=>observe(field.number));
      observe(201); // the write at field 200 first appears in the next field
      check(writes === f, "Rytm zapisu " + kind + " @" + hz + ": " + writes);
      print(kind + " · " + hz + " Hz, zmiany pamięci w 4 s: " + writes);
    }
  }
}
