import * as THREE from 'three';
import { createNoise3D } from 'simplex-noise';

const noise3D = createNoise3D();
const detailNoise = createNoise3D();

// FBM noise for terrain
function fbm(x, y, z, octaves = 6, lacunarity = 2.0, gain = 0.5) {
  let value = 0;
  let amplitude = 1;
  let frequency = 1;
  let maxValue = 0;

  for (let i = 0; i < octaves; i++) {
    value += amplitude * noise3D(x * frequency, y * frequency, z * frequency);
    maxValue += amplitude;
    amplitude *= gain;
    frequency *= lacunarity;
  }

  return value / maxValue;
}

// Ridged noise for mountains
function ridgedNoise(x, y, z, octaves = 4) {
  let value = 0;
  let amplitude = 1;
  let frequency = 1;
  let maxValue = 0;

  for (let i = 0; i < octaves; i++) {
    let n = 1 - Math.abs(noise3D(x * frequency, y * frequency, z * frequency));
    n = n * n;
    value += amplitude * n;
    maxValue += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }

  return value / maxValue;
}

// Smooth interpolation
function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Get biome color based on elevation and latitude
function getBiomeColor(elevation, latitude, moisture, detailVal) {
  const absLat = Math.abs(latitude);
  const color = new THREE.Color();

  // Ice caps at poles
  if (absLat > 0.72) {
    const iceFactor = smoothstep(0.72, 0.85, absLat);
    // Ice with subtle blue tint
    const iceBase = new THREE.Color(0.92, 0.95, 0.98);
    const iceHighlight = new THREE.Color(1.0, 1.0, 1.0);
    color.lerpColors(iceBase, iceHighlight, iceFactor + detailVal * 0.1);
    return color;
  }

  // Snow on high mountains
  if (elevation > 0.65) {
    const snowFactor = smoothstep(0.65, 0.8, elevation);
    const rockColor = new THREE.Color(0.42, 0.38, 0.32);
    const snowColor = new THREE.Color(0.96, 0.97, 0.99);
    color.lerpColors(rockColor, snowColor, snowFactor);
    // Add variation
    color.r += detailVal * 0.02;
    color.g += detailVal * 0.02;
    color.b += detailVal * 0.02;
    return color;
  }

  // Rocky mountains
  if (elevation > 0.45) {
    const rockFactor = smoothstep(0.45, 0.65, elevation);
    const lowerRock = new THREE.Color(0.35, 0.32, 0.28);
    const upperRock = new THREE.Color(0.48, 0.44, 0.38);
    color.lerpColors(lowerRock, upperRock, rockFactor);
    color.r += detailVal * 0.03;
    color.g += detailVal * 0.025;
    color.b += detailVal * 0.02;
    return color;
  }

  // Beach/shoreline
  if (elevation < 0.08) {
    const beachFactor = elevation / 0.08;
    const wetSand = new THREE.Color(0.65, 0.55, 0.4);
    const drySand = new THREE.Color(0.82, 0.75, 0.58);
    color.lerpColors(wetSand, drySand, beachFactor);
    return color;
  }

  // Main biomes based on latitude and moisture
  if (absLat < 0.25) {
    // Tropical zone
    if (moisture > 0.55) {
      // Tropical rainforest - lush green
      color.setRGB(0.12 + detailVal * 0.04, 0.38 + detailVal * 0.05, 0.12 + detailVal * 0.02);
    } else if (moisture > 0.35) {
      // Tropical savanna
      color.setRGB(0.55 + detailVal * 0.05, 0.52 + detailVal * 0.04, 0.25);
    } else {
      // Desert
      const desertBase = new THREE.Color(0.85, 0.72, 0.48);
      const desertDark = new THREE.Color(0.75, 0.6, 0.38);
      color.lerpColors(desertBase, desertDark, detailVal * 0.5 + 0.25);
    }
  } else if (absLat < 0.5) {
    // Temperate zone
    if (moisture > 0.5) {
      // Temperate forest
      color.setRGB(0.15 + detailVal * 0.04, 0.42 + detailVal * 0.06, 0.15 + detailVal * 0.03);
    } else if (moisture > 0.3) {
      // Grassland
      color.setRGB(0.45 + detailVal * 0.05, 0.55 + detailVal * 0.05, 0.25 + detailVal * 0.02);
    } else {
      // Steppe/semi-arid
      color.setRGB(0.65 + detailVal * 0.04, 0.58 + detailVal * 0.03, 0.38);
    }
  } else if (absLat < 0.72) {
    // Subpolar/boreal zone
    if (moisture > 0.4) {
      // Boreal forest (taiga)
      color.setRGB(0.18 + detailVal * 0.03, 0.35 + detailVal * 0.04, 0.22 + detailVal * 0.03);
    } else {
      // Tundra
      color.setRGB(0.4 + detailVal * 0.04, 0.45 + detailVal * 0.04, 0.35 + detailVal * 0.03);
    }
  }

  // Elevation-based darkening for hills
  const hillShade = 1.0 - (elevation - 0.1) * 0.2;
  color.multiplyScalar(hillShade);

  return color;
}

