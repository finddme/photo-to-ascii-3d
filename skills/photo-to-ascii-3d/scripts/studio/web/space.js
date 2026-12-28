"use strict";
/* The scene as solid shapes, drawn by the browser: a small WebGL2 renderer without any library.
   Objects that share a mesh are drawn in one call, so thousands of them stay light.
   World axes are Blender's: X right, Y away, Z up. */

const V = {
  add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(...a), cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit: a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); },
  turn: ([w, x, y, z], v) => { const q = [x, y, z], t = V.cross(q, v).map(n => n * 2); return V.add(V.add(v, t, w), V.cross(q, t)); },
};

const SOLID_V = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 uv;
layout(location=3) in vec4 r0; layout(location=4) in vec4 r1; layout(location=5) in vec4 r2; layout(location=6) in vec4 tag;
uniform mat4 view; uniform highp int mode;
out vec3 at; out vec3 nor; out vec2 tex; flat out vec4 mark;
void main() {
  vec4 q = vec4(p, 1.0); at = vec3(dot(r0, q), dot(r1, q), dot(r2, q));
  mat3 m = mat3(r0.xyz, r1.xyz, r2.xyz);                  // rows; the cofactors turn normals right under uneven scale
  nor = vec3(dot(cross(m[1], m[2]), n), dot(cross(m[2], m[0]), n), dot(cross(m[0], m[1]), n));
  tex = uv; mark = tag;
  bool away = tag.x > 0.75 || mode == 2 && tag.x < 0.25;   // 1 hidden, 0.5 selected
  gl_Position = away ? vec4(2.0, 2.0, 2.0, 1.0) : view * vec4(at, 1.0);
}`;
const SOLID_F = `#version 300 es
precision highp float;
in vec3 at; in vec3 nor; in vec2 tex; flat in vec4 mark;
uniform vec3 eye, colour; uniform float glow; uniform int photo; uniform sampler2D picture; uniform vec4 proj; uniform float projEye; uniform highp int mode;
out vec4 o;
void main() {
  if (mode == 1) { o = vec4(mark.yzw, 1.0); return; }    // which object is here
  vec3 to = normalize(eye - at), n = normalize(nor); if (dot(n, to) < 0.0) n = -n;
  vec3 c = colour;
  if (photo > 0) {
    vec2 u = photo == 1 ? vec2(proj.x * at.x / at.y + proj.y, proj.z * (at.z - projEye) / at.y + proj.w) : tex;
    if (all(greaterThan(u, vec2(0.0))) && all(lessThan(u, vec2(1.0))) && (photo == 2 || at.y > 0.0)) c = texture(picture, u).rgb;
  }
  float sky = 0.5 + 0.5 * n.z, key = max(dot(n, normalize(vec3(-0.45, -0.6, 0.75))), 0.0), head = dot(n, to);
  float light = 0.34 + 0.22 * sky + 0.30 * key + 0.26 * head;
  o = vec4(c * mix(light, 1.0, glow), 1.0);
  if (mode == 2) o = vec4(1.0);
}`;
const LINE_V = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec4 c; uniform mat4 view; out vec4 k; out vec3 at;
void main() { k = c; at = p; gl_Position = view * vec4(p, 1.0); }`;
const LINE_F = `#version 300 es
precision highp float; in vec4 k; in vec3 at; uniform vec3 eye; uniform float reach, alpha; out vec4 o;
void main() { float d = length(at.xy - eye.xy) / reach; float a = k.a * alpha * (reach > 0.0 ? 1.0 - smoothstep(0.35, 1.0, d) : 1.0); o = vec4(k.rgb * a, a); }`;
const EDGE_V = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const EDGE_F = `#version 300 es
precision highp float; uniform sampler2D mask; uniform vec3 colour; out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), s = textureSize(mask, 0); float in0 = texelFetch(mask, p, 0).r, near = 0.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) near = max(near, texelFetch(mask, clamp(p + ivec2(x, y), ivec2(0), s - 1), 0).r);
  float a = in0 > 0.5 ? 0.13 : near; o = vec4(colour * a, a);
}`;

