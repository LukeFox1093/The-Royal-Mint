// ===== RMS Engine: compact WebGL renderer (bundled, offline) =====
'use strict';
const RMS = window.RMS = window.RMS || {};
(function () {
  // ---------- math ----------
  const m4 = {
    ident() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
    mul(o, a, b) {
      const r = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let rr = 0; rr < 4; rr++) {
        let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + rr] * b[c * 4 + k]; r[c * 4 + rr] = s;
      }
      o.set(r); return o;
    },
    persp(fovy, asp, n, f) {
      const t = 1 / Math.tan(fovy / 2), m = new Float32Array(16);
      m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m;
    },
    ortho(l, r, b, t, n, f) {
      const m = m4.ident();
      m[0] = 2 / (r - l); m[5] = 2 / (t - b); m[10] = -2 / (f - n);
      m[12] = -(r + l) / (r - l); m[13] = -(t + b) / (t - b); m[14] = -(f + n) / (f - n); return m;
    },
    lookAt(e, c, up) {
      let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2]; let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
      let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx; l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      const m = new Float32Array(16);
      m[0] = xx; m[4] = xy; m[8] = xz; m[1] = yx; m[5] = yy; m[9] = yz; m[2] = zx; m[6] = zy; m[10] = zz;
      m[12] = -(xx * e[0] + xy * e[1] + xz * e[2]); m[13] = -(yx * e[0] + yy * e[1] + yz * e[2]); m[14] = -(zx * e[0] + zy * e[1] + zz * e[2]); m[15] = 1;
      return m;
    },
    // T * Ry * Rx * Rz * S
    trs(p, r, s) {
      const cx = Math.cos(r[0]), sx = Math.sin(r[0]), cy = Math.cos(r[1]), sy = Math.sin(r[1]), cz = Math.cos(r[2]), sz = Math.sin(r[2]);
      // R = Ry*Rx*Rz
      const r00 = cy * cz + sy * sx * sz, r01 = -cy * sz + sy * sx * cz, r02 = sy * cx;
      const r10 = cx * sz, r11 = cx * cz, r12 = -sx;
      const r20 = -sy * cz + cy * sx * sz, r21 = sy * sz + cy * sx * cz, r22 = cy * cx;
      const m = new Float32Array(16);
      m[0] = r00 * s[0]; m[1] = r10 * s[0]; m[2] = r20 * s[0];
      m[4] = r01 * s[1]; m[5] = r11 * s[1]; m[6] = r21 * s[1];
      m[8] = r02 * s[2]; m[9] = r12 * s[2]; m[10] = r22 * s[2];
      m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; m[15] = 1; return m;
    },
    invert(m) {
      const a = m, o = new Float32Array(16);
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3], a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7], a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11], a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
      const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
      let d = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!d) return m4.ident(); d = 1 / d;
      o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * d; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * d; o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * d; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * d;
      o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * d; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * d; o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * d; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * d;
      o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * d; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * d; o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * d; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * d;
      o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * d; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * d; o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * d; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * d;
      return o;
    },
    normalMat(m) { // inverse-transpose 3x3
      const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
      const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
      let det = a * A + b * B + c * C; det = det ? 1 / det : 0;
      return new Float32Array([A * det, B * det, C * det, -(b * i - c * h) * det, (a * i - c * g) * det, -(a * h - b * g) * det, (b * f - c * e) * det, -(a * f - c * d) * det, (a * e - b * d) * det]);
    },
    tp(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; },
    td(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]]; },
  };
  RMS.m4 = m4;
  const v3 = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s], len: a => Math.hypot(a[0], a[1], a[2]),
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  };
  RMS.v3 = v3;

  // ---------- geometry ----------
  class Geo {
    constructor() { this.p = []; this.n = []; this.u = []; this.i = []; this.buf = null; }
    vert(p, n, u) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u[0], u[1]); return this.p.length / 3 - 1; }
    tri(a, b, c) { this.i.push(a, b, c); }
    bounds() {
      if (this._b) return this._b; const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (let k = 0; k < this.p.length; k += 3) for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], this.p[k + j]); mx[j] = Math.max(mx[j], this.p[k + j]); }
      return (this._b = { mn, mx });
    }
    // merge another geometry transformed by matrix
    merge(g, m) {
      const base = this.p.length / 3, nm = m ? m4.normalMat(m) : null;
      for (let k = 0; k < g.p.length; k += 3) {
        let p = [g.p[k], g.p[k + 1], g.p[k + 2]], n = [g.n[k], g.n[k + 1], g.n[k + 2]];
        if (m) { p = m4.tp(m, p); n = v3.norm([nm[0] * n[0] + nm[3] * n[1] + nm[6] * n[2], nm[1] * n[0] + nm[4] * n[1] + nm[7] * n[2], nm[2] * n[0] + nm[5] * n[1] + nm[8] * n[2]]); }
        this.p.push(...p); this.n.push(...n);
      }
      this.u.push(...g.u); for (const x of g.i) this.i.push(x + base);
      // flip winding if determinant negative
      if (m) { const det = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]); if (det < 0) { for (let k = this.i.length - g.i.length; k < this.i.length; k += 3) { const t = this.i[k]; this.i[k] = this.i[k + 1]; this.i[k + 1] = t; } } }
      this._b = null; return this;
    }
  }
  RMS.Geo = Geo;
  const G = RMS.geo = {};
  // box with world-scaled UVs
  G.box = (w, h, d, us = 1) => {
    const g = new Geo(), W = w / 2, H = h / 2, D = d / 2;
    const faces = [
      [[0, 0, 1], [1, 0, 0], [0, 1, 0], D, w, h], [[0, 0, -1], [-1, 0, 0], [0, 1, 0], D, w, h],
      [[1, 0, 0], [0, 0, -1], [0, 1, 0], W, d, h], [[-1, 0, 0], [0, 0, 1], [0, 1, 0], W, d, h],
      [[0, 1, 0], [1, 0, 0], [0, 0, -1], H, w, d], [[0, -1, 0], [1, 0, 0], [0, 0, 1], H, w, d]];
    for (const [n, uA, vA, off, sw, sh] of faces) {
      const b = g.p.length / 3;
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = [n[0] * off + uA[0] * su * sw / 2 + vA[0] * sv * sh / 2, n[1] * off + uA[1] * su * sw / 2 + vA[1] * sv * sh / 2, n[2] * off + uA[2] * su * sw / 2 + vA[2] * sv * sh / 2];
        g.vert(p, n, [(su + 1) / 2 * sw * us, (sv + 1) / 2 * sh * us]);
      }
      g.tri(b, b + 1, b + 2); g.tri(b, b + 2, b + 3);
    }
    return g;
  };
  // rounded box
  G.rbox = (w, h, d, r, seg = 3, us = 1) => {
    const g = new Geo(), H = [w / 2, h / 2, d / 2]; r = Math.min(r, H[0], H[1], H[2]) * 0.999;
    const coords = (half) => { const a = []; for (let i = 0; i <= seg; i++) a.push(-half + r * (1 - Math.cos(i / seg * Math.PI / 2))); for (let i = seg; i >= 0; i--) a.push(half - r * (1 - Math.cos(i / seg * Math.PI / 2))); return a.filter((v, i, arr) => i === 0 || Math.abs(v - arr[i - 1]) > 1e-6); };
    const faces = [[2, 0, 1, 1], [2, 0, 1, -1], [0, 2, 1, 1], [0, 2, 1, -1], [1, 0, 2, 1], [1, 0, 2, -1]];
    for (const [ax, ua, va, sgn] of faces) {
      const cu = coords(H[ua]), cv = coords(H[va]), b = g.p.length / 3;
      for (let j = 0; j < cv.length; j++) for (let i = 0; i < cu.length; i++) {
        const p = [0, 0, 0]; p[ax] = sgn * H[ax]; p[ua] = cu[i]; p[va] = cv[j];
        const inner = p.map((v, k) => Math.max(-H[k] + r, Math.min(H[k] - r, v)));
        let off = v3.sub(p, inner); let l = v3.len(off); let n;
        if (l < 1e-9) { n = [0, 0, 0]; n[ax] = sgn; } else n = v3.scale(off, 1 / l);
        const pp = l < 1e-9 ? p : v3.add(inner, v3.scale(n, r));
        g.vert(pp, n, [(cu[i] + H[ua]) * us, (cv[j] + H[va]) * us]);
      }
      const nu = cu.length;
      for (let j = 0; j < cv.length - 1; j++) for (let i = 0; i < nu - 1; i++) {
        const a = b + j * nu + i, bb = a + 1, c = a + nu + 1, dd = a + nu;
        // orientation: cross(ua,va) should equal sgn*ax
        const cr = (ua + 1) % 3 === va ? 1 : -1; // cross(e_ua,e_va)=+e_ax if cyclic
        if (cr * sgn > 0) { g.tri(a, bb, c); g.tri(a, c, dd); } else { g.tri(a, c, bb); g.tri(a, dd, c); }
      }
    }
    return g;
  };
  // lathe: profile [[r,y],...] bottom->top, revolve around Y
  G.lathe = (prof, seg = 16, opt = {}) => {
    const g = new Geo(), n = prof.length, a0 = opt.a0 || 0, arc = opt.arc || Math.PI * 2;
    // profile normals
    const pn = prof.map((p, i) => {
      const a = prof[Math.max(0, i - 1)], b = prof[Math.min(n - 1, i + 1)];
      let dr = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l];
    });
    let vlen = [0]; for (let i = 1; i < n; i++) vlen.push(vlen[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
    const sharp = opt.sharp || [];
    for (let s = 0; s <= seg; s++) {
      const t = a0 + arc * s / seg, c = Math.cos(t), si = Math.sin(t);
      for (let i = 0; i < n; i++) {
        const [r, y] = prof[i]; let [nr, ny] = pn[i];
        g.vert([r * c, y, r * si], v3.norm([nr * c, ny, nr * si]), [s / seg * (opt.us || 1), vlen[i] * (opt.vs || 1)]);
      }
    }
    for (let s = 0; s < seg; s++) for (let i = 0; i < n - 1; i++) {
      const a = s * n + i, b = (s + 1) * n + i;
      g.tri(a, a + 1, b + 1); g.tri(a, b + 1, b);
    }
    if (opt.flip) for (let k = 0; k < g.i.length; k += 3) { const t = g.i[k]; g.i[k] = g.i[k + 1]; g.i[k + 1] = t; }
    return g;
  };
  // lathe with crisp edges: duplicate points to split normals
  G.latheSharp = (prof, seg, opt) => {
    const g = new Geo();
    for (let i = 0; i < prof.length - 1; i++) g.merge(G.lathe([prof[i], prof[i + 1]], seg, opt));
    return g;
  };
  G.cyl = (rt, rb, h, seg = 16, caps = true) => {
    const p = caps ? [[0, -h / 2], [rb, -h / 2], [rb, -h / 2], [rt, h / 2], [rt, h / 2], [0, h / 2]] : [[rb, -h / 2], [rt, h / 2]];
    return caps ? G.latheSharp(p.filter((_, i) => i !== 2 && i !== 4), seg) : G.lathe(p, seg);
  };
  G.sphere = (r, seg = 16, rings = 10) => { const p = []; for (let i = 0; i <= rings; i++) { const a = -Math.PI / 2 + Math.PI * i / rings; p.push([Math.cos(a) * r, Math.sin(a) * r]); } p[0][0] = 0; p[rings][0] = 0; return G.lathe(p, seg); };
  G.capsule = (r1, r2, len, seg = 10) => { // along +Y from 0 to len
    const p = []; const k = 5;
    for (let i = 0; i <= k; i++) { const a = -Math.PI / 2 + Math.PI / 2 * i / k; p.push([Math.cos(a) * r1, Math.sin(a) * r1]); }
    for (let i = 0; i <= k; i++) { const a = Math.PI / 2 * i / k; p.push([Math.cos(a) * r2, len + Math.sin(a) * r2]); }
    p[0][0] = 0; p[p.length - 1][0] = 0; return G.lathe(p, seg);
  };
  G.torus = (R, r, seg = 24, ts = 8) => {
    const g = new Geo();
    for (let s = 0; s <= seg; s++) { const a = s / seg * Math.PI * 2; for (let t = 0; t <= ts; t++) { const b = t / ts * Math.PI * 2; const n = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]; g.vert([Math.cos(a) * (R + r * Math.cos(b)), r * Math.sin(b), Math.sin(a) * (R + r * Math.cos(b))], n, [s / seg * 4, t / ts]); } }
    for (let s = 0; s < seg; s++) for (let t = 0; t < ts; t++) { const a = s * (ts + 1) + t, b = a + ts + 1; g.tri(a, a + 1, b + 1); g.tri(a, b + 1, b); }
    return g;
  };
  // extrude convex-or-simple polygon (XY) along Z, with flat sides; caps triangulated by ear clipping
  G.extrude = (pts, depth, us = 1) => {
    const g = new Geo(), D = depth / 2, n = pts.length;
    let area = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    if (area < 0) pts = pts.slice().reverse();
    const tris = earcut(pts);
    for (const [z, nz] of [[D, 1], [-D, -1]]) {
      const b = g.p.length / 3; for (const p of pts) g.vert([p[0], p[1], z], [0, 0, nz], [p[0] * us, p[1] * us]);
      for (let k = 0; k < tris.length; k += 3) nz > 0 ? g.tri(b + tris[k], b + tris[k + 1], b + tris[k + 2]) : g.tri(b + tris[k], b + tris[k + 2], b + tris[k + 1]);
    }
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i], c = pts[(i + 1) % n], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, nn = [dy / l, -dx / l, 0], b = g.p.length / 3;
      g.vert([a[0], a[1], D], nn, [acc * us, depth * us]); g.vert([c[0], c[1], D], nn, [(acc + l) * us, depth * us]); g.vert([c[0], c[1], -D], nn, [(acc + l) * us, 0]); g.vert([a[0], a[1], -D], nn, [acc * us, 0]);
      g.tri(b, b + 2, b + 1); g.tri(b, b + 3, b + 2); acc += l;
    }
    return g;
  };
  // bevelled extrude: polygon (XY, simple) extruded along Z with rounded edges of radius r
  // (edge rings are inset along mitred vertex normals, so best for convex-ish or gently concave outlines)
  G.bextrude = (pts, depth, r, seg = 3, us = 1) => {
    let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
    if (area < 0) pts = pts.slice().reverse();
    const n = pts.length, D = depth / 2; r = Math.min(r, D);
    // mitred outward normals per vertex
    const vn = pts.map((p, i) => {
      const a = pts[(i + n - 1) % n], c = pts[(i + 1) % n];
      const e1 = v3.norm([p[0] - a[0], p[1] - a[1], 0]), e2 = v3.norm([c[0] - p[0], c[1] - p[1], 0]);
      const n1 = [e1[1], -e1[0]], n2 = [e2[1], -e2[0]]; let m = [n1[0] + n2[0], n1[1] + n2[1]]; const ml = Math.hypot(m[0], m[1]) || 1; m = [m[0] / ml, m[1] / ml];
      const k = 1 / Math.max(0.35, m[0] * n2[0] + m[1] * n2[1]); return [m[0], m[1], k];
    });
    // ring profile: (inset, z, nxy, nz) from front cap edge round to back cap edge
    const rings = [];
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI / 2; rings.push([r * (1 - Math.sin(a)), D - r * (1 - Math.cos(a)), Math.sin(a), Math.cos(a)]); }
    for (let i = seg; i >= 0; i--) { const a = i / seg * Math.PI / 2; rings.push([r * (1 - Math.sin(a)), -D + r * (1 - Math.cos(a)), Math.sin(a), -Math.cos(a)]); }
    const g = new Geo(), ring = (inset) => pts.map((p, i) => [p[0] - vn[i][0] * inset * vn[i][2], p[1] - vn[i][1] * inset * vn[i][2]]);
    // caps
    const inner = ring(r), tris = earcut(inner);
    for (const [z, nz] of [[D, 1], [-D, -1]]) {
      const b = g.p.length / 3; for (const p of inner) g.vert([p[0], p[1], z], [0, 0, nz], [p[0] * us, p[1] * us]);
      for (let k = 0; k < tris.length; k += 3) nz > 0 ? g.tri(b + tris[k], b + tris[k + 1], b + tris[k + 2]) : g.tri(b + tris[k], b + tris[k + 2], b + tris[k + 1]);
    }
    // side band (smooth normals, perimeter-length U)
    const per = [0]; for (let i = 1; i <= n; i++) per.push(per[i - 1] + Math.hypot(pts[i % n][0] - pts[i - 1][0], pts[i % n][1] - pts[i - 1][1]));
    const b0 = g.p.length / 3;
    for (let j = 0; j < rings.length; j++) {
      const [ins, z, nxy, nz] = rings[j], rp = ring(ins);
      for (let i = 0; i <= n; i++) { const ii = i % n; g.vert([rp[ii][0], rp[ii][1], z], v3.norm([vn[ii][0] * nxy, vn[ii][1] * nxy, nz]), [per[i] * us, (D - z) * us]); }
    }
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = b0 + j * (n + 1) + i, b = a + 1, c = a + n + 2, d = a + n + 1; g.tri(a, d, c); g.tri(a, c, b); }
    return g;
  };
  // tube along a polyline path (array of [x,y,z]) with radius r (number or per-point array)
  G.tube = (path, r, seg = 8) => {
    const g = new Geo(), n = path.length; let prevN = null, acc = 0;
    for (let i = 0; i < n; i++) {
      const p = path[i], t = v3.norm(v3.sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]));
      let nn = prevN ? v3.norm(v3.sub(prevN, v3.scale(t, v3.dot(prevN, t)))) : v3.norm(Math.abs(t[1]) < 0.9 ? v3.cross(t, [0, 1, 0]) : v3.cross(t, [1, 0, 0]));
      prevN = nn; const bn = v3.cross(t, nn), rr = Array.isArray(r) ? r[i] : r;
      if (i > 0) acc += v3.len(v3.sub(p, path[i - 1]));
      for (let s = 0; s <= seg; s++) { const a = s / seg * Math.PI * 2, d = v3.add(v3.scale(nn, Math.cos(a)), v3.scale(bn, Math.sin(a))); g.vert(v3.add(p, v3.scale(d, rr)), d, [s / seg, acc * 4]); }
    }
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < seg; s++) { const a = i * (seg + 1) + s, b = a + seg + 1; g.tri(a, b + 1, b); g.tri(a, a + 1, b + 1); }
    return g;
  };
  // swap U/V so a texture's grain runs along the other axis (e.g. vertical grain onto horizontal beams)
  G.swapUV = (g) => { for (let k = 0; k < g.u.length; k += 2) { const t = g.u[k]; g.u[k] = g.u[k + 1]; g.u[k + 1] = t; } return g; };
  // displace each vertex by f([x,y,z]) -> [x,y,z], then recompute normals
  G.warp = (g, f) => { for (let k = 0; k < g.p.length; k += 3) { const q = f([g.p[k], g.p[k + 1], g.p[k + 2]]); g.p[k] = q[0]; g.p[k + 1] = q[1]; g.p[k + 2] = q[2]; } return G.recalcNormals(g); };
  function earcut(pts) {
    const idx = pts.map((_, i) => i), out = []; let guard = 0;
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const inside = (p, a, b, c) => cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
    while (idx.length > 3 && guard++ < 5000) {
      let found = false;
      for (let i = 0; i < idx.length; i++) {
        const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length];
        const a = pts[ia], b = pts[ib], c = pts[ic];
        if (cross(a, b, c) <= 1e-12) continue;
        let ok = true; for (const j of idx) { if (j === ia || j === ib || j === ic) continue; if (inside(pts[j], a, b, c)) { ok = false; break; } }
        if (ok) { out.push(ia, ib, ic); idx.splice(i, 1); found = true; break; }
      }
      if (!found) break;
    }
    if (idx.length === 3) out.push(idx[0], idx[1], idx[2]);
    return out;
  }
  G.recalcNormals = (g) => {
    const n = new Float32Array(g.p.length);
    for (let k = 0; k < g.i.length; k += 3) { const [a, b, c] = [g.i[k], g.i[k + 1], g.i[k + 2]]; const P = i => [g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]];
      const e1 = v3.sub(P(b), P(a)), e2 = v3.sub(P(c), P(a)), f = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      for (const i of [a, b, c]) { n[i * 3] += f[0]; n[i * 3 + 1] += f[1]; n[i * 3 + 2] += f[2]; } }
    for (let k = 0; k < n.length; k += 3) { const v = v3.norm([n[k], n[k + 1], n[k + 2]]); g.n[k] = v[0]; g.n[k + 1] = v[1]; g.n[k + 2] = v[2]; }
    g._b = null; return g;
  };
  // plane facing +Z with 0..1 UVs (canvas top at top)
  G.plane = (w, h) => { const g = new Geo(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => g.vert([a * w / 2, b * h / 2, 0], [0, 0, 1], [(a + 1) / 2, 1 - (b + 1) / 2])); g.tri(0, 1, 2); g.tri(0, 2, 3); return g; };
  // flat disc/coin: cylinder with planar-mapped caps (u,v in 0..1) and side
  G.coin = (r, h, seg = 28, rim = 0.08) => {
    const g = new Geo();
    for (const [y, ny] of [[h / 2, 1], [-h / 2, -1]]) {
      const c = g.vert([0, y, 0], [0, ny, 0], [0.5, 0.5]);
      for (let s = 0; s <= seg; s++) { const a = s / seg * Math.PI * 2; g.vert([Math.cos(a) * r, y, Math.sin(a) * r], [0, ny, 0], [0.5 + Math.cos(a) * 0.5 * (ny > 0 ? 1 : -1), 0.5 + Math.sin(a) * 0.5]); }
      for (let s = 0; s < seg; s++) ny > 0 ? g.tri(c, c + 2 + s, c + 1 + s) : g.tri(c, c + 1 + s, c + 2 + s);
    }
    // side mapped to a thin band at uv (0.02,0.02) region -> use edge texel
    const side = G.lathe([[r * 0.985, -h / 2], [r, -h / 4], [r, h / 4], [r * 0.985, h / 2]], seg);
    for (let k = 0; k < side.u.length; k += 2) { side.u[k] = 0.5; side.u[k + 1] = 0.995; }
    g.merge(side);
    return g;
  };

  // ---------- materials ----------
  let matId = 0;
  class Mat {
    constructor(o = {}) {
      this.id = ++matId; this.color = o.color || [0.8, 0.8, 0.8]; this.map = o.map || null; this.spec = o.spec ?? 0.15; this.shin = o.shin ?? 20;
      this.metal = o.metal ?? 0; this.emis = o.emis || [0, 0, 0]; this.opacity = o.opacity ?? 1; this.rim = o.rim || [0, 0, 0]; this.rimPow = o.rimPow ?? 3;
      this.transparent = o.transparent || this.opacity < 1; this.unlit = !!o.unlit; this.noShadow = !!o.noShadow; this.cull = o.cull ?? true; this.depthWrite = o.depthWrite ?? !this.transparent;
      this.uvScale = o.uvScale || [1, 1]; this.pbr = o.pbr || null; this.rough = o.rough; this.metalness = o.metalness; this.nmap = o.nmap || null; this.nscale = o.nscale ?? 1; this.ghost = o.ghost || false; this.noTone = o.noTone || false; this.envK = o.envK; this.additive = o.additive || false; this.v = 0;
    }
    clone(o = {}) { const m = new Mat(this); Object.assign(m, o); m.id = ++matId; return m; }
  }
  RMS.Mat = Mat;

  // ---------- scene node ----------
  let nodeId = 0;
  class Node {
    constructor(geo, mat) { this.id = ++nodeId; this.geo = geo || null; this.mat = mat || null; this.pos = [0, 0, 0]; this.rot = [0, 0, 0]; this.scl = [1, 1, 1]; this.children = []; this.parent = null; this.visible = true; this.world = m4.ident(); this.hl = 0; this.castShadow = true; this.layer = 0; }
    add(...cs) { for (const c of cs) { if (c.parent) c.parent.remove(c); c.parent = this; this.children.push(c); } return this; }
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parent = null; }
    at(x, y, z) { this.pos = [x, y, z]; return this; }
    rotate(x, y, z) { this.rot = [x, y, z]; return this; }
    scale(x, y, z) { this.scl = [x, y ?? x, z ?? x]; return this; }
    update(pw) {
      const l = m4.trs(this.pos, this.rot, this.scl);
      this.world = pw ? m4.mul(new Float32Array(16), pw, l) : l;
      for (const c of this.children) c.update(this.world);
    }
    traverse(fn) { fn(this); for (const c of this.children) c.traverse(fn); }
    worldPos() { return [this.world[12], this.world[13], this.world[14]]; }
    // local bounds of subtree in this node's space (using current transforms)
    localBounds() {
      this.update(this.parent ? this.parent.world : null);
      const inv = m4.invert(this.world), mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      this.traverse(n => {
        if (!n.visible) return; const b = n.geo ? n.geo.bounds() : n.extBox; if (!b) return; const m = m4.mul(new Float32Array(16), inv, n.world);
        for (let k = 0; k < 8; k++) { const p = m4.tp(m, [k & 1 ? b.mx[0] : b.mn[0], k & 2 ? b.mx[1] : b.mn[1], k & 4 ? b.mx[2] : b.mn[2]]); for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], p[j]); mx[j] = Math.max(mx[j], p[j]); } }
      });
      return { mn, mx };
    }
  }
  RMS.Node = Node;

  // ray vs local AABB of node: returns distance or null
  RMS.rayBox = (o, d, world, b) => {
    const inv = m4.invert(world), lo = m4.tp(inv, o), ld = m4.td(inv, d);
    let tmin = -1e9, tmax = 1e9;
    for (let j = 0; j < 3; j++) {
      if (Math.abs(ld[j]) < 1e-9) { if (lo[j] < b.mn[j] || lo[j] > b.mx[j]) return null; continue; }
      let t1 = (b.mn[j] - lo[j]) / ld[j], t2 = (b.mx[j] - lo[j]) / ld[j]; if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return null;
    }
    if (tmax < 0) return null;
    // distance in world units (ld not normalized in local space)
    const t = tmin < 0 ? 0 : tmin; return t;
  };

  // ---------- textures (procedural canvas) ----------
  const T = RMS.tex = {};
  let seed = 1234; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  T.rnd = rnd; T.seed = s => { seed = s; };
  T.canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); return c; };
  // value noise fill
  T.noise = (ctx, w, h, scale, alpha, dark = true) => {
    const cw = Math.ceil(w / scale) + 1, ch = Math.ceil(h / scale) + 1, grid = []; for (let i = 0; i < cw * ch; i++) grid.push(rnd());
    const img = ctx.getImageData(0, 0, w, h), d = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const gx = x / scale, gy = y / scale, x0 = gx | 0, y0 = gy | 0, fx = gx - x0, fy = gy - y0;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const a = grid[(y0 % ch) * cw + (x0 % cw)], b = grid[(y0 % ch) * cw + ((x0 + 1) % cw)], c = grid[((y0 + 1) % ch) * cw + (x0 % cw)], e = grid[((y0 + 1) % ch) * cw + ((x0 + 1) % cw)];
      const v = (a + (b - a) * sx) + ((c + (e - c) * sx) - (a + (b - a) * sx)) * sy;
      const k = 1 + (v - 0.5) * alpha * 2, i = (y * w + x) * 4; d[i] = Math.min(255, d[i] * k); d[i + 1] = Math.min(255, d[i + 1] * k); d[i + 2] = Math.min(255, d[i + 2] * k);
    }
    ctx.putImageData(img, 0, 0);
  };
  const css = c => `rgb(${c.map(v => Math.round(v * 255)).join(',')})`;
  T.css = css;
  T.wood = (base = [0.55, 0.36, 0.2], planks = 4, w = 256, h = 256) => {
    const c = T.canvas(w, h), x = c.getContext('2d'); x.fillStyle = css(base); x.fillRect(0, 0, w, h);
    const ph = h / planks;
    for (let p = 0; p < planks; p++) {
      const tint = 0.88 + rnd() * 0.24; x.fillStyle = `rgba(${tint > 1 ? 255 : 0},${tint > 1 ? 230 : 0},${tint > 1 ? 200 : 0},${Math.abs(tint - 1) * 0.6})`; x.fillRect(0, p * ph, w, ph);
      for (let l = 0; l < 14; l++) {
        x.strokeStyle = `rgba(40,20,8,${0.08 + rnd() * 0.18})`; x.lineWidth = 0.6 + rnd() * 1.6; x.beginPath();
        let yy = p * ph + rnd() * ph; x.moveTo(0, yy); for (let xx = 0; xx <= w; xx += 16) { yy += (rnd() - 0.5) * 2.2; x.lineTo(xx, Math.max(p * ph + 1, Math.min((p + 1) * ph - 1, yy))); } x.stroke();
      }
      if (rnd() < 0.5) { const kx = rnd() * w, ky = p * ph + ph * (0.3 + rnd() * 0.4); x.fillStyle = 'rgba(50,25,10,0.45)'; x.beginPath(); x.ellipse(kx, ky, 5 + rnd() * 4, 2.5, 0, 0, 7); x.fill(); }
      if (planks > 1) { x.fillStyle = 'rgba(25,12,5,0.55)'; x.fillRect(0, p * ph, w, 1.5); }
    }
    T.noise(x, w, h, 24, 0.12); return c;
  };
  T.stone = (w = 512, h = 512) => {
    const c = T.canvas(w, h), x = c.getContext('2d'); x.fillStyle = '#4a4440'; x.fillRect(0, 0, w, h);
    const rows = 4; let y = 0;
    for (let r = 0; r < rows; r++) {
      const rh = h / rows; let xx = -rnd() * 60;
      while (xx < w) {
        const sw = 90 + rnd() * 90, t = 0.75 + rnd() * 0.3, b = [128 * t, 118 * t, 104 * t];
        x.fillStyle = `rgb(${b.map(Math.round)})`; const pad = 3;
        x.beginPath(); x.roundRect ? x.roundRect(xx + pad, y + pad, sw - pad * 2, rh - pad * 2, 8) : x.rect(xx + pad, y + pad, sw - pad * 2, rh - pad * 2); x.fill();
        x.fillStyle = 'rgba(255,255,255,0.05)'; x.fillRect(xx + pad + 2, y + pad + 2, sw - pad * 2 - 4, 4);
        // wrap
        if (xx + sw > w) { x.fillStyle = `rgb(${b.map(Math.round)})`; x.fillRect(xx + pad - w, y + pad, sw - pad * 2, rh - pad * 2); }
        xx += sw;
      }
      y += rh;
    }
    T.noise(x, w, h, 6, 0.18); T.noise(x, w, h, 40, 0.15); return c;
  };
  T.plaster = (w = 256, h = 256) => { const c = T.canvas(w, h), x = c.getContext('2d'); x.fillStyle = '#d9ccb4'; x.fillRect(0, 0, w, h); T.noise(x, w, h, 32, 0.12); T.noise(x, w, h, 5, 0.06); return c; };
  T.brick = (w = 256, h = 256, base = [0.55, 0.27, 0.18]) => {
    const c = T.canvas(w, h), x = c.getContext('2d'); x.fillStyle = '#3a302a'; x.fillRect(0, 0, w, h);
    const bh = h / 8, bw = w / 4;
    for (let r = 0; r < 8; r++) for (let k = -1; k < 5; k++) {
      const t = 0.75 + rnd() * 0.35; x.fillStyle = css(base.map(v => Math.min(1, v * t)));
      const ox = (r % 2) * bw / 2; x.fillRect(k * bw + ox + 2, r * bh + 2, bw - 4, bh - 4);
    }
    T.noise(x, w, h, 5, 0.2); return c;
  };
  T.metal = (base = [0.3, 0.3, 0.32], w = 128, h = 128, sc = 10, a = 0.25) => { const c = T.canvas(w, h), x = c.getContext('2d'); x.fillStyle = css(base); x.fillRect(0, 0, w, h); T.noise(x, w, h, sc, a); T.noise(x, w, h, 3, 0.08); return c; };
  T.parchment = (w = 256, h = 256) => { const c = T.canvas(w, h), x = c.getContext('2d'); x.fillStyle = '#e8d6a8'; x.fillRect(0, 0, w, h); T.noise(x, w, h, 40, 0.15); T.noise(x, w, h, 4, 0.05); const g = x.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(90,50,10,0.35)'); x.fillStyle = g; x.fillRect(0, 0, w, h); return c; };


})();

