(() => {
  "use strict";
  const DEFAULTS = { acceleration: 1500, linearDrag: 9, restitution: 0.3, boundaryRestitution: 0.22, solverIterations: 3 };
  function create(world, options = {}) {
    const settings = { ...DEFAULTS, ...options };
    const bounds = body => {
      const w = body.maskWidth || (body.radius || 0) * 2;
      const h = body.maskHeight || (body.radius || 0) * 2;
      return { left: body.x - w / 2, right: body.x + w / 2, top: body.y - h / 2, bottom: body.y + h / 2, w, h };
    };
    function integrate(body, dt) {
      if (body.static) return;
      body.vx = (body.vx || 0) + (body.ax || 0) * dt;
      body.vy = (body.vy || 0) + (body.ay || 0) * dt;
      const drag = Math.exp(-(body.drag ?? settings.linearDrag) * dt);
      body.vx *= drag; body.vy *= drag;
      const maxSpeed = body.maxSpeed ?? Infinity, speed = Math.hypot(body.vx, body.vy);
      if (speed > maxSpeed) { body.vx = body.vx / speed * maxSpeed; body.vy = body.vy / speed * maxSpeed; }
      body.x += body.vx * dt; body.y += body.vy * dt;
      body.ax = 0; body.ay = 0;
    }
    function resolveBounds(body) {
      if (body.static || body.boundary === false) return;
      const box = bounds(body);
      if (box.left < 0) { body.x -= box.left; if (body.vx < 0) body.vx = -body.vx * settings.boundaryRestitution; }
      else if (box.right > world.width) { body.x -= box.right - world.width; if (body.vx > 0) body.vx = -body.vx * settings.boundaryRestitution; }
      if (box.top < 0) { body.y -= box.top; if (body.vy < 0) body.vy = -body.vy * settings.boundaryRestitution; }
      else if (box.bottom > world.height) { body.y -= box.bottom - world.height; if (body.vy > 0) body.vy = -body.vy * settings.boundaryRestitution; }
    }
    function masksOverlap(a, b, shiftX = 0, shiftY = 0) {
      const A = bounds(a), B = bounds(b);
      const left = Math.max(A.left, B.left + shiftX), right = Math.min(A.right, B.right + shiftX);
      const top = Math.max(A.top, B.top + shiftY), bottom = Math.min(A.bottom, B.bottom + shiftY);
      if (left >= right || top >= bottom) return false;
      const am = a.mask, bm = b.mask;
      if (!am || !bm) {
        const dx = b.x + shiftX - a.x, dy = b.y + shiftY - a.y;
        const r = (a.radius || 0) + (b.radius || 0);
        return dx * dx + dy * dy < r * r;
      }
      const x0 = Math.floor(left), x1 = Math.ceil(right), y0 = Math.floor(top), y1 = Math.ceil(bottom);
      for (let y = y0; y < y1; y++) {
        const ay = Math.floor((y + 0.5 - A.top) / A.h * am.height);
        const by = Math.floor((y + 0.5 - B.top - shiftY) / B.h * bm.height);
        if (ay < 0 || ay >= am.height || by < 0 || by >= bm.height) continue;
        for (let x = x0; x < x1; x++) {
          const ax = Math.floor((x + 0.5 - A.left) / A.w * am.width);
          const bx = Math.floor((x + 0.5 - B.left - shiftX) / B.w * bm.width);
          if (ax < 0 || ax >= am.width || bx < 0 || bx >= bm.width) continue;
          if (am.data[ay * am.width + ax] && bm.data[by * bm.width + bx]) return true;
        }
      }
      return false;
    }
    function resolvePair(a, b) {
      if (a.collision === false || b.collision === false || (a.static && b.static)) return;
      if (!masksOverlap(a, b)) return;
      const ia = a.static ? 0 : 1 / Math.max(a.mass || 1, 0.0001);
      const ib = b.static ? 0 : 1 / Math.max(b.mass || 1, 0.0001);
      const sum = ia + ib;
      if (!sum) return;
      let dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy) || 1;
      const nx = dx / length, ny = dy / length;
      // Find the smallest separation along the center-to-center axis that clears
      // the actual alpha masks, rather than treating every sprite as a circle.
      const A = bounds(a), B = bounds(b);
      let low = 0, high = Math.hypot(A.w + B.w, A.h + B.h);
      for (let k = 0; k < 9; k++) {
        const mid = (low + high) * 0.5;
        if (masksOverlap(a, b, nx * mid, ny * mid)) low = mid;
        else high = mid;
      }
      const correction = high + 0.15;
      if (!a.static) { a.x -= nx * correction * ia / sum; a.y -= ny * correction * ia / sum; }
      if (!b.static) { b.x += nx * correction * ib / sum; b.y += ny * correction * ib / sum; }
      const along = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (along >= 0) return;
      const e = Math.min(a.restitution ?? settings.restitution, b.restitution ?? settings.restitution);
      const impulse = -(1 + e) * along / sum;
      if (!a.static) { a.vx -= impulse * ia * nx; a.vy -= impulse * ia * ny; }
      if (!b.static) { b.vx += impulse * ib * nx; b.vy += impulse * ib * ny; }
    }
    function step(bodies, dt) {
      if (!Number.isFinite(dt) || dt <= 0) return;
      dt = Math.min(dt, 1 / 30);
      for (const body of bodies) integrate(body, dt);
      for (const body of bodies) resolveBounds(body);
      for (let n = 0; n < settings.solverIterations; n++) {
        for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) resolvePair(bodies[i], bodies[j]);
        for (const body of bodies) resolveBounds(body);
      }
    }
    function drive(body, x, y) {
      const length = Math.hypot(x, y);
      body.ax = length ? x / length * settings.acceleration : 0;
      body.ay = length ? y / length * settings.acceleration : 0;
    }
    return { step, drive };
  }
  window.MitosisPhysics = { create };
})();