export function createPlanet(radius) {
  const geometry = new THREE.IcosahedronGeometry(radius, 128);
  const positions = geometry.attributes.position;
  const colors = new Float32Array(positions.count * 3);

  const heightScale = radius * 0.08;
  const seaLevel = radius * 0.995;

  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);

    const length = Math.sqrt(x * x + y * y + z * z);
    const nx = x / length;
    const ny = y / length;
    const nz = z / length;

    // Calculate latitude (y-component of normalized position)
    const latitude = ny;

    // Generate terrain height using multiple noise layers
    const continentNoise = fbm(nx * 0.5, ny * 0.5, nz * 0.5, 4, 2, 0.6);
    const mountainNoise = ridgedNoise(nx * 2, ny * 2, nz * 2, 5) * 0.5;
    const detailNoise1 = fbm(nx * 8, ny * 8, nz * 8, 4, 2, 0.5) * 0.15;
    const fineDetail = fbm(nx * 20, ny * 20, nz * 20, 3, 2, 0.5) * 0.05;

    // Combine noises
    let height = continentNoise * 0.6 + mountainNoise * 0.3 + detailNoise1 + fineDetail;

    // Normalize height
    height = (height + 1) / 2;

    // Create continental shelves
    if (height < 0.35) {
      height = height * 0.3;
    } else {
      height = 0.35 * 0.3 + (height - 0.35) * 1.2;
    }

    // Ice caps push terrain down at poles
    const absLat = Math.abs(latitude);
    if (absLat > 0.7) {
      const iceFactor = (absLat - 0.7) / 0.3;
      height = height * (1 - iceFactor * 0.3) + iceFactor * 0.4;
    }

    // Calculate moisture for biomes
    const moisture = (fbm(nx * 3 + 100, ny * 3, nz * 3 + 100, 3) + 1) / 2;

    // Detail value for color variation
    const detailVal = (detailNoise(nx * 15 + 50, ny * 15 + 50, nz * 15 + 50) + 1) / 2;

    // Displace vertex
    const displacement = Math.max(0, height - 0.1) * heightScale;
    const newRadius = seaLevel + displacement;

    positions.setX(i, nx * newRadius);
    positions.setY(i, ny * newRadius);
    positions.setZ(i, nz * newRadius);

    // Get biome color
    const color = getBiomeColor(height, latitude, moisture, detailVal);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.0,
    flatShading: false
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.radius = radius;
  mesh.userData.seaLevel = seaLevel;

  return mesh;
}

export function updatePlanet(planet, elapsed) {
  // Planet can rotate slowly
  // planet.rotation.y = elapsed * 0.01;
}

export function getTerrainHeight(planet, position) {
  const radius = planet.userData.radius;
  const direction = position.clone().normalize();

  // Raycast to find terrain height
  const raycaster = new THREE.Raycaster();
  raycaster.set(direction.multiplyScalar(radius * 2), direction.clone().negate());

  const intersects = raycaster.intersectObject(planet);
  if (intersects.length > 0) {
    return intersects[0].point.length();
  }

  return planet.userData.seaLevel;
}
