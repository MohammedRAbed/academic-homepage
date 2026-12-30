/* The mathematics behind the three figures. No DOM in this file. */
const Models = (() => {
  /* ---------- Fig. 1: a jar, a set of cameras, and what they can see ---------- */

  // Radius of the jar at a given height, read from a hand-drawn profile.
  const PROFILE = [
    [1, 0.19], [0.93, 0.2], [0.9, 0.23], [0.83, 0.35], [0.73, 0.43], [0.5, 0.465],
    [0, 0.45], [-0.4, 0.4], [-0.7, 0.305], [-0.88, 0.19], [-0.97, 0.08], [-1, 0],
  ];

  function radiusAt(y) {
    for (let i = 1; i < PROFILE.length; i++) {
      const [y1, r1] = PROFILE[i];
      const [y0, r0] = PROFILE[i - 1];
      if (y >= y1) {
        const t = (y0 - y) / (y0 - y1);
        const eased = t * t * (3 - 2 * t) * 0.35 + t * 0.65;
        return r0 + (r1 - r0) * eased;
      }
    }
    return 0;
  }

  // Small seeded generator, so every visitor sees the same jar.
  function random(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function jar(bodyPoints = 5200) {
    const rand = random(2026);
    const points = [];
    while (points.length < bodyPoints) {
      const y = 1 - 2 * rand();
      const slope = (radiusAt(y - 0.01) - radiusAt(y + 0.01)) / -0.02;
      const r = radiusAt(y);
      // Accept in proportion to surface area, so the cloud has an even density.
      if (rand() > (r * Math.hypot(1, slope)) / 1.1) continue;
      const a = rand() * Math.PI * 2;
      const len = Math.hypot(1, slope);
      points.push({
        x: r * Math.cos(a), y, z: r * Math.sin(a),
        nx: Math.cos(a) / len, ny: -slope / len, nz: Math.sin(a) / len,
      });
    }
    for (const side of [1, -1]) {
      for (let i = 0; i < 420; i++) {
        const u = -2.1 + rand() * 4.2;
        const v = rand() * Math.PI * 2;
        const R = 0.125, r = 0.036;
        const out = Math.cos(v) * Math.cos(u), up = Math.cos(v) * Math.sin(u);
        points.push({
          x: side * (0.455 + (R + r * Math.cos(v)) * Math.cos(u)),
          y: 0.64 + (R + r * Math.cos(v)) * Math.sin(u),
          z: r * Math.sin(v),
          nx: side * out, ny: up, nz: Math.sin(v),
        });
      }
    }
    return points;
  }

  const PER_RING = 16;

  function cameras() {
    const list = [];
    for (const elevation of [8, 44]) {
      for (let i = 0; i < PER_RING; i++) {
        const a = (i / PER_RING) * Math.PI * 2 + Math.PI / 2;
        const e = (elevation * Math.PI) / 180;
        const d = 1.5;
        list.push({ x: d * Math.cos(e) * Math.cos(a), y: d * Math.sin(e), z: d * Math.cos(e) * Math.sin(a), azimuth: i });
      }
    }
    return list;
  }

  // sees[c] lists the points that camera c looks at within 65 degrees of head-on.
  function visibility(points, cams, limit = Math.cos((65 * Math.PI) / 180)) {
    return cams.map((c) => {
      const seen = [];
      points.forEach((p, i) => {
        const dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z;
        const facing = (dx * p.nx + dy * p.ny + dz * p.nz) / Math.hypot(dx, dy, dz);
        if (facing >= limit) seen.push(i);
      });
      return seen;
    });
  }

  function counts(chosen, sees, total) {
    const c = new Uint8Array(total);
    for (const cam of chosen) for (const i of sees[cam]) c[i]++;
    return c;
  }

  function choose(strategy, n, sees, total) {
    if (strategy === "even") {
      return Array.from({ length: n }, (_, i) => Math.round((i * PER_RING) / n) % PER_RING);
    }
    if (strategy === "side") {
      const order = [0, 16, 1, 15, 17, 31, 2, 14, 18, 30];
      return order.slice(0, n);
    }
    // Greedy: add the camera that raises the sum of min(c_p, 2) the most.
    const chosen = [];
    const c = new Uint8Array(total);
    while (chosen.length < n) {
      let best = -1, bestGain = -1;
      sees.forEach((seen, cam) => {
        if (chosen.includes(cam)) return;
        let gain = 0;
        for (const i of seen) if (c[i] < 2) gain++;
        if (gain > bestGain) { bestGain = gain; best = cam; }
      });
      chosen.push(best);
      for (const i of sees[best]) c[i]++;
    }
    return chosen;
  }

  function covered(c) {
    let n = 0;
    for (const v of c) if (v >= 2) n++;
    return n / c.length;
  }

  /* ---------- Fig. 2: Lagrange interpolation ---------- */

  function lagrange(points, x) {
    let sum = 0;
    for (const [xi, yi] of points) {
      let term = yi;
      for (const [xj] of points) {
        if (xj !== xi) term *= (x - xj) / (xi - xj);
      }
      sum += term;
    }
    return sum;
  }

  /* ---------- Fig. 3: Dijkstra on the Gaza road graph ---------- */

  // Straight-line distance in kilometres. The strip is small enough to treat as flat.
  function kilometres(a, b) {
    const north = (a.lat - b.lat) * 110.9;
    const east = (a.lon - b.lon) * 111.32 * Math.cos((31.4 * Math.PI) / 180);
    return Math.hypot(north, east);
  }

  function dijkstra(nodes, edges, from, to) {
    const near = Object.fromEntries(Object.keys(nodes).map((k) => [k, []]));
    for (const [a, b] of edges) {
      const w = kilometres(nodes[a], nodes[b]);
      near[a].push([b, w]);
      near[b].push([a, w]);
    }
    const distance = Object.fromEntries(Object.keys(nodes).map((k) => [k, Infinity]));
    const previous = {};
    const open = new Set(Object.keys(nodes));
    const settled = [];
    distance[from] = 0;
    while (open.size) {
      let here = null;
      for (const k of open) if (here === null || distance[k] < distance[here]) here = k;
      if (distance[here] === Infinity) break;
      open.delete(here);
      settled.push(here);
      if (here === to) break;
      for (const [next, w] of near[here]) {
        if (distance[here] + w < distance[next]) {
          distance[next] = distance[here] + w;
          previous[next] = here;
        }
      }
    }
    const path = [];
    for (let k = to; k; k = previous[k]) path.unshift(k);
    return { path, settled, distance: distance[to] };
  }

  return { jar, cameras, visibility, counts, choose, covered, lagrange, kilometres, dijkstra };
})();
