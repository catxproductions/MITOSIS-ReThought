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
    nutrientTypes.forEach(type => {
      const image = new Image();
      image.src = type.image;
      images.set(type.name, image);
    });

    const nutrients = Array.from({ length: nutrientCount }, () => {
      const type = nutrientTypes[Math.floor(Math.random() * nutrientTypes.length)];
      return {
        type: type.name,
        x: random(30, world.width - 30),
        y: random(30, world.height - 30),
        size: random(17, 25),
        driftX: random(-5, 5),
        driftY: random(-5, 5),
        phase: random(0, Math.PI * 2)
      };
    });

    const particles = Array.from({ length: particleCount }, () => ({
      x: random(0, world.width),
      y: random(0, world.height),
      radius: random(0.7, 2.1),
      alpha: random(0.12, 0.42),
      driftX: random(-10, 10),
      driftY: random(-10, 10),
      phase: random(0, Math.PI * 2)
    }));

    function update(dt) {
      for (const item of nutrients) {
        item.x += item.driftX * dt;
        item.y += item.driftY * dt;
        if (item.x < 15 || item.x > world.width - 15) item.driftX *= -1;
        if (item.y < 15 || item.y > world.height - 15) item.driftY *= -1;
      }
      for (const particle of particles) {
        particle.x += particle.driftX * dt;
        particle.y += particle.driftY * dt;
        if (particle.x < 0) particle.x = world.width;
        if (particle.x > world.width) particle.x = 0;
        if (particle.y < 0) particle.y = world.height;
        if (particle.y > world.height) particle.y = 0;
      }
    }
    return { nutrients, particles, images, update };
  }
  window.MitosisGeneration = { create };
})();