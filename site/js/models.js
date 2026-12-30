/* The mathematics behind the three figures. No DOM in this file. */
const Models = (() => {
  /* ---------- Fig. 1: a jar, a set of cameras, and what they can see ---------- */

  // Radius of the jar at a given height, read from a hand-drawn profile (bottom to top).
  const PROFILE = [
    [-1, 0], [-0.985, 0.06], [-0.95, 0.115], [-0.88, 0.185], [-0.7, 0.3], [-0.4, 0.4], [0, 0.45],
    [0.5, 0.465], [0.73, 0.425], [0.83, 0.345], [0.9, 0.235], [0.93, 0.2], [0.96, 0.192], [1, 0.2],
  ];

  // Tangents for a smooth curve through the profile that never overshoots it (Fritsch and Butland).
  const TANGENT = (() => {
    const step = PROFILE.slice(1).map(([y, r], i) => [y - PROFILE[i][0], (r - PROFILE[i][1]) / (y - PROFILE[i][0])]);
    return PROFILE.map((_, i) => {
      if (i === 0) return step[0][1];
      if (i === PROFILE.length - 1) return step[i - 1][1];
      const [h0, d0] = step[i - 1], [h1, d1] = step[i];
      if (d0 * d1 <= 0) return 0;
      return (3 * (h0 + h1)) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
    });
  })();

  // Radius and slope (change of radius with height) of the jar's outer wall.
  function wall(height) {
    const y = Math.min(1, Math.max(-1, height));
    let i = 0;
    while (i < PROFILE.length - 2 && y > PROFILE[i + 1][0]) i++;
    const [y0, r0] = PROFILE[i], [y1, r1] = PROFILE[i + 1];
    const h = y1 - y0, t = (y - y0) / h, m0 = TANGENT[i] * h, m1 = TANGENT[i + 1] * h;
    const r = r0 * (1 + 2 * t) * (1 - t) ** 2 + m0 * t * (1 - t) ** 2 + r1 * t * t * (3 - 2 * t) + m1 * t * t * (t - 1);
    const slope = (6 * t * (t - 1) * (r0 - r1) + m0 * (1 - t) * (1 - 3 * t) + m1 * t * (3 * t - 2)) / h;
    return { r: Math.max(0, r), slope };
  }

  // Two loops of clay at the shoulder: centre, loop and tube radius, and how far the loop runs.
  const HANDLE = { x: 0.455, y: 0.64, ring: 0.125, tube: 0.036, sweep: 2.1 };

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
      const { r, slope } = wall(y);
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
        const u = (2 * rand() - 1) * HANDLE.sweep;
        const v = rand() * Math.PI * 2;
        const { ring: R, tube: r } = HANDLE;
        const out = Math.cos(v) * Math.cos(u), up = Math.cos(v) * Math.sin(u);
        points.push({
          x: side * (HANDLE.x + (R + r * Math.cos(v)) * Math.cos(u)),
          y: HANDLE.y + (R + r * Math.cos(v)) * Math.sin(u),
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
  const LIMIT = Math.cos((65 * Math.PI) / 180);
  function visibility(points, cams, limit = LIMIT) {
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

  return { wall, HANDLE, LIMIT, jar, cameras, visibility, counts, choose, covered, lagrange, kilometres, dijkstra };
})();
