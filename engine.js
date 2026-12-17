"use strict";

const effects = {
  color: { name: "Kolor", mode: 1, params: [
    ["Hue °", -180, 180, 0, 1], ["Nasycenie", 0, 3, 1, .01],
    ["Kontrast", 0, 3, 1, .01], ["Jasność", -.5, .5, 0, .01]
  ] },
  transform: { name: "Transformacja", mode: 2, params: [
    ["Zoom", .2, 4, 1, .01], ["Obrót °", -180, 180, 0, 1],
    ["Pozycja X", -1, 1, 0, .01], ["Pozycja Y", -1, 1, 0, .01]
  ] },
  kaleido: { name: "Kalejdoskop", mode: 3, params: [
    ["Segmenty", 2, 24, 6, 1], ["Faza °", -180, 180, 0, 1], ["Zoom", .3, 4, 1, .01]
  ] },
  wave: { name: "Deformacja falą", mode: 4, params: [
    ["Fala X", -.4, .4, .04, .001], ["Fala Y", -.4, .4, .02, .001],
    ["Częstotliwość", 1, 40, 9, .1], ["Prędkość", -12, 12, 2, .1]
  ] },
  rgb: { name: "Separacja RGB", mode: 5, params: [
    ["Przesunięcie X", -.2, .2, .012, .001], ["Przesunięcie Y", -.2, .2, 0, .001]
  ] },
  pixel: { name: "Pikselizacja", mode: 6, params: [
    ["Kolumny", 4, 960, 120, 1], ["Wiersze", 4, 540, 68, 1]
  ] },
  poster: { name: "Posteryzacja / solarizacja", mode: 7, params: [
    ["Poziomy", 2, 64, 6, 1], ["Solarizacja", 0, 1, 0, .01], ["Próg", 0, 1, .5, .01]
  ] },
  edge: { name: "Kontury", mode: 8, params: [
    ["Intensywność", 0, 8, 2, .01], ["Promień px", 1, 16, 2, .1], ["Miks", 0, 1, .75, .01]
  ] },
  analog: { name: "Zakłócenia analogowe", mode: 9, params: [
    ["Jitter", 0, .35, .02, .001], ["Ziarno", 0, 1, .08, .01],
    ["Linie skanowania", 0, 1, .26, .01], ["Wysokość pasów px", 1, 90, 12, 1]
  ] },
  feedback: { name: "Feedback klatkowy", mode: 10, params: [
    ["Ilość", 0, 1, .78, .01], ["Zanik", 0, 1, .97, .001],
    ["Zoom", .8, 1.2, 1.02, .000001], ["Obrót °", -20, 20, 1, .0001],
    ["Przesunięcie X", -.2, .2, 0, .000001], ["Przesunięcie Y", -.2, .2, 0, .000001],
    ["Hue na klatkę °", -90, 90, 4, .0001], ["Addycja", 0, 1, .25, .01],
    ["Poziom czerni pętli", -.25, .25, 0, .001], ["Kontrast pętli", 0, 2, 1, .01],
    ["Nasycenie pętli", 0, 3, 1, .01], ["Próg smug · − ciemne / + jasne", -1, 1, 0, .01],
    ["Prędkość pętli", .1, 2, .25, .01], ["Dzielnik zapisu", 1, 8, 1, 1]
  ], memory: "output" },
  mirror: { name: "Lustro i kafle", mode: 11, params: [
    ["Kafle X", 1, 12, 2, 1], ["Kafle Y", 1, 12, 2, 1],
    ["Faza X", -1, 1, 0, .01], ["Faza Y", -1, 1, 0, .01]
  ] },
  blur: { name: "Rozmycie kierunkowe", mode: 12, params: [
    ["Promień px", 0, 48, 8, .1], ["Kąt °", -180, 180, 0, 1], ["Miks", 0, 1, 1, .01]
  ] },
  displace: { name: "Modulacja obrazem A/B", mode: 13, params: [
    ["Przesunięcie X", -.4, .4, .06, .001], ["Przesunięcie Y", -.4, .4, .04, .001],
    ["Źródło A ↔ B", 0, 1, 1, 1]
  ] },
  ram: { name: "RAM bend · adres i dane", mode: 14, memory: "sample",
    help: "Maski XOR przełączają bity adresu lub danych. Zacznij od potęg dwójki, np. 32, 256 i 2048 dla adresu. Zero wyłącza daną maskę.", params: [
    ["Miks", 0, 1, 1, .01], ["Pokrycie bloków", 0, 1, .45, .01],
    ["Maska XOR adresu", 0, 65535, 2176, 1], ["Maska XOR luminancji", 0, 255, 0, 1],
    ["Maska XOR Cb", 0, 255, 32, 1], ["Maska XOR Cr", 0, 255, 64, 1],
    ["Rozmiar bloku px", 1, 128, 24, 1], ["Zegar zapisu · Hz", 1, 60, 12, 1],
    ["Stop-klatka RAM", 0, 1, 0, 1], ["Losowanie bloków · Hz", 0, 30, 5, 1]
  ] },
  composite: { name: "Composite · sync i chroma", mode: 15,
    help: "Odtwarzanie synchronizacji stabilizuje geometrię. Zmiany fazy i opóźnienie koloru zostają w obrazie.", params: [
    ["Błąd synchronizacji X", 0, .3, .035, .001], ["Przesuw pionowy", -1, 1, 0, .001],
    ["Faza burst °", -180, 180, 16, 1], ["Opóźnienie chromy px", -60, 60, 12, 1],
    ["Nasycenie chromy", 0, 3, 1, .01], ["Odtwarzanie synchronizacji", 0, 1, .65, .01],
    ["Przeciek chromy do luma", 0, 1, .15, .01], ["Tempo błędu · Hz", 0, 30, 9, .1]
  ] },
  keyer: { name: "DSK · zewnętrzna maska i fill", mode: 16,
    help: "Maskę wyznacza luminancja lub wybrana barwa kanału A albo B. Fill dostarcza obraz z osobnego źródła. Łańcuch Program pobiera obydwa kanały po ich efektach.", params: [
    ["Poziom klucza", 0, 1, 1, .01], ["Próg / tolerancja", 0, 1, .28, .01],
    ["Miękkość", 0, .5, .05, .001], ["Odwróć klucz", 0, 1, 0, 1],
    ["Maska z kanału A ↔ B", 0, 1, 1, 1], ["Fill · A / B / kolor", 0, 2, 1, 1],
    ["Barwa fill °", 0, 360, 57, 1], ["Nasycenie fill", 0, 1, .9, .01],
    ["Jasność fill", 0, 1, .9, .01], ["Tryb · luma / chroma", 0, 1, 0, 1],
    ["Barwa chroma key °", 0, 360, 120, 1]
  ] },
  wipe: { name: "Wipe · pozycjoner", mode: 17,
    help: "Numer wzoru: 0 linia, 1 koło, 2 romb, 3 pasy. Pozycję i rozmiar można modulować niezależnie.", params: [
    ["Poziom", 0, 1, 1, .01], ["Rozmiar / przejście", 0, 1, .45, .01],
    ["Miękkość", 0, .5, .025, .001], ["Wzór · linia / koło / romb / pasy", 0, 3, 1, 1],
    ["Pozycja X", -.9, .9, 0, .001], ["Pozycja Y", -.9, .9, 0, .001],
    ["Obrót °", -180, 180, 0, 1], ["Pasy", 1, 24, 6, 1],
    ["Źródło A ↔ B", 0, 1, 1, 1], ["Odwróć wipe", 0, 1, 0, 1]
  ] },
  enhancer: { name: "Enhancer · rezonans i przester", mode: 18,
    help: "Rezonans wzmacnia opóźnione kontury w obrębie linii. Podnieś wzmocnienie i ustaw poziom zawijania, aby uzyskać solaryzację.", params: [
    ["Wzmocnienie luma", 0, 4, 1.25, .01], ["DC offset", -.5, .5, 0, .005],
    ["Rezonans", -.95, .95, .5, .01], ["Odstęp ech · px", 1, 24, 4, .1],
    ["Wavefold", 0, 1, .2, .01], ["Próg przesteru", .1, 1, .78, .01],
    ["Przeciek do chromy", 0, 1, .35, .01], ["Miks", 0, 1, 1, .01],
    ["Odwróć luminancję", 0, 1, 0, 1]
  ] },
  injection: { name: "Oscylator rastrowy · injection", mode: 19,
    help: "W PAL ustaw oscylator blisko 15 625 Hz. Różnica częstotliwości zmienia nachylenie wzoru. Wybierz sinus, prostokąt lub piłę i podaj przebieg do luma, chromy albo synchronizacji.", params: [
    ["Częstotliwość · Hz", 15000, 16250, 15661, 1], ["Amplituda", 0, 1, .28, .01],
    ["Faza °", -180, 180, 0, 1], ["Dryf · cykle/s", -8, 8, .075, .005],
    ["Przebieg · sinus / prostokąt / piła", 0, 2, 0, 1],
    ["Do luminancji", 0, 1, .85, .01], ["Do chromy", 0, 1, .35, .01],
    ["Do synchronizacji X", 0, 1, .1, .01], ["Raster PAL / NTSC", 0, 1, 0, 1]
  ] },
  // Phase 7 digital effects run in their own shader program (`digital` is its
  // mode there), so the modes above keep their exact output. `nowy` marks
  // them in the interface for now (faza7-wytyczne A.7).
  bitcrush: { name: "Bitcrush · głębia i dither", digital: 1, nowy: true,
    help: "Mniej bitów to mniej poziomów jasności. Rozjazd daje kanałom R i B różną głębię, dither rozprasza progi.", params: [
    ["Bity", 1, 8, 4, 1], ["Rozjazd kanałów · bity R/B", -3, 3, 0, 1],
    ["Przestrzeń · RGB / YUV", 0, 1, 0, 1], ["Dither · brak / Bayer 4×4 / Bayer 8×8 / szum", 0, 3, 1, 1],
    ["Skala dithera px", 1, 8, 1, .1], ["Miks", 0, 1, 1, .01]
  ] },
  macroblock: { name: "Makrobloki · błędy kodeka", digital: 2, nowy: true, digitalMemory: true,
    help: "Uszkodzone bloki przesuwają się i tracą szczegół; zamrożone bloki zostają z poprzedniego obrazu.", params: [
    ["Blok · 8 / 16 / 32 px", 0, 2, 1, 1], ["Uszkodzenie", 0, 1, .15, .01],
    ["Przesunięcie bloków px", 0, 64, 12, 1], ["Kwantyzacja", 0, 1, .4, .01],
    ["Przesunięcie chromy px", 0, 32, 6, 1], ["Zamrożenie", 0, 1, .1, .01],
    ["Tempo zmian · Hz", 0, 30, 6, .1], ["Ziarno", 0, 999, 1, 1], ["Miks", 0, 1, 1, .01]
  ] },
  pixelsort: { name: "Pixel sort · sortowanie odcinków", digital: 3, nowy: true,
    help: "Smugi to ciągi pikseli z kluczem między progami, posortowane w całości. Pasma przesunięte w poziomie łamią smugi jak w cyfrowym glitchu.", params: [
    ["Kierunek · poziomo / pionowo", 0, 1, 0, 1], ["Klucz · jasność / barwa / nasycenie", 0, 2, 0, 1],
    ["Próg dolny", 0, 1, .25, .01], ["Próg górny", 0, 1, .8, .01],
    ["Maks. długość px · 960 = cały wiersz", 4, 960, 960, 1], ["Kolejność · rosnąco / malejąco", 0, 1, 0, 1],
    ["Przesunięcie pasm · maks. px", 0, 240, 24, 1], ["Wysokość pasm · od px", 1, 120, 6, 1],
    ["Wysokość pasm · do px", 1, 240, 48, 1], ["Udział przesuniętych pasm", 0, 1, .35, .01],
    ["Krawędź · zawinięcie / rozciągnięcie", 0, 1, 0, 1], ["Tempo zmian · Hz", 0, 30, 3, .1],
    ["Ziarno", 0, 999, 1, 1], ["Przenikanie smug", 0, 1, 0, .01], ["Miks", 0, 1, 1, .01]
  ] },
  // The stage 1 pixel sort (K-032, 7489895), kept unchanged at Iron's request.
  pixelsortBlocks: { name: "Pixel sort · bloki (legacy)", digital: 6, nowy: true,
    help: "Sortowane są tylko piksele z kluczem między progami, w odcinkach o podanej długości.", params: [
    ["Kierunek · poziomo / pionowo", 0, 1, 0, 1], ["Klucz · jasność / barwa / nasycenie", 0, 2, 0, 1],
    ["Próg dolny", 0, 1, .25, .01], ["Próg górny", 0, 1, .8, .01],
    ["Długość odcinka px", 4, 64, 32, 1], ["Kolejność · rosnąco / malejąco", 0, 1, 0, 1], ["Miks", 0, 1, 1, .01]
  ] },
  slitscan: { name: "Slit-scan · historia klatek", digital: 4, nowy: true,
    help: "Każde miejsce kadru pokazuje inną chwilę z ostatnich klatek. Głębokość ustala, ile klatek pamięci GPU zajmuje historia.", params: [
    ["Głębokość · klatki", 2, 120, 30, 1], ["Oś · poziomo / pionowo / promieniowo / luma A / luma B", 0, 4, 1, 1],
    ["Odwróć czas", 0, 1, 0, 1], ["Krzywa · liniowa / sinus", 0, 1, 0, 1],
    ["Przewijanie · Hz", -4, 4, 0, .01], ["Miks", 0, 1, 1, .01]
  ] },
  datamosh: { name: "Datamosh · P-klatki bez I-klatek", digital: 5, nowy: true,
    help: "Poprzedni obraz przesuwa się wektorami ruchu z nowego. I-klatka powyżej 0,5 pokazuje świeży obraz.", params: [
    ["Mosh", 0, 1, .9, .01], ["Blok wektorów · 8 / 16 / 32 px", 0, 2, 1, 1],
    ["Zasięg szukania px", 2, 32, 12, 1], ["Wzmocnienie ruchu ×", 0, 4, 1, .01],
    ["Pamięć wektorów", 0, 1, .5, .01], ["Rozjazd chromy", 0, 1, .2, .01],
    ["I-klatka", 0, 1, 0, .01], ["Miks", 0, 1, 1, .01]
  ] }
};

