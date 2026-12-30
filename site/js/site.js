const $ = (selector) => document.querySelector(selector);
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- Running head ---------- */

(() => {
  const button = $(".head-menu");
  const menu = $("#menu");
  const toggle = (open) => {
    menu.hidden = !open;
    button.setAttribute("aria-expanded", open);
    button.textContent = open ? "Close" : "Menu";
  };
  button.addEventListener("click", () => toggle(menu.hidden));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) toggle(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hidden) { toggle(false); button.focus(); }
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".head")) toggle(false); });

  // Sections without their own link count towards the one before them.
  const under = { ginza: "research", referees: "experience", about: null };
  const sections = [...document.querySelectorAll("main > section[id], footer[id]")];
  const mark = () => {
    const line = innerHeight * 0.35;
    let id = null;
    for (const s of sections) if (s.getBoundingClientRect().top <= line) id = s.id in under ? under[s.id] : s.id;
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) id = "contact";
    for (const a of document.querySelectorAll(".head nav a")) {
      if (a.hash === `#${id}`) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    }
  };
  addEventListener("scroll", mark, { passive: true });
  addEventListener("resize", mark);
  mark();
})();

/* ---------- Fig. 1 ---------- */

(() => {
  const canvas = $("#jar");
  const points = Models.jar();
  const cams = Models.cameras();
  const sees = Models.visibility(points, cams);
  const slider = $("#views");
  const words = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
  const choose = (strategy, n) => Models.choose(strategy, n, sees, points.length);
  const share = (strategy, n) => {
    const seen = Models.covered(Models.counts(choose(strategy, n), sees, points.length));
    return `${Math.round(seen * 100)}%`;
  };
  for (const n of [4, 10]) {
    $(`#g${n}`).textContent = share("greedy", n);
    $(`#e${n}`).textContent = share("even", n);
  }

  const view = JarView(canvas, cams);
  if (!view) { // no WebGL: a still picture, and the numbers still answer the controls
    const still = Object.assign(new Image(), { src: "assets/img/jar.webp", alt: "A clay jar with four cameras around it. The parts seen by two or more cameras are lit and the rest is dark." });
    canvas.replaceWith(still);
    $(".look").hidden = true;
    $("#fig-1-caption .try").hidden = true;
  }

  const SIDE = 0.3; // radians above level
  const lamps = new Float32Array(cams.length); // how far each lamp is switched on, easing towards chosen
  let chosen = [];
  let yaw = 0, pitch = SIDE;
  let goal = null; // where a button is taking the view
  let frame = 0, last = 0, opening = 0;

  function render(now) {
    frame = 0;
    const ease = calm.matches ? 1 : 1 - Math.exp(-Math.min(50, now - last) / 110);
    last = now;
    let moving = false;
    const towards = (from, to, near) => {
      if (Math.abs(to - from) < near) return to;
      moving = true;
      return from + (to - from) * ease;
    };
    lamps.forEach((v, i) => { lamps[i] = towards(v, chosen.includes(i) ? 1 : 0, 0.004); });
    if (goal) {
      yaw = towards(yaw, goal.yaw, 0.002);
      pitch = towards(pitch, goal.pitch, 0.002);
      if (yaw === goal.yaw && pitch === goal.pitch) goal = null;
    }
    view.draw({ yaw, pitch, lamps });
    if (moving) draw();
  }
  function draw() {
    if (!view || frame) return;
    if (performance.now() - last > 100) last = performance.now() - 16;
    frame = requestAnimationFrame(render);
  }
  const light = (next) => { chosen = next; draw(); };

  if (view) {
    new ResizeObserver(() => {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      cancelAnimationFrame(frame);
      render(performance.now()); // at once: resizing has cleared the canvas
    }).observe(canvas);
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    canvas.addEventListener("webglcontextrestored", () => { view.rebuild(); draw(); });
  }

  /* Controls */
  const current = () => $("input[name=strategy]:checked").value;
  function stopOpening() { cancelAnimationFrame(opening); opening = 0; }
  function apply() {
    stopOpening();
    const n = +slider.value;
    for (const s of ["side", "even", "greedy"]) $(`#share-${s}`).textContent = share(s, n);
    $("#views-n").textContent = n;
    $("#views-word").textContent = words[n];
    light(choose(current(), n));
  }
  slider.addEventListener("input", apply);
  document.querySelectorAll("input[name=strategy]").forEach((i) => i.addEventListener("change", apply));

  $(".look").addEventListener("click", (e) => {
    const { pitch: tilt, turn } = e.target.closest("button")?.dataset ?? {};
    if (!tilt && !turn) return;
    if (opening) apply();
    goal ??= { yaw, pitch };
    if (tilt) goal.pitch = (tilt * Math.PI) / 180;
    if (turn) goal.yaw -= (turn * Math.PI) / 180;
    draw();
  });

  /* Drag to turn and tilt, up to a quarter turn each way: straight into the mouth or at the base. */
  let start = null;
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    start = { x: e.clientX, y: e.clientY, yaw, pitch };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add("turning");
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!start) return;
    if (opening) { apply(); start.yaw = yaw; }
    goal = null;
    yaw = start.yaw - (e.clientX - start.x) * 0.009;
    pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, start.pitch + (e.clientY - start.y) * 0.009));
    draw();
  });
  const end = () => { start = null; canvas.classList.remove("turning"); };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);

  /* On arrival the jar is dark, and the lamps come on one at a time while it makes part of a turn. */
  const REST = -0.2; // the lamps stand to one side, so lit and dark clay are both in view
  yaw = REST;
  if (!view) return;
  // The browser may have kept the controls from an earlier visit.
  if (calm.matches || slider.value !== "4" || current() !== "greedy") { apply(); return; }
  const first = choose("greedy", 4);
  const began = performance.now();
  const step = (now) => {
    const t = Math.min(1, Math.max(0, now - began) / 3400);
    yaw = REST + 1.3 * Math.pow(1 - t, 3);
    light(first.slice(0, Math.max(0, Math.floor(t * 6.5))));
    opening = t < 1 ? requestAnimationFrame(step) : 0;
  };
  opening = requestAnimationFrame(step);
})();

