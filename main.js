(() => {
  "use strict";

  // DOM elements and rendering context.
  const canvas = document.getElementById("game");
  const context = canvas.getContext("2d");
  const coordinates = document.getElementById("coordinates");
  const movementHint = document.getElementById("centerMessage");

  // Simulation world dimensions, measured in world-space pixels.
  const world = {
    width: 2400,
    height: 1800
  };

  // The cell's center of mass is controlled by the player.
  const cell = {
    x: 1200,
    y: 900,
    vx: 0,
    vy: 0,
    ax: 0,
    ay: 0,
    radius: 32,
    mass: 3,
    maxSpeed: 245,
    drag: 5.5
  };

  // Keep using the existing project artwork.
  const cellImage = new Image();
  cellImage.src = "assets/images/cells/emptyDEFcell.png";

  // Create the environment and physics systems.
  const environment = MitosisGeneration.create(world);
  const physics = MitosisPhysics.create(world);

  // Only the player cell uses the soft-body simulation.
  const softCell = physics.createSoftBody(cell, {
    nodes: 40,
    radius: 32,
    stiffness: 0.2,
    shapeStrength: 0.075,
    pressure: 0.11,
    damping: 0.88
  });

  // Nutrients and particles remain ordinary rigid bodies.
  const rigidBodies = [
    ...environment.nutrients,
    ...environment.particles
  ];

  // Track collected quantities independently for each nutrient type.
  const nutrientAmounts = {
    glucose: 0,
    fructose: 0,
    aminoAcid: 0,
    FattyAcid: 0,
    oxygen: 0,
    water: 0,
    salt: 0,
    vitamin: 0
  };

  // Keep the collection totals accessible to other game systems.
  window.mitosisNutrientAmounts = nutrientAmounts;

  const pressedKeys = new Set();

  let canvasWidth = 0;
  let canvasHeight = 0;
  let previousFrameTime = 0;

  // Resize the canvas to match its displayed size and device pixel ratio.
  function resizeCanvas() {
    const rectangle = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    canvasWidth = rectangle.width;
    canvasHeight = rectangle.height;

    canvas.width = Math.round(canvasWidth * pixelRatio);
    canvas.height = Math.round(canvasHeight * pixelRatio);

    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  // Keyboard input.
  const movementKeys = [
    "w", "a", "s", "d",
    "arrowup", "arrowdown", "arrowleft", "arrowright"
  ];

  window.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();

    if (!movementKeys.includes(key)) return;

    event.preventDefault();
    pressedKeys.add(key);
    movementHint.classList.add("hidden");
  });

  window.addEventListener("keyup", event => {
    pressedKeys.delete(event.key.toLowerCase());
  });

  window.addEventListener("blur", () => {
    pressedKeys.clear();
  });

  // Read input and advance the simulation.
  function updateSimulation(deltaTime) {
    const directionX =
      Number(pressedKeys.has("d") || pressedKeys.has("arrowright")) -
      Number(pressedKeys.has("a") || pressedKeys.has("arrowleft"));

    const directionY =
      Number(pressedKeys.has("s") || pressedKeys.has("arrowdown")) -
      Number(pressedKeys.has("w") || pressedKeys.has("arrowup"));

    physics.drive(cell, directionX, directionY);
    physics.step(rigidBodies, deltaTime, softCell);

    // A nutrient is collected only after its entire visible mask is inside
    // the cell's current deformed membrane.
    for (let index = environment.nutrients.length - 1; index >= 0; index--) {
      const nutrient = environment.nutrients[index];

      if (!physics.isBodyFullyCoveredBySoftBody(nutrient, softCell)) {
        continue;
      }

      nutrientAmounts[nutrient.type] += 1;
      environment.nutrients.splice(index, 1);

      const rigidBodyIndex = rigidBodies.indexOf(nutrient);
      if (rigidBodyIndex !== -1) {
        rigidBodies.splice(rigidBodyIndex, 1);
      }
    }

    coordinates.textContent =
      `X: ${Math.round(cell.x - 1200)} · Y: ${Math.round(cell.y - 900)}`;
  }

  // Draw the original cell image inside the current membrane outline.
  function drawCell(cameraX, cameraY) {
    const nodes = softCell.nodes;

    context.save();
    context.translate(-cameraX, -cameraY);

    // Build the current membrane path from its simulated nodes.
    context.beginPath();

    nodes.forEach((node, index) => {
      if (index === 0) {
        context.moveTo(node.x, node.y);
      } else {
        context.lineTo(node.x, node.y);
      }
    });

    context.closePath();

    // Clip the supplied cell artwork to the deforming membrane.
    context.save();
    context.clip();

    if (cellImage.complete && cellImage.naturalWidth > 0) {
      context.drawImage(
        cellImage,
        cell.x - 32,
        cell.y - 32,
        64,
        64
      );
    } else {
      context.fillStyle = "#66d8c9";
      context.fill();
    }

    context.restore();

    // Draw a subtle outline around the deformed membrane.
    context.beginPath();

    nodes.forEach((node, index) => {
      if (index === 0) {
        context.moveTo(node.x, node.y);
      } else {
        context.lineTo(node.x, node.y);
      }
    });

    context.closePath();
    context.strokeStyle = "rgba(126, 238, 218, 0.62)";
    context.lineWidth = 1.5;
    context.stroke();

    context.restore();
  }

  // Draw the environment and all visible objects.
  function renderWorld() {
    // Keep the camera centered on the cell without leaving the world.
    const cameraX = Math.max(
      0,
      Math.min(world.width - canvasWidth, cell.x - canvasWidth / 2)
    );

    const cameraY = Math.max(
      0,
      Math.min(world.height - canvasHeight, cell.y - canvasHeight / 2)
    );

    context.fillStyle = "#081923";
    context.fillRect(0, 0, canvasWidth, canvasHeight);

    // Background grid.
    const gridSpacing = 48;
    const gridOffsetX = ((-cameraX % gridSpacing) + gridSpacing) % gridSpacing;
    const gridOffsetY = ((-cameraY % gridSpacing) + gridSpacing) % gridSpacing;

    context.strokeStyle = "rgba(105, 171, 176, 0.075)";
    context.beginPath();

    for (
      let x = gridOffsetX;
      x < canvasWidth;
      x += gridSpacing
    ) {
      context.moveTo(x, 0);
      context.lineTo(x, canvasHeight);
    }

    for (
      let y = gridOffsetY;
      y < canvasHeight;
      y += gridSpacing
    ) {
      context.moveTo(0, y);
      context.lineTo(canvasWidth, y);
    }

    context.stroke();

    // Ambient particles.
    for (const particle of environment.particles) {
      const screenX = particle.x - cameraX;
      const screenY = particle.y - cameraY;

      if (
        screenX < -4 ||
        screenY < -4 ||
        screenX > canvasWidth + 4 ||
        screenY > canvasHeight + 4
      ) {
        continue;
      }

      context.fillStyle = `rgba(150, 213, 211, ${particle.alpha})`;
      context.beginPath();
      context.arc(
        screenX,
        screenY,
        particle.radius,
        0,
        Math.PI * 2
      );
      context.fill();
    }

    // Nutrients use the existing image assets loaded by generation.js.
    for (const nutrient of environment.nutrients) {
      const screenX = nutrient.x - cameraX;
      const screenY = nutrient.y - cameraY;

      if (
        screenX < -nutrient.size ||
        screenY < -nutrient.size ||
        screenX > canvasWidth + nutrient.size ||
        screenY > canvasHeight + nutrient.size
      ) {
        continue;
      }

      const image = environment.images.get(nutrient.type);

      if (image && image.complete && image.naturalWidth > 0) {
        context.drawImage(
          image,
          screenX - nutrient.size / 2,
          screenY - nutrient.size / 2,
          nutrient.size,
          nutrient.size
        );
      }
    }

    drawCell(cameraX, cameraY);
  }

  // Main animation loop.
  function animationFrame(currentTime) {
    const deltaTime = Math.min(
      (currentTime - (previousFrameTime || currentTime)) / 1000,
      1 / 30
    );

    previousFrameTime = currentTime;

    updateSimulation(deltaTime);
    renderWorld();

    window.requestAnimationFrame(animationFrame);
  }

  window.requestAnimationFrame(animationFrame);
})();