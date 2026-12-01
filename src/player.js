// ===== First-person player: movement, camera, touch + keyboard controls =====
(function () {
  const { m4 } = RMS;
  const P = RMS.player = { x: 0.5, z: 1.0, yaw: 0, pitch: -0.1, eye: 1.62, r: 0.26, speed: 2.1, sens: 1.0, move: [0, 0], frozen: false, bob: 0 };
  const keys = {};
  let joy = null, look = null;
  P.camWorld = () => m4.trs([P.x, P.eye + Math.sin(P.bob) * 0.012, P.z], [P.pitch, P.yaw, 0], [1, 1, 1]);
  P.forward = () => [-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch)];
  P.init = (el, joyEl, knobEl) => {
    const isLeft = (x) => x < window.innerWidth * 0.42;
    el.addEventListener('pointerdown', e => {
      if (P.frozen) return;
      if (isLeft(e.clientX) && e.clientY > window.innerHeight * 0.35 && !joy) {
        joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY }; joyEl.style.left = (e.clientX - 60) + 'px'; joyEl.style.top = (e.clientY - 60) + 'px'; joyEl.classList.add('active'); knobEl.style.transform = 'translate(0px,0px)';
      } else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY };
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', e => {
      if (joy && e.pointerId === joy.id) {
        let dx = e.clientX - joy.x0, dy = e.clientY - joy.y0; const l = Math.hypot(dx, dy), m = 55; if (l > m) { dx *= m / l; dy *= m / l; }
        knobEl.style.transform = `translate(${dx}px,${dy}px)`; P.move = [dx / m, dy / m];
      } else if (look && e.pointerId === look.id) {
        const s = 0.0055 * P.sens; P.yaw -= (e.clientX - look.x) * s; P.pitch = Math.max(-1.45, Math.min(1.45, P.pitch - (e.clientY - look.y) * s)); look.x = e.clientX; look.y = e.clientY;
      }
    });
    const end = e => { if (joy && e.pointerId === joy.id) { joy = null; P.move = [0, 0]; joyEl.classList.remove('active'); knobEl.style.transform = ''; } if (look && e.pointerId === look.id) look = null; };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    window.addEventListener('keydown', e => { keys[e.code] = true; });
    window.addEventListener('keyup', e => { keys[e.code] = false; });
  };
  P.reset = () => { joy = null; look = null; P.move = [0, 0]; };
  P.update = (dt) => {
    let mx = P.move[0], my = P.move[1];
    if (keys.KeyW || keys.ArrowUp) my -= 1; if (keys.KeyS || keys.ArrowDown) my += 1; if (keys.KeyA) mx -= 1; if (keys.KeyD) mx += 1;
    if (keys.ArrowLeft) P.yaw += 1.8 * dt; if (keys.ArrowRight) P.yaw -= 1.8 * dt;
    if (P.frozen) { mx = my = 0; }
    const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
    if (l > 0.05) {
      const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
      let nx = P.x + (fx * -my + rx * mx) * P.speed * dt, nz = P.z + (fz * -my + rz * mx) * P.speed * dt;
      [nx, nz] = RMS.W.collide(nx, nz, P.r); P.x = nx; P.z = nz; P.bob += dt * 9 * Math.min(1, l);
    }
  };
})();