/* ---------- Fig. 2 ---------- */

const svg = (name, attributes = {}, parent) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [k, v] of Object.entries(attributes)) el.setAttribute(k, v);
  parent?.append(el);
  return el;
};

(() => {
  const plot = $("#plot");
  const knots = [[2, 3.1], [4, 4], [6, 5.4], [8, 6.1]];
  const X = (x) => 44 + (x / 12) * 572;
  const Y = (y) => 380 - (y / 10) * 350;
  const sets = () => [knots.slice(1, 3), knots.slice(1, 4), knots];

  svg("rect", { class: "range", x: X(2), y: Y(10), width: X(8) - X(2), height: Y(0) - Y(10) }, plot);
  const clip = svg("clipPath", { id: "inside" }, plot);
  svg("rect", { x: X(0), y: Y(10), width: X(12) - X(0), height: Y(0) - Y(10) }, clip);
  svg("path", { class: "axis", d: `M${X(0)} ${Y(10)}V${Y(0)}H${X(12)}`, fill: "none" }, plot);
  for (let v = 0; v <= 12; v += 2) svg("text", { class: "tick", x: X(v), y: Y(0) + 24, "text-anchor": "middle" }, plot).textContent = v;
  for (let v = 2; v <= 10; v += 2) svg("text", { class: "tick", x: X(0) - 12, y: Y(v) + 5, "text-anchor": "end" }, plot).textContent = v;

  const drawn = svg("g", { "clip-path": "url(#inside)" }, plot);
  const at = svg("line", { class: "at", y1: Y(10), y2: Y(0) }, drawn);
  const curves = [1, 2, 3].map((d) => svg("path", { class: `curve curve-${d}` }, drawn));
  const marks = [1, 2, 3].map((d) => svg("circle", { class: `est est-${d}`, r: 6 }, drawn));

  const handles = knots.map(([x], i) => {
    const g = svg("g", { class: "knot", tabindex: 0, role: "slider", "aria-label": `Value at x = ${x}`, "aria-orientation": "vertical", "aria-valuemin": 0, "aria-valuemax": 10 }, plot);
    svg("circle", { class: "hit", r: 24 }, g);
    svg("circle", { class: "dot", r: 9 }, g);
    const move = (y) => { knots[i][1] = Math.round(Math.min(10, Math.max(0, y)) * 10) / 10; update(); };
    g.addEventListener("pointerdown", (e) => { g.setPointerCapture(e.pointerId); e.preventDefault(); g.focus({ focusVisible: false }); });
    g.addEventListener("pointermove", (e) => {
      if (!g.hasPointerCapture(e.pointerId)) return;
      const box = plot.getBoundingClientRect();
      move(((380 - ((e.clientY - box.top) / box.height) * 420) / 350) * 10);
    });
    g.addEventListener("keydown", (e) => {
      const by = { ArrowUp: 0.2, ArrowRight: 0.2, ArrowDown: -0.2, ArrowLeft: -0.2, PageUp: 1, PageDown: -1 }[e.key];
      if (by) { e.preventDefault(); move(knots[i][1] + by); }
    });
    return g;
  });

  const range = $("#x");
  function update() {
    const x = +range.value;
    const groups = sets();
    curves.forEach((c, k) => {
      let d = "";
      for (let v = 0; v <= 12.001; v += 0.1) d += `${d ? "L" : "M"}${X(v).toFixed(1)} ${Y(Math.max(-50, Math.min(60, Models.lagrange(groups[k], v)))).toFixed(1)}`;
      c.setAttribute("d", d);
    });
    const guess = groups.map((g) => Models.lagrange(g, x));
    marks.forEach((m, k) => { m.setAttribute("cx", X(x)); m.setAttribute("cy", Y(guess[k])); });
    at.setAttribute("x1", X(x)); at.setAttribute("x2", X(x));
    guess.forEach((g, k) => { $(`#d${k + 1}`).textContent = g.toFixed(2).replace("-", "−"); });
    $("#at-x").textContent = x.toFixed(1);
    const gap = (Math.max(...guess) - Math.min(...guess)).toFixed(2);
    $("#spread").textContent = x >= 2 && x <= 8
      ? `Inside the data the three differ by ${gap}.`
      : `Outside the data the three differ by ${gap}.`;
    handles.forEach((g, i) => {
      g.setAttribute("transform", `translate(${X(knots[i][0])} ${Y(knots[i][1])})`);
      g.setAttribute("aria-valuenow", knots[i][1]);
    });
  }
  range.addEventListener("input", update);
  update();
})();