// Wall time schedules fields. Signal time stays continuous across pauses and standard changes.
function createSignalClock() {
  let lastMs, remainderMs = 0, number = 0, timeMs = 0;
  let dropped = 0;
  const recentDrops = [];
  return {
    get dropped() { return dropped; },
    get overloaded() { return recentDrops.length >= 3; },
    pause() { lastMs = undefined; remainderMs = 0; recentDrops.length = 0; },
    advance(nowMs, fieldHz, step) {
      const elapsed = nowMs - (lastMs ?? nowMs);
      lastMs = nowMs;
      if (elapsed < 0) {
        remainderMs = 0;
        return;
      }
      const dtMs = 1000 / fieldHz;
      // Discard excess wall time under sustained load; never queue an unbounded backlog.
      remainderMs += elapsed;
      const due = Math.floor((remainderMs + 1e-7) / dtMs);
      remainderMs = Math.max(0, remainderMs - due * dtMs);
      const steps = Math.min(due, 2);
      dropped += due - steps;
      while (recentDrops.length && recentDrops[0] <= nowMs - 1000) recentDrops.shift();
      if (due > steps) recentDrops.push(nowMs);
      for (let i = 0; i < steps; i++) {
        timeMs += dtMs;
        number++;
        step({ number, parity: number % 2, time: timeMs / 1000, dtMs });
      }
    }
  };
}

const levelEnvelope = { attackMs: 28, releaseMs: 158 };
const writeDivisors = [1, 2, 4, 8];
function writeDivisor(n) { return writeDivisors.includes(n) ? n : 1; }

// Effective value of a modulated parameter (faza6-wytyczne A.2):
// base + Σ signal·depth·(max − min), clamped, or wrapped for cyclic parameters.
// One source keeps the exact expression of the former single modulation.
function modulatedValue(base, min, max, cyclic, entries, signals) {
  let value = base + 0;
  if (entries.length) {
    value = base;
    for (const { source, depth } of entries) value += (signals[source] ?? 0) * depth * (max - min);
  }
  if (cyclic && (value < min || value > max)) {
    const size = max - min;
    return min + ((value - min) % size + size) % size;
  }
  return Math.max(min, Math.min(max, value));
}

// Modulation of a module whose uniforms are a plain array; `place` gives the
// index of a parameter (or undefined) and `unit` its scale in that array.
// Without entries the same array is returned, so unmodulated fields are unchanged.
const mixerSlots = { crossfade: 0, size: 1, softness: 2, x: 4, y: 5, speed: 7 };
function modulateModule(values, state, type, signals, place = field => field.slot, unit = () => 1) {
  const map = state?.modulation;
  if (!map || typeof PoswiataModules === "undefined") return values;
  let result = values;
  for (const [key, entries] of Object.entries(map)) {
    if (!entries.length) continue;
    const field = PoswiataModules.moduleTypes.get(type).params.find(p => p.key === key);
    const index = field && place(field);
    if (index === undefined || index === null) continue;
    if (result === values) result = values.slice();
    // The array may hold a live override (erase button), so it is the base when units agree.
    const scale = unit(field), base = scale === 1 ? values[index] : state.params[key];
    result[index] = modulatedValue(base, field.min, field.max, field.cyclic, entries, signals) * scale;
  }
  return result;
}

// Both loops store zoom, rotation, X/Y and hue at positions 2–6.
function loopMotion(params, speed = 1) {
  if (speed === 1) return params;
  const scaled = params.slice();
  scaled[2] = params[2] ** speed;
  for (let i = 3; i <= 6; i++) scaled[i] *= speed;
  return scaled;
}
const bandEnvelope = { attackMs: 33, releaseMs: 111 };

function followEnvelope(value, input, dtMs, { attackMs, releaseMs }) {
  return value + (input - value) * -Math.expm1(-dtMs / (input > value ? attackMs : releaseMs));
}

function linkVideoProgram(gl,vertex,fragment) {
  function compile(type, sourceCode) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, sourceCode);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const shaderProgram = gl.createProgram();
  const shaders = [compile(gl.VERTEX_SHADER, vertex), compile(gl.FRAGMENT_SHADER, fragment)];
  shaders.forEach((shader) => gl.attachShader(shaderProgram, shader));
  gl.linkProgram(shaderProgram);
  shaders.forEach((shader) => gl.deleteShader(shader));
  if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(shaderProgram));
  gl.useProgram(shaderProgram);
  return shaderProgram;
}

