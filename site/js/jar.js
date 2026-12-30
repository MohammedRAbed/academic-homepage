/* Draws the jar of Fig. 1 as a solid in WebGL. Each chosen camera is a lamp: the shader asks, for every
   pixel, the question Models.visibility asks for every sample point, and lights the clay accordingly. */
function JarView(canvas, cams) {
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  const DISTANCE = 5.5; // from the eye to the middle of the jar

  const VERTEX = `
    attribute vec3 aPosition, aNormal;
    uniform mat3 uBasis, uTurn;
    uniform vec3 uOrigin;
    uniform vec2 uScale;
    varying vec3 vPosition, vNormal;
    void main() {
      vPosition = uBasis * aPosition + uOrigin;
      vNormal = uBasis * aNormal;
      vec3 v = uTurn * vPosition;
      gl_Position = vec4(v.xy * uScale, 3.0 - v.z * 1.8333, ${DISTANCE.toFixed(1)} - v.z);
    }`;

  const FRAGMENT = `
    precision highp float;
    uniform vec4 uLamps[${cams.length}]; // position, and how far each lamp is switched on
    uniform vec3 uEye, uKey, uColour;
    uniform int uPart; // 0 outer wall and handles, 1 inside, 2 plain colour, 3 camera body
    varying vec3 vPosition, vNormal;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }

    void main() {
      if (uPart == 2) { gl_FragColor = vec4(uColour, 1.0); return; }
      vec3 n = normalize(vNormal);
      vec3 toEye = normalize(uEye - vPosition);
      if (uPart == 3) {
        gl_FragColor = vec4(uColour + 0.22 * max(dot(n, uKey), 0.0), 1.0);
        return;
      }
      vec3 dark = vec3(0.045, 0.065, 0.14);
      if (uPart == 1) {
        float deep = smoothstep(1.0, 0.6, vPosition.y);
        gl_FragColor = vec4(mix(vec3(0.16, 0.12, 0.14), dark * 0.6, deep), 1.0);
        return;
      }

      // How many chosen cameras see this spot, on the true surface.
      float seen = 0.0, glow = 0.0;
      for (int i = 0; i < ${cams.length}; i++) {
        float on = uLamps[i].w;
        if (on > 0.0) {
          float facing = dot(n, normalize(uLamps[i].xyz - vPosition));
          seen += on * smoothstep(${(Models.LIMIT - 0.012).toFixed(4)}, ${(Models.LIMIT + 0.012).toFixed(4)}, facing);
          glow += on * max(facing, 0.0);
        }
      }
      float lit = 0.38 * min(seen, 1.0) + 0.62 * clamp(seen - 1.0, 0.0, 1.0);

      // Potter's rings and grain, for looks only: they never change what counts as seen.
      float around = atan(vPosition.z, vPosition.x);
      float ring = sin(vPosition.y * 95.0 + 0.7 * sin(around * 2.0)) * smoothstep(0.93, 0.8, vPosition.y);
      vec3 m = normalize(n + vec3(0.0, 0.055 * ring, 0.0));
      float grain = noise(vec2(around * 26.0, vPosition.y * 60.0)) * 0.6 + noise(vec2(around * 7.0, vPosition.y * 11.0)) * 0.4;

      float key = max(dot(m, uKey), 0.0);
      float rim = pow(1.0 - max(dot(n, toEye), 0.0), 3.0);
      float shine = pow(max(dot(m, normalize(uKey + toEye)), 0.0), 22.0);
      vec3 clay = mix(vec3(0.80, 0.37, 0.20), vec3(0.93, 0.55, 0.34), grain);
      vec3 on = clay * (0.42 + 0.72 * key + 0.05 * min(glow, 4.0)) + vec3(1.0, 0.86, 0.66) * 0.16 * shine;
      vec3 off = dark * (0.75 + 0.9 * key + 0.25 * grain) + vec3(0.20, 0.25, 0.42) * rim * 0.55;
      gl_FragColor = vec4(mix(off, on, lit), 1.0);
    }`;

  /* ---------- Shapes: flat lists of x, y, z, nx, ny, nz, three corners to a triangle ---------- */

  // A grid of points (u, v) -> [position, normal], cut into triangles.
  function sheet(rows, columns, at) {
    const grid = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) grid.push(at(i / rows, j / columns).flat());
    const out = [];
    for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) {
      const a = i * (columns + 1) + j, b = a + columns + 1;
      out.push(...grid[a], ...grid[b], ...grid[a + 1], ...grid[a + 1], ...grid[b], ...grid[b + 1]);
    }
    return out;
  }
  const FULL = Math.PI * 2;
  const unit = (v) => { const d = Math.hypot(...v) || 1; return v.map((x) => x / d); };

  const LIP = 0.022; // half the thickness of the wall at the mouth
  const outside = [
    ...sheet(180, 128, (i, j) => {
      const y = -Math.cos(i * Math.PI), a = j * FULL; // rows gather at the base and the neck
      const { r, slope } = Models.wall(y);
      return [[r * Math.cos(a), y, r * Math.sin(a)], unit([Math.cos(a), -slope, Math.sin(a)])];
    }),
    ...sheet(12, 128, (i, j) => { // the rounded lip
      const t = i * Math.PI, a = j * FULL, r = Models.wall(1).r - LIP + LIP * Math.cos(t);
      return [[r * Math.cos(a), 1 + LIP * Math.sin(t), r * Math.sin(a)], [Math.cos(t) * Math.cos(a), Math.sin(t), Math.cos(t) * Math.sin(a)]];
    }),
  ];
  const { HANDLE } = Models;
  for (const side of [1, -1]) {
    outside.push(...sheet(48, 20, (i, j) => {
      const u = (2 * i - 1) * HANDLE.sweep, v = j * FULL, reach = HANDLE.ring + HANDLE.tube * Math.cos(v);
      return [
        [side * (HANDLE.x + reach * Math.cos(u)), HANDLE.y + reach * Math.sin(u), HANDLE.tube * Math.sin(v)],
        [side * Math.cos(v) * Math.cos(u), Math.cos(v) * Math.sin(u), Math.sin(v)],
      ];
    }));
  }
  const inside = sheet(60, 96, (i, j) => {
    const y = 1 - i * 1.99, a = j * FULL, r = Math.max(0, Models.wall(y).r - 2 * LIP);
    return [[r * Math.cos(a), y, r * Math.sin(a)], [-Math.cos(a), 0, -Math.sin(a)]];
  });

  // A camera of unit scale looking along +z: a box, a lens hood, and the lens.
  function box(w, h, d) {
    const out = [];
    const half = [w, h, d];
    for (const axis of [0, 1, 2]) {
      for (const s of [1, -1]) {
        const b = (axis + 1) % 3, c = (axis + 2) % 3;
        const corner = (p, q) => {
          const at = [0, 0, 0], n = [0, 0, 0];
          at[axis] = s * half[axis]; at[b] = p * half[b]; at[c] = q * half[c]; n[axis] = s;
          return [...at, ...n];
        };
        out.push(...corner(-1, -1), ...corner(1, -1), ...corner(1, 1), ...corner(-1, -1), ...corner(1, 1), ...corner(-1, 1));
      }
    }
    return out;
  }
  const body = [
    ...box(0.085, 0.058, 0.04),
    ...sheet(1, 28, (i, j) => {
      const a = j * FULL, r = 0.036 + 0.016 * i;
      return [[r * Math.cos(a), r * Math.sin(a), 0.04 + 0.055 * i], [Math.cos(a), Math.sin(a), 0]];
    }),
  ];
  const lens = sheet(1, 28, (i, j) => [[0.052 * i * Math.cos(j * FULL), 0.052 * i * Math.sin(j * FULL), 0.095], [0, 0, 1]]);

  // The two rings the cameras stand on, as thin tubes.
  const rings = [0, cams.length / 2].flatMap((k) => {
    const radius = Math.hypot(cams[k].x, cams[k].z);
    return sheet(160, 6, (i, j) => {
      const a = i * FULL, v = j * FULL, r = radius + 0.0035 * Math.cos(v);
      return [[r * Math.cos(a), cams[k].y + 0.0035 * Math.sin(v), r * Math.sin(a)], [0, 1, 0]];
    });
  });

  // Each camera's own axes, as the columns of a matrix, with +z towards the middle of the jar.
  const stands = cams.map((c) => {
    const f = unit([-c.x, -c.y, -c.z]);
    const r = unit([f[2], 0, -f[0]]);
    const u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
    return [...r, ...u, ...f];
  });

  /* ---------- Program and buffers, built again if the browser drops the context ---------- */

  const shapes = { outside, inside, body, lens, rings };
  let at, buffers;
  function build() {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    at = Object.fromEntries(["uBasis", "uTurn", "uOrigin", "uScale", "uLamps", "uEye", "uKey", "uColour", "uPart"]
      .map((name) => [name, gl.getUniformLocation(program, name)]));
    buffers = Object.fromEntries(Object.entries(shapes).map(([name, list]) => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW);
      return [name, buffer];
    }));
    at.position = gl.getAttribLocation(program, "aPosition");
    at.normal = gl.getAttribLocation(program, "aNormal");
    gl.enableVertexAttribArray(at.position);
    gl.enableVertexAttribArray(at.normal);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    return true;
  }
  if (!build()) return null;

  const PLAIN = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  function paint(name, part, colour = [0, 0, 0], basis = PLAIN, origin = [0, 0, 0]) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[name]);
    gl.vertexAttribPointer(at.position, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(at.normal, 3, gl.FLOAT, false, 24, 12);
    gl.uniform1i(at.uPart, part);
    gl.uniform3fv(at.uColour, colour);
    gl.uniformMatrix3fv(at.uBasis, false, basis);
    gl.uniform3fv(at.uOrigin, origin);
    gl.drawArrays(gl.TRIANGLES, 0, shapes[name].length / 6);
  }

  // yaw turns the jar, pitch tilts it (a quarter turn up looks into the mouth), lamps run from 0 to 1.
  function draw({ yaw, pitch, lamps }) {
    if (gl.isContextLost()) return;
    const width = canvas.width, height = canvas.height;
    const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    // Rows of the turn: right, up and towards the eye. WebGL wants them column by column.
    const right = [c, 0, -s], up = [-s * sp, cp, -c * sp], near = [s * cp, sp, c * cp];
    const mix = (a, b, d) => right.map((_, k) => a * right[k] + b * up[k] + d * near[k]);
    // The rings lie flat, so they need more height the further the jar is tilted.
    const tall = 2.3 * Math.abs(cp) + 3.45 * Math.abs(sp);
    const size = Math.min(width / 3.4, height / tall);

    gl.viewport(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix3fv(at.uTurn, false, [0, 1, 2].flatMap((k) => [right[k], up[k], near[k]]));
    gl.uniform2f(at.uScale, (2 * DISTANCE * size) / width, (2 * DISTANCE * size) / height);
    gl.uniform3fv(at.uEye, mix(0, 0, DISTANCE));
    gl.uniform3fv(at.uKey, unit(mix(-0.55, 0.6, 0.75)));
    gl.uniform4fv(at.uLamps, cams.flatMap((cam, i) => [cam.x, cam.y, cam.z, lamps[i]]));

    paint("outside", 0);
    paint("inside", 1);
    paint("rings", 2, [0.55, 0.45, 0.13]);
    cams.forEach((cam, i) => {
      if (lamps[i] <= 0.01) return;
      const basis = stands[i].map((v) => v * lamps[i]);
      paint("body", 3, [0.067, 0.106, 0.22], basis, [cam.x, cam.y, cam.z]);
      paint("lens", 2, [1, 0.97, 0.86], basis, [cam.x, cam.y, cam.z]);
    });
  }

  return { draw, rebuild: build };
}
