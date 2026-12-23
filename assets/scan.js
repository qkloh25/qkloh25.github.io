(() => {
  "use strict";

  const hero = document.querySelector(".hero");
  const scene = hero.querySelector(".scan-scene");
  const model = scene.querySelector(".knight");
  const solid = scene.querySelector(".solid");
  const points = scene.querySelector(".points");
  const canvas = scene.querySelector("canvas");
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const toggle = scene.querySelector(".phase-toggle");
  const angle = scene.querySelector("#angle");
  const controls = hero.querySelector(".scan-range");
  const slider = controls.querySelector("input");
  const exposures = hero.querySelector(".exposures");
  const angles = exposures.querySelectorAll("button");
  const next = hero.querySelector("#scan-next");
  const previous = hero.querySelector("#scan-prev");
  const workLink = hero.querySelector("#see-work");
  const description = hero.querySelector("#scan-description");
  const start = description.innerHTML;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const steps = [
    {
      label: "01 / 03 · The object",
      title: "A chess<br />knight.",
      text: "Look at the curve of the knight’s neck. How can a camera tell which points are closest to the lens?",
      action: "Project light",
    },
    {
      label: "02 / 03 · Phase shifting",
      title: "Shifting<br />light.",
      text: "The projector shifts a pattern of stripes across the knight. The camera captures each shift. I use the brightness changes at each pixel to recover the phase of the pattern.",
      action: "Reveal the points",
    },
    {
      label: "03 / 03 · Triangulation",
      title: "Depth<br />emerges.",
      text: "With a calibrated camera and projector, I can match points between the two views and triangulate their 3D positions. Together, those points trace the knight’s shape.",
      action: "Finish tour",
    },
  ];

  const atlas = new Image();
  const initialPosition = Number(slider.value);
  const cycleMs = 3200;
  const frameMs = 1000 / 30;
  const side = canvas.width;
  let step = -1;
  let playing = !reducedMotion.matches;
  let inView = false;
  let degrees = 0;
  let frame = null;
  let lastTime = null;
  let left = 0;
  let right = 0;

  // Each quadrant stores a different combination of the local cosine and sine
  // components, computed from the knight's depth. Bilinear weights give
  // I(x,y,t) = A(x,y) + B(x,y) cos(phase(x,y) + t) at a fixed camera pixel.
  // Additive drawing works from file:// without reading pixels back from canvas.
  function paint() {
    if (right <= left) return;
    const theta = degrees * Math.PI / 180;
    const x = (1 + Math.cos(theta)) / 2;
    const y = (1 + Math.sin(theta)) / 2;
    const width = right - left;
    ctx.clearRect(left, 0, width, side);
    ctx.globalCompositeOperation = "lighter";
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const weight = (col ? x : 1 - x) * (row ? y : 1 - y);
        if (weight < 0.0001) continue;
        ctx.globalAlpha = weight;
        ctx.drawImage(atlas, col * side + left, row * side, width, side, left, 0, width, side);
      }
    }
    ctx.globalAlpha = 1;
    angle.textContent = String(Math.floor(degrees)).padStart(3, "0") + "°";
  }

  function tick(now) {
    if (lastTime === null) lastTime = now;
    const elapsed = now - lastTime;
    if (elapsed >= frameMs - 0.5) {
      degrees = (degrees + elapsed * 360 / cycleMs) % 360;
      paint();
      lastTime = now;
    }
    frame = requestAnimationFrame(tick);
  }

  function updatePlayback() {
    const run = playing && inView && !document.hidden && right > left;
    if (run && frame === null) {
      lastTime = null;
      frame = requestAnimationFrame(tick);
    } else if (!run && frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
    }
    const label = playing ? "Pause phase shifting" : "Play phase shifting";
    toggle.classList.toggle("paused", !playing);
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
    angles.forEach(button => {
      button.setAttribute("aria-pressed", String(!playing && Number(button.dataset.angle) === degrees));
    });
  }

  // Keep the wipe inside the visible silhouette. Dragging either end of the
  // slider reveals the entire object or the entire point cloud, without a seam.
  function render() {
    const portion = slider.valueAsNumber / 100;
    let edge = 0.84 - 0.66 * portion;
    let beginning = edge - Math.min(0.115, portion * 0.8, (1 - portion) * 0.8);
    if (step === 0 || (step === -1 && portion === 0)) beginning = edge = 1;
    if (step === 1) { beginning = 0; edge = 1; }
    if (step === 2 || (step === -1 && portion === 1)) beginning = edge = 0;

    left = Math.round(beginning * side);
    right = Math.round(edge * side);
    model.style.setProperty("--surface", (left / side * 100) + "%");
    model.style.setProperty("--front", (right / side * 100) + "%");
    controls.style.setProperty("--position", slider.value + "%");
    model.classList.toggle("split", step === -1 && edge > 0.21 && edge < 0.8);
    ctx.clearRect(0, 0, side, side);
    canvas.hidden = right <= left;
    toggle.hidden = right <= left;
    const visual = step === 1 ? "Projected stripes on the knight" :
      edge === 1 ? "Solid ivory knight" : edge === 0 ? "Point cloud of the knight" :
      "Ivory knight with a band of moving light and a 3D point cloud";
    solid.alt = visual;
    slider.setAttribute("aria-valuetext", step === -1 && portion > 0 && portion < 1
      ? slider.value + "% towards the point cloud" : visual);
    paint();
    updatePlayback();
  }

  function showStep(index) {
    step = index;
    const phaseStep = step === 1;
    const tour = step >= 0;
    const info = steps[step];
    hero.classList.toggle("tour", tour);
    controls.hidden = phaseStep;
    exposures.hidden = !phaseStep;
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
    slider.value = step === 0 ? 0 : step === 2 ? 100 : initialPosition;
    render();
  }

  function scrub(value) {
    if (step >= 0) showStep(-1);
    slider.value = value;
    render();
  }

  function drag(event) {
    const rect = model.getBoundingClientRect();
    const fraction = (event.clientX - rect.left) / rect.width;
    scrub(Math.round(100 * (0.84 - fraction) / 0.66));
  }

  function initialise() {
    if (atlas.naturalWidth !== side * 2 || atlas.naturalHeight !== side * 2) return;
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
    document.querySelector(".masthead .brand").addEventListener("click", () => showStep(-1));
    toggle.addEventListener("click", () => {
      playing = !playing;
      updatePlayback();
    });
    angles.forEach(button => button.addEventListener("click", () => {
      degrees = Number(button.dataset.angle);
      playing = false;
      paint();
      updatePlayback();
    }));
    slider.addEventListener("input", () => scrub(slider.valueAsNumber));
    model.addEventListener("pointerdown", event => {
      if (step === 1 || event.button !== 0 || !event.isPrimary) return;
      model.setPointerCapture(event.pointerId);
      drag(event);
    });
    model.addEventListener("pointermove", event => {
      if (model.hasPointerCapture(event.pointerId)) drag(event);
    });
    reducedMotion.addEventListener("change", () => {
      playing = !reducedMotion.matches;
      updatePlayback();
    });
    document.addEventListener("visibilitychange", updatePlayback);
    const observer = new IntersectionObserver(entries => {
      inView = entries[0].isIntersecting;
      updatePlayback();
    });
    observer.observe(scene);

    next.hidden = false;
    hero.classList.add("ready");
    showStep(-1);
  }

  atlas.src = "assets/images/knight-fringes.webp";
  // Leave the static knight and all the normal site links usable on load failure.
  Promise.all([solid.decode(), points.decode(), atlas.decode()]).then(initialise).catch(() => {});
})();
