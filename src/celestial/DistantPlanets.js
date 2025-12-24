import * as THREE from 'three';
import { createNoise3D } from 'simplex-noise';

const planetNoise = createNoise3D();

function createPlanetAtmosphere(radius, position, color) {
  const atmGeo = new THREE.SphereGeometry(radius * 1.15, 32, 32);
  const atmMat = new THREE.ShaderMaterial({
    uniforms: {
      glowColor: { value: color }
    },
    vertexShader: `
      varying vec3 vNormal;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 glowColor;
      varying vec3 vNormal;
      void main() {
        float intensity = pow(0.7 - dot(vNormal, vec3(0, 0, 1.0)), 2.0);
        gl_FragColor = vec4(glowColor, intensity * 0.6);
      }
    `,
    transparent: true,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const atm = new THREE.Mesh(atmGeo, atmMat);
  atm.position.copy(position);
  return atm;
}

function createDistantPlanet(radius, distance, position, colorScheme) {
  const geometry = new THREE.IcosahedronGeometry(radius, 32);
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

    // Simple terrain variation
    const noise = planetNoise(nx * 3 + position.x, ny * 3 + position.y, nz * 3 + position.z);

    // Apply color based on scheme
    let r, g, b;
    switch (colorScheme) {
      case 'gas_giant':
        // Jupiter-like bands
        const band = Math.sin(ny * 10 + noise * 2) * 0.5 + 0.5;
        r = 0.8 + band * 0.15;
        g = 0.6 + band * 0.2;
        b = 0.4 + band * 0.1;
        break;
      case 'ice_giant':
        // Neptune-like blue
        r = 0.3 + noise * 0.1;
        g = 0.5 + noise * 0.15;
        b = 0.8 + noise * 0.1;
        break;
      case 'mars_like':
        // Red/orange rocky
        r = 0.7 + noise * 0.2;
        g = 0.35 + noise * 0.1;
        b = 0.2 + noise * 0.1;
        break;
      default:
        r = g = b = 0.5;
    }

    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.7,
    metalness: 0.0
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);

  return mesh;
}

function createRings(innerRadius, outerRadius, position) {
  const geometry = new THREE.RingGeometry(innerRadius, outerRadius, 64);
  const colors = new Float32Array(geometry.attributes.position.count * 3);

  for (let i = 0; i < geometry.attributes.position.count; i++) {
    const x = geometry.attributes.position.getX(i);
    const y = geometry.attributes.position.getY(i);
    const dist = Math.sqrt(x * x + y * y);
    const t = (dist - innerRadius) / (outerRadius - innerRadius);

    // Ring bands
    const band = Math.sin(t * 30) * 0.3 + 0.7;
    const gap = Math.sin(t * 100) > 0.8 ? 0.3 : 1.0;

    colors[i * 3] = 0.8 * band * gap;
    colors[i * 3 + 1] = 0.75 * band * gap;
    colors[i * 3 + 2] = 0.65 * band * gap;
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide
  });

  const rings = new THREE.Mesh(geometry, material);
  rings.position.copy(position);
  rings.rotation.x = Math.PI / 2 - 0.3;

  return rings;
}