function createVideoEngine(canvas, { forceRGBA8 = false, units=canvas, meter, historyBankBytes } = {}) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl) throw new Error("WebGL2 jest niedostępny.");
  const vertex = `#version 300 es
    out vec2 uv;
    void main() {
      vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
      uv = p;
      gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
    }`;
  // Compile the actual texel pitch as a constant. Keep the SD expression
  // identical: even a runtime division of equal dimensions alters feedback.
  const texelPitch=(units.width/canvas.width).toFixed(12);
  const fragment = `#version 300 es
    precision highp float;
    precision highp int;
    precision highp sampler2D;
    in vec2 uv;
    out vec4 result;
    uniform sampler2D source, aux, fillImage;
    uniform int mode, blend, mask, fieldNumber;
    uniform highp uint noiseSeed;
    uniform vec4 a, b, d, e;
    uniform vec2 size;
    uniform float t;
    const float PI = 3.14159265;
    float luma(vec3 c) { return dot(c, vec3(.2126,.7152,.0722)); }
    vec3 hue(vec3 c, float angle) {
      vec3 axis = vec3(.5773503);
      float r = radians(angle);
      return c*cos(r) + cross(axis,c)*sin(r) + axis*dot(axis,c)*(1.0-cos(r));
    }
    vec2 rotate(vec2 p, float angle) {
      float r = radians(angle);
      return mat2(cos(r), sin(r), -sin(r), cos(r))*p;
    }
    vec3 encodeVideo(vec3 rgb) {
      float y = dot(rgb, vec3(.299,.587,.114));
      return vec3(y,(rgb.b-y)/1.772,(rgb.r-y)/1.402);
    }
    vec3 decodeVideo(vec3 ycc) {
      return vec3(ycc.x+1.402*ycc.z,ycc.x-.344136*ycc.y-.714136*ycc.z,ycc.x+1.772*ycc.y);
    }
    vec3 solidFill(float angle, float saturation, float brightness) {
      vec3 wheel = clamp(abs(mod(angle/60.0+vec3(0,4,2),6.0)-3.0)-1.0,0.0,1.0);
      return brightness*mix(vec3(1),wheel,saturation);
    }
    vec2 transform(vec2 p, float zoom, float angle, vec2 offset) {
      vec2 aspect = vec2(size.x/size.y, 1.0);
      return rotate((p-.5-offset)*aspect, -angle)/aspect/zoom+.5;
    }
    vec3 sampleBlack(sampler2D image, vec2 p) {
      if (any(lessThan(p,vec2(0))) || any(greaterThan(p,vec2(1)))) return vec3(0);
      return texture(image,p).rgb;
    }
    float noise(uvec2 pixel) {
      uint h = pixel.x * 0x9e3779b1u ^ pixel.y * 0x85ebca77u ^ noiseSeed * 0xc2b2ae3du;
      h = (h ^ (h >> 16u)) * 0x7feb352du;
      h = (h ^ (h >> 15u)) * 0x846ca68bu;
      h ^= h >> 16u;
      return float(h >> 8u) / 16777216.0;
    }
    vec3 composite(vec3 x, vec3 y) {
      if (blend==1) return 1.0-(1.0-x)*(1.0-y);
      if (blend==2) return x*y;
      if (blend==3) return abs(x-y);
      if (blend==4) return x+y;
      if (blend==5) return mix(2.0*x*y,1.0-2.0*(1.0-x)*(1.0-y),step(.5,x));
      if (blend==6) return max(x,y);
      if (blend==7) return min(x,y);
      if (blend==8) return x-y;
      return y;
    }
    float matte(vec3 y) {
      vec2 p = abs((uv-.5)*vec2(size.x/size.y,1.0)-b.xy);
      float d = -1.0;
      if (mask==1) d = length(p)-a.y;
      if (mask==2) d = p.x+p.y-a.y;
      if (mask==3) d = abs(fract(uv.x*b.z-t*b.w)-.5)-a.y*.5;
      if (mask==4) d = a.y-encodeVideo(y).x;
      if (mask==5) d = a.y-uv.x;
      if (mask==6) d = a.y-distance(y,vec3(0,1,0))/1.73205;
      float m = 1.0-smoothstep(-max(a.z,.0001),max(a.z,.0001),d);
      return mask==0 ? 1.0 : mix(m,1.0-m,a.w);
    }
    void main() {
      vec3 c = texture(source,uv).rgb;
      if (mode == 1) {
        c = hue(c,a.x);
        c = (mix(vec3(luma(c)),c,a.y)-.5)*a.z+.5+a.w;
      } else if (mode == 2) {
        c = sampleBlack(source,transform(uv,a.x,a.y,a.zw));
      } else if (mode == 3) {
        vec2 aspect = vec2(size.x/size.y,1.0);
        vec2 p = (uv-.5)*aspect;
        float wedge = 2.0*PI/round(a.x);
        float angle = abs(mod(atan(p.y,p.x)+radians(a.y)+wedge*.5,wedge)-wedge*.5);
        c = sampleBlack(source,.5+length(p)*vec2(cos(angle),sin(angle))/aspect/a.z);
      } else if (mode == 4) {
        vec2 wave = sin(uv.yx*a.z*2.0*PI+t*a.w);
        c = sampleBlack(source,uv+wave*a.xy);
      } else if (mode == 5) {
        c = vec3(sampleBlack(source,uv+a.xy).r,c.g,sampleBlack(source,uv-a.xy).b);
      } else if (mode == 6) {
        c = texture(source,(floor(uv*a.xy)+.5)/a.xy).rgb;
      } else if (mode == 7) {
        c = round(c*(round(a.x)-1.0))/(round(a.x)-1.0);
        c = mix(c,1.0-c,step(vec3(a.z),c)*a.y);
      } else if (mode == 8) {
        vec2 px = a.y/size;
        vec3 dx = texture(source,uv+vec2(px.x,0)).rgb-texture(source,uv-vec2(px.x,0)).rgb;
        vec3 dy = texture(source,uv+vec2(0,px.y)).rgb-texture(source,uv-vec2(0,px.y)).rgb;
        c = mix(c,sqrt(dx*dx+dy*dy)*a.x,a.z);
      } else if (mode == 9) {
        float y = uv.y*size.y;
        float jitter = (noise(uvec2(uint(y/a.w),0xffffu))-.5)*a.x;
        c = sampleBlack(source,uv+vec2(jitter,0));
        c += (noise(uvec2(uv*size))-.5)*a.y;
        c *= 1.0-a.z*step(3.0,mod(floor(y),4.0));
      } else if (mode == 10) {
        vec3 history = hue(sampleBlack(aux,transform(uv,a.z,a.w,b.xy)),b.z);
        if (d.x != 0.0 || d.y != 1.0 || d.z != 1.0) {
          vec3 ycc = encodeVideo(history);
          ycc.x = ycc.x*d.y+d.x;
          ycc.yz *= d.z;
          history = clamp(decodeVideo(ycc),0.0,1.0);
        }
        history *= a.y;
        float amount = a.x;
        if (d.w != 0.0) {
          float threshold = abs(d.w);
          float bright = smoothstep(threshold-.025,threshold+.025,luma(history));
          amount *= d.w > 0.0 ? bright : 1.0-bright;
        }
        c = mix(mix(c,history,amount),c+history*amount,b.w);
      } else if (mode == 11) {
        vec2 tiles = abs(mod(uv*round(a.xy)+a.zw,2.0)-1.0);
        c = texture(source,tiles).rgb;
      } else if (mode == 12) {
        vec2 d = rotate(vec2(a.x,0),a.y)/size/4.0;
        vec3 sum = c*2.0;
        for (int i=1;i<=4;i++) {
          sum += texture(source,uv+d*float(i)).rgb + texture(source,uv-d*float(i)).rgb;
        }
        c = mix(c,sum*.1,a.z);
      } else if (mode == 13) {
        vec2 offset = texture(aux,uv).rg-.5;
        c = sampleBlack(source,uv+offset*a.xy);
      } else if (mode == 14) {
        uvec2 block = uvec2(uv*size/b.z);
        if (noise(block) < a.y) {
          const ivec2 grid = ivec2(256,240);
          ivec2 cell = ivec2(uv*vec2(grid));
          int address = ((cell.x+cell.y*grid.x) ^ int(round(a.z))) % (grid.x*grid.y);
          vec2 readUV = (vec2(address % grid.x,address / grid.x)+.5)/vec2(grid);
          vec3 ycc = encodeVideo(texture(aux,readUV).rgb)+vec3(0,.5,.5);
          ivec3 data = ivec3(round(clamp(ycc,0.0,1.0)*255.0));
          data = data ^ ivec3(round(vec3(a.w,b.xy)));
          c = mix(c,decodeVideo(vec3(data)/255.0-vec3(0,.5,.5)),a.x);
        }
      } else if (mode == 15) {
        float line = floor(uv.y*size.y);
        float jitter = a.x*(noise(uvec2(uint(line),0xffffu))-.5);
        vec2 aligned = uv + vec2(jitter,fract(t*a.y+.5)-.5)*(1.0-b.y);
        aligned = fract(aligned);
        vec3 ycc = encodeVideo(texture(source,aligned).rgb);
        vec3 delayed = encodeVideo(texture(source,clamp(aligned-vec2(a.w/size.x,0),0.0,1.0)).rgb);
        ycc.yz = rotate(delayed.yz,a.z)*b.x;
        ycc.x += b.z*ycc.y*sin(PI*.5*(uv.x*size.x+line));
        c = decodeVideo(ycc);
      } else if (mode == 16) {
        float edge = max(a.z,.0001);
        vec3 keyImage = texture(aux,uv).rgb;
        float key = smoothstep(a.y-edge,a.y+edge,encodeVideo(keyImage).x);
        if (d.y >= .5) {
          vec2 targetChroma = normalize(encodeVideo(solidFill(d.z,1.0,1.0)).yz);
          vec2 chroma = encodeVideo(keyImage).yz;
          float direction = dot(chroma,targetChroma)/max(length(chroma),.0001);
          float distanceToHue = (1.0-clamp(direction,-1.0,1.0))*.5;
          key = (1.0-smoothstep(a.y-edge,a.y+edge,distanceToHue))*smoothstep(.035,.1,length(chroma));
        }
        vec3 ink = b.y >= 1.5 ? solidFill(b.z,b.w,d.x) : texture(fillImage,uv).rgb;
        c = mix(c,ink,a.x*mix(key,1.0-key,round(a.w)));
      } else if (mode == 17) {
        vec2 p = rotate((uv-.5)*vec2(size.x/size.y,1)-b.xy,-b.z);
        int pattern = int(round(a.w));
        float field = p.x;
        if (pattern == 1) field = length(p);
        if (pattern == 2) field = abs(p.x)+abs(p.y);
        if (pattern == 3) field = abs(fract(p.x*b.w)-.5)*2.0;
        float edge = max(a.z,.0001);
        float threshold = pattern == 0 ? mix(-1.5,1.5,a.y) : a.y*1.5;
        float key = 1.0-smoothstep(threshold-edge,threshold+edge,field);
        c = mix(c,texture(aux,uv).rgb,a.x*mix(key,1.0-key,round(d.y)));
      } else if (mode == 18) {
        vec3 ycc = encodeVideo(c);
        float ringing = 0.0;
        float decay = a.z;
        float previous = ycc.x;
        for (int i=1;i<=5;i++) {
          float delayed = encodeVideo(texture(source,uv-vec2(a.w*float(i)/size.x,0)).rgb).x;
          ringing += (delayed-previous)*decay;
          previous = delayed;
          decay *= -abs(a.z);
        }
        float y = (ycc.x+ringing)*a.x+a.y;
        float clipped = clamp(y,0.0,b.y);
        float folded = b.y-abs(mod(y,2.0*b.y)-b.y);
        ycc.x = mix(clipped,folded,b.x)/b.y;
        ycc.x = mix(ycc.x,1.0-ycc.x,round(d.x));
        ycc.yz += b.z*ringing*vec2(cos(uv.x*size.x*1.57),sin(uv.x*size.x*1.57));
        c = mix(c,decodeVideo(ycc),b.w);
      } else if (mode == 19) {
        float lineHz = d.x < .5 ? 15625.0 : 15734.26;
        float ratio = a.x/lineHz;
        float row = floor(uv.y*size.y);
        float cycle = fract(uv.x*ratio+row*(ratio-1.0)+t*a.w+a.z/360.0);
        float wave = sin(cycle*2.0*PI);
        if (b.x >= 1.5) wave = cycle*2.0-1.0;
        else if (b.x >= .5) wave = cycle < .5 ? 1.0 : -1.0;
        float horizontal = b.w*a.y*.15*sin(2.0*PI*(row*(ratio-1.0)+t*a.w+a.z/360.0));
        vec3 ycc = encodeVideo(texture(source,uv+vec2(horizontal,0)).rgb);
        ycc.x += a.y*b.y*wave;
        ycc.yz += a.y*b.z*vec2(wave,cos(cycle*2.0*PI))*.5;
        c = decodeVideo(ycc);
      } else if (mode == 20) {
        vec3 y = texture(aux,uv).rgb;
        float weight = a.x*matte(y);
        if (mask==7 || mask==8) {
          float priority = luma(texture(fillImage,uv).rgb);
          float threshold = .06+.24*uv.x+.64*(1.0-priority);
          threshold = mix(threshold,1.0-threshold,a.w);
          float feather = max(.001,a.z*.5);
          weight = a.x <= 0.0 ? 0.0 : a.x >= 1.0 ? 1.0 :
            smoothstep(threshold-feather,threshold+feather,a.x);
        }
        c = mix(c,composite(c,y),weight);
      } else if (mode == 21) {
        c = texture(source,vec2(uv.x,1.0-uv.y)).rgb;
      } else if (mode == 22) {
        float frame = float(fieldNumber);
        float row = floor(uv.y*size.y);
        float tracking = b.y*(.24*sin(row*.08+frame*.16)+.45*(noise(uvec2(uint(row),0xffffu))-.5));
        tracking += b.y*smoothstep(.86,1.0,uv.y)*sin(row*.6+frame*.4);
        vec2 p = uv+vec2(tracking,0);
        vec2 lumaStep = vec2(a.x/size.x,0);
        vec2 chromaStep = vec2(a.y/size.x,0);
        vec2 chromaOrigin = p-vec2(a.z/size.x,0);
        float y = .5*encodeVideo(texture(source,p).rgb).x
          + .25*(encodeVideo(texture(source,p-lumaStep).rgb).x + encodeVideo(texture(source,p+lumaStep).rgb).x);
        vec2 chroma = .38*encodeVideo(texture(source,chromaOrigin).rgb).yz
          + .24*(encodeVideo(texture(source,chromaOrigin-chromaStep).rgb).yz
            + encodeVideo(texture(source,chromaOrigin+chromaStep).rgb).yz)
          + .07*(encodeVideo(texture(source,chromaOrigin-2.0*chromaStep).rgb).yz
            + encodeVideo(texture(source,chromaOrigin+2.0*chromaStep).rgb).yz);
        chroma *= d.x;
        float phase = 1.57*uv.x*size.x + 3.14*mod(row+frame,2.0);
        vec2 carrier = vec2(cos(phase),sin(phase)*(d.y < .5 ? 1.0-2.0*mod(row,2.0) : 1.0));
        y += a.w*.28*dot(chroma,carrier);
        float edge = encodeVideo(texture(source,p+vec2(1.0/size.x,0)).rgb).x
          - encodeVideo(texture(source,p-vec2(1.0/size.x,0)).rgb).x;
        chroma += a.w*.16*edge*carrier;
        y += b.x*(noise(uvec2(uv*size))-.5);
        y = (b.w+(1.0-b.w)*y)*(1.0-b.z*step(1.0,mod(row,2.0)));
        c = decodeVideo(vec3(y,chroma));
      } else if (mode == 23) {
        vec2 p = transform(uv,a.z,a.w,b.xy);
        vec3 history = sampleBlack(aux,p)*.58;
        history += sampleBlack(aux,p-vec2(d.x/size.x,0))*.29;
        history += sampleBlack(aux,p-vec2(2.0*d.x/size.x,0))*.13;
        vec3 ycc = encodeVideo(history);
        // At zero blur the second difference needs adjacent texels. A
        // signal-pixel floor here amplifies gaps in the native loop.
        float tap = max(${texelPitch},d.x*.65)/size.x;
        if (e.x != 0.0) {
          float near = encodeVideo(sampleBlack(aux,p-vec2(tap,0))).x;
          float far = encodeVideo(sampleBlack(aux,p-vec2(tap*2.0,0))).x;
          ycc.x += e.x*(ycc.x-2.0*near+far);
        }
        if (e.y > 0.0) {
          vec2 delayed = encodeVideo(sampleBlack(aux,p-vec2(0,1.0/size.y))).yz;
          ycc.yz = mix(ycc.yz,delayed,e.y);
        }
        ycc.x = ycc.x*a.y+b.w;
        float burst = e.z*sin(floor(uv.y*size.y)*.083+t*2.2);
        ycc.yz = rotate(ycc.yz,b.z+burst)*a.y;
        history = clamp(decodeVideo(ycc),0.0,1.0);
        float erased = 1.0;
        if (blend != 0) {
          float light = encodeVideo(texture(fillImage,uv).rgb).x;
          erased = smoothstep(d.z-d.w,d.z+d.w,light);
          if (blend == 2 || blend == 4) erased = 1.0-erased;
        }
        c = mix(c,history,a.x*(1.0-d.y*erased));
        if (mask == 1) {
          float pulse = 1.0-smoothstep(.017,.039,length((uv-vec2(.48,.52))*vec2(size.x/size.y,1)));
          c = max(c,vec3(.92,.67,.40)*pulse);
        }
      } else if (mode == 24) {
        vec3 ycc = encodeVideo(c);
        ycc.x = (ycc.x-.5)*a.z+.5+a.w;
        ycc.yz = rotate(ycc.yz,a.x)*a.y;
        c = decodeVideo(ycc);
      }
      result = vec4(clamp(c,0.0,1.0),1.0);
    }`;

  const shaderProgram = linkVideoProgram(gl,vertex,fragment);
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  const uniforms = Object.fromEntries(
    ["source", "aux", "fillImage", "mode", "a", "b", "d", "e", "blend", "mask", "size", "t", "fieldNumber", "noiseSeed"]
      .map((key) => [key, gl.getUniformLocation(shaderProgram, key)])
  );
  gl.uniform1i(uniforms.aux, 1);
  gl.uniform1i(uniforms.fillImage, 2);
  gl.viewport(0, 0, canvas.width, canvas.height);
  // A displacement of p reference pixels is p/540 in UV, i.e. p*h/540
  // physical pixels. Lines, carrier, 1H and cell counts stay signal-relative.
  gl.uniform2f(uniforms.size, units.width, units.height);

  function allocateTarget(format, width=canvas.width, height=canvas.height) {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      gl.deleteFramebuffer(framebuffer);
      gl.deleteTexture(texture);
      return null;
    }
    return { texture, framebuffer };
  }

  const floatColor = !forceRGBA8 &&
    (gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
  const floatMix = floatColor && allocateTarget(gl.RGBA16F);
  const workingFormat = floatMix ? gl.RGBA16F : gl.RGBA8;
  function target(format = workingFormat, width, height) {
    const buffer = allocateTarget(format, width, height);
    if (!buffer) throw new Error("Nie udało się utworzyć bufora obrazu.");
    return buffer;
  }
  const mixed = floatMix || target();
  const uploads = [target(gl.RGBA8), target(gl.RGBA8)];
  // A muted source still renders its CPU frame and matte. Only the picture
  // port changes, sharing one opaque black texel across both channels.
  let black;
  function mutedPicture(){
    if(!black){
      black=target(gl.RGBA8,1,1);
      gl.bindFramebuffer(gl.FRAMEBUFFER,black.framebuffer);
      gl.clearColor(0,0,0,1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    return black;
  }
  let shapeTexture;
  let signalOutput;
  let analogHistory;
  let analogMix;
  const chains = Array.from({ length: 3 }, () => [target(), target()]);
  const histories = new Map();
  let programReturn;
  let previousProgram;
  let program;

  // Phase 7 digital effects (faza7-wytyczne B.1–B.3). Their own program is
  // linked on first use, so scenes without them issue the same GL calls.
  // Sizes are px at 540 lines; noise comes from the seed and the field.
  const digitalFragment = `#version 300 es
    precision highp float;
    precision highp int;
    precision highp sampler2D;
    in vec2 uv;
    out vec4 result;
    uniform sampler2D source, aux;
    uniform int mode;
    uniform highp uint seed;
    uniform vec4 a, b, d;
    uniform float px;
    uniform ivec2 frame;
    uint hash(uvec3 v) {
      v = v * 1664525u + 1013904223u;
      v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
      v ^= v >> 16u;
      v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
      return v.x ^ v.y ^ v.z;
    }
    float rand(ivec2 cell, uint salt) { return float(hash(uvec3(uvec2(cell + 32768), seed * 8u + salt))) / 4294967296.0; }
    vec3 blend(vec3 c, vec3 v, float amount) { return amount >= 1.0 ? v : c + (v - c) * amount; }
    vec3 toYuv(vec3 c) { float y = dot(c, vec3(.299,.587,.114)); return vec3(y, (c.b - y) / 1.772 + .5, (c.r - y) / 1.402 + .5); }
    vec3 fromYuv(vec3 q) { float y = q.x, u = q.y - .5, v = q.z - .5; return vec3(y + 1.402 * v, y - .344136 * u - .714136 * v, y + 1.772 * u); }
    float bayer(ivec2 p, int n) {
      // Recursive Bayer index from the bits of x and y; n = 2 (4×4) or 3 (8×8).
      int value = 0;
      for (int bit = 0; bit < 3; bit++) {
        if (bit >= n) break;
        int x = (p.x >> bit) & 1, y = (p.y >> bit) & 1;
        value = value * 4 + ((x ^ y) * 2 + y);
      }
      float cells = float(1 << (2 * n));
      return (float(value) + .5) / cells - .5;
    }
    vec3 at(ivec2 p) { return texelFetch(source, clamp(p, ivec2(0), frame - 1), 0).rgb; }
    float keyOf(vec3 c, int kind) {
      float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
      if (kind == 2) return hi > 0.0 ? (hi - lo) / hi : 0.0;
      if (kind == 1) {
        float span = hi - lo;
        if (span <= 0.0) return 0.0;
        float h = hi == c.r ? mod((c.g - c.b) / span, 6.0) : hi == c.g ? (c.b - c.r) / span + 2.0 : (c.r - c.g) / span + 4.0;
        return h / 6.0;
      }
      return dot(c, vec3(.2126,.7152,.0722));
    }
    void main() {
      ivec2 me = ivec2(gl_FragCoord.xy);
      vec3 c = at(me);
      if (mode == 1) {
        // Bitcrush: 2^bits levels per channel (R and B shifted by the spread), optional dither.
        vec3 bits = clamp(floor(vec3(a.x + a.y, a.x, a.x - a.y) + .5), 1.0, 8.0);
        vec3 steps = exp2(bits) - 1.0;
        bool yuv = a.z > .5;
        int dither = int(a.w + .5);
        ivec2 cell = ivec2(floor(gl_FragCoord.xy / max(b.x * px, 1.0)));
        float threshold = dither == 1 ? bayer(cell, 2) : dither == 2 ? bayer(cell, 3) :
          dither == 3 ? rand(cell, 1u) - .5 : 0.0;
        vec3 v = yuv ? toYuv(c) : c;
        vec3 q = clamp(floor(clamp(v, 0.0, 1.0) * steps + .5 + threshold), vec3(0.0), steps) / steps;
        result = vec4(clamp(blend(c, yuv ? fromYuv(q) : q, b.y), 0.0, 1.0), 1.0);
      } else if (mode == 2) {
        // Macroblocks: damaged blocks shift, every block simplifies towards its mean,
        // chroma shifts in blocks twice as large, frozen blocks keep the last output.
        float size = px * float(8 << int(a.x + .5));
        ivec2 block = ivec2(floor(gl_FragCoord.xy / size));
        vec2 corner = vec2(block) * size;
        vec3 mean = vec3(0);
        for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++)
          mean += at(ivec2(corner + (vec2(i, j) + .5) * size / 4.0));
        mean /= 16.0;
        bool damaged = rand(block, 2u) < a.y;
        ivec2 from = me;
        if (damaged) from += ivec2(floor((vec2(rand(block, 3u), rand(block, 4u)) * 2.0 - 1.0) * a.z * px + .5));
        vec3 content = at(from);
        vec3 v = content + (mean - content) * a.w;
        ivec2 chromaBlock = ivec2(floor(gl_FragCoord.xy / (size * 2.0)));
        if (rand(chromaBlock, 5u) < a.y) {
          ivec2 shift = ivec2(floor((vec2(rand(chromaBlock, 6u), rand(chromaBlock, 7u)) * 2.0 - 1.0) * b.x * px + .5));
          vec3 luma = toYuv(v), chroma = toYuv(at(from + shift));
          v = fromYuv(vec3(luma.x, chroma.yz));
        }
        if (rand(block, 8u) < b.y) v = texelFetch(aux, me, 0).rgb;
        result = vec4(clamp(blend(c, v, d.x), 0.0, 1.0), 1.0);
      } else {
        // Pixel sort in two passes along rows or columns, in chunks of a.length px:
        // mode 3 writes each in-range pixel's rank inside its run, mode 4 gathers.
        bool vertical = a.x > .5;
        int kind = int(a.y + .5);
        int along = vertical ? me.y : me.x, extent = vertical ? frame.y : frame.x;
        int chunk = clamp(int(b.x * px + .5), 2, 512);
        int start = along / chunk * chunk, end = min(start + chunk, extent);
        ivec2 step = vertical ? ivec2(0, 1) : ivec2(1, 0);
        ivec2 origin = me - step * along;
        if (mode == 3) {
          float mine = keyOf(c, kind);
          if (mine < a.z || mine > a.w) { result = vec4(0); return; }
          bool descending = b.y > .5, passed = false;
          int count = 0, runStart = start;
          for (int k = 0; k < 512; k++) {
            int j = start + k;
            if (j >= end) break;
            float key = keyOf(at(origin + step * j), kind);
            if (key < a.z || key > a.w) {
              if (passed) break;
              count = 0; runStart = j + 1;
              continue;
            }
            if (j == along) { passed = true; continue; }
            if (descending ? key > mine : key < mine) count++;
            else if (key == mine && j < along) count++;
          }
          int rank = runStart + count - start;
          result = vec4(float(rank % 256) / 255.0, float(rank / 256) / 255.0, 1.0, 1.0);
        } else {
          vec4 own = texelFetch(aux, me, 0);
          if (own.b < .5) { result = vec4(c, 1.0); return; }
          int goal = along - start;
          vec3 found = c;
          for (int k = 0; k < 512; k++) {
            int j = start + k;
            if (j >= end) break;
            vec4 r = texelFetch(aux, origin + step * j, 0);
            if (r.b > .5 && int(r.r * 255.0 + .5) + 256 * int(r.g * 255.0 + .5) == goal) { found = at(origin + step * j); break; }
          }
          result = vec4(blend(c, found, b.z), 1.0);
        }
      }
    }`;
  let digitalProgram, digitalUniforms, digitalRank, allocationFaults = 0, allocationSkips = 0;
  // Test hook state: after `allocationSkips` successes, `allocationFaults` attempts fail.
  function faultNow() {
    if (allocationSkips > 0) { allocationSkips--; return false; }
    if (allocationFaults > 0) { allocationFaults--; return true; }
    return false;
  }
  // Per-effect memory (last output); released with the effect, a new raster or a scene.
  const digitalMemory = new Map();
  function digitalTarget(format) {
    if (faultNow()) throw new Error("Brak pamięci GPU");
    return target(format);
  }
  function freeBuffer(buffer) {
    if (!buffer) return;
    gl.deleteFramebuffer(buffer.framebuffer);
    gl.deleteTexture(buffer.texture);
  }
  function reportProblem(effect, problem) {
    if ((effect.problem ?? "") === problem) return;
    if (problem) effect.problem = problem; else delete effect.problem;
    if (typeof dispatchEvent === "function") dispatchEvent(new CustomEvent("poswiata-effect-problem", { detail: effect }));
  }
  function digitalPass(source, auxiliary, destination, mode, params, seed) {
    if (!digitalProgram) {
      digitalProgram = linkVideoProgram(gl, vertex, digitalFragment);
      digitalUniforms = Object.fromEntries(["source", "aux", "mode", "seed", "a", "b", "d", "px", "frame"]
        .map(key => [key, gl.getUniformLocation(digitalProgram, key)]));
      gl.uniform1i(digitalUniforms.aux, 1);
    }
    gl.useProgram(digitalProgram);
    gl.bindFramebuffer(gl.FRAMEBUFFER, destination.framebuffer);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, source.texture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, (auxiliary ?? source).texture);
    gl.uniform1i(digitalUniforms.mode, mode);
    gl.uniform1ui(digitalUniforms.seed, seed >>> 0);
    gl.uniform4f(digitalUniforms.a, params[0] ?? 0, params[1] ?? 0, params[2] ?? 0, params[3] ?? 0);
    gl.uniform4f(digitalUniforms.b, params[4] ?? 0, params[5] ?? 0, params[6] ?? 0, params[7] ?? 0);
    gl.uniform4f(digitalUniforms.d, params[8] ?? 0, params[9] ?? 0, params[10] ?? 0, params[11] ?? 0);
    gl.uniform1f(digitalUniforms.px, canvas.height / 540);
    gl.uniform2i(digitalUniforms.frame, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(shaderProgram);
    return destination;
  }
  // Small single-purpose programs of phase 7 (history, motion), linked on first use.
  const smallPrograms = new Map();
  function smallProgram(name, body) {
    let entry = smallPrograms.get(name);
    if (!entry) {
      const program = linkVideoProgram(gl, vertex, "#version 300 es\nprecision highp float;\nprecision highp int;\n" + body);
      entry = { program, locations: new Map() };
      smallPrograms.set(name, entry);
      gl.useProgram(shaderProgram);
    }
    return entry;
  }
  // Draw one small program into `destination` ({framebuffer}), sized width × height.
  function drawSmall(name, body, destination, width, height, textures, values) {
    const { program, locations } = smallProgram(name, body);
    const at = key => {
      if (!locations.has(key)) locations.set(key, gl.getUniformLocation(program, key));
      return locations.get(key);
    };
    gl.useProgram(program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, destination.framebuffer);
    if (width !== canvas.width || height !== canvas.height) gl.viewport(0, 0, width, height);
    textures.forEach(([key, kind, texture], unit) => {
      gl.activeTexture(gl.TEXTURE0 + 3 + unit);
      gl.bindTexture(kind, texture);
      gl.uniform1i(at(key), 3 + unit);
    });
    for (const [key, [setter, ...args]] of Object.entries(values)) gl[setter](at(key), ...args);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (width !== canvas.width || height !== canvas.height) gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(shaderProgram);
  }
  function customTarget(internalFormat, width, height) {
    if (faultNow()) throw new Error("Brak pamięci GPU");
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, internalFormat, width, height);
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      gl.deleteFramebuffer(framebuffer);
      gl.deleteTexture(texture);
      throw new Error("Brak pamięci GPU");
    }
    return { texture, framebuffer };
  }
  // A resource of one effect: buffers and arrays released together.
  function resource(buffers = [], extra = {}) {
    return { buffers, arrays: [], framebuffers: [], ...extra, free() {
      this.buffers.forEach(freeBuffer);
      this.arrays.forEach(texture => gl.deleteTexture(texture));
      this.framebuffers.forEach(framebuffer => gl.deleteFramebuffer(framebuffer));
    } };
  }

  // Slit-scan history (B.4): a ring of frames in several TEXTURE_2D_ARRAYs.
  // ANGLE D3D11 refuses one array above about 1.34 GB (K-032 probe: 40 layers
  // in 2160p, 90 in 1440p), so the ring is split and allocated array by array.
  const arrayBytes = historyBankBytes ?? 1.34e9;
  const maxBanks = 4;
  function allocateHistory(wanted) {
    const memory = resource([], { wanted, depth: 0, perBank: 0, head: -1, written: 0, banks: [] });
    const frameBytes = canvas.width * canvas.height * 4;
    memory.perBank = Math.max(1, Math.min(gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS), Math.floor(arrayBytes / frameBytes)));
    gl.getError();
    for (let left = wanted; left > 0 && memory.banks.length < maxBanks; left -= memory.perBank) {
      if (faultNow()) break;
      const layers = Math.min(memory.perBank, left);
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, canvas.width, canvas.height, layers);
      if (gl.getError() !== gl.NO_ERROR) { gl.deleteTexture(texture); break; }
      for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, key, gl.NEAREST);
      memory.arrays.push(texture);
      memory.banks.push(layers);
      memory.depth += layers;
    }
    // Banks hold perBank layers each (the last one fewer); index → bank, layer.
    memory.framebuffers.push(gl.createFramebuffer());
    return memory;
  }
  const historyShader = `
    uniform highp sampler2D source, map;
    uniform highp sampler2DArray bank0, bank1, bank2, bank3;
    uniform ivec4 ring;
    uniform vec4 shape;
    uniform float amount;
    out vec4 result;
    vec3 frameAt(int index, ivec2 p) {
      int bank = index / ring.z, layer = index - bank * ring.z;
      if (bank == 0) return texelFetch(bank0, ivec3(p, layer), 0).rgb;
      if (bank == 1) return texelFetch(bank1, ivec3(p, layer), 0).rgb;
      if (bank == 2) return texelFetch(bank2, ivec3(p, layer), 0).rgb;
      return texelFetch(bank3, ivec3(p, layer), 0).rgb;
    }
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy), size = textureSize(source, 0);
      vec3 c = texelFetch(source, p, 0).rgb;
      vec2 q = (vec2(p) + .5) / vec2(size);
      int axis = int(shape.x + .5);
      float aspect = float(size.x) / float(size.y), pos;
      if (axis == 0) pos = q.x;
      // Textures hold uploaded pictures top row first, so q.y grows downwards.
      else if (axis == 1) pos = q.y;
      else if (axis == 2) pos = clamp(length((q - .5) * vec2(aspect, 1)) / (.5 * length(vec2(aspect, 1))), 0.0, 1.0);
      else pos = dot(texelFetch(map, p, 0).rgb, vec3(.2126,.7152,.0722));
      if (shape.z > .5) pos = .5 - .5 * cos(3.14159265 * pos);
      if (shape.w != 0.0) pos = fract(pos + shape.w);
      if (shape.y > .5) pos = 1.0 - pos;
      int span = min(ring.y, ring.w);
      int delay = int(floor(pos * float(span - 1) + .5));
      vec3 past = frameAt((ring.x - delay + 2 * ring.y) % ring.y, p);
      result = vec4(amount >= 1.0 ? past : c + (past - c) * amount, 1.0);
    }`;
  function slitscan(effect, params, source, destination, field, raw) {
    const wanted = Math.round(params[0]);
    let memory = digitalMemory.get(effect);
    if (!memory || memory.wanted !== wanted) {
      memory?.free();
      memory = allocateHistory(wanted);
      digitalMemory.set(effect, memory);
    }
    if (!memory.depth) throw new Error("Brak pamięci GPU");
    // The current frame enters the ring first, so delay 0 is this field.
    memory.head = (memory.head + 1) % memory.depth;
    memory.written = Math.min(memory.written + 1, memory.depth);
    const bank = Math.floor(memory.head / memory.perBank);
    const layerTarget = { framebuffer: memory.framebuffers[0] };
    gl.bindFramebuffer(gl.FRAMEBUFFER, layerTarget.framebuffer);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, memory.arrays[bank], 0, memory.head - bank * memory.perBank);
    pass(source, null, layerTarget, 0);
    const banks = [0, 1, 2, 3].map(i => ["bank" + i, gl.TEXTURE_2D_ARRAY, memory.arrays[Math.min(i, memory.arrays.length - 1)]]);
    const axis = Math.round(params[1]);
    drawSmall("history", historyShader, destination, canvas.width, canvas.height,
      [["source", gl.TEXTURE_2D, source.texture], ["map", gl.TEXTURE_2D, (raw[axis === 4 ? 1 : 0] ?? source).texture], ...banks],
      { ring: ["uniform4i", memory.head, memory.depth, memory.perBank, memory.written],
        shape: ["uniform4f", params[1], params[2], params[3], (field.time * params[4]) % 1],
        amount: ["uniform1f", params[5]] });
    return memory.depth < wanted ?
      "Za mało pamięci GPU: historia przycięta do " + memory.depth + " klatek." : "";
  }

  // Datamosh (B.5): block matching on a 4× smaller luma picture, as in the
  // K-032 probe; the previous output moves along the vectors.
  const reduceShader = `
    uniform highp sampler2D image;
    out vec4 result;
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy) * 4;
      vec3 sum = vec3(0);
      for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) sum += texelFetch(image, p + ivec2(i, j), 0).rgb;
      result = vec4(dot(sum, vec3(.299,.587,.114)) / 16.0, 0, 0, 1);
    }`;
  const costShader = `
    uniform highp sampler2D previous, current;
    uniform ivec4 grid;
    out uint cost;
    ivec2 boundary(ivec2 k) { return (k * grid.x * textureSize(current, 0).y + 270) / 540; }
    void main() {
      int side = 2 * grid.y + 1;
      ivec2 q = ivec2(gl_FragCoord.xy), k = q / side, d = q - k * side - grid.y;
      ivec2 size = textureSize(current, 0), begin = boundary(k), end = min(size, boundary(k + 1));
      float total = 0.0;
      for (int j = begin.y; j < end.y; j++) for (int i = begin.x; i < end.x; i++) {
        ivec2 p = ivec2(i, j);
        total += abs(texelFetch(current, p, 0).r - texelFetch(previous, clamp(p - d, ivec2(0), size - 1), 0).r);
      }
      cost = uint(round(total * 255.0));
    }`;
  // Vectors in quarter px, stored as round(4v) + 128 so that zero stays exact.
  const vectorShader = `
    uniform highp usampler2D costs;
    uniform highp sampler2D older;
    uniform ivec4 grid;
    uniform float memory;
    out vec4 result;
    void main() {
      int side = 2 * grid.y + 1;
      ivec2 k = ivec2(gl_FragCoord.xy), base = k * side;
      // Ties keep the zero vector, so a still picture never drifts.
      uint lowest = texelFetch(costs, base + grid.y, 0).r;
      ivec2 best = ivec2(0);
      for (int j = 0; j < side; j++) for (int i = 0; i < side; i++) {
        uint v = texelFetch(costs, base + ivec2(i, j), 0).r;
        if (v < lowest) { lowest = v; best = ivec2(i, j) - grid.y; }
      }
      vec2 previous = (texelFetch(older, k, 0).xy * 255.0 - 128.0) / 4.0;
      vec2 v = mix(vec2(best), previous, memory);
      result = vec4((round(v * 4.0) + 128.0) / 255.0, 0, 1);
    }`;
  const moshShader = `
    uniform highp sampler2D source, previous, vectors;
    uniform vec4 shape;
    uniform vec2 block;
    uniform float amount;
    out vec4 result;
    vec3 toYuv(vec3 c) { float y = dot(c, vec3(.299,.587,.114)); return vec3(y, (c.b - y) / 1.772, (c.r - y) / 1.402); }
    vec3 fromYuv(vec3 q) { return vec3(q.x + 1.402 * q.z, q.x - .344136 * q.y - .714136 * q.z, q.x + 1.772 * q.y); }
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy), size = textureSize(source, 0);
      vec3 c = texelFetch(source, p, 0).rgb;
      if (shape.w > .5) { result = vec4(c, 1.0); return; }
      ivec2 cells = textureSize(vectors, 0);
      ivec2 k = clamp(ivec2(floor(vec2(p) / 4.0 / block)), ivec2(0), cells - 1);
      vec2 v = (texelFetch(vectors, k, 0).xy * 255.0 - 128.0) / 4.0 * 4.0 * shape.y;
      vec3 moved = v == vec2(0) ? texelFetch(previous, p, 0).rgb : texture(previous, (gl_FragCoord.xy - v) / vec2(size)).rgb;
      if (shape.z > 0.0) {
        vec3 drift = texture(previous, (gl_FragCoord.xy - v * (1.0 + 2.0 * shape.z)) / vec2(size)).rgb;
        moved = fromYuv(vec3(toYuv(moved).x, toYuv(drift).yz));
      }
      vec3 v2 = c + (moved - c) * shape.x;
      result = vec4(amount >= 1.0 ? v2 : c + (v2 - c) * amount, 1.0);
    }`;
  function datamosh(effect, params, source, destination) {
    const width = canvas.width / 4, height = canvas.height / 4;
    const block = (8 << Math.round(params[1])) * height / 540;
    const radius = Math.max(1, Math.min(16, Math.round(params[2] * height / 540)));
    const key = Math.round(params[1]) + "/" + radius;
    let memory = digitalMemory.get(effect);
    if (!memory || memory.key !== key) {
      memory?.free();
      const cols = Math.ceil(width / block), rows = Math.ceil(height / block), side = 2 * radius + 1;
      memory = resource([], { key, cols, rows, side, current: 0, fresh: true });
      digitalMemory.set(effect, memory);
      memory.previousOutput = digitalTarget();
      memory.quarters = [customTarget(gl.R8, width, height), customTarget(gl.R8, width, height)];
      memory.costs = customTarget(gl.R32UI, cols * side, rows * side);
      memory.vectors = [customTarget(gl.RGBA8, cols, rows), customTarget(gl.RGBA8, cols, rows)];
      memory.buffers.push(memory.previousOutput, ...memory.quarters, memory.costs, ...memory.vectors);
      for (const vectors of memory.vectors) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, vectors.framebuffer);
        gl.clearColor(128 / 255, 128 / 255, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
    }
    const now = memory.current, before = 1 - now;
    drawSmall("reduce", reduceShader, memory.quarters[now], width, height, [["image", gl.TEXTURE_2D, source.texture]], {});
    if (memory.fresh) {
      // The first field has nothing to move: it starts the history.
      memory.fresh = false;
      pass(source, null, memory.previousOutput, 0);
      pass(source, null, destination, 0);
      memory.current = before;
      return "";
    }
    const grid = ["uniform4i", 8 << Math.round(params[1]), radius, 0, 0];
    drawSmall("cost", costShader, memory.costs, memory.cols * memory.side, memory.rows * memory.side,
      [["previous", gl.TEXTURE_2D, memory.quarters[before].texture], ["current", gl.TEXTURE_2D, memory.quarters[now].texture]], { grid });
    drawSmall("vectors", vectorShader, memory.vectors[now], memory.cols, memory.rows,
      [["costs", gl.TEXTURE_2D, memory.costs.texture], ["older", gl.TEXTURE_2D, memory.vectors[before].texture]],
      { grid, memory: ["uniform1f", params[4]] });
    drawSmall("mosh", moshShader, destination, canvas.width, canvas.height,
      [["source", gl.TEXTURE_2D, source.texture], ["previous", gl.TEXTURE_2D, memory.previousOutput.texture],
        ["vectors", gl.TEXTURE_2D, memory.vectors[now].texture]],
      { shape: ["uniform4f", params[0], params[3], params[5], params[6]], block: ["uniform2f", block, block], amount: ["uniform1f", params[7]] });
    pass(destination, null, memory.previousOutput, 0);
    memory.current = before;
    return "";
  }

  // Classic pixel sort (K-032 stage 2b). Rows (or columns) of the band-shifted
  // picture are sorted in full on the GPU: every pixel gets the start of its
  // segment as a label (a natural run of in-range keys, cut at the maximum
  // length; an out-of-range pixel is its own segment), then a bitonic network
  // sorts (label, key, position), so segments never mix and stay in place.
  const sortKey = `
    float keyOf(vec3 c, int kind) {
      float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
      if (kind == 2) return hi > 0.0 ? (hi - lo) / hi : 0.0;
      if (kind == 1) {
        float span = hi - lo;
        if (span <= 0.0) return 0.0;
        float h = hi == c.r ? mod((c.g - c.b) / span, 6.0) : hi == c.g ? (c.b - c.r) / span + 2.0 : (c.r - c.g) / span + 4.0;
        return h / 6.0;
      }
      return dot(c, vec3(.2126,.7152,.0722));
    }
    uniform ivec4 axis;   // x: vertical, y: key kind, z: extent along the axis, w: segment length
    uniform vec2 range;   // thresholds
    ivec2 cell(ivec2 p, int i) { return axis.x == 1 ? ivec2(p.x, i) : ivec2(i, p.y); }
    int along(ivec2 p) { return axis.x == 1 ? p.y : p.x; }
    bool inside(float key) { return key >= range.x && key <= range.y; }`;
  const sortShiftShader = `
    uniform highp sampler2D source, offsets;
    uniform int edge;
    out vec4 result;
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy), size = textureSize(source, 0);
      int x = p.x - int(texelFetch(offsets, ivec2(0, p.y), 0).r);
      x = edge == 1 ? clamp(x, 0, size.x - 1) : (x % size.x + size.x) % size.x;
      result = texelFetch(source, ivec2(x, p.y), 0);
    }`;
  const sortMarkShader = sortKey + `
    uniform highp sampler2D picture;
    out vec4 result;
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy);
      int i = along(p);
      bool here = inside(keyOf(texelFetch(picture, p, 0).rgb, axis.y));
      bool before = i > 0 && inside(keyOf(texelFetch(picture, cell(p, i - 1), 0).rgb, axis.y));
      result = vec4(here && before ? -1.0 : float(i), 0, 0, 1);
    }`;
  const sortScanShader = sortKey + `
    uniform highp sampler2D marks;
    uniform int step;
    out vec4 result;
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy);
      int i = along(p);
      float own = texelFetch(marks, p, 0).r;
      result = vec4(i >= step ? max(own, texelFetch(marks, cell(p, i - step), 0).r) : own, 0, 0, 1);
    }`;
  const sortLabelShader = sortKey + `
    uniform highp sampler2D picture, starts;
    uniform bool descending;
    out vec4 result;
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy);
      int i = along(p);
      float key = keyOf(texelFetch(picture, p, 0).rgb, axis.y);
      if (!inside(key)) { result = vec4(float(i) * 1024.0, float(i), 0, 1); return; }
      int start = int(texelFetch(starts, p, 0).r);
      int label = start + (i - start) / axis.w * axis.w;
      float q = round(key * 1023.0);
      result = vec4(float(label) * 1024.0 + (descending ? 1023.0 - q : q), float(i), 0, 1);
    }`;
  // Bitonic network in its all-ascending form: the first step of a stage
  // compares mirrored partners, the next ones partners at distance j.
  // Partners past the extent count as +∞, so no storage beyond it is needed.
  const sortStepShader = sortKey + `
    uniform highp sampler2D items;
    uniform ivec2 stage;  // x: block size, y: distance (0 = mirrored first step)
    out vec4 result;
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy);
      int i = along(p);
      int partner = stage.y == 0 ? (i / stage.x) * stage.x + stage.x - 1 - i % stage.x : i ^ stage.y;
      vec4 own = texelFetch(items, p, 0);
      if (partner >= axis.z) { result = own; return; }
      vec4 other = texelFetch(items, cell(p, partner), 0);
      bool otherFirst = other.x < own.x || (other.x == own.x && other.y < own.y);
      result = (i < partner) == otherFirst ? other : own;
    }`;
  // Miks fades from the effect input (before the band shift) to the full
  // result; "Przenikanie smug" blends the sorted picture back towards the
  // shifted, unsorted one (the earlier Miks look Iron wants to keep). The
  // slider runs 0 (clean sort) → 1 (strongest streaks), i.e. half of that blend:
  // past one half the picture would drift back to unsorted.
  const sortGatherShader = sortKey + `
    uniform highp sampler2D source, picture, items;
    uniform float amount, streak;
    out vec4 result;
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy);
      vec3 shifted = texelFetch(picture, p, 0).rgb;
      vec3 sorted = texelFetch(picture, cell(p, int(texelFetch(items, p, 0).y)), 0).rgb;
      vec3 full = sorted + (shifted - sorted) * (.5 * streak);
      vec3 original = texelFetch(source, p, 0).rgb;
      result = vec4(amount >= 1.0 ? full : original + (full - original) * amount, 1.0);
    }`;
  // Band layout for one tick: random heights in [from, to] px, a share of the
  // bands shifted by up to `shift` px. Deterministic from the seed and the tick.
  function bandOffsets(params, tick, height) {
    const px = height / 540, rows = new Float32Array(height);
    let state = (Math.imul(Math.round(params[12]) + 1, 2654435761) ^ Math.imul(tick + 1, 40503)) >>> 0;
    const random = () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let bits = Math.imul(state ^ state >>> 15, 1 | state);
      bits ^= bits + Math.imul(bits ^ bits >>> 7, 61 | bits);
      return ((bits ^ bits >>> 14) >>> 0) / 4294967296;
    };
    const low = Math.min(params[7], params[8]), high = Math.max(params[7], params[8]);
    for (let y = 0; y < height;) {
      const band = Math.max(1, Math.round((low + random() * (high - low)) * px));
      const shifted = random() < params[9];
      const offset = shifted ? Math.round((random() * 2 - 1) * params[6] * px) : 0;
      rows.fill(offset, y, Math.min(height, y + band));
      y += band;
    }
    return rows;
  }
  function pixelSort(effect, params, source, destination, field) {
    if (!gl.getExtension("EXT_color_buffer_float")) throw new Error("float");
    let memory = digitalMemory.get(effect);
    if (!memory) {
      memory = resource([], { sorted: true, tick: undefined, layout: "" });
      digitalMemory.set(effect, memory);
      memory.picture = digitalTarget();
      memory.marks = [customTarget(gl.R32F, canvas.width, canvas.height), customTarget(gl.R32F, canvas.width, canvas.height)];
      memory.items = [customTarget(gl.RG32F, canvas.width, canvas.height), customTarget(gl.RG32F, canvas.width, canvas.height)];
      memory.offsets = customTarget(gl.R32F, 1, canvas.height);
      memory.buffers.push(memory.picture, ...memory.marks, ...memory.items, memory.offsets);
    }
    // Bands change at the given rate; the layout is uploaded only when it changes.
    const tick = Math.floor(field.time * params[11]);
    const layout = [tick, ...params.slice(6, 10), params[12]].join("/");
    if (layout !== memory.layout) {
      memory.layout = layout;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, memory.offsets.texture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, canvas.height, gl.RED, gl.FLOAT, bandOffsets(params, tick, canvas.height));
    }
    const vertical = Math.round(params[0]), extent = vertical ? canvas.height : canvas.width;
    const px = canvas.height / 540;
    const chunk = params[4] >= 960 ? extent : Math.max(1, Math.round(params[4] * px));
    const common = { axis: ["uniform4i", vertical, Math.round(params[1]), extent, chunk], range: ["uniform2f", params[2], params[3]] };
    const size = [canvas.width, canvas.height];
    drawSmall("sortShift", sortShiftShader, memory.picture, ...size,
      [["source", gl.TEXTURE_2D, source.texture], ["offsets", gl.TEXTURE_2D, memory.offsets.texture]], { edge: ["uniform1i", Math.round(params[10])] });
    drawSmall("sortMark", sortMarkShader, memory.marks[0], ...size, [["picture", gl.TEXTURE_2D, memory.picture.texture]], common);
    let marks = 0;
    for (let step = 1; step < extent; step *= 2) {
      drawSmall("sortScan", sortScanShader, memory.marks[1 - marks], ...size,
        [["marks", gl.TEXTURE_2D, memory.marks[marks].texture]], { ...common, step: ["uniform1i", step] });
      marks = 1 - marks;
    }
    drawSmall("sortLabel", sortLabelShader, memory.items[0], ...size,
      [["picture", gl.TEXTURE_2D, memory.picture.texture], ["starts", gl.TEXTURE_2D, memory.marks[marks].texture]],
      { ...common, descending: ["uniform1i", Math.round(params[5])] });
    let items = 0;
    for (let block = 2; block < extent * 2; block *= 2) {
      for (let distance = block / 2; distance >= 1; distance /= 2) {
        drawSmall("sortStep", sortStepShader, memory.items[1 - items], ...size,
          [["items", gl.TEXTURE_2D, memory.items[items].texture]],
          { ...common, stage: ["uniform2i", block, distance === block / 2 ? 0 : distance] });
        items = 1 - items;
      }
    }
    drawSmall("sortGather", sortGatherShader, destination, ...size,
      [["source", gl.TEXTURE_2D, source.texture], ["picture", gl.TEXTURE_2D, memory.picture.texture],
        ["items", gl.TEXTURE_2D, memory.items[items].texture]],
      { ...common, streak: ["uniform1f", params[13]], amount: ["uniform1f", params[14]] });
  }

  // One effect of phase 7; on a failed allocation it is bypassed with a note on its card.
  function runDigital(effect, definition, params, source, destination, field, raw) {
    try {
      let note = "";
      if (definition.digital === 1) {
        digitalPass(source, null, destination, 1, params, field.number);
      } else if (definition.digital === 2) {
        let memory = digitalMemory.get(effect);
        if (!memory) {
          memory = resource([digitalTarget()]);
          digitalMemory.set(effect, memory);
          pass(source, null, memory.buffers[0], 0);
        }
        // Damage changes at the given rate; the seed parameter picks another pattern.
        const tick = Math.floor(field.time * params[6]);
        digitalPass(source, memory.buffers[0], destination, 2, [...params.slice(0, 6), 0, 0, params[8]],
          Math.imul(tick + 1, 2654435761) ^ Math.imul(Math.round(params[7]) + 1, 40503));
        pass(destination, null, memory.buffers[0], 0);
      } else if (definition.digital === 3) {
        pixelSort(effect, params, source, destination, field);
      } else if (definition.digital === 6) {
        // Legacy pixel sort: rank inside chunks, then gather (stage 1, unchanged).
        digitalRank ??= (() => {
          const buffer = faultNow() ? null : allocateTarget(gl.RGBA8);
          if (!buffer) throw new Error("Brak pamięci GPU");
          return buffer;
        })();
        digitalPass(source, null, digitalRank, 3, [params[0], params[1], params[2], params[3], params[4], params[5]], 0);
        digitalPass(source, digitalRank, destination, 4, [params[0], params[1], params[2], params[3], params[4], params[5], params[6]], 0);
      } else if (definition.digital === 4) {
        note = slitscan(effect, params, source, destination, field, raw);
      } else {
        note = datamosh(effect, params, source, destination);
      }
      reportProblem(effect, note);
      return destination;
    } catch (error) {
      releaseDigital(effect);
      reportProblem(effect, error.message === "float" ? "Pixel sort wymaga renderowania do tekstur float; efekt pominięty." :
        "Za mało pamięci GPU: efekt pominięty.");
      return source;
    }
  }
  function releaseDigital(effect) {
    for (const [key, memory] of digitalMemory) {
      if (effect && key !== effect) continue;
      memory.free();
      digitalMemory.delete(key);
    }
  }
  // Estimated GPU memory of the phase 7 effects in bytes (measurements, notes).
  function digitalBytes() {
    const frame = canvas.width * canvas.height;
    let total = digitalRank ? frame * 4 : 0;
    for (const memory of digitalMemory.values()) {
      if (memory.banks) total += memory.depth * frame * 4;
      else if (memory.sorted) total += frame * ((floatMix ? 8 : 4) + 2 * 4 + 2 * 8);
      else if (memory.costs) total += frame * (floatMix ? 8 : 4) + frame / 8 + memory.cols * memory.side * memory.rows * memory.side * 4 + memory.cols * memory.rows * 8;
      else total += frame * (floatMix ? 8 : 4);
    }
    return total;
  }

  function pass(source, auxiliary, destination, mode, params = [], blend = 0, mask = 0, fill = source) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, destination?.framebuffer ?? null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, source.texture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, (auxiliary ?? source).texture);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, fill.texture);
    gl.uniform1i(uniforms.mode, mode);
    gl.uniform1i(uniforms.blend, blend);
    gl.uniform1i(uniforms.mask, mask);
    gl.uniform4f(uniforms.a, params[0] ?? 0, params[1] ?? 0, params[2] ?? 0, params[3] ?? 0);
    gl.uniform4f(uniforms.b, params[4] ?? 0, params[5] ?? 0, params[6] ?? 0, params[7] ?? 0);
    gl.uniform4f(uniforms.d, params[8] ?? 0, params[9] ?? 0, params[10] ?? 0, params[11] ?? 0);
    gl.uniform4f(uniforms.e, params[12] ?? 0, params[13] ?? 0, params[14] ?? 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return destination;
  }

  function runChain(source, lane, chain, signals, field, feeds, raw) {
    let next = 0;
    for (const effect of chain) {
      if (!effect.enabled) continue;
      const definition = effects[effect.type];
      const params = definition.params.map(([, min, max], i) => {
        const param = effect.params[i];
        if (!param) return effect.type === "feedback" && i === 12 ? 1 : definition.params[i][3];
        // Scene cells carry up to two entries; bench probes still pass one source.
        if (param.mods) return modulatedValue(param.base, min, max,
          PoswiataModules.effectParams[effect.type][i].cyclic, param.mods, signals);
        const { base, source: modulation, depth } = param;
        return Math.max(min, Math.min(max, base + (signals[modulation] ?? 0)*depth*(max-min)));
      });
      const destination = chains[lane][next];
      if (definition.digital) {
        source = runDigital(effect, definition, params, source, destination, field, raw);
        if (source === destination) next = 1-next;
        continue;
      }
      let auxiliary;
      let fill;
      if (definition.memory) {
        let history = histories.get(effect);
        const tick = Math.floor(field.time*params[7]);
        if (!history) {
          history = { buffer: target(definition.memory === "sample" ? gl.RGBA8 : workingFormat), tick };
          histories.set(effect, history);
          pass(source, null, history.buffer, 0);
        } else if (definition.memory === "sample" && Math.round(params[8]) === 0 && tick !== history.tick) {
          pass(source, null, history.buffer, 0);
          history.tick = tick;
        }
        auxiliary = history.buffer;
      } else if (effect.type === "displace") {
        auxiliary = raw[Math.round(params[2])];
      } else if (effect.type === "keyer") {
        auxiliary = feeds[Math.round(params[4])];
        fill = feeds[Math.min(1,Math.round(params[5]))];
      } else if (effect.type === "wipe") {
        auxiliary = feeds[Math.round(params[8])];
      }
      const feedback = definition.memory === "output";
      // Calculate random ticks in double precision before narrowing only the seed.
      if (effect.type === "analog" || effect.type === "ram" || effect.type === "composite") {
        const hz = effect.type === "analog" ? 30 : effect.type === "ram" ? params[9] : params[7];
        gl.uniform1ui(uniforms.noiseSeed, Math.floor(field.time * hz) % 65536);
      }
      source = pass(source, auxiliary, destination, definition.mode, feedback ? loopMotion(params,params[12]) : params, 0, 0, fill);
      if (feedback && field.parity === 0 && field.number % (2 * writeDivisor(params[13])) === 0) pass(source, null, auxiliary, 0);
      next = 1-next;
    }
    return source;
  }

  function upload(buffer,frame) {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,buffer.texture);
    const start=meter&&performance.now();
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,frame);
    if(meter) meter.uploaded(performance.now()-start);
    return buffer;
  }

  // Runtimes belong to this WebGL context, never to a serialized scene.
  // A plan change reuses the same textures and effect identities.
  const runtimeFactories={
    audio:()=> (state,input,{live,signals,field})=>{
      if(live) Object.assign(signals,live.audio(field.dtMs));
      return signals;
    },
    modulatory:()=> (state,input,{live,signals,time})=>{
      live?.advance(time,signals);
      return signals;
    },
    zrodlo:id=>{
      const lane=id==="zrodloA"?0:1;
      return (state,input,{frames,live,time,mix})=>{
        const frame=frames[lane];
        live?.channels[lane].render(time,input,input.copy);
        const obraz=state?.enabled===false?mutedPicture():frame===null?input.program:upload(uploads[lane],frame);
        // copy-a composites on the CPU before uploading B. A Program return
        // has no CPU frame, including when both sources read the same delay.
        return {obraz,frame,maska:live?live.channels[lane].matte:mix.shapeMatte};
      };
    },
    glitcherRack:id=>{
      const lane=["rackA","rackB","rackProgram"].indexOf(id);
      return (state,input,{field,racks})=>{
        const obraz=runChain(input.obraz,lane,state?.effects??racks[lane],input,field,
          [input.a,input.b],[input.rawA,input.rawB]);
        return {obraz};
      };
    },
    procAmp:id=>{
      const lane=id==="kanalA"?0:1;
      return (state,input,{mix,live})=>{
        const {obraz}=input;
        const destination=obraz===chains[lane][0]?chains[lane][1]:chains[lane][0];
        const params=modulateModule(live?live.procAmp(lane):mix.analog.channels[lane],state,"procAmp",input);
        return {obraz:pass(obraz,null,destination,24,params)};
      };
    },
    mikser:()=> (state,input,{mix})=>{
      const {a,b,maska}=input;
      if(maska) upload(shapeTexture??=target(gl.RGBA8),maska);
      const mask=maska || mix.mask<7 ? mix.mask : 0;
      const params=modulateModule(mix.params,state,"mikser",input,
        field=>mixerSlots[field.key],field=>field.key==="crossfade"?.01:1);
      return {obraz:pass(a,b,mixed,20,params,mix.blend,mask,maska?shapeTexture:a)};
    },
    petla:()=> (state,input,{mix,time,field,live})=>{
      const analog=live?live.loop(time,input,field.dtMs):mix.analog;
      analogMix??=target();
      const key=analog.eraseSource<=2?input.a:input.b;
      const loop=modulateModule(analog.loop,state,"petla",input);
      return {obraz:pass(input.obraz,input.powrot,analogMix,23,loopMotion(loop,analog.speed),
        analog.eraseSource,Number(analog.seed),key),divider:analog.divider??1};
    },
    profilWyjscia:()=> (state,input,{mix,field})=>{
      const {obraz}=input;
      if(!mix.outputSignal) return {obraz};
      gl.uniform1ui(uniforms.noiseSeed,field.number%65536);
      signalOutput??=target();
      return {obraz:pass(obraz,null,signalOutput,22,modulateModule(mix.outputSignal,state,"profilWyjscia",input))};
    },
    // The screen pass is presentation-clocked, not field-clocked.
    wyjscie:()=> (state,{obraz})=>{program=obraz;}
  };
  const runtimes={};
  function render(frames,racks,mix,time,signals,field,graph) {
    if(gl.isContextLost()) return;
    // Bench probes provide ready frames and uniform arrays without a UI.
    const plan=graph?.plan??PoswiataGraph.select(
      mix.analog?.returnTap,
      mix.shapeMatte?(mix.mask===8?"zrodloB":"zrodloA"):undefined);
    const skipped=graph?null:PoswiataGraph.layouts[mix.analog?(mix.route??"mixer"):"glitch"];
    const context={frames,racks,mix,time,signals,field,live:graph?.live};
    const outputs={};
    gl.uniform1f(uniforms.t,time);
    gl.uniform1i(uniforms.fieldNumber,field.number);
    // Snapshot once before either upload can overwrite the last output.
    if(frames.includes(null)){
      programReturn??=target();
      // Full bypass can leave the previous result in this very texture.
      if(previousProgram && previousProgram!==programReturn) pass(previousProgram,null,programReturn,0);
    }
    for(const {id,type,links} of plan.steps){
      const state=graph?.modules[id];
      const input={};
      // The modulator node has no scene state and is never bypassed.
      const bypass=graph?!!state && !state.enabled && type.type!=="zrodlo":skipped.includes(id);
      for(const edge of links){
        if(!edge.delay) input[edge.input]=outputs[edge.from][edge.output];
        else if(!bypass) input[edge.input]=edge.input==="program"?programReturn:(analogHistory??=target());
      }
      if(bypass) {
        if(!type.bypass) throw Error("Brak obejścia: "+id);
        outputs[id]={obraz:input[type.bypass]};
      } else {
        const runtime=runtimes[id]??=type.createRuntime(runtimeFactories,id);
        outputs[id]=type.render(runtime,state,input,context);
      }
    }
    // Memory of phase 7 effects that left every rack is released here as well.
    if(digitalMemory.size){
      const live=new Set((graph?PoswiataModules.rackIds.map(id=>graph.modules[id].effects):racks).flat());
      for(const effect of digitalMemory.keys()) if(!live.has(effect)) releaseDigital(effect);
    }
    const {program:previous,history}=plan;
    previousProgram=outputs[previous.from][previous.output];
    if(outputs[history.to].divider!==undefined &&
        field.number%writeDivisor(outputs[history.to].divider)===0){
      pass(outputs[history.from][history.output],null,analogHistory,0);
    }
  }

  return {
    dispose(){
      for(const buffer of [mixed,...uploads,...chains.flat(),black,shapeTexture,signalOutput,
          analogHistory,analogMix,programReturn,...Array.from(histories.values(),h=>h.buffer),
          digitalRank]){
        if(!buffer) continue;
        gl.deleteFramebuffer(buffer.framebuffer);
        gl.deleteTexture(buffer.texture);
      }
      releaseDigital();
      gl.deleteProgram(shaderProgram);
      if(digitalProgram) gl.deleteProgram(digitalProgram);
      for(const {program} of smallPrograms.values()) gl.deleteProgram(program);
      gl.deleteVertexArray(vao);
    },
    historyFormat: floatMix ? "RGBA16F" : "RGBA8",
    render,
    present() {
      if (program && !gl.isContextLost()) pass(program,null,null,21);
    },
    clearAnalog() {
      previousProgram = undefined;
      for (const buffer of [analogHistory, programReturn]) {
        if (!buffer) continue;
        gl.bindFramebuffer(gl.FRAMEBUFFER, buffer.framebuffer);
        gl.clearColor(0,0,0,1);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
    },
    // Test hook: the next `count` buffers of phase 7 effects fail to allocate.
    faultAllocations(count = 1, skip = 0) { allocationFaults = count; allocationSkips = skip; },
    // Bytes held by the phase 7 effects (history, motion, sort ranks).
    digitalBytes,
    clearFeedback(effect) {
      releaseDigital(effect);
      if (!effect) previousProgram = undefined;
      for (const [key, { buffer }] of histories) {
        if (effect && key !== effect) continue;
        gl.deleteFramebuffer(buffer.framebuffer);
        gl.deleteTexture(buffer.texture);
        histories.delete(key);
      }
      if (!effect && programReturn) {
        gl.deleteFramebuffer(programReturn.framebuffer);
        gl.deleteTexture(programReturn.texture);
        programReturn = undefined;
      }
    }
  };
}

