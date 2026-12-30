const $ = (selector) => document.querySelector(selector);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const INK = "17, 27, 56";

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
  const under = { ginza: "research", referees: "experience", about: null, index: null };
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
  const ctx = canvas.getContext("2d");
  const points = Models.jar();
  const cams = Models.cameras();
  const sees = Models.visibility(points, cams);
  const slider = $("#views");
  const share = (strategy, n) =>
    Models.covered(Models.counts(Models.choose(strategy, n, sees, points.length), sees, points.length));
  const percent = (v) => `${Math.round(v * 100)}%`;
  for (const n of [4, 10]) {
    $(`#g${n}`).textContent = percent(share("greedy", n));
    $(`#e${n}`).textContent = percent(share("even", n));
  }

  let chosen = [];
  let count = new Uint8Array(points.length);
  const shade = new Float32Array(points.length); // 0 unseen, 1 seen twice; eases towards count
  let yaw = 0.5;
  const pitch = 0.3;
  let width = 0, height = 0, frame = 0, opening = 0, hover = -1;

  function set(next) {
    chosen = next;
    count = Models.counts(chosen, sees, points.length);
    $("#views-n").textContent = chosen.length;
    $("#covered").textContent = percent(Models.covered(count));
    draw();
  }

  function project(p) {
    const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x = p.x * c - p.z * s;
    const z = p.x * s + p.z * c;
    const y = p.y * cp - z * sp;
    const depth = p.y * sp + z * cp;
    const scale = (Math.min(width / 3.25, height / 2.6) * 5.5) / (5.5 - depth);
    return { x: width / 2 + x * scale, y: height * 0.53 - y * scale, depth, scale };
  }

  function facing(p) {
    const z = p.nx * Math.sin(yaw) + p.nz * Math.cos(yaw);
    return p.ny * Math.sin(pitch) + z * Math.cos(pitch);
  }

  function drawCamera(i) {
    const cam = cams[i];
    const on = chosen.includes(i);
    const at = project(cam);
    const alpha = at.depth < 0 ? 0.55 : 1;
    if (!on && hover !== i) {
      ctx.fillStyle = `rgba(${INK}, ${alpha * 0.55})`;
      ctx.beginPath(); ctx.arc(at.x, at.y, 2.2, 0, 7); ctx.fill();
      return;
    }
    // A small pyramid whose open end points at the jar.
    const d = Math.hypot(cam.x, cam.y, cam.z);
    const f = [-cam.x / d, -cam.y / d, -cam.z / d];
    const flat = Math.hypot(f[0], f[2]);
    const right = [-f[2] / flat, 0, f[0] / flat];
    const up = [right[1] * f[2] - right[2] * f[1], right[2] * f[0] - right[0] * f[2], right[0] * f[1] - right[1] * f[0]];
    const corner = (a, b) => project({
      x: cam.x + f[0] * 0.2 + right[0] * a + up[0] * b,
      y: cam.y + f[1] * 0.2 + right[1] * a + up[1] * b,
      z: cam.z + f[2] * 0.2 + right[2] * a + up[2] * b,
    });
    const quad = [corner(-0.12, 0.085), corner(0.12, 0.085), corner(0.12, -0.085), corner(-0.12, -0.085)];
    ctx.lineWidth = on ? 2 : 1.2;
    ctx.lineJoin = "round";
    ctx.strokeStyle = `rgba(${INK}, ${alpha})`;
    ctx.beginPath();
    for (const q of quad) { ctx.moveTo(at.x, at.y); ctx.lineTo(q.x, q.y); }
    ctx.stroke();
    ctx.beginPath();
    quad.forEach((q, k) => (k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    ctx.closePath();
    ctx.fillStyle = on ? "rgba(255, 199, 31, 0.92)" : "rgba(255, 255, 255, 0.85)";
    ctx.fill();
    ctx.stroke();
  }

  function render() {
    frame = 0;
    let moving = false;
    ctx.clearRect(0, 0, width, height);
    const cameraDepth = cams.map((c, i) => [i, project(c).depth]);
    cameraDepth.filter(([, d]) => d < 0).forEach(([i]) => drawCamera(i));

    const size = Math.max(1.5, Math.min(width, height) / 225);
    points.forEach((p, i) => {
      const goal = Math.min(count[i], 2) / 2;
      const gap = goal - shade[i];
      if (Math.abs(gap) > 0.01 && !calm.matches) { shade[i] += gap * 0.16; moving = true; } else shade[i] = goal;
      if (facing(p) < 0.02) return; // on the far side of the jar
      const at = project(p);
      const s = shade[i];
      if (s < 0.75) {
        ctx.fillStyle = s < 0.25 ? "rgba(255, 255, 255, 0.95)" : "rgba(255, 246, 214, 0.95)";
        ctx.fillRect(at.x - size / 2, at.y - size / 2, size, size);
        if (s > 0.25) { ctx.fillStyle = `rgba(${INK}, 0.28)`; ctx.fillRect(at.x - size / 2, at.y - size / 2, size, size); }
      } else {
        ctx.fillStyle = `rgba(${INK}, ${0.35 + s * 0.65})`;
        ctx.fillRect(at.x - size / 2, at.y - size / 2, size, size);
      }
    });

    cameraDepth.filter(([, d]) => d >= 0).forEach(([i]) => drawCamera(i));
    if (moving) draw();
  }

  function draw() { if (!frame) frame = requestAnimationFrame(render); }

  function fit() {
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = box.width; height = box.height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  }
  new ResizeObserver(fit).observe(canvas);

  const strategy = () => $("input[name=strategy]:checked")?.value ?? "greedy";
  const stop = () => { cancelAnimationFrame(opening); opening = 0; };
  const apply = () => { stop(); set(Models.choose(strategy(), +slider.value, sees, points.length)); };
  slider.addEventListener("input", apply);
  document.querySelectorAll("input[name=strategy]").forEach((i) => i.addEventListener("change", apply));

  /* Drag to turn, click a camera to toggle it. */
  const nearest = (e) => {
    const box = canvas.getBoundingClientRect();
    const x = e.clientX - box.left, y = e.clientY - box.top;
    let best = -1, reach = e.pointerType === "touch" ? 24 : 16;
    cams.forEach((c, i) => {
      const at = project(c);
      const d = Math.hypot(at.x - x, at.y - y);
      if (d < reach) { reach = d; best = i; }
    });
    return best;
  };
  let start = null;
  canvas.addEventListener("pointerdown", (e) => {
    start = { x: e.clientX, yaw, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (start) {
      const dx = e.clientX - start.x;
      if (Math.abs(dx) > 4) { start.moved = true; stopOpeningAt(); canvas.classList.add("turning"); }
      if (start.moved) { yaw = start.yaw + dx * 0.009; draw(); }
      return;
    }
    const now = nearest(e);
    if (now !== hover) { hover = now; canvas.classList.toggle("on-camera", now >= 0); draw(); }
  });
  const end = (e) => {
    if (start && !start.moved && e.type === "pointerup") {
      const cam = nearest(e);
      if (cam >= 0) {
        stopOpeningAt();
        const next = chosen.includes(cam) ? chosen.filter((c) => c !== cam) : [...chosen, cam];
        document.querySelectorAll("input[name=strategy]").forEach((i) => (i.checked = false));
        slider.value = next.length;
        set(next);
      }
    }
    start = null;
    canvas.classList.remove("turning");
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  canvas.addEventListener("pointerleave", () => { if (hover >= 0) { hover = -1; draw(); } });

  // Finish the opening sequence at once if the reader takes over.
  const all = Models.choose("greedy", 10, sees, points.length);
  function stopOpeningAt() { if (opening) { stop(); set(all); } }

  /* On arrival the ten views are taken one at a time while the jar makes part of a turn. */
  if (calm.matches) { yaw = 0.35; set(all); return; }
  const began = performance.now();
  const turn = 3600;
  let shown = -1;
  const step = (now) => {
    const t = Math.min(1, (now - began) / turn);
    yaw = 0.35 - 1.5 * Math.pow(1 - t, 3);
    const n = Math.min(10, Math.floor(t * 12));
    if (n !== shown) { shown = n; set(all.slice(0, n)); } else draw();
    if (t < 1) opening = requestAnimationFrame(step);
    else { opening = 0; set(all); }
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
