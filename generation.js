(() => {
  "use strict";

  // Nutrient types and their existing artwork.
  const NUTRIENT_TYPES = [
    { name: "glucose", image: "assets/images/cell nutrients/glucose.png" },
    { name: "fructose", image: "assets/images/cell nutrients/fructose.png" },
    { name: "aminoAcid", image: "assets/images/cell nutrients/aminoAcid.png" },
    { name: "FattyAcid", image: "assets/images/cell nutrients/FattyAcid.png" },
    { name: "oxygen", image: "assets/images/cell nutrients/oxygen.png" },
    { name: "water", image: "assets/images/cell nutrients/water.png" },
    { name: "salt", image: "assets/images/cell nutrients/salt.png" },
    { name: "vitamin", image: "assets/images/cell nutrients/vitamin.png" }
  ];

  function randomBetween(minimum, maximum) {
    return minimum + Math.random() * (maximum - minimum);
  }

  // Convert an image's alpha channel into a compact collision mask.
  function createAlphaMask(image, width, height) {
    if (!image.complete || !image.naturalWidth) {
      return null;
    }

    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = width;
    maskCanvas.height = height;

    const context = maskCanvas.getContext("2d", {
      willReadFrequently: true
    });

    context.clearRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);

    const pixels = context.getImageData(
      0,
      0,
      width,
      height
    ).data;

    const maskData = new Uint8Array(width * height);

    for (let index = 0; index < maskData.length; index++) {
      const alpha = pixels[index * 4 + 3];
      maskData[index] = alpha > 24 ? 1 : 0;
    }

    return {
      data: maskData,
      width,
      height
    };
  }

  // Create the initial nutrient and ambient-particle population.
  function create(world, nutrientCount = 110, particleCount = 150) {
    const images = new Map();
    const nutrients = [];

    // Load each nutrient image once and reuse it for every matching object.
    for (const nutrientType of NUTRIENT_TYPES) {
      const image = new Image();

      images.set(nutrientType.name, image);
      image.src = nutrientType.image;
    }

    // Generate nutrient bodies at random positions in the world.
    for (let index = 0; index < nutrientCount; index++) {
      const typeIndex = Math.floor(
        Math.random() * NUTRIENT_TYPES.length
      );

      const nutrientType = NUTRIENT_TYPES[typeIndex];
      const size = randomBetween(17, 25);

      nutrients.push({
        type: nutrientType.name,
        x: randomBetween(30, world.width - 30),
        y: randomBetween(30, world.height - 30),
        radius: size * 0.5,
        maskWidth: size,
        maskHeight: size,
        mask: null,
        size,
        vx: randomBetween(-5, 5),
        vy: randomBetween(-5, 5),
        mass: 0.35,
        restitution: 0.22
      });
    }

    // Build each nutrient's collision mask after its image has loaded.
    for (const nutrient of nutrients) {
      const image = images.get(nutrient.type);

      function buildNutrientMask() {
        const maskSize = Math.max(2, Math.ceil(nutrient.size));

        nutrient.mask = createAlphaMask(
          image,
          maskSize,
          maskSize
        );
      }

      if (image.complete) {
        buildNutrientMask();
      } else {
        image.addEventListener("load", buildNutrientMask, {
          once: true
        });
      }
    }

    // Ambient particles are visual objects with no collision response.
    const particles = Array.from(
      { length: particleCount },
      () => ({
        x: randomBetween(0, world.width),
        y: randomBetween(0, world.height),
        radius: randomBetween(0.7, 2.1),
        alpha: randomBetween(0.12, 0.42),
        vx: randomBetween(-10, 10),
        vy: randomBetween(-10, 10),
        drag: 0,
        boundary: false,
        collision: false,
        mass: 0.01
      })
    );

    return {
      nutrients,
      particles,
      images,
      createAlphaMask
    };
  }

  window.MitosisGeneration = { create };
})();