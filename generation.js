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
  function alphaMask(image, width, height) {
    if (!image.complete || !image.naturalWidth) return null;
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.clearRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height).data;
    const data = new Uint8Array(width * height);
    for (let i = 0; i < data.length; i++) data[i] = pixels[i * 4 + 3] > 24 ? 1 : 0;
    return { data, width, height };
  }
  function create(world, nutrientCount = 110, particleCount = 150) {
    const images = new Map(), nutrients = [];
    for (const type of nutrientTypes) {
      const image = new Image();
      images.set(type.name, image);
      image.src = type.image;
    }
    for (let i = 0; i < nutrientCount; i++) {
      const type = nutrientTypes[Math.floor(Math.random() * nutrientTypes.length)];
      const size = random(17, 25);
      const body = { type: type.name, x: random(30, world.width - 30), y: random(30, world.height - 30),
        radius: size * 0.5, maskWidth: size, maskHeight: size, mask: null, size,
        vx: random(-5, 5), vy: random(-5, 5), mass: 0.35, restitution: 0.22 };
      nutrients.push(body);
    }
    for (const nutrient of nutrients) {
      const image = images.get(nutrient.type);
      const buildMask = () => { nutrient.mask = alphaMask(image, Math.max(2, Math.ceil(nutrient.size)), Math.max(2, Math.ceil(nutrient.size))); };
      if (image.complete) buildMask();
      else image.addEventListener("load", buildMask, { once: true });
    }
    const particles = Array.from({ length: particleCount }, () => ({
      x: random(0, world.width), y: random(0, world.height), radius: random(0.7, 2.1),
      alpha: random(0.12, 0.42), vx: random(-10, 10), vy: random(-10, 10),
      drag: 0, boundary: false, collision: false, mass: 0.01
    }));
    return { nutrients, particles, images, alphaMask };
  }
  window.MitosisGeneration = { create };
})();