// The signal uses SD coordinates even on a denser texture. The counts in
// the pixel effect and the 540-line carrier are already in signal units.
const signalRaster = Object.freeze({width:960,height:540});

function outputArea(canvas,raster) {
  const box=canvas.getBoundingClientRect();
  const ratio=canvas.ownerDocument.defaultView.devicePixelRatio;
  const w=Math.max(2,Math.round(box.width*ratio)), h=Math.max(2,Math.round(box.height*ratio));
  const scale=Math.min(w/16,h/9);
  const even=n=>Math.max(2,Math.round(n/2)*2);
  let width=Math.min(w-w%2,even(16*scale)),height=Math.min(h-h%2,even(9*scale));
  const pixels=raster.mode==="sd"&&raster.filter==="pixels";
  if(pixels&&width>=raster.width&&height>=raster.height){
    const multiple=Math.floor(Math.min(width/raster.width,height/raster.height));
    width=raster.width*multiple;
    height=raster.height*multiple;
  }
  return {w,h,width,height,pixels};
}

const fullRasters=Object.freeze({
  "720p":{width:1280,height:720},
  "1080p":{width:1920,height:1080},
  "1440p":{width:2560,height:1440},
  "2160p":{width:3840,height:2160}
});

// The public handle stays alive across resizes and WebGL restoration.
function createRasterControl(area,resize,stats,canAllocate) {
  const listeners=new Set();
  let current={mode:"sd",filter:"soft",size:"1080p",...signalRaster,outputWidth:960,outputHeight:540};
  let timer;
  function refresh(settings=current){
    clearTimeout(timer);
    const {width:outputWidth,height:outputHeight}=area(settings);
    const next={...settings,outputWidth,outputHeight};
    if(Object.keys(next).every(k=>next[k]===current[k])) return;
    current=next;
    for(const fn of listeners) fn({...current});
  }
  const api={
    raster:()=>({...current}),
    supportsRaster(size){
      return typeof size==="string"&&Object.hasOwn(fullRasters,size)&&canAllocate(fullRasters[size]);
    },
    async setRaster({mode,filter,size="1080p"}){
      if(!["sd","native"].includes(mode)||!["soft","pixels"].includes(filter))
        throw new RangeError("Nieznany tryb rastra lub filtr");
      if(typeof size!=="string"||!Object.hasOwn(fullRasters,size))
        throw new RangeError("Nieznana rozdzielczość");
      const {width,height}=mode==="sd"?signalRaster:fullRasters[size];
      // Only an explicit change of working dimensions may release histories.
      if(width!==current.width||height!==current.height) resize(width,height);
      refresh({mode,filter,size,width,height});
    },
    on(name,fn){
      if(name!=="raster"||typeof fn!=="function") throw new TypeError("Nieznane zdarzenie rastra");
      listeners.add(fn);
      return ()=>listeners.delete(fn);
    },
    stats
  };
  return {api,refresh,changed(){
    clearTimeout(timer);
    timer=setTimeout(()=>refresh(),300);
  }};
}

// One independent presentation context per display. No CPU readback or
// screen-sized target enters the feedback graph. Create GL objects lazily
// so rendering fields offline does not touch any presentation resources.
function createProgramSurface(canvas){
  let gl,program,filterLocation,texture,sourceWidth,sourceHeight;
  canvas.addEventListener("webglcontextlost",event=>event.preventDefault());
  canvas.addEventListener("webglcontextrestored",()=>{program=null;texture=null;});
  function init(){
    gl=canvas.getContext("webgl2",{alpha:false,antialias:false,preserveDrawingBuffer:true});
    if(!gl) throw Error("Brak kontekstu WebGL2 dla wyjścia");
    const vertex=`#version 300 es
      out vec2 uv;
      void main(){
        vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
        uv=vec2(p.x,1.-p.y);
        gl_Position=vec4(p*2.-1.,0.,1.);
      }`;
    const fragment=`#version 300 es
      precision highp float;
      precision highp sampler2D;
      in vec2 uv;
      uniform sampler2D source;
      uniform int method;
      out vec4 result;
      vec4 weights(float f) {
        return vec4(0.,1.,0.,0.)+f*(vec4(-.5,0.,.5,0.)+
          f*(vec4(1.,-2.5,2.,-.5)+f*vec4(-.5,1.5,-1.5,.5)));
      }
      void main(){
        ivec2 extent=textureSize(source,0);
        vec2 pos=uv*vec2(extent);
        if(method==0){
          result=texelFetch(source,clamp(ivec2(pos),ivec2(0),extent-1),0);
        }else if(method==1){
          vec2 p=pos-.5;
          vec4 wx=weights(fract(p.x)),wy=weights(fract(p.y));
          vec3 sum=vec3(0.);
          for(int y=0;y<4;y++) for(int x=0;x<4;x++){
            ivec2 tap=ivec2(floor(p))+ivec2(x-1,y-1);
            sum+=wx[x]*wy[y]*texelFetch(source,clamp(tap,ivec2(0),extent-1),0).rgb;
          }
          result=vec4(sum,1.);
        }else result=texture(source,uv);
      }`;
    program=linkVideoProgram(gl,vertex,fragment);
    filterLocation=gl.getUniformLocation(program,"method");
    gl.clearColor(0,0,0,1);
  }
  return function show(source,raster,meter){
    if(!program) init();
    if(gl.isContextLost()) return;
    const {w,h,width,height,pixels}=outputArea(canvas,raster);
    if(canvas.width!==w) canvas.width=w;
    if(canvas.height!==h) canvas.height=h;
    // Even SD Pixels needs a low-pass filter when the preview shrinks.
    // 0 = exact/nearest, 1 = Catmull-Rom, 2 = trilinear mipmap average.
    const smaller=width<source.width||height<source.height;
    const exact=width===source.width&&height===source.height;
    const method=smaller?2:exact||pixels?0:1;
    meter.measure(gl,()=>{
      if(!texture||sourceWidth!==source.width||sourceHeight!==source.height){
        if(texture) gl.deleteTexture(texture);
        texture=gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D,texture);
        sourceWidth=source.width;
        sourceHeight=source.height;
        gl.texStorage2D(gl.TEXTURE_2D,1+Math.floor(Math.log2(Math.max(sourceWidth,sourceHeight))),
          gl.RGBA8,sourceWidth,sourceHeight);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      }
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,source);
      if(method===2) gl.generateMipmap(gl.TEXTURE_2D);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.viewport(Math.floor((w-width)/2),Math.floor((h-height)/2),width,height);
      gl.uniform1i(filterLocation,method);
      gl.drawArrays(gl.TRIANGLES,0,3);
    });
  };
}

