(() => {
  "use strict";
  const DEFAULTS = { acceleration: 1500, linearDrag: 9, restitution: 0.3, boundaryRestitution: 0.22, solverIterations: 2 };
  function create(world, options = {}) {
    const settings = { ...DEFAULTS, ...options };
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
      const r = body.radius || 0;
      if (body.x < r) { body.x = r; if (body.vx < 0) body.vx = -body.vx * settings.boundaryRestitution; }
      else if (body.x > world.width - r) { body.x = world.width - r; if (body.vx > 0) body.vx = -body.vx * settings.boundaryRestitution; }
      if (body.y < r) { body.y = r; if (body.vy < 0) body.vy = -body.vy * settings.boundaryRestitution; }
      else if (body.y > world.height - r) { body.y = world.height - r; if (body.vy > 0) body.vy = -body.vy * settings.boundaryRestitution; }
    }
    function resolvePair(a, b) {
      if (a.collision === false || b.collision === false || (a.static && b.static)) return;
      const dx = b.x - a.x, dy = b.y - a.y, min = (a.radius || 0) + (b.radius || 0);
      const d2 = dx * dx + dy * dy;
      if (min <= 0 || d2 >= min * min) return;
      const distance = Math.sqrt(d2) || 0.0001, nx = d2 === 0 ? 1 : dx / distance, ny = d2 === 0 ? 0 : dy / distance;
      const ia = a.static ? 0 : 1 / Math.max(a.mass || 1, 0.0001), ib = b.static ? 0 : 1 / Math.max(b.mass || 1, 0.0001), sum = ia + ib;
      if (!sum) return;
      const correction = (min - distance) / sum * 0.82;
      if (!a.static) { a.x -= nx * correction * ia; a.y -= ny * correction * ia; }
      if (!b.static) { b.x += nx * correction * ib; b.y += ny * correction * ib; }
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