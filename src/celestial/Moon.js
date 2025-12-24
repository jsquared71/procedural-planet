import * as THREE from 'three';
import { createNoise3D } from 'simplex-noise';

const moonNoise = createNoise3D();

function fbm(x, y, z, octaves = 4) {
  let value = 0;
  let amplitude = 1;
  let frequency = 1;
  let maxValue = 0;

  for (let i = 0; i < octaves; i++) {
    value += amplitude * moonNoise(x * frequency, y * frequency, z * frequency);
    maxValue += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }

  return value / maxValue;
}

export function createMoon(planetRadius) {
  const moonGroup = new THREE.Group();

  const moonRadius = planetRadius * 0.27;
  const moonDistance = planetRadius * 8;

  // Create moon geometry with craters
  const geometry = new THREE.IcosahedronGeometry(moonRadius, 64);
  const positions = geometry.attributes.position;
  const colors = new Float32Array(positions.count * 3);

  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);

    const length = Math.sqrt(x * x + y * y + z * z);
    const nx = x / length;
    const ny = y / length;
    const nz = z / length;

    // Base terrain noise
    const terrain = fbm(nx * 2, ny * 2, nz * 2, 5) * 0.5;

    // Crater generation
    let craterDepth = 0;
    const craterSeeds = [
      { x: 0.3, y: 0.5, z: 0.2, size: 0.15, depth: 0.02 },
      { x: -0.4, y: 0.3, z: 0.5, size: 0.2, depth: 0.025 },
      { x: 0.6, y: -0.2, z: 0.3, size: 0.12, depth: 0.015 },
      { x: -0.2, y: -0.6, z: 0.4, size: 0.18, depth: 0.02 },
      { x: 0.1, y: 0.7, z: -0.3, size: 0.1, depth: 0.012 },
      { x: -0.5, y: 0.1, z: -0.5, size: 0.25, depth: 0.03 },
      { x: 0.4, y: -0.5, z: -0.4, size: 0.14, depth: 0.018 },
      { x: -0.3, y: -0.3, z: -0.6, size: 0.16, depth: 0.02 }
    ];

    for (const crater of craterSeeds) {
      const dist = Math.sqrt(
        Math.pow(nx - crater.x, 2) +
        Math.pow(ny - crater.y, 2) +
        Math.pow(nz - crater.z, 2)
      );

      if (dist < crater.size) {
        const t = dist / crater.size;
        // Crater profile: rim, then depression
        const profile = t < 0.8 ?
          -crater.depth * Math.pow(1 - t / 0.8, 2) :
          crater.depth * 0.3 * Math.pow((t - 0.8) / 0.2, 2);
        craterDepth += profile;
      }
    }

    // Small craters from noise
    const smallCraters = Math.max(0, fbm(nx * 15, ny * 15, nz * 15, 3) - 0.3) * 0.01;

    const displacement = (terrain * 0.02 + craterDepth - smallCraters) * moonRadius;
    const newRadius = moonRadius + displacement;

    positions.setX(i, nx * newRadius);
    positions.setY(i, ny * newRadius);
    positions.setZ(i, nz * newRadius);

    // Moon coloring - grey with darker maria
    const baseGrey = 0.6 + terrain * 0.2;
    const mariaFactor = smoothstep(0.3, 0.5, terrain);

    const r = baseGrey * (0.9 - mariaFactor * 0.3);
    const g = baseGrey * (0.9 - mariaFactor * 0.25);
    const b = baseGrey * (0.9 - mariaFactor * 0.2);

    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0.0
  });

  const moonMesh = new THREE.Mesh(geometry, material);
  moonMesh.castShadow = true;

  // Position moon
  moonMesh.position.set(moonDistance, moonDistance * 0.3, moonDistance * 0.5);

  moonGroup.add(moonMesh);
  moonGroup.userData.moonMesh = moonMesh;
  moonGroup.userData.moonDistance = moonDistance;

  return moonGroup;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function updateMoon(moonGroup, elapsed) {
  // Slow orbit around planet
  const orbitSpeed = 0.02;
  const distance = moonGroup.userData.moonDistance;

  const angle = elapsed * orbitSpeed;
  moonGroup.userData.moonMesh.position.x = Math.cos(angle) * distance;
  moonGroup.userData.moonMesh.position.z = Math.sin(angle) * distance;
  moonGroup.userData.moonMesh.position.y = Math.sin(angle * 0.5) * distance * 0.3;

  // Slow rotation
  moonGroup.userData.moonMesh.rotation.y = elapsed * 0.01;
}
