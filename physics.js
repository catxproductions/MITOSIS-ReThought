(() => {
  "use strict";

  const DEFAULT_SETTINGS = {
    acceleration: 1500,
    linearDrag: 9,
    boundaryRestitution: 0.22,
    solverIterations: 3
  };

  function create(world, options = {}) {
    const settings = { ...DEFAULT_SETTINGS, ...options };

    // Return the axis-aligned bounds of a body or sprite.
    function getBodyBounds(body) {
      const width = body.maskWidth || (body.radius || 0) * 2;
      const height = body.maskHeight || (body.radius || 0) * 2;

      return {
        left: body.x - width / 2,
        right: body.x + width / 2,
        top: body.y - height / 2,
        bottom: body.y + height / 2,
        width,
        height
      };
    }

    // Check whether a world-space point is inside a body's alpha mask.
    function isPointInsideMask(body, x, y) {
      if (!body.mask) return false;

      const bounds = getBodyBounds(body);

      if (
        x < bounds.left ||
        x >= bounds.right ||
        y < bounds.top ||
        y >= bounds.bottom
      ) {
        return false;
      }

      const maskX = Math.floor(
        ((x - bounds.left) / bounds.width) * body.mask.width
      );
      const maskY = Math.floor(
        ((y - bounds.top) / bounds.height) * body.mask.height
      );

      return Boolean(
        body.mask.data[maskY * body.mask.width + maskX]
      );
    }

    // Apply acceleration, drag, speed limits, and position integration.
    function integrateBody(body, deltaTime) {
      if (body.static) return;

      body.vx = (body.vx || 0) + (body.ax || 0) * deltaTime;
      body.vy = (body.vy || 0) + (body.ay || 0) * deltaTime;

      const drag = Math.exp(
        -(body.drag ?? settings.linearDrag) * deltaTime
      );

      body.vx *= drag;
      body.vy *= drag;

      const speed = Math.hypot(body.vx, body.vy);
      const maximumSpeed = body.maxSpeed ?? Infinity;

      if (speed > maximumSpeed) {
        body.vx = (body.vx / speed) * maximumSpeed;
        body.vy = (body.vy / speed) * maximumSpeed;
      }

      body.x += body.vx * deltaTime;
      body.y += body.vy * deltaTime;

      // Acceleration is supplied again on the next simulation step.
      body.ax = 0;
      body.ay = 0;
    }

    // Keep a body inside the simulation world's rectangular boundaries.
    function resolveWorldBoundaries(body) {
      if (body.static || body.boundary === false) return;

      const bounds = getBodyBounds(body);
      const bounce = settings.boundaryRestitution;

      if (bounds.left < 0) {
        body.x -= bounds.left;
        if (body.vx < 0) body.vx = -body.vx * bounce;
      } else if (bounds.right > world.width) {
        body.x -= bounds.right - world.width;
        if (body.vx > 0) body.vx = -body.vx * bounce;
      }

      if (bounds.top < 0) {
        body.y -= bounds.top;
        if (body.vy < 0) body.vy = -body.vy * bounce;
      } else if (bounds.bottom > world.height) {
        body.y -= bounds.bottom - world.height;
        if (body.vy > 0) body.vy = -body.vy * bounce;
      }
    }

    // Test whether two bodies overlap, using their alpha masks when available.
    function doMasksOverlap(firstBody, secondBody) {
      const firstBounds = getBodyBounds(firstBody);
      const secondBounds = getBodyBounds(secondBody);

      const left = Math.max(firstBounds.left, secondBounds.left);
      const right = Math.min(firstBounds.right, secondBounds.right);
      const top = Math.max(firstBounds.top, secondBounds.top);
      const bottom = Math.min(firstBounds.bottom, secondBounds.bottom);

      if (left >= right || top >= bottom) return false;

      // Bodies without masks use a circular fallback.
      if (!firstBody.mask || !secondBody.mask) {
        const dx = secondBody.x - firstBody.x;
        const dy = secondBody.y - firstBody.y;
        const combinedRadius =
          (firstBody.radius || 0) + (secondBody.radius || 0);

        return (
          dx * dx + dy * dy <
          combinedRadius * combinedRadius
        );
      }

      // Sample the overlapping region against both alpha masks.
      const sampleSpacing = 2;

      for (let y = top; y < bottom; y += sampleSpacing) {
        for (let x = left; x < right; x += sampleSpacing) {
          if (
            isPointInsideMask(firstBody, x, y) &&
            isPointInsideMask(secondBody, x, y)
          ) {
            return true;
          }
        }
      }

      return false;
    }

    // Resolve a collision between two ordinary rigid bodies.
    function resolveRigidCollision(firstBody, secondBody) {
      if (
        firstBody.collision === false ||
        secondBody.collision === false ||
        !doMasksOverlap(firstBody, secondBody)
      ) {
        return;
      }

      const dx = secondBody.x - firstBody.x;
      const dy = secondBody.y - firstBody.y;
      const distance = Math.hypot(dx, dy) || 1;
      const normalX = dx / distance;
      const normalY = dy / distance;

      const firstInverseMass = firstBody.static
        ? 0
        : 1 / Math.max(firstBody.mass || 1, 0.0001);

      const secondInverseMass = secondBody.static
        ? 0
        : 1 / Math.max(secondBody.mass || 1, 0.0001);

      const inverseMassTotal = firstInverseMass + secondInverseMass;
      if (inverseMassTotal === 0) return;

      // Small positional correction prevents bodies remaining overlapped.
      const separation = 1.5;

      if (!firstBody.static) {
        firstBody.x -=
          normalX * separation * firstInverseMass / inverseMassTotal;
        firstBody.y -=
          normalY * separation * firstInverseMass / inverseMassTotal;
      }

      if (!secondBody.static) {
        secondBody.x +=
          normalX * separation * secondInverseMass / inverseMassTotal;
        secondBody.y +=
          normalY * separation * secondInverseMass / inverseMassTotal;
      }

      // Apply an impulse only when the bodies are moving toward each other.
      const relativeVelocity =
        (secondBody.vx - firstBody.vx) * normalX +
        (secondBody.vy - firstBody.vy) * normalY;

      if (relativeVelocity >= 0) return;

      const impulse = (-1.3 * relativeVelocity) / inverseMassTotal;

      if (!firstBody.static) {
        firstBody.vx -= impulse * firstInverseMass * normalX;
        firstBody.vy -= impulse * firstInverseMass * normalY;
      }

      if (!secondBody.static) {
        secondBody.vx += impulse * secondInverseMass * normalX;
        secondBody.vy += impulse * secondInverseMass * normalY;
      }
    }

    // Create the deformable membrane used by the player cell.
    function createSoftBody(body, options = {}) {
      const nodeCount = options.nodes || 40;
      const radius = options.radius || body.radius || 32;

      const nodes = Array.from({ length: nodeCount }, (_, index) => {
        const angle = (index / nodeCount) * Math.PI * 2;
        const offsetX = Math.cos(angle) * radius;
        const offsetY = Math.sin(angle) * radius;

        return {
          angle,
          restX: offsetX,
          restY: offsetY,
          x: body.x + offsetX,
          y: body.y + offsetY,
          vx: 0,
          vy: 0
        };
      });

      return {
        body,
        nodes,
        radius,
        stiffness: options.stiffness ?? 0.2,
        shapeStrength: options.shapeStrength ?? 0.075,
        pressure: options.pressure ?? 0.11,
        damping: options.damping ?? 0.88
      };
    }

    // Push a membrane node out of an obstacle's occupied alpha-mask pixels.
    function resolveMembraneNodeCollision(node, obstacle) {
      if (!isPointInsideMask(obstacle, node.x, node.y)) return;

      let dx = node.x - obstacle.x;
      let dy = node.y - obstacle.y;
      const distance = Math.hypot(dx, dy) || 1;

      dx /= distance;
      dy /= distance;

      // Move outward until the node is no longer inside the obstacle mask.
      const pushDistance = 1.5;
      const maximumPushSteps = 16;

      for (
        let step = 0;
        step < maximumPushSteps &&
        isPointInsideMask(obstacle, node.x, node.y);
        step++
      ) {
        node.x += dx * pushDistance;
        node.y += dy * pushDistance;
      }

      // Remove velocity directed into the obstacle.
      const inwardVelocity = node.vx * dx + node.vy * dy;

      if (inwardVelocity < 0) {
        node.vx -= inwardVelocity * dx * 1.2;
        node.vy -= inwardVelocity * dy * 1.2;
      }
    }

    // Advance the cell membrane and resolve its contacts with rigid bodies.
    function stepSoftBody(softBody, deltaTime, obstacles) {
      const body = softBody.body;
      const nodes = softBody.nodes;
      const damping = Math.pow(softBody.damping, deltaTime * 60);

      // Shape-restoration forces pull each node toward its resting position.
      for (const node of nodes) {
        const targetX = body.x + node.restX;
        const targetY = body.y + node.restY;
        const offsetX = targetX - node.x;
        const offsetY = targetY - node.y;

        node.vx = (
          node.vx +
          offsetX * softBody.shapeStrength * 60 * deltaTime
        ) * damping;

        node.vy = (
          node.vy +
          offsetY * softBody.shapeStrength * 60 * deltaTime
        ) * damping;

        node.x += (body.vx + node.vx) * deltaTime;
        node.y += (body.vy + node.vy) * deltaTime;
      }

      // Neighboring nodes are connected by elastic membrane springs.
      const springIterations = 2;

      for (let iteration = 0; iteration < springIterations; iteration++) {
        for (let index = 0; index < nodes.length; index++) {
          const firstNode = nodes[index];
          const secondNode = nodes[(index + 1) % nodes.length];

          const restingDistance =
            2 * softBody.radius * Math.sin(Math.PI / nodes.length);

          const dx = secondNode.x - firstNode.x;
          const dy = secondNode.y - firstNode.y;
          const distance = Math.hypot(dx, dy) || 0.001;

          const stretch = (distance - restingDistance) / distance;
          const correction = stretch * softBody.stiffness * 0.5;
          const correctionX = dx * correction;
          const correctionY = dy * correction;

          firstNode.x += correctionX;
          firstNode.y += correctionY;
          secondNode.x -= correctionX;
          secondNode.y -= correctionY;
        }
      }

      // Approximate internal pressure restores the cell's resting radius.
      for (const node of nodes) {
        const dx = node.x - body.x;
        const dy = node.y - body.y;
        const distance = Math.hypot(dx, dy) || 1;
        const pressureCorrection =
          (softBody.radius - distance) * softBody.pressure;

        node.x += (dx / distance) * pressureCorrection;
        node.y += (dy / distance) * pressureCorrection;
      }

      // The cell is soft; all other simulated objects remain rigid.
      for (const node of nodes) {
        for (const obstacle of obstacles) {
          if (obstacle.collision !== false) {
            resolveMembraneNodeCollision(node, obstacle);
          }
        }

        node.x = Math.max(1, Math.min(world.width - 1, node.x));
        node.y = Math.max(1, Math.min(world.height - 1, node.y));
      }
    }

    // Check whether every occupied pixel of a nutrient is inside the soft cell.
    function isBodyFullyCoveredBySoftBody(body, softBody) {
      if (!body.mask || !softBody || softBody.nodes.length < 3) {
        return false;
      }

      const bounds = getBodyBounds(body);
      const mask = body.mask;
      const nodes = softBody.nodes;

      // A point-in-polygon test uses the current deformed cell membrane.
      function isPointInsideCell(pointX, pointY) {
        let inside = false;

        for (let current = 0, previous = nodes.length - 1;
          current < nodes.length;
          previous = current++) {
          const currentNode = nodes[current];
          const previousNode = nodes[previous];
          const crossesPoint =
            (currentNode.y > pointY) !== (previousNode.y > pointY);

          if (!crossesPoint) continue;

          const intersectionX =
            (previousNode.x - currentNode.x) *
            (pointY - currentNode.y) /
            (previousNode.y - currentNode.y) + currentNode.x;

          if (pointX < intersectionX) inside = !inside;
        }

        return inside;
      }

      // Every opaque pixel must be covered; transparent corners do not count.
      for (let maskY = 0; maskY < mask.height; maskY++) {
        for (let maskX = 0; maskX < mask.width; maskX++) {
          if (!mask.data[maskY * mask.width + maskX]) continue;

          const worldX = bounds.left +
            ((maskX + 0.5) / mask.width) * bounds.width;
          const worldY = bounds.top +
            ((maskY + 0.5) / mask.height) * bounds.height;

          if (!isPointInsideCell(worldX, worldY)) return false;
        }
      }

      return true;
    }

    // Run one complete physics frame.
    function step(bodies, deltaTime, softBody = null) {
      if (!Number.isFinite(deltaTime) || deltaTime <= 0) return;

      // Limit large frame gaps to keep the simulation stable.
      deltaTime = Math.min(deltaTime, 1 / 30);

      // The player cell is a soft body, so it is not stored in the
      // ordinary rigid-body array. Integrate its center separately.
      if (softBody && !bodies.includes(softBody.body)) {
        integrateBody(softBody.body, deltaTime);
        resolveWorldBoundaries(softBody.body);
      }

      for (const body of bodies) {
        integrateBody(body, deltaTime);
      }

      for (const body of bodies) {
        resolveWorldBoundaries(body);
      }

      for (
        let iteration = 0;
        iteration < settings.solverIterations;
        iteration++
      ) {
        for (let first = 0; first < bodies.length; first++) {
          for (let second = first + 1; second < bodies.length; second++) {
            resolveRigidCollision(bodies[first], bodies[second]);
          }
        }

        for (const body of bodies) {
          resolveWorldBoundaries(body);
        }
      }

      if (softBody) {
        stepSoftBody(softBody, deltaTime, bodies);
      }
    }

    // Convert directional input into acceleration for a body.
    function drive(body, directionX, directionY) {
      const directionLength = Math.hypot(directionX, directionY);

      body.ax = directionLength
        ? (directionX / directionLength) * settings.acceleration
        : 0;

      body.ay = directionLength
        ? (directionY / directionLength) * settings.acceleration
        : 0;
    }

    return {
      step,
      drive,
      createSoftBody,
      isPointInsideMask,
      isBodyFullyCoveredBySoftBody
    };
  }

  window.MitosisPhysics = { create };
})();