function createComet() {
  const cometGroup = new THREE.Group();

  // Comet nucleus
  const nucleusGeo = new THREE.SphereGeometry(50, 16, 16);
  const nucleusMat = new THREE.MeshBasicMaterial({ color: 0xccddff });
  const nucleus = new THREE.Mesh(nucleusGeo, nucleusMat);
  cometGroup.add(nucleus);

  // Comet coma (bright halo)
  const comaGeo = new THREE.SphereGeometry(120, 16, 16);
  const comaMat = new THREE.ShaderMaterial({
    uniforms: {},
    vertexShader: `
      varying vec3 vNormal;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      void main() {
        float intensity = pow(0.6 - dot(vNormal, vec3(0, 0, 1.0)), 2.0);
        gl_FragColor = vec4(0.8, 0.9, 1.0, intensity * 0.8);
      }
    `,
    transparent: true,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const coma = new THREE.Mesh(comaGeo, comaMat);
  cometGroup.add(coma);

  // Comet tail (dust and ion tails)
  const tailCount = 200;
  const tailGeo = new THREE.BufferGeometry();
  const tailPositions = new Float32Array(tailCount * 3);
  const tailColors = new Float32Array(tailCount * 3);

  for (let i = 0; i < tailCount; i++) {
    const t = i / tailCount;
    const spread = t * 2000;
    tailPositions[i * 3] = -t * 5000 + (Math.random() - 0.5) * spread;
    tailPositions[i * 3 + 1] = (Math.random() - 0.5) * spread * 0.3;
    tailPositions[i * 3 + 2] = (Math.random() - 0.5) * spread * 0.3;

    const alpha = 1.0 - t;
    tailColors[i * 3] = 0.8 * alpha;
    tailColors[i * 3 + 1] = 0.9 * alpha;
    tailColors[i * 3 + 2] = 1.0 * alpha;
  }

  tailGeo.setAttribute('position', new THREE.BufferAttribute(tailPositions, 3));
  tailGeo.setAttribute('color', new THREE.BufferAttribute(tailColors, 3));

  const tailMat = new THREE.PointsMaterial({
    size: 30,
    vertexColors: true,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const tail = new THREE.Points(tailGeo, tailMat);
  cometGroup.add(tail);

  return cometGroup;
}

export function createDistantPlanets() {
  const group = new THREE.Group();

  // Gas giant (Jupiter-like) with rings
  const gasGiantPos = new THREE.Vector3(20000, 5000, -15000);
  const gasGiant = createDistantPlanet(800, 25000, gasGiantPos, 'gas_giant');
  group.add(gasGiant);

  // Atmosphere for gas giant
  const gasAtm = createPlanetAtmosphere(800, gasGiantPos, new THREE.Color(0.9, 0.7, 0.5));
  group.add(gasAtm);

  // Rings for gas giant
  const rings = createRings(1000, 1800, gasGiantPos);
  group.add(rings);
  group.userData.rings = rings;

  // Ice giant (Neptune-like)
  const iceGiantPos = new THREE.Vector3(-25000, -3000, -20000);
  const iceGiant = createDistantPlanet(500, 30000, iceGiantPos, 'ice_giant');
  group.add(iceGiant);

  // Atmosphere for ice giant
  const iceAtm = createPlanetAtmosphere(500, iceGiantPos, new THREE.Color(0.3, 0.5, 1.0));
  group.add(iceAtm);

  // Mars-like planet
  const marsPos = new THREE.Vector3(-15000, 8000, 20000);
  const marsLike = createDistantPlanet(300, 18000, marsPos, 'mars_like');
  group.add(marsLike);

  // Thin atmosphere for Mars
  const marsAtm = createPlanetAtmosphere(300, marsPos, new THREE.Color(0.8, 0.4, 0.3));
  group.add(marsAtm);

  // Add comet
  const comet = createComet();
  comet.position.set(-30000, 10000, 25000);
  comet.lookAt(0, 0, 0);
  group.add(comet);
  group.userData.comet = comet;

  group.userData.planets = [gasGiant, iceGiant, marsLike];

  return group;
}

export function updateDistantPlanets(group, elapsed) {
  // Slow rotation of distant planets
  group.userData.planets.forEach((planet, i) => {
    planet.rotation.y = elapsed * (0.01 + i * 0.005);
  });

  // Rotate rings
  if (group.userData.rings) {
    group.userData.rings.rotation.z = elapsed * 0.02;
  }

  // Move comet slowly across the sky
  if (group.userData.comet) {
    const cometAngle = elapsed * 0.003;
    const cometDist = 35000;
    group.userData.comet.position.x = Math.cos(cometAngle) * cometDist;
    group.userData.comet.position.z = Math.sin(cometAngle) * cometDist;
    group.userData.comet.position.y = 10000 + Math.sin(cometAngle * 0.5) * 5000;
    group.userData.comet.lookAt(0, 0, 0);
  }
}