/* ---------- Fig. 3 ---------- */

(() => {
  const map = $("#map");
  const { nodes, edges } = GazaRoads;
  const ids = Object.keys(nodes);
  const squeeze = Math.cos((31.4 * Math.PI) / 180);
  const west = Math.min(...ids.map((k) => nodes[k].lon));
  const north = Math.max(...ids.map((k) => nodes[k].lat));
  const unit = 2130; // SVG units per degree of latitude
  const X = (n) => 88 + (n.lon - west) * squeeze * unit;
  const Y = (n) => 40 + (north - n.lat) * unit;
  // Label positions that keep neighbouring names apart: [dx, dy, anchor].
  const E = [13, 5, "start"], W = [-13, 5, "end"], N = [0, -14, "middle"], S = [0, 26, "middle"];
  const label = {
    BeitHanoun: S, AlNazla: W, BeitLahia: W, UmAlnasr: N, Gaza: E, AlZahraa: W, Mughraqqa: [-2, -24, "end"], WadiGaza: E,
    Alnusairat: W, Bureij: E, AlZawayda: W, Maghazi: E, AlMsaddar: E, DierAlBalah: W, WadiAlSalqa: E,
    AlQarara: [11, 21, "start"], KhanYunos: W, BaniSuhailaa: S, AbasanAljadida: E, AbasanAlKabira: E, Khuzaa: E,
    AlFukhari: S, Rafah: W, AlShouka: E, AlNasr: S,
  };
  const major = ["Gaza", "KhanYunos", "Rafah", "DierAlBalah", "BeitHanoun"];

  const roads = edges.map(([a, b]) =>
    svg("line", { class: "road", x1: X(nodes[a]), y1: Y(nodes[a]), x2: X(nodes[b]), y2: Y(nodes[b]) }, map));
  const marks = {};
  for (const k of ids) {
    const n = nodes[k];
    if (!n.name) { marks[k] = svg("circle", { class: "junction", cx: X(n), cy: Y(n), r: 4 }, map); continue; }
    const g = svg("g", { class: `place${major.includes(k) ? " major" : ""}`, transform: `translate(${X(n)} ${Y(n)})` }, map);
    svg("circle", { class: "hit", r: 16 }, g);
    svg("circle", { class: "dot", r: 7 }, g);
    const [dx, dy, anchor] = label[k];
    svg("text", { x: dx, y: dy, "text-anchor": anchor }, g).textContent = n.name;
    g.addEventListener("click", () => { if (k !== from.value) { to.value = k; run(); } });
    marks[k] = g;
  }
  // Scale bar, five kilometres.
  const five = (5 / 110.9) * unit;
  svg("path", { class: "axis", fill: "none", d: `M${670 - five} 672v8h${five}v-8` }, map);
  svg("text", { class: "tick", x: 670 - five / 2, y: 702, "text-anchor": "middle" }, map).textContent = "5 km";
  svg("path", { class: "axis", fill: "none", d: "M40 76V40m-5 9 5-9 5 9" }, map);
  svg("text", { class: "tick", x: 40, y: 96, "text-anchor": "middle" }, map).textContent = "N";

  const from = $("#from"), to = $("#to");
  const places = ids.filter((k) => nodes[k].name);
  for (const select of [from, to]) for (const k of places) select.add(new Option(nodes[k].name, k));
  from.value = "BeitHanoun";
  to.value = "Rafah";

  let timer = 0;
  function run(animate = true) {
    clearInterval(timer);
    const { path, settled, distance } = Models.dijkstra(nodes, edges, from.value, to.value);
    const inPath = new Set(path);
    const legs = new Set(path.slice(1).map((k, i) => [path[i], k].sort().join()));
    for (const k of ids) marks[k].classList.remove("on", "settled", "end");
    roads.forEach((r) => r.classList.remove("on"));
    const finish = () => {
      settled.forEach((k) => marks[k].classList.add("settled"));
      inPath.forEach((k) => marks[k].classList.add("on"));
      for (const k of [from.value, to.value]) marks[k].classList.add("end");
      roads.forEach((r, i) => r.classList.toggle("on", legs.has([...edges[i]].sort().join())));
    };
    $("#km").textContent = `${distance.toFixed(1)} km`;
    $("#settled").textContent = `${settled.length} of ${ids.length} nodes settled before the search stopped`;
    const stops = path.filter((k) => nodes[k].name).map((k) => nodes[k].name);
    $("#path").textContent = stops.length > 1 ? `Route: ${stops.join(", ")}.` : "Choose two different places.";
    if (!animate || calm.matches) return finish();
    // Show nodes in the order the algorithm settles them, then the path.
    let i = 0;
    timer = setInterval(() => {
      if (i < settled.length) marks[settled[i++]].classList.add("settled");
      else { clearInterval(timer); finish(); }
    }, 28);
  }
  from.addEventListener("change", () => run());
  to.addEventListener("change", () => run());
  run(false);
})();
