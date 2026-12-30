(() => {
  "use strict";
  const canvas = document.getElementById("game"), ctx = canvas.getContext("2d");
  const coordinates = document.getElementById("coordinates"), hint = document.getElementById("centerMessage");
  const world = { width: 2400, height: 1800 };
  const cell = { x: 1200, y: 900, vx: 0, vy: 0, ax: 0, ay: 0, radius: 32,
    maskWidth: 64, maskHeight: 64, mask: null, mass: 3, maxSpeed: 245, drag: 5.5, restitution: 0.18 };
  const cellImage = new Image();
  cellImage.onload = () => { cell.mask = MitosisGeneration.alphaMask(cellImage, 64, 64); };
  cellImage.src = "assets/images/cells/emptyDEFcell.png";
  const environment = MitosisGeneration.create(world);
  const physics = MitosisPhysics.create(world, { acceleration: 1500, linearDrag: 9, restitution: 0.3, boundaryRestitution: 0.22, solverIterations: 3 });
  const bodies = [cell, ...environment.nutrients, ...environment.particles];
  const keys = new Set();
  let width = 0, height = 0, lastTime = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    width = rect.width; height = rect.height;
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  addEventListener("resize", resize); resize();
  const movementKeys = ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"];
  addEventListener("keydown", event => {
    const key = event.key.toLowerCase();
    if (movementKeys.includes(key)) { event.preventDefault(); keys.add(key); hint.classList.add("hidden"); }
  });
  addEventListener("keyup", event => keys.delete(event.key.toLowerCase()));
  addEventListener("blur", () => keys.clear());

  function update(dt) {
    const dx = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
    const dy = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
    physics.drive(cell, dx, dy);
    physics.step(bodies, dt);
    coordinates.textContent = `X: ${Math.round(cell.x - 1200)} · Y: ${Math.round(cell.y - 900)}`;
  }

  function draw(time) {
    const cameraX = Math.max(0, Math.min(world.width - width, cell.x - width / 2));
    const cameraY = Math.max(0, Math.min(world.height - height, cell.y - height / 2));
    ctx.fillStyle = "#081923"; ctx.fillRect(0, 0, width, height);
    const grid = 48, offsetX = ((-cameraX % grid) + grid) % grid, offsetY = ((-cameraY % grid) + grid) % grid;
    ctx.strokeStyle = "rgba(105,171,176,.075)"; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = offsetX; x < width; x += grid) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
    for (let y = offsetY; y < height; y += grid) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
    ctx.stroke();
    for (const particle of environment.particles) {
      const x = particle.x - cameraX, y = particle.y - cameraY;
      if (x < -4 || y < -4 || x > width + 4 || y > height + 4) continue;
      ctx.fillStyle = `rgba(150,213,211,${particle.alpha})`;
      ctx.beginPath(); ctx.arc(x, y, particle.radius, 0, Math.PI * 2); ctx.fill();
    }
    for (const nutrient of environment.nutrients) {
      const x = nutrient.x - cameraX, y = nutrient.y - cameraY;
      if (x < -nutrient.size || y < -nutrient.size || x > width + nutrient.size || y > height + nutrient.size) continue;
      const image = environment.images.get(nutrient.type);
      if (image && image.complete && image.naturalWidth > 0) {
        ctx.drawImage(image, x - nutrient.size / 2, y - nutrient.size / 2, nutrient.size, nutrient.size);
      }
    }
    ctx.save(); ctx.translate(cell.x - cameraX, cell.y - cameraY);
    const pulse = 1 + Math.sin(time * 0.0025) * 0.025; ctx.scale(pulse, pulse);
    const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 55);
    glow.addColorStop(0, "rgba(79,222,197,.16)"); glow.addColorStop(1, "rgba(79,222,197,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 55, 0, Math.PI * 2); ctx.fill();
    if (cellImage.complete && cellImage.naturalWidth > 0) ctx.drawImage(cellImage, -32, -32, 64, 64);
    ctx.restore();
  }
  function frame(time) {
    const dt = Math.min((time - (lastTime || time)) / 1000, 1 / 30);
    lastTime = time; update(dt); draw(time); requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
