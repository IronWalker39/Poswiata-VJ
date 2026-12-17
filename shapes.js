"use strict";

const shapeTypes = {
  circle: "Koło", square: "Kwadrat", triangle: "Trójkąt",
  diamond: "Romb", star: "Gwiazda", ring: "Pierścień", bar: "Belka"
};
const shapeMotionSources = { off: "Ręcznie", orbit: "Orbita", m1: "M1", m2: "M2", m3: "M3", m4: "M4",
  level: "Głośność", bass: "Bas", mid: "Środek", treble: "Góra" };

const shapeFields = [
  ["x", "Pozycja X", -.5, .5, .005], ["y", "Pozycja Y", -.5, .5, .005],
  ["size", "Rozmiar", .02, 1, .005], ["aspect", "Proporcje", .2, 4, .01],
  ["angle", "Obrót °", -180, 180, 1], ["alpha", "Krycie", 0, 1, .01]
];
const shapeMovement = [
  ["travelX", "Ruch X", -.5, .5, .005], ["travelY", "Ruch Y", -.5, .5, .005],
  ["breathe", "Zmiana skali", -.9, .9, .01], ["tilt", "Wychylenie °", -180, 180, 1],
  ["rate", "Orbita · Hz", -.8, .8, .005], ["spin", "Obrót °/s", -180, 180, 1],
  ["pulse", "Puls audio", 0, 1, .01]
];

