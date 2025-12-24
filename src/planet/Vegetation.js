import * as THREE from 'three';
import { createNoise3D } from 'simplex-noise';

const vegNoise = createNoise3D();

function fbm(x, y, z, octaves = 3) {
  let value = 0;
  let amplitude = 1;
  let frequency = 1;
  let maxValue = 0;

  for (let i = 0; i < octaves; i++) {
    value += amplitude * vegNoise(x * frequency, y * frequency, z * frequency);
    maxValue += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }

  return value / maxValue;
}

function createTreeGeometry() {
  const group = new THREE.Group();

  // Tree trunk
  const trunkGeo = new THREE.CylinderGeometry(0.3, 0.5, 4, 6);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x4a3728,
    roughness: 0.9
  });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 2;

  // Tree foliage (cone shape)
  const foliageGeo = new THREE.ConeGeometry(2.5, 6, 8);
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x1a472a,
    roughness: 0.8
  });
  const foliage = new THREE.Mesh(foliageGeo, foliageMat);
  foliage.position.y = 6;

  // Merge into single geometry for instancing
  const mergedGeo = new THREE.BufferGeometry();

  // Simple approach: create a combined mesh
  return { trunk, foliage, trunkMat, foliageMat };
}

export function createVegetation(planetRadius, planet) {
  const vegetationGroup = new THREE.Group();

  // Create tree instances using InstancedMesh for performance
  const treeCount = 3000;

  // Trunk instances
  const trunkGeo = new THREE.CylinderGeometry(0.3, 0.5, 4, 6);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x4a3728,
    roughness: 0.9
  });
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;

  // Foliage instances
  const foliageGeo = new THREE.ConeGeometry(2.5, 6, 8);
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x1a472a,
    roughness: 0.8
  });
  const foliageMesh = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
  foliageMesh.castShadow = true;

  const dummy = new THREE.Object3D();
  let instanceIndex = 0;

  // Place trees based on biome (avoid ocean, desert, ice caps)
  for (let i = 0; i < treeCount * 3 && instanceIndex < treeCount; i++) {
    // Random position on sphere
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);

    const x = Math.sin(phi) * Math.cos(theta);
    const y = Math.cos(phi);
    const z = Math.sin(phi) * Math.sin(theta);

    // Check biome suitability
    const absLat = Math.abs(y);

    // Skip polar regions (ice caps)
    if (absLat > 0.7) continue;

    // Skip equatorial deserts (based on noise)
    const moisture = (fbm(x * 3 + 100, y * 3, z * 3 + 100) + 1) / 2;
    if (absLat < 0.3 && moisture < 0.5) continue;

    // Get terrain height
    const terrainNoise = fbm(x * 2, y * 2, z * 2, 4);
    const elevation = (terrainNoise + 1) / 2;

    // Skip ocean (low elevation) and high mountains
    if (elevation < 0.4 || elevation > 0.6) continue;

    // Tree density based on moisture and position
    const density = fbm(x * 10, y * 10, z * 10);
    if (density < 0.2) continue;

    // Position on planet surface
    const surfaceRadius = planetRadius * 1.0 + elevation * planetRadius * 0.05;
    const pos = new THREE.Vector3(x, y, z).multiplyScalar(surfaceRadius);

    // Calculate orientation (up = normal to sphere surface)
    const up = pos.clone().normalize();
    const randomRotation = Math.random() * Math.PI * 2;

    // Create rotation matrix to orient tree perpendicular to surface
    const quaternion = new THREE.Quaternion();
    quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);

    // Add random rotation around the up axis
    const rotQuat = new THREE.Quaternion();
    rotQuat.setFromAxisAngle(up, randomRotation);
    quaternion.multiply(rotQuat);

    // Random scale variation
    const scale = 0.8 + Math.random() * 0.6;

    // Set trunk transform
    dummy.position.copy(pos);
    dummy.position.add(up.clone().multiplyScalar(2 * scale));
    dummy.quaternion.copy(quaternion);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(instanceIndex, dummy.matrix);

    // Set foliage transform (offset up from trunk)
    dummy.position.copy(pos);
    dummy.position.add(up.clone().multiplyScalar(6 * scale));
    dummy.updateMatrix();
    foliageMesh.setMatrixAt(instanceIndex, dummy.matrix);

    // Vary foliage color slightly
    const colorVariation = new THREE.Color();
    colorVariation.setHSL(0.35 + Math.random() * 0.05, 0.5 + Math.random() * 0.2, 0.2 + Math.random() * 0.1);
    foliageMesh.setColorAt(instanceIndex, colorVariation);

    instanceIndex++;
  }

  // Update instance counts to actual placed trees
  trunkMesh.count = instanceIndex;
  foliageMesh.count = instanceIndex;

  trunkMesh.instanceMatrix.needsUpdate = true;
  foliageMesh.instanceMatrix.needsUpdate = true;
  if (foliageMesh.instanceColor) {
    foliageMesh.instanceColor.needsUpdate = true;
  }

  vegetationGroup.add(trunkMesh);
  vegetationGroup.add(foliageMesh);

  console.log(`Placed ${instanceIndex} trees`);

  return vegetationGroup;
}

export function updateVegetation(vegetation, elapsed) {
  // Subtle group sway to simulate wind (very gentle)
  vegetation.rotation.y = Math.sin(elapsed * 0.1) * 0.001;
  vegetation.rotation.x = Math.cos(elapsed * 0.08) * 0.0005;
}
