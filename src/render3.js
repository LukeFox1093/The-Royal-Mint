// ===== Three.js renderer adapter: mirrors the RMS scene graph into a PBR Three.js scene =====
(function () {
  const T = window.THREE, { m4 } = RMS;
  const A = RMS.A3 = { models: {}, tex: {}, env: null, ready: false };
  const b64buf = (b) => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
  // ---------- asset loading (all embedded) ----------
  A.load = async (renderer, onProgress) => {
    const src = RMS.ASSETS || { models: {}, tex: {}, hdr: null };
    const jobs = Object.keys(src.models).length + Object.keys(src.tex).length + 1; let done = 0; const tick = () => onProgress && onProgress(++done / jobs);
    const loader = new T.GLTFLoader();
    await Promise.all(Object.entries(src.models).map(([k, b]) => new Promise(res => loader.parse(b64buf(b), '', g => { const sk = []; g.scene.traverse(o => { if (o.isSkinnedMesh) sk.push(o); }); g.scene.updateMatrixWorld(true);
          // rigged models: bake to plain meshes in bind pose (clones of skinned meshes lose their skeleton)
          for (const o of sk) { const m = new T.Mesh(o.geometry.clone(), o.material); m.geometry.deleteAttribute('skinIndex'); m.geometry.deleteAttribute('skinWeight'); m.name = o.name; m.applyMatrix4(o.matrixWorld); g.scene.add(m); o.parent.remove(o); }
          g.scene.traverse(o => { if (o.isBone) o.visible = true; if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); A.models[k] = g.scene; tick(); res(); }, e => { console.error('model', k, e); tick(); res(); }))));
    await Promise.all(Object.entries(src.tex).map(([k, url]) => new Promise(res => { const img = new Image(); img.onload = () => { A.tex[k] = img; tick(); res(); }; img.onerror = () => { tick(); res(); }; img.src = url; })));
    if (src.hdr) { const hl = new T.HDRLoader(); const hdr = hl.parse(b64buf(src.hdr)); const t = new T.DataTexture(hdr.data, hdr.width, hdr.height, T.RGBAFormat, hdr.type); t.mapping = T.EquirectangularReflectionMapping; t.colorSpace = T.LinearSRGBColorSpace; t.needsUpdate = true; const pm = new T.PMREMGenerator(renderer); A.env = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose(); }
    tick(); A.ready = true;
  };
  // clone a model (shares geometry/materials)
  A.model = (k) => { const m = A.models[k]; if (!m) { console.warn('missing model', k); return new T.Group(); } return m.clone(true); };
  // ---------- texture helpers ----------
  const texCache = new Map();
  const imgTex = (key, repeat, srgb) => {
    const ck = key + '|' + repeat.join(','); let t = texCache.get(ck); if (t) return t;
    const img = A.tex[key]; if (!img) return null;
    t = new T.Texture(img); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; texCache.set(ck, t); return t;
  };
  const canvasTex = (c, srgb = true) => { let t = texCache.get(c); if (!t) { t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = T.RepeatWrapping; texCache.set(c, t); } return t; };
  RMS.canvasTexUpdate = (c) => { const t = texCache.get(c); if (t) t.needsUpdate = true; };
  // rim/fresnel injection for ghost hands + highlight
  const addRim = (mat, rimCol, rimPow) => {
    mat.userData.rim = { value: new T.Color(...rimCol) }; mat.userData.rimPow = { value: rimPow }; mat.userData.hl = { value: 0 };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uRim = mat.userData.rim; sh.uniforms.uRimPow = mat.userData.rimPow; sh.uniforms.uHL = mat.userData.hl;
      sh.fragmentShader = 'uniform vec3 uRim; uniform float uRimPow; uniform float uHL;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
        float fr = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), uRimPow);
        outgoingLight = mix(outgoingLight, outgoingLight * 1.1 + vec3(0.035, 0.024, 0.008), uHL) + uRim * fr + uHL * vec3(1.0, 0.75, 0.32) * 0.28 * pow(fr, 2.0);
        #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'rim';
  };
  // ---------- material conversion ----------
  const matCache = new Map();
  const conv = (m, hl) => {
    const key = m.id + (hl ? 'h' : ''); let tm = matCache.get(key);
    if (!tm) {
      const o = {};
      if (m.unlit) { tm = new T.MeshBasicMaterial({ color: new T.Color(...m.color), transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, side: m.cull ? T.FrontSide : T.DoubleSide, fog: !m.noFog }); tm.toneMapped = !!m.map && !m.noTone; if (m.map) tm.map = canvasTex(m.map); }
      else {
        const rough = m.rough ?? Math.max(0.12, 0.95 - Math.min(0.83, m.spec * 0.55 + m.shin / 110));
        tm = new T.MeshStandardMaterial({ color: new T.Color(...(m.pbr && RMS.paintTint ? RMS.paintTint(m.pbr, m.color) : m.color)), roughness: rough, metalness: m.metalness ?? m.metal, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, side: m.cull ? T.FrontSide : T.DoubleSide, emissive: new T.Color(...m.emis) });
        if (m.pbr) { const r = [m.uvScale[0], m.uvScale[1]]; tm.map = imgTex(m.pbr + '_Diffuse', r, true); tm.normalMap = imgTex(m.pbr + '_nor_gl', r, false); const arm = imgTex(m.pbr + '_arm', r, false); if (arm) { tm.roughnessMap = arm; tm.aoMap = arm; tm.aoMapIntensity = 0.8; if ((m.metalness ?? m.metal) > 0.5) tm.metalnessMap = arm; } if (tm.normalMap) tm.normalScale.set(m.nscale, m.nscale); }
        else if (m.map) { tm.map = canvasTex(m.map); tm.map.repeat.set(m.uvScale[0], m.uvScale[1]); }
        if (m.nmap) { tm.normalMap = canvasTex(m.nmap, false); tm.normalScale.set(m.nscale, m.nscale); }
        if ((m.metalness ?? m.metal) > 0.5) tm.envMapIntensity = m.envK ?? 2.6;
        if (m.ghost || hl || m.rim[0] + m.rim[1] + m.rim[2] > 0) addRim(tm, m.rim, m.rimPow);
        if (hl) tm.userData.hl.value = 1;
      }
      if (m.ghost) { tm.depthWrite = false; tm.depthFunc = T.LessEqualDepth; }
      if (m.additive) tm.blending = T.AdditiveBlending;
      tm.userData.src = m; tm.userData.v = -1; matCache.set(key, tm);
    }
    if (tm.userData.f !== frameNo) { tm.userData.f = frameNo; // sync mutable props once per frame
      const mc = m.pbr && RMS.paintTint ? RMS.paintTint(m.pbr, m.color) : m.color; tm.color.setRGB(mc[0], mc[1], mc[2]); if (tm.emissive) tm.emissive.setRGB(m.emis[0], m.emis[1], m.emis[2]); tm.opacity = m.opacity;
      if (!m.unlit && m.dynMetal) { tm.metalness = m.metalness ?? m.metal; tm.roughness = m.rough ?? tm.roughness; }
    }
    return tm;
  };
  let frameNo = 0;
  const depthMat = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true });
  // ext (glTF) highlight: swap to highlighted clones
  const extHL = new Map();
  const hlClone = (mat) => { let c = extHL.get(mat); if (!c) { c = mat.clone(); addRim(c, [0, 0, 0], 3); c.userData.hl.value = 1; extHL.set(mat, c); } return c; };
  // ---------- renderer ----------
  class Renderer3 {
    constructor(canvas) {
      this.canvas = canvas;
      const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.18;
      r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.autoClear = false;
      this.gl = r.getContext();
      this.scene = new T.Scene(); this.ov = new T.Scene();
      this.cam = new T.PerspectiveCamera(); this.cam.matrixAutoUpdate = false; this.cam.matrixWorldAutoUpdate = false;
      this.ocam = this.cam.clone();
      this.hemi = new T.HemisphereLight(0xffffff, 0x302018, 0.5); this.scene.add(this.hemi);
      this.sun = new T.DirectionalLight(0xffeedd, 1.5); this.sun.castShadow = true; this.scene.add(this.sun, this.sun.target);
      this.points = []; for (let i = 0; i < 4; i++) { const p = new T.PointLight(0xffaa66, 0, 6, 1.6); this.points.push(p); this.scene.add(p); }
      // overlay lights (viewmodel)
      this.ovHemi = new T.HemisphereLight(0xfff1dd, 0x2a1d14, 0.9); this.ovKey = new T.DirectionalLight(0xffe2c0, 1.0); this.ov.add(this.ovHemi, this.ovKey, this.ovKey.target);
      this.env = { sky: [0.4, 0.38, 0.35], gnd: [0.15, 0.12, 0.1], sunDir: [0.3, 1, 0.4], sunCol: [0.6, 0.55, 0.45], fog: [0.1, 0.08, 0.07], fogN: 10, fogF: 30, lights: [], shadowBox: { c: [0, 0, 0], r: 7 } };
      this.pixelRatio = 1; this.shadowOn = true; this.shadowSize = 1024; this.time = 0; this.stats = { calls: 0, tris: 0 }; this.envIntensity = 0.32; this.maxPoint = 4;
      this.frame = 0; this.pool = new Map(); this.pool2 = new Map();
    }
    resize() { const c = this.canvas, w = Math.max(1, Math.floor(c.clientWidth * this.pixelRatio)), h = Math.max(1, Math.floor(c.clientHeight * this.pixelRatio)); if (c.width !== w || c.height !== h) this.r.setSize(w, h, false); }
    applyEnv() {
      const e = this.env, S = this.scene; S.environment = A.env; S.environmentIntensity = this.envIntensity; this.ov.environment = A.env; this.ov.environmentIntensity = this.envIntensity * 1.3;
      S.background = new T.Color(...e.fog); S.fog = new T.Fog(new T.Color(...e.fog), e.fogN, e.fogF);
      this.hemi.color.setRGB(...e.sky); this.hemi.groundColor.setRGB(...e.gnd); this.hemi.intensity = e.hemiK ?? 0.38;
      if (!this.fill) { this.fill = new T.DirectionalLight(0xbfd4ff, 0); this.scene.add(this.fill); } this.fill.intensity = e.fillK ?? 0; this.fill.position.set(-4, 3, 5);
      const sb = e.shadowBox; this.sun.position.set(sb.c[0] + e.sunDir[0] * 12, sb.c[1] + e.sunDir[1] * 12, sb.c[2] + e.sunDir[2] * 12); this.sun.target.position.set(...sb.c);
      const l = Math.max(...e.sunCol); this.sun.color.setRGB(...e.sunCol.map(v => v / l)); this.sun.intensity = l * 3.2;
      const sc = this.sun.shadow.camera; sc.left = -sb.r; sc.right = sb.r; sc.top = sb.r; sc.bottom = -sb.r; sc.near = 1; sc.far = 30; sc.updateProjectionMatrix();
      this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03; this.sun.shadow.radius = 3;
      if (this.sun.shadow.mapSize.x !== this.shadowSize) { this.sun.shadow.mapSize.set(this.shadowSize, this.shadowSize); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
      this.r.shadowMap.enabled = this.shadowOn; this.sun.castShadow = this.shadowOn;
    }
    // mirror an RMS tree into a three scene (flat)
    sync(root, tscene, pool, parentWorld) {
      const f = this.frame; root.update(parentWorld || null);
      const walk = (n, hl) => {
        if (!n.visible) return; const h = Math.max(hl, n.hl || 0);
        if (n.geo && n.mat) {
          let o = pool.get(n);
          if (!o) { if (!n.geo.three) n.geo.three = toBuf(n.geo); o = new T.Mesh(n.geo.three); o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; pool.set(n, o); tscene.add(o); if (n.mat.ghost) { o.renderOrder = 11; const d = new T.Mesh(n.geo.three, depthMat); d.matrixAutoUpdate = false; d.matrixWorldAutoUpdate = false; d.renderOrder = 10; o.userData.d = d; tscene.add(d); } }
          o.material = conv(n.mat, h > 0); o.castShadow = n.castShadow && !n.mat.noShadow && !n.mat.transparent; o.receiveShadow = !n.mat.unlit;
          o.matrix.fromArray(n.world); o.matrixWorld.copy(o.matrix); o.visible = true; o.userData.f = f;
          if (o.userData.d) { o.userData.d.matrixWorld.copy(o.matrix); o.userData.d.visible = n.mat.opacity > 0.01; o.userData.d.userData.f = f; }
        }
        if (n.ext) {
          let o = pool.get(n);
          if (!o) { o = n.ext; o.matrixAutoUpdate = false; tscene.add(o); pool.set(n, o); o.traverse(c => { if (c.isMesh) c.userData.baseMat = c.material; }); }
          if (o.parent !== tscene) tscene.add(o);
          o.matrix.fromArray(n.world); o.updateMatrixWorld(true); o.visible = true; o.userData.f = f;
          const wantHL = h > 0; if (o.userData.hl !== wantHL) { o.userData.hl = wantHL; o.traverse(c => { if (c.isMesh) c.material = wantHL ? hlClone(c.userData.baseMat) : c.userData.baseMat; }); }
        }
        for (const c of n.children) walk(c, h);
      };
      walk(root, 0);
      for (const [n, o] of pool) if (o.userData.f !== f && o.parent === tscene) { o.visible = false; if (o.userData.d) o.userData.d.visible = false; if (f - (o.userData.f || 0) > 600 || o.parent !== tscene) { tscene.remove(o); if (o.userData.d) tscene.remove(o.userData.d); pool.delete(n); } }
    }
    render(scene, cam, overlay) {
      this.frame++; frameNo = this.frame; this.resize(); if (this.r.getPixelRatio() !== 1) this.r.setPixelRatio(1);
      if (this._envV !== this.envKey()) { this.applyEnv(); this._envV = this.envKey(); }
      // point lights
      const L = this.env.lights; for (let i = 0; i < 4; i++) { const p = this.points[i], l = L[i]; if (!l || i >= this.maxPoint) { p.visible = false; continue; } p.visible = true; p.position.set(...l.pos); const mx = Math.max(1e-4, ...l.col); p.color.setRGB(l.col[0] / mx, l.col[1] / mx, l.col[2] / mx); p.intensity = mx * 9 * (l.k || 1); p.distance = l.range * 1.6; }
      this.sync(scene, this.scene, this.pool, null);
      const cw = m4.invert(cam.view); this.cam.matrixWorld.fromArray(cw); this.cam.matrixWorldInverse.fromArray(cam.view); this.cam.projectionMatrix.fromArray(cam.proj); this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
      const r = this.r; r.clear(); r.render(this.scene, this.cam);
      let calls = r.info.render.calls, tris = r.info.render.triangles;
      if (overlay) {
        this.sync(overlay.root, this.ov, this.pool2, overlay.parentWorld);
        this.ocam.matrixWorld.fromArray(cw); this.ocam.matrixWorldInverse.fromArray(cam.view); this.ocam.projectionMatrix.fromArray(overlay.proj); this.ocam.projectionMatrixInverse.copy(this.ocam.projectionMatrix).invert();
        const kd = RMS.v3.norm(m4.td(cw, [0.4, 0.8, 0.5])); this.ovKey.position.set(cw[12] + kd[0], cw[13] + kd[1], cw[14] + kd[2]); this.ovKey.target.position.set(cw[12], cw[13], cw[14]); this.ovKey.target.updateMatrixWorld();
        r.clearDepth(); r.render(this.ov, this.ocam); calls += r.info.render.calls; tris += r.info.render.triangles;
      }
      this.stats.calls = calls; this.stats.tris = tris;
    }
    envKey() { const e = this.env; return [e.sky, e.gnd, e.sunDir, e.sunCol, e.fog, e.fogN, e.fogF, this.shadowOn, this.shadowSize, this.envIntensity, !!A.env].join('|'); }
  }
  const toBuf = (g) => { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(g.p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(g.n, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(g.u, 2)); b.setIndex(g.i); b.computeBoundingSphere(); return b; };
  RMS.Renderer = Renderer3;
  // ---------- RMS node wrapping a glTF model ----------
  // opts: fit:[w,h,d] (non-uniform fit), size: uniform scale so that max(dim) matches, scale:s, base:'bottom'|'center', rot:[x,y,z] (applied before fit)
  RMS.glNode = (name, opts = {}) => {
    const src = A.model(name); const g = new T.Group(); const inner = src; g.add(inner);
    if (opts.rot) inner.rotation.set(...opts.rot);
    if (opts.only) { const keep = new Set(opts.only); const del = []; inner.traverse(o => { if (o.isMesh && !keep.has(o.name) && !(o.parent && keep.has(o.parent.name))) del.push(o); }); del.forEach(o => o.parent.remove(o)); }
    if (opts.drop) { const del = []; inner.traverse(o => { if (opts.drop.includes(o.name)) del.push(o); }); del.forEach(o => o.parent.remove(o)); }
    g.updateMatrixWorld(true); let b = new T.Box3().setFromObject(inner); const s = b.getSize(new T.Vector3()); let sc = [1, 1, 1];
    if (opts.fit) sc = opts.fit.map((v, i) => v ? v / [s.x, s.y, s.z][i] : null).map((v, i, a) => v ?? (a.filter(x => x)[0] || 1));
    else if (opts.size) { const k = opts.size / Math.max(s.x, s.y, s.z); sc = [k, k, k]; } else if (opts.scale) sc = [opts.scale, opts.scale, opts.scale];
    inner.scale.set(inner.scale.x * sc[0], inner.scale.y * sc[1], inner.scale.z * sc[2]); g.updateMatrixWorld(true); b = new T.Box3().setFromObject(inner); const c = b.getCenter(new T.Vector3());
    inner.position.x -= c.x; inner.position.z -= c.z; inner.position.y -= opts.base === 'center' ? c.y : opts.base === 'top' ? b.max.y : b.min.y;
    g.updateMatrixWorld(true); b = new T.Box3().setFromObject(inner);
    const n = new RMS.Node(); n.ext = g; n.extBox = { mn: b.min.toArray(), mx: b.max.toArray() }; n.extName = name;
    if (opts.mat) { const tm = conv(opts.mat, false); g.traverse(o => { if (o.isMesh) o.material = tm; }); }
    if (opts.tint) g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiply(new T.Color(...opts.tint)); } });
    if (opts.cast === false) g.traverse(o => { if (o.isMesh) o.castShadow = false; });
    return n;
  };
  // pull one named mesh out of a model as its own RMS node, keeping placement relative to the model's normalised frame
  RMS.glSplit = (node, meshName, pivot) => {
    const g = node.ext; let part = null; g.traverse(o => { if (o.name === meshName && !part) part = o; }); if (!part) return null;
    g.updateMatrixWorld(true); const wm = part.matrixWorld.clone(); part.parent.remove(part);
    const holder = new T.Group(); holder.add(part); part.matrixAutoUpdate = true; wm.decompose(part.position, part.quaternion, part.scale);
    if (pivot) part.position.sub(new T.Vector3(...pivot));
    const n = new RMS.Node(); n.ext = holder; holder.updateMatrixWorld(true); const b = new T.Box3().setFromObject(holder); n.extBox = { mn: b.min.toArray(), mx: b.max.toArray() }; if (pivot) n.pos = pivot.slice();
    g.updateMatrixWorld(true); const b2 = new T.Box3().setFromObject(g); node.extBox = { mn: b2.min.toArray(), mx: b2.max.toArray() };
    return n;
  };
})();