class Space {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext("webgl2", { antialias: true, alpha: false, preserveDrawingBuffer: false });
    this.ready = !!gl;
    this.head = null; this.hidden = new Set(); this.selected = null; this.chosen = null;      // a part, or a set of single objects
    this.through = true;
    this.eye = [0, -5, 2]; this.yaw = 0; this.pitch = 0; this.dist = 5; this.tan = .5; this.wide = 1;
    if (gl) this.setup();
  }

  setup() {
    const gl = this.gl, build = (v, f) => {
      const p = gl.createProgram();
      for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "shader");
      const u = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
      return { p, u };
    };
    this.solid = build(SOLID_V, SOLID_F); this.line = build(LINE_V, LINE_F); this.edge = build(EDGE_V, EDGE_F);
    this.shapes = gl.createBuffer(); this.places = gl.createBuffer(); this.tags = gl.createBuffer(); this.lines = gl.createBuffer();
    this.empty = gl.createVertexArray(); this.lineArray = gl.createVertexArray(); this.arrays = []; this.photos = [];
    gl.bindVertexArray(this.lineArray); gl.bindBuffer(gl.ARRAY_BUFFER, this.lines);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
    this.blank = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4).fill(255));
    this.side = {};                                             // off-screen pictures: which object is where, and the selection
    for (const n of ["pick", "mask"]) this.side[n] = { fb: gl.createFramebuffer(), tex: gl.createTexture(), depth: gl.createRenderbuffer(), w: 0, h: 0 };
  }

  /* ---- what the server sent: u32 length, JSON, then the parts it lists ---- */

  async load(buffer) {
    const n = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n)));
    let at = 4 + n; const part = {};
    for (const [name, size] of head.bytes) { part[name] = new Uint8Array(buffer, at, size); at += size + (4 - size % 4) % 4; }
    const gl = this.gl;
    if (head.full) {
      const pics = await Promise.all(head.pictures.map((_, i) => createImageBitmap(new Blob([part["picture" + i]], { type: "image/jpeg" }))));
      this.head = head;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.shapes); gl.bufferData(gl.ARRAY_BUFFER, part.vertices, gl.STATIC_DRAW);
      for (const t of this.photos) gl.deleteTexture(t);
      this.photos = pics.map(p => {
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p);
        gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
      });
      this.tag = new Uint8Array(head.members.length * 4);
    } else Object.assign(this.head, { camera: head.camera, looks: head.looks, edit: head.edit });
    this.wide = this.head.camera.wide || 1;
    const count = this.head.members.length;
    this.place = new Float32Array(part.pose.slice(0, count * 48).buffer);
    this.off = part.pose.slice(count * 48, count * 49);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.places); gl.bufferData(gl.ARRAY_BUFFER, this.place, gl.DYNAMIC_DRAW);
    if (head.full) this.wire();
    this.measure();
  }

  wire() {
    const gl = this.gl;
    for (const a of this.arrays) gl.deleteVertexArray(a);
    this.arrays = this.head.draws.map(([, , , first]) => {
      const a = gl.createVertexArray(); gl.bindVertexArray(a);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.shapes);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 24, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 24, 16);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.places);
      for (let r = 0; r < 3; r++) { gl.enableVertexAttribArray(3 + r); gl.vertexAttribPointer(3 + r, 4, gl.FLOAT, false, 48, first * 48 + r * 16); gl.vertexAttribDivisor(3 + r, 1); }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.tags);
      gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.UNSIGNED_BYTE, true, 4, first * 4); gl.vertexAttribDivisor(6, 1);
      return a;
    });
    gl.bindVertexArray(null);
  }

  /* world box of every object, of the whole scene, and the big flat ones (walls, ceilings) that can stand in the way */
  measure() {
    const n = this.head.members.length, b = this.box = new Float32Array(n * 6), all = this.all = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], sky = new Set(this.head.sky); this.deep = 0;      // the sky does not count: one would look at it from outside
    for (const [x0, y0, z0, x1, y1, z1, first, count] of this.head.boxes) for (let i = first; i < first + count; i++) for (let r = 0; r < 3; r++) {
      const m = i * 12 + r * 4, p = this.place, cx = p[m] * (x0 + x1) / 2 + p[m + 1] * (y0 + y1) / 2 + p[m + 2] * (z0 + z1) / 2 + p[m + 3];
      const h = (Math.abs(p[m]) * (x1 - x0) + Math.abs(p[m + 1]) * (y1 - y0) + Math.abs(p[m + 2]) * (z1 - z0)) / 2;
      b[i * 6 + r] = cx - h; b[i * 6 + 3 + r] = cx + h;
      if (sky.has(i)) this.deep = Math.max(this.deep, 2 * h); else if (!this.off[i]) { all[r] = Math.min(all[r], cx - h); all[r + 3] = Math.max(all[r + 3], cx + h); }
    }
    const size = [0, 1, 2].map(r => Math.max(1e-6, all[r + 3] - all[r])), wide = Math.max(...size);
    this.size = wide; this.walls = [];
    for (let i = 0; i < n; i++) {
      const s = [0, 1, 2].map(r => b[i * 6 + 3 + r] - b[i * 6 + r]);
      for (let r = 0; r < 3; r++) if (s[r] < .06 * wide && [0, 1, 2].every(q => q === r || s[q] > .3 * size[q]) && s.filter((x, q) => q !== r && x > .2 * wide).length) this.walls.push([i, r]);
    }
    this.old = ""; this.cut = new Set();
  }

  boxOf(group) {
    const o = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    const on = typeof group === "number" ? i => this.head.members[i] === group : i => group.has(i);
    this.head.members.forEach((g, i) => { if (on(i) && !this.off[i]) for (let r = 0; r < 3; r++) { o[r] = Math.min(o[r], this.box[i * 6 + r]); o[r + 3] = Math.max(o[r + 3], this.box[i * 6 + 3 + r]); } });
    return o[0] > o[3] ? null : o;
  }

  /* ---- camera: it looks at a point `dist` ahead ---- */

  axes() {
    if (this.fixed) return this.fixed;
    const c = Math.cos(this.pitch), ahead = [Math.sin(this.yaw) * c, Math.cos(this.yaw) * c, Math.sin(this.pitch)], right = [Math.cos(this.yaw), -Math.sin(this.yaw), 0];
    return { ahead, right, up: V.cross(right, ahead) };
  }
  get target() { return V.add(this.eye, this.axes().ahead, this.dist); }
  quat() {                                                       // the camera's turn as Blender wants it (w, x, y, z)
    const { ahead, right, up } = this.axes(), m = [[right[0], up[0], -ahead[0]], [right[1], up[1], -ahead[1]], [right[2], up[2], -ahead[2]]], t = m[0][0] + m[1][1] + m[2][2];
    let q;
    if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [s / 4, (m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s]; } else {
      const i = m[0][0] > m[1][1] ? (m[0][0] > m[2][2] ? 0 : 2) : m[1][1] > m[2][2] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = Math.sqrt(1 + m[i][i] - m[j][j] - m[k][k]) * 2;
      q = [(m[k][j] - m[j][k]) / s, 0, 0, 0]; q[1 + i] = s / 4; q[1 + j] = (m[j][i] + m[i][j]) / s; q[1 + k] = (m[k][i] + m[i][k]) / s;
    }
    return q;
  }
  aim(eye, ahead, dist) { this.fixed = null; const a = V.unit(ahead); this.eye = [...eye]; this.pitch = Math.asin(Math.max(-1, Math.min(1, a[2]))); if (Math.hypot(a[0], a[1]) > 1e-4) this.yaw = Math.atan2(a[0], a[1]); this.dist = dist; this.shift = [0, 0]; }
  orbit(dx, dy) { const t = this.target; this.yaw += dx; this.pitch = Math.max(-1.5533, Math.min(1.5533, this.pitch + dy)); this.eye = V.add(t, this.axes().ahead, -this.dist); }
  turn(dx, dy) { this.yaw += dx; this.pitch = Math.max(-1.5533, Math.min(1.5533, this.pitch + dy)); }
  pan(dx, dy) { const { right, up } = this.axes(), k = 2 * this.tan * this.dist; this.eye = V.add(V.add(this.eye, right, -dx * k * this.wide), up, dy * k); }
  zoom(k) { const t = this.target; this.dist = Math.max(.05, Math.min(this.size * 3, this.dist * k)); this.eye = V.add(t, this.axes().ahead, -this.dist); }
  walk(right, ahead, up) { const a = this.axes(); this.eye = V.add(V.add(V.add(this.eye, a.right, right), a.ahead, ahead), [0, 0, 1], up); }

  /* `frame` [x, y, w, h] in canvas pixels is where `tan` and `shift` apply; the rest of the canvas sees further out.
     `wide`: how much more is seen across than square pixels would show, as in the render (`camera` in live_hook.py) */
  matrix(w, h) {
    const { ahead, right, up } = this.axes(), e = this.eye, [fx, fy, fw, fh] = this.frame || [0, 0, w, h], [sx, sy] = this.shift || [0, 0];
    const near = Math.max(.01, Math.min(this.dist * .02, .2)), far = Math.max(this.size * 12, this.deep * 1.5, 50), k = 1 / this.tan * fh / h;
    const ox = (2 * (fx + fw / 2) / w - 1) - 2 * sx * fh / w / this.wide, oy = (1 - 2 * (fy + fh / 2) / h) - 2 * sy * fh / h;   // where the camera's middle lands
    const A = -(far + near) / (far - near), B = -2 * far * near / (far - near), kx = k * h / w / this.wide, d = v => -V.dot(v, e);
    const r0 = [...right, d(right)], r1 = [...up, d(up)], r2 = [...ahead, d(ahead)];           // r2 = depth ahead
    const rows = [r0.map((v, i) => v * kx + ox * r2[i]), r1.map((v, i) => v * k + oy * r2[i]), r2.map((v, i) => -A * v + (i === 3 ? B : 0)), r2];
    return new Float32Array([0, 1, 2, 3].flatMap(c => rows.map(r => r[c])));
  }
  project(p, w, h) { const m = this.matrix(w, h), c = [0, 1, 3].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]); return c[2] <= 0 ? null : [(c[0] / c[2] + 1) / 2 * w, (1 - c[1] / c[2]) / 2 * h]; }

  /* ---- drawing ---- */

  /* per object: hidden or selected, and its number + 1 for picking. A wall between the eye and the target is left out, unless the
     target is outside the scene: then one looks at the wall itself. */
  flags() {
    const t = this.target, cut = this.cut = new Set(), inside = t.every((v, r) => v >= this.all[r] && v <= this.all[r + 3]);
    if (this.through && inside) for (const [i, r] of this.walls) {
      const lo = this.box[i * 6 + r], hi = this.box[i * 6 + 3 + r], a = this.eye[r], b = t[r];
      if (a > hi && b < hi || a < lo && b > lo) cut.add(i);
    }
    const key = [...cut].join() + "|" + [...this.hidden].join() + "|" + this.off.reduce((a, b, i) => b ? (a * 31 + i) % 1e9 : a, 0);
    const picked = this.chosen || this.selected;
    if (key === this.old && picked === this.picked) return;
    this.old = key; this.picked = picked;
    const on = i => this.chosen ? this.chosen.has(i) : this.head.members[i] === this.selected;
    this.head.members.forEach((g, i) => { const n = i + 1; this.tag.set([this.off[i] || this.hidden.has(g) || cut.has(i) ? 255 : on(i) ? 128 : 0, n & 255, n >> 8 & 255, n >> 16 & 255], i * 4); });
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.tags); this.gl.bufferData(this.gl.ARRAY_BUFFER, this.tag, this.gl.DYNAMIC_DRAW);
  }

  draws(view, mode) {
    const gl = this.gl, { p, u } = this.solid, h = this.head, srgb = v => Math.pow(Math.min(1, Math.max(0, v)), 1 / 2.2);
    gl.useProgram(p); gl.uniformMatrix4fv(u.view, false, view); gl.uniform3fv(u.eye, this.eye); gl.uniform1i(u.mode, mode); gl.uniform1i(u.picture, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.blank);      // never the picture that is being drawn into
    h.draws.forEach(([first, count, m, , many], i) => {
      const [r, g, b, glow, pic] = h.looks[m], how = h.projection[m];
      gl.uniform3f(u.colour, srgb(r), srgb(g), srgb(b)); gl.uniform1f(u.glow, glow); gl.uniform1i(u.photo, pic < 0 ? 0 : how ? 1 : 2);
      if (pic >= 0) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.photos[pic]); if (how) { gl.uniform4fv(u.proj, how.slice(0, 4)); gl.uniform1f(u.projEye, how[4]); } }
      gl.bindVertexArray(this.arrays[i]);
      gl.drawArraysInstanced(gl.TRIANGLES, first, count, many);
    });
  }

  aside(name, w, h) {
    const gl = this.gl, s = this.side[name];
    if (s.w !== w || s.h !== h) {
      gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.bindRenderbuffer(gl.RENDERBUFFER, s.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.tex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, s.depth); Object.assign(s, { w, h });
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  size2() {
    const c = this.canvas, k = Math.min(devicePixelRatio || 1, 2), w = Math.max(2, Math.round(c.clientWidth * k)), h = Math.max(2, Math.round(c.clientHeight * k));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return [w, h, k];
  }

  render(extra) {
    if (!this.head) return;
    const gl = this.gl, [w, h, k] = this.size2(), frame = this.frame;
    if (frame) this.frame = frame.map(v => v * k);
    const view = this.matrix(w, h); this.frame = frame;
    this.flags();
    const on = this.chosen ? this.chosen.size > 0 : this.selected !== null;
    if (on) { this.aside("mask", w, h); this.draws(view, 2); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(.095, .09, .086, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.draws(view, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    this.guides(view, extra);
    if (on) {
      gl.disable(gl.DEPTH_TEST); gl.useProgram(this.edge.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.side.mask.tex);
      gl.uniform1i(this.edge.u.mask, 0); gl.uniform3f(this.edge.u.colour, 1, 1, 1); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindVertexArray(null); gl.depthMask(true);
  }

  /* a second, small picture from another camera, over a corner of this one: [x, y, w, h] in pixels of the page */
  peek(c, [x, y, w, h]) {
    const gl = this.gl, k = this.canvas.height / this.canvas.clientHeight, [X, Y, W, H] = [x * k, this.canvas.height - (y + h) * k, w * k, h * k].map(Math.round), mine = ["eye", "fixed", "tan", "shift", "frame", "hidden", "through", "cut"].map(n => [n, this[n]]);
    Object.assign(this, { eye: c.eye, tan: c.tan, shift: c.shift, frame: null, hidden: new Set(), through: false, fixed: { ahead: V.turn(c.quat, [0, 0, -1]), right: V.turn(c.quat, [1, 0, 0]), up: V.turn(c.quat, [0, 1, 0]) } });
    this.flags(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(X, Y, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(X, Y, W, H);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(.03, .03, .03, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.draws(this.matrix(W, H), 0); gl.disable(gl.SCISSOR_TEST); gl.bindVertexArray(null); Object.assign(this, Object.fromEntries(mine));
  }

  /* floor grid with the X and Y axes, and whatever lines the page adds (the original camera and its path) */
  guides(view, extra = []) {
    const gl = this.gl, { p, u } = this.line, high = Math.max(Math.abs(this.eye[2]), this.dist * .5, .3), step = 10 ** Math.floor(Math.log10(high * .8)), out = [];
    const cx = Math.round(this.eye[0] / step / 10) * 10, cy = Math.round(this.eye[1] / step / 10) * 10, n = 60, reach = n * step;
    for (let i = -n; i <= n; i++) for (const [c, swap] of [[cx, 0], [cy, 1]]) {
      const v = (c + i) * step, o = (swap ? cx : cy) * step, main = v === 0 ? (swap ? [.85, .27, .32, .95] : [.48, .72, .2, .95]) : (c + i) % 10 ? [1, 1, 1, .085] : [1, 1, 1, .2];
      for (const e of [-1, 0, 0, 1]) out.push(...(swap ? [o + e * reach, v, 0] : [v, o + e * reach, 0]), ...main);
    }
    const grid = out.length / 7;
    for (const [a, b, c] of extra) out.push(...a, ...c, ...b, ...c);
    gl.useProgram(p); gl.uniformMatrix4fv(u.view, false, view); gl.uniform3fv(u.eye, this.eye); gl.uniform1f(u.reach, reach);
    gl.bindVertexArray(this.lineArray); gl.bindBuffer(gl.ARRAY_BUFFER, this.lines); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.DYNAMIC_DRAW);
    for (const [test, alpha] of [[true, 1], [false, .3]]) {      // what a floor covers still shows faintly
      test ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST);
      gl.uniform1f(u.alpha, alpha); gl.uniform1f(u.reach, reach); gl.drawArrays(gl.LINES, 0, grid);
      if (extra.length) { gl.uniform1f(u.reach, 0); gl.drawArrays(gl.LINES, grid, out.length / 7 - grid); }
    }
  }

  /* the objects seen inside a box of the page -> Map number -> [pixels in the box, pixels in the whole view], the pixels of each
     part in the whole view, and the empty share */
  within(x0, y0, x1, y1) {
    const gl = this.gl, [w, h, k] = this.size2(), frame = this.frame, px = new Uint8Array(w * h * 4), found = new Map(), seen = new Map();
    if (frame) this.frame = frame.map(v => v * k);
    const view = this.matrix(w, h); this.frame = frame;
    this.flags(); this.aside("pick", w, h); this.draws(view, 1);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const a = Math.round(x0 * k), b = Math.round(x1 * k), c = h - Math.round(y1 * k), d = h - Math.round(y0 * k); let none = 0;
    for (let y = 0, at = 0; y < h; y++) for (let x = 0; x < w; x++, at += 4) {
      const n = px[at] + px[at + 1] * 256 + px[at + 2] * 65536 - 1, inside = x >= a && x < b && y >= c && y < d;
      if (n < 0) { none += inside; continue; }
      let e = found.get(n); if (!e) found.set(n, e = [0, 0]);
      e[0] += inside; e[1]++;
    }
    for (const [n, e] of found) { const g = this.head.members[n]; seen.set(g, (seen.get(g) || 0) + e[1]); if (e[0] < 3) found.delete(n); }
    const area = Math.max(1, (b - a) * (d - c));
    return { found, seen, area, empty: none / area };
  }

  /* the object under a point of the page (its number), or -1 */
  pick(x, y) {
    const gl = this.gl, [w, h, k] = this.size2(), frame = this.frame, px = new Uint8Array(4);
    if (frame) this.frame = frame.map(v => v * k);
    const view = this.matrix(w, h); this.frame = frame;
    this.flags(); this.aside("pick", w, h); this.draws(view, 1);
    gl.readPixels(Math.round(x * k), h - 1 - Math.round(y * k), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return px[0] + px[1] * 256 + px[2] * 65536 - 1;
  }
}
