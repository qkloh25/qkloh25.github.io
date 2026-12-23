(() => {
  "use strict";

  const hero = document.querySelector(".hero");
  const figure = hero.querySelector(".scan");
  const scene = figure.querySelector(".scan-scene");
  const model = scene.querySelector(".knight");
  const solid = scene.querySelector(".solid");
  const points = scene.querySelector(".points");
  const bands = [...scene.querySelectorAll(".band")]; // farthest first
  const canvas = scene.querySelector("canvas");
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const replay = scene.querySelector(".replay");
  const readout = replay.querySelector("span");
  const controls = figure.querySelector(".scan-range");
  const slider = controls.querySelector("input");
  const exposures = figure.querySelector(".exposures");
  const angles = exposures.querySelectorAll("button");
  const next = hero.querySelector("#scan-next");
  const previous = hero.querySelector("#scan-prev");
  const workLink = hero.querySelector("#see-work");
  const description = hero.querySelector("#scan-description");
  const start = description.innerHTML;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const steps = [
    {
      label: "01 / 02 · The object",
      title: "A chess<br />knight.",
      text: "Look at the curve of the knight’s neck. How can a camera tell which points are closest to the lens?",
      action: "Project light",
    },
    {
      label: "02 / 02 · The scan",
      title: "Depth<br />emerges.",
      text: "The projector shifts stripes across the knight while the camera captures each shift. I recover the phase from the brightness changes at each pixel, then use the calibrated camera and projector to triangulate each point in 3D. The colours show distance from the camera: green is farthest and white is nearest.",
      action: "Finish tour",
    },
  ];

  // One scan, in milliseconds. The stripes shift through a single round, then a
  // beam crosses the knight and each point drops into place behind it. Then the
  // height bands fill in, from the farthest to the nearest.
  const shiftMs = 700;
  const sweepMs = 950;
  const settleMs = 450;
  const bandMs = 75; // between one band and the next
  const fadeMs = 260;
  const fillMs = (bands.length - 1) * bandMs + fadeMs;

  const atlas = new Image();
  const side = canvas.width;
  const cells = 128; // across and down the point image, each about one point wide
  const edge = cell => Math.ceil(cell * side / cells - 0.5);
  let step = -1;
  let held = null;
  let frame = null;
  let clock = 0;
  let lastTime = null;
  let layers = null;
  let fringes = null;

  // The knight lies between these fractions of the frame's width. Keep the wipe
  // inside them, so either end of the slider shows all object or all map.
  const leftEdge = 0.18;
  const rightEdge = 0.84;
  const span = rightEdge - leftEdge;
  const frontAt = portion => rightEdge - span * portion;
  const stripesAt = portion => frontAt(portion) - Math.min(0.115, portion * 0.8, (1 - portion) * 0.8);
  const clamp = value => Math.min(1, Math.max(0, value));

  // Each quadrant stores a different combination of the local cosine and sine
  // components, computed from the knight's depth. Bilinear weights give
  // I(x,y,t) = A(x,y) + B(x,y) cos(phase(x,y) + t) at a fixed camera pixel.
  // Additive drawing works from file:// without reading pixels back from canvas.
  function paintStripes(from, to, degrees) {
    const left = Math.round(from * side);
    const width = Math.round(to * side) - left;
    if (width <= 0) return;
    const theta = degrees * Math.PI / 180;
    const x = (1 + Math.cos(theta)) / 2;
    const y = (1 + Math.sin(theta)) / 2;
    ctx.globalCompositeOperation = "lighter";
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const weight = (col ? x : 1 - x) * (row ? y : 1 - y);
        if (weight < 0.0001) continue;
        ctx.globalAlpha = weight;
        ctx.drawImage(fringes, col * side + left, row * side, width, side, left, 0, width, side);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  // Age is in milliseconds since the first band started. The points stay until the
  // last band covers them.
  function fill(age) {
    bands.forEach((band, index) => { band.style.opacity = clamp((age - index * bandMs) / fadeMs); });
    points.style.opacity = clamp((fillMs - age) / fadeMs);
  }

  // The solid knight ends where the stripes start, and the stripes end at the
  // beam. Finished points begin at the beam too, unless some are still moving.
  function lay(stripes, beam, degrees = 0, finished = beam) {
    model.style.setProperty("--surface", stripes * 100 + "%");
    model.style.setProperty("--beam", beam * 100 + "%");
    model.style.setProperty("--front", finished * 100 + "%");
    model.style.setProperty("--glow", clamp(Math.min(rightEdge - beam, beam - leftEdge) / 0.03));
    controls.style.setProperty("--position", slider.value + "%");
    ctx.clearRect(0, 0, side, side);
    paintStripes(stripes, beam, degrees);
  }

  function render() {
    const portion = slider.valueAsNumber / 100;
    const object = step === 0 || (step === -1 && portion === 0);
    let view = "Ivory knight with a band of striped light and a height map";
    fill(Infinity);
    if (object) {
      view = "Solid ivory knight";
      lay(1, 1);
    } else if (held !== null) {
      view = "Projected stripes on the knight";
      lay(0, 1, held);
    } else if (step === 1 || portion === 1) {
      view = "Height map of the knight";
      lay(0, 0);
    } else {
      lay(stripesAt(portion), frontAt(portion));
    }
    solid.alt = view;
    slider.setAttribute("aria-valuetext", step === -1 && portion > 0 && portion < 1
      ? slider.value + "% towards the height map" : view);
    replay.hidden = object || reducedMotion.matches;
    readout.textContent = "Replay";
    angles.forEach(button => {
      button.classList.remove("lit");
      button.setAttribute("aria-pressed", String(Number(button.dataset.angle) === held));
    });
  }

  // Deal the points out at random onto a few layers. Moving one narrow strip of
  // one layer then moves only a handful of points. It looks as if every point
  // moves by itself, without drawing thousands of them in each frame.
  function deal() {
    const count = 6;
    const owners = Array.from({ length: cells * cells }, () => Math.floor(Math.random() * count));
    const mask = document.createElement("canvas");
    mask.width = mask.height = cells;
    const maskCtx = mask.getContext("2d");
    return Array.from({ length: count }, (_, index) => {
      const pixels = maskCtx.createImageData(cells, cells);
      owners.forEach((owner, cell) => { if (owner === index) pixels.data[cell * 4 + 3] = 255; });
      maskCtx.putImageData(pixels, 0, 0);
      const layer = document.createElement("canvas");
      layer.width = layer.height = side;
      const layerCtx = layer.getContext("2d");
      layerCtx.imageSmoothingEnabled = false;
      layerCtx.drawImage(mask, 0, 0, side, side);
      layerCtx.globalCompositeOperation = "source-in";
      layerCtx.drawImage(points, 0, 0);
      return { layer, scatter: Array.from({ length: cells }, () => Math.random() * 2 - 1) };
    });
  }

  function drawScan() {
    if (clock < 0) {
      slider.value = 0;
      replay.hidden = true;
      return lay(1, 1);
    }
    const shift = Math.min(1, clock / shiftMs);
    const time = (clock - shiftMs) / sweepMs; // 0 when the beam starts, 1 when it stops
    const swept = moment => Math.sin(clamp(moment) * Math.PI / 2);
    const beam = frontAt(swept(time));
    const finished = Math.ceil(frontAt(swept(time - settleMs / sweepMs)) * cells);
    if (step === -1) slider.value = 100 * swept(time);
    fill(clock - shiftMs - sweepMs - settleMs);
    lay(leftEdge, beam, 360 * shift, edge(finished) / side);

    // Points the beam has just passed start out scattered and white. They ease into
    // place and take on their colour as they age.
    ctx.fillStyle = "#f0faff";
    for (let col = Math.floor(beam * cells); col < finished; col++) {
      const passed = clamp((rightEdge - (col + 0.5) / cells) / span);
      const age = (time - Math.asin(passed) * 2 / Math.PI) * sweepMs / settleMs;
      const left = Math.max(edge(col), Math.round(beam * side));
      const width = edge(col + 1) - left;
      if (age <= 0 || width <= 0) continue;
      const away = (1 - Math.min(1, age)) ** 3;
      ctx.globalAlpha = Math.min(1, age * 9);
      for (const { layer, scatter } of layers) {
        ctx.drawImage(layer, left, 0, width, side,
          left + 12 * away * Math.abs(scatter[col]), 110 * away * scatter[col], width, side);
      }
      ctx.globalCompositeOperation = "source-atop";
      ctx.globalAlpha = Math.max(0, 1 - age);
      ctx.fillRect(left, 0, width, side);
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.globalAlpha = 1;

    replay.hidden = false;
    readout.textContent = "φ " + String(Math.floor(360 * shift)).padStart(3, "0") + "°";
    angles.forEach((button, index) => button.classList.toggle("lit", index === Math.floor(shift * 4)));
  }

  function tick(now) {
    // Capped, so that a scan interrupted by another tab picks up where it stopped.
    clock += Math.min(50, now - (lastTime ?? now));
    lastTime = now;
    if (clock >= shiftMs + sweepMs + settleMs + fillMs) return rest();
    drawScan();
    frame = requestAnimationFrame(tick);
  }

  function stop() {
    arrival.disconnect();
    cancelAnimationFrame(frame);
  }

  function rest() {
    stop();
    slider.value = step === 0 ? 0 : 100;
    render();
  }

  function scan(delay = 0) {
    held = null;
    rest();
    if (reducedMotion.matches) return;
    layers ??= deal();
    clock = -delay;
    lastTime = null;
    drawScan();
    frame = requestAnimationFrame(tick);
  }

  // Scan once without being asked, when most of the knight has scrolled into view.
  const arrival = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio >= 0.6) scan(350);
  }, { threshold: 0.6 });

  function showStep(index) {
    step = index;
    held = null;
    const tour = step >= 0;
    const info = steps[step];
    hero.classList.toggle("tour", tour);
    controls.hidden = step === 1;
    exposures.hidden = step !== 1;
    previous.hidden = !tour;
    previous.textContent = step === 0 ? "Exit" : "Previous";
    workLink.hidden = tour;
    next.querySelector("span").textContent = tour ? info.action : "How the scan works";
    if (tour) {
      description.querySelector(".eyebrow").textContent = info.label;
      description.querySelector("h2").innerHTML = info.title;
      description.querySelector(".hero-text").textContent = info.text;
    } else {
      description.innerHTML = start;
    }
    rest();
    if (step !== 1) return;

    // On a phone, part of the knight can be below the screen.
    const { top, bottom } = figure.getBoundingClientRect();
    const cut = top < 0 || bottom > window.innerHeight;
    if (cut) figure.scrollIntoView({ block: "nearest" });
    scan(cut ? 400 : 0);
  }

  function scrub(value) {
    if (step >= 0) showStep(-1);
    stop();
    slider.value = value;
    render();
  }

  function drag(event) {
    const rect = model.getBoundingClientRect();
    const fraction = (event.clientX - rect.left) / rect.width;
    scrub(Math.round(100 * (rightEdge - fraction) / span));
  }

  function initialise(bitmap) {
    if (bitmap.width !== side * 2 || bitmap.height !== side * 2) return;
    fringes = bitmap; // kept decoded, so that the stripes come on without a pause
    next.addEventListener("click", () => showStep(step === steps.length - 1 ? -1 : step + 1));
    previous.addEventListener("click", () => {
      showStep(step - 1);
      if (step < 0) next.focus({ preventScroll: true });
    });
    hero.addEventListener("keydown", event => {
      if (event.key === "Escape" && step >= 0) {
        showStep(-1);
        next.focus({ preventScroll: true });
      }
    });
    document.querySelector(".masthead .brand").addEventListener("click", () => {
      if (step >= 0) showStep(-1);
    });
    replay.addEventListener("click", () => scan());
    // Hold the stripes at one shift. Press the same angle again to return to the map.
    angles.forEach(button => button.addEventListener("click", () => {
      const angle = Number(button.dataset.angle);
      stop();
      held = held === angle ? null : angle;
      render();
    }));
    slider.addEventListener("input", () => scrub(slider.valueAsNumber));

    // A finger on the knight may only be scrolling the page. Wait until it moves
    // sideways or lifts.
    let origin = 0;
    let dragging = false;
    model.addEventListener("pointerdown", event => {
      if (step === 1 || event.button !== 0 || !event.isPrimary) return;
      model.setPointerCapture(event.pointerId);
      origin = event.clientX;
      dragging = event.pointerType === "mouse";
      if (dragging) drag(event);
    });
    model.addEventListener("pointermove", event => {
      if (!model.hasPointerCapture(event.pointerId)) return;
      if (Math.abs(event.clientX - origin) > 8) dragging = true;
      if (dragging) drag(event);
    });
    model.addEventListener("pointerup", event => {
      if (model.hasPointerCapture(event.pointerId)) drag(event);
    });
    reducedMotion.addEventListener("change", rest);

    next.hidden = false;
    hero.classList.add("ready");
    showStep(-1);
    if (reducedMotion.matches) return;
    slider.value = 0;
    render();
    arrival.observe(scene);
  }

  atlas.src = "assets/images/knight-fringes.webp";
  // Leave the static knight and all the normal site links usable on load failure.
  Promise.all([solid.decode(), points.decode(), atlas.decode()])
    .then(() => createImageBitmap(atlas))
    .then(initialise)
    .catch(() => {});
})();
