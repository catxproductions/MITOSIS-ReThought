(() => {
  "use strict";
  const nutrientTypes = [
    { name: "glucose", image: "assets/images/cell nutrients/glucose.png" },
    { name: "fructose", image: "assets/images/cell nutrients/fructose.png" },
    { name: "aminoAcid", image: "assets/images/cell nutrients/aminoAcid.png" },
    { name: "FattyAcid", image: "assets/images/cell nutrients/FattyAcid.png" },
    { name: "oxygen", image: "assets/images/cell nutrients/oxygen.png" },
    { name: "water", image: "assets/images/cell nutrients/water.png" },
    { name: "salt", image: "assets/images/cell nutrients/salt.png" },
    { name: "vitamin", image: "assets/images/cell nutrients/vitamin.png" }
  ];
  const random = (min, max) => min + Math.random() * (max - min);
  function create(world, nutrientCount = 110, particleCount = 150) {
    const images = new Map();
    for (const type of nutrientTypes) {
      const image = new Image();
      image.src = type.image;
      images.set(type.name, image);
    }
    // Generation creates entities only. physics.js owns their movement and collisions.
    const nutrients = Array.from({ length: nutrientCount }, () => {
      const type = nutrientTypes[Math.floor(Math.random() * nutrientTypes.length)];
      const size = random(17, 25);
      return { type: type.name, x: random(30, world.width - 30), y: random(30, world.height - 30),
        radius: size * 0.38, size, vx: random(-5, 5), vy: random(-5, 5), mass: 0.35, restitution: 0.22 };
    });
    const particles = Array.from({ length: particleCount }, () => ({
      x: random(0, world.width), y: random(0, world.height), radius: random(0.7, 2.1),
      alpha: random(0.12, 0.42), vx: random(-10, 10), vy: random(-10, 10),
      drag: 0, boundary: false, collision: false, mass: 0.01
    }));
    return { nutrients, particles, images };
  }
  window.MitosisGeneration = { create };
})();