// Associate asynchronous GPU queries with the original field. Results that
// disjoint or expire are never used. Reading stats never waits on the GPU.
function createRasterMeter(){
  const samples=[],intervals=[],pending=[],timers=new WeakMap();
  let sample,lastTime,budgetMs=20;
  function expire(now){
    for(const list of [samples,intervals]) while(list.length&&now-list[0].time>2000) list.shift();
  }
  function frame(now,hz){
    expire(now);
    budgetMs=1000/hz;
    if(lastTime!==undefined) intervals.push({time:now,ms:now-lastTime});
    lastTime=now;
    const disjoint=new Map();
    for(const {gl,ext} of pending){
      if(!disjoint.has(gl)) disjoint.set(gl,gl.getParameter(ext.GPU_DISJOINT_EXT));
    }
    for(let i=pending.length-1;i>=0;i--){
      const {gl,q,row}=pending[i];
      if(disjoint.get(gl)||gl.isContextLost()||now-row.time>2000) row.valid=false;
      else if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)) continue;
      else row.gpu+=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;
      gl.deleteQuery(q);
      row.waiting--;
      pending.splice(i,1);
    }
  }
  function measure(gl,fn){
    if(!sample) return fn();
    if(!timers.has(gl)) timers.set(gl,gl.getExtension("EXT_disjoint_timer_query_webgl2"));
    const ext=timers.get(gl);
    if(!ext||gl.isContextLost()){sample.valid=false;return fn();}
    const q=gl.createQuery();
    gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
    try{return fn();}finally{
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      sample.waiting++;
      pending.push({gl,ext,q,row:sample});
    }
  }
  function stats(){
    expire(performance.now());
    const gpu=samples.filter(s=>s.valid&&!s.waiting).map(s=>s.gpu);
    const average=a=>a.length?a.reduce((s,n)=>s+n,0)/a.length:null;
    const p99=a=>a.length?a.sort((x,y)=>x-y)[Math.ceil(.99*a.length)-1]:null;
    const raf=intervals.map(i=>i.ms),upload=samples.map(s=>s.upload);
    return {gpuMs:average(gpu),gpuP99Ms:p99(gpu),budgetMs,windowS:2,
      skipped:intervals.reduce((sum,i)=>sum+(i.skipped||0),0),
      rafMs:average(raf),rafP99Ms:p99(raf),uploadMs:average(upload),uploadP99Ms:p99(upload)};
  }
  return {frame,measure,stats,
    begin(){sample={time:lastTime,valid:true,gpu:0,waiting:0,upload:0};samples.push(sample);},
    uploaded(ms){if(sample) sample.upload+=ms;},
    end(skipped){sample=null;if(intervals.length) intervals.at(-1).skipped=skipped;},
    reset(){
      for(const {gl,q} of pending) gl.deleteQuery(q);
      samples.length=intervals.length=pending.length=0;
      sample=lastTime=undefined;
    }
  };
}