function shapeState(saved,index,second) {
  const layer = {
    type: Object.keys(shapeTypes)[index % Object.keys(shapeTypes).length],
    x: (index % 3 - 1) * .17, y: 0, size: .28, aspect: 1, angle: 0, spin: 0,
    pulse: 0, alpha: 1, color: second ? "#fd89c6" : "#d8fa61", visible: true,
    motion: "off", travelX: .16, travelY: .11, breathe: 0, tilt: 0, rate: .12
  };
  if (saved && typeof saved === "object") {
    if (Object.hasOwn(shapeTypes, saved.type)) layer.type = saved.type;
    if (typeof saved.color === "string" && /^#[0-9a-f]{6}$/i.test(saved.color)) layer.color = saved.color;
    layer.visible = saved.visible !== false;
    if (Object.hasOwn(shapeMotionSources, saved.motion)) layer.motion = saved.motion;
    for (const [key, , min, max] of [...shapeFields, ...shapeMovement]) {
      layer[key] = bounded(saved[key], min, max, layer[key]);
    }
  }
  return layer;
}

function createShapeLayers(panel, width, height, second) {
  const id=PoswiataModules.sourceIds[Number(second)];
  const layers=scene.modules[id].layers;
  const editLayers=fn=>scene.edit(id,fn);
  const mask = document.createElement("canvas");
  mask.width = width;
  mask.height = height;
  const matte = mask.getContext("2d", { alpha: false });
  const editor = document.createElement("details");
  editor.className = "shape-editor";
  const title = document.createElement("summary");
  title.textContent = "Warstwy kształtów";
  const list = document.createElement("div");
  list.className = "shape-list";
  const add = document.createElement("button");
  add.type = "button";
  add.textContent = "Dodaj kształt";
  editor.append(title, add, list);
  panel.querySelector(".source-options").after(editor);
  const preview = panel.querySelector("canvas");
  let positionTool;
  let dragPointer;

  function disarmPosition() {
    if (dragPointer !== undefined && preview.hasPointerCapture(dragPointer)) preview.releasePointerCapture(dragPointer);
    dragPointer = undefined;
    positionTool?.button.setAttribute("aria-pressed", "false");
    positionTool = undefined;
    preview.classList.remove("position-shape");
  }

  function dragPosition(event) {
    const bounds = preview.getBoundingClientRect();
    positionTool.move(
      bounded((event.clientX - bounds.left) / bounds.width - .5, -.5, .5, 0),
      bounded((event.clientY - bounds.top) / bounds.height - .5, -.5, .5, 0)
    );
  }
  preview.addEventListener("pointerdown", (event) => {
    if (!positionTool || dragPointer !== undefined || event.button !== 0) return;
    dragPointer = event.pointerId;
    preview.setPointerCapture(dragPointer);
    dragPosition(event);
  });
  preview.addEventListener("pointermove", (event) => {
    if (event.pointerId === dragPointer) dragPosition(event);
  });
  preview.addEventListener("lostpointercapture", () => { dragPointer = undefined; });

  function showLayer(layer, focus = false) {
    const change=(key,value)=>editLayers(()=>{layer[key]=value;});
    // Phase is runtime-only and never part of a preset.
    Object.defineProperties(layer,{
      phase:{value:0,writable:true}, orbitPhase:{value:0,writable:true}
    });
    const card = document.createElement("details");
    card.className = "shape-card";
    card.open = focus;
    const heading = document.createElement("summary");
    const shape = document.createElement("select");
    shape.setAttribute("aria-label", "Typ kształtu");
    for (const [key, name] of Object.entries(shapeTypes)) shape.add(new Option(name, key));
    shape.value = layer.type;
    heading.textContent = shapeTypes[layer.type];
    shape.onchange = () => { heading.textContent = shapeTypes[shape.value]; change("type",shape.value); };
    const options = document.createElement("div");
    options.className = "shape-options";
    const color = document.createElement("input");
    color.type = "color";
    color.value = layer.color;
    color.setAttribute("aria-label", "Kolor kształtu");
    color.oninput = () => { change("color",color.value); };
    const show = document.createElement("label");
    const visible = document.createElement("input");
    visible.type = "checkbox";
    visible.checked = layer.visible;
    visible.onchange = () => { change("visible",visible.checked); };
    show.append("W obrazie", visible);
    options.append(shape, color, show);
    card.append(heading, options);
    const edit = {};
    function addSlider(parent, [key, name, min, max, step]) {
      const row = document.createElement("label");
      const slider = document.createElement("input");
      const value = document.createElement("output");
      slider.type = "range";
      slider.min = min;
      slider.max = max;
      slider.step = step;
      value.value = slider.value = layer[key];
      slider.oninput = () => { value.value=slider.value; change(key,slider.valueAsNumber); };
      edit[key] = (next) => {
        slider.value = next;
        value.value = layer[key] = slider.valueAsNumber;
      };
      row.append(name, slider, value);
      parent.append(row);
      return row;
    }
    shapeFields.forEach((field) => addSlider(card, field));
    const motionPanel = document.createElement("details");
    const motionTitle = document.createElement("summary");
    motionTitle.textContent = "Ruch";
    const motionLabel = document.createElement("label");
    const motion = document.createElement("select");
    for (const [key, name] of Object.entries(shapeMotionSources)) motion.add(new Option(name, key));
    motion.value = layer.motion;
    motionLabel.append("Sterowanie", motion);
    motionPanel.append(motionTitle, motionLabel);
    let rateRow;
    for (const field of shapeMovement) {
      const row = addSlider(motionPanel, field);
      if (field[0] === "rate") rateRow = row;
    }
    function setMotion() {
      rateRow.hidden = layer.motion !== "orbit";
    }
    motion.onchange = () => { change("motion",motion.value); setMotion(); };
    setMotion();
    const reset = document.createElement("button");
    reset.type = "button";
    reset.textContent = "Wyzeruj fazę ruchu";
    reset.onclick = () => { layer.phase = layer.orbitPhase = 0; };
    motionPanel.append(reset);
    card.append(motionPanel);
    const actions = document.createElement("div");
    actions.className = "shape-options";
    const place = document.createElement("button");
    place.type = "button";
    place.textContent = "Pozycja na podglądzie";
    place.setAttribute("aria-pressed", "false");
    place.onclick = () => {
      const active = positionTool?.button === place;
      disarmPosition();
      if (active) return;
      place.setAttribute("aria-pressed", "true");
      preview.classList.add("position-shape");
      positionTool = { button: place, move(x, y) { editLayers(()=>{edit.x(x);edit.y(y);}); } };
    };
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Usuń kształt";
    remove.onclick = () => {
      if (positionTool?.button === place) disarmPosition();
      editLayers(()=>layers.splice(layers.indexOf(layer), 1));
      card.remove();
      title.textContent = layers.length ? `Warstwy kształtów (${layers.length})` : "Warstwy kształtów";
      add.focus();
    };
    actions.append(place, remove);
    card.append(actions);
    list.append(card);
    title.textContent = `Warstwy kształtów (${layers.length})`;
    if (focus) shape.focus();
  }
  add.onclick = () => editLayers(()=>{
    const layer=shapeState(undefined,layers.length,second);
    layers.push(layer);
    showLayer(layer,true);
  });

  function draw(context, layer, signals, color) {
    const orbit = layer.motion === "orbit";
    const control = orbit ? Math.sin(layer.orbitPhase) : signals[layer.motion] ?? 0;
    const vertical = orbit ? Math.cos(layer.orbitPhase) : control;
    context.save();
    context.translate(width * (.5 + layer.x + layer.travelX * control),
      height * (.5 + layer.y + layer.travelY * vertical));
    context.rotate((layer.angle + layer.phase + layer.tilt * control) * Math.PI / 180);
    context.scale(layer.aspect, 1);
    const radius = height * layer.size * (1 + layer.pulse * (signals.level ?? 0)) * (1 + layer.breathe * control) / 2;
    context.globalAlpha = layer.alpha;
    context.fillStyle = color;
    context.beginPath();
    if (layer.type === "circle" || layer.type === "ring") {
      context.arc(0, 0, radius, 0, 2 * Math.PI);
      if (layer.type === "ring") {
        context.moveTo(radius * .62, 0);
        context.arc(0, 0, radius * .62, 0, 2 * Math.PI);
      }
    } else if (layer.type === "square" || layer.type === "bar") {
      const verticalRadius = layer.type === "bar" ? radius * .2 : radius;
      context.rect(-radius, -verticalRadius, radius * 2, verticalRadius * 2);
    } else {
      const corners = layer.type === "star" ? 10 : layer.type === "triangle" ? 3 : 4;
      for (let i = 0; i < corners; i++) {
        const angle = 2 * Math.PI * i / corners - Math.PI / 2;
        const length = i % 2 && layer.type === "star" ? radius * .44 : radius;
        const x = Math.cos(angle) * length;
        const y = Math.sin(angle) * length;
        if (i === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.closePath();
    }
    context.fill("evenodd");
    context.restore();
  }

  return {
    mask,
    get hasVisible() {
      return layers.some((layer) => layer.visible);
    },
    save() {
      return layers.map(({ phase, orbitPhase, ...layer }) => layer);
    },
    refresh() {
      disarmPosition();
      list.replaceChildren();
      title.textContent = "Warstwy kształtów";
      layers.forEach(layer=>showLayer(layer));
    },
    render(context, delta, signals, needsMatte) {
      if (needsMatte) {
        matte.fillStyle = "#000";
        matte.fillRect(0, 0, width, height);
      }
      for (const layer of layers) {
        layer.phase = (layer.phase + layer.spin * delta) % 360;
        if (layer.motion === "orbit") layer.orbitPhase = (layer.orbitPhase + 2 * Math.PI * delta * layer.rate) % (2 * Math.PI);
        if (context && layer.visible) draw(context, layer, signals, layer.color);
        if (needsMatte) draw(matte, layer, signals, "#fff");
      }
    }
  };
}
