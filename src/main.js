import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import GUI from 'lil-gui';

import { createPlanet, updatePlanet } from './planet/Planet.js';
import { createAtmosphere, updateAtmosphere } from './atmosphere/Atmosphere.js';
import { createClouds, updateClouds } from './atmosphere/Clouds.js';
import { createAurora, updateAurora } from './atmosphere/Aurora.js';
import { createSky, updateSky } from './atmosphere/Sky.js';
import { createStarfield, updateStarfield } from './celestial/Starfield.js';
import { createMoon, updateMoon } from './celestial/Moon.js';
import { createDistantPlanets, updateDistantPlanets } from './celestial/DistantPlanets.js';
import { createSun, updateSun } from './celestial/Sun.js';
import { createSatellites, updateSatellites } from './celestial/Satellites.js';
import { createOcean, updateOcean } from './planet/Ocean.js';
import { createVegetation, updateVegetation } from './planet/Vegetation.js';
import { createCityLights, updateCityLights } from './planet/CityLights.js';
import { PlayerController } from './player/PlayerController.js';

// Scene setup
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x88aacc, 0.00003);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

// Configuration
const config = {
  planetRadius: 1000,
  dayNightSpeed: 0.02,
  timeOfDay: 0,
  playerMode: false
};

// Create lens dust overlay for cinematic effect
const lensDustOverlay = document.createElement('div');
lensDustOverlay.id = 'lens-dust';
lensDustOverlay.style.cssText = `
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  background: radial-gradient(ellipse at center,
    rgba(255,255,255,0) 0%,
    rgba(255,255,255,0) 60%,
    rgba(100,80,60,0.03) 100%);
  mix-blend-mode: screen;
  z-index: 100;
`;
document.body.appendChild(lensDustOverlay);

// Cinematic vignette overlay
const vignetteOverlay = document.createElement('div');
vignetteOverlay.id = 'vignette';
vignetteOverlay.style.cssText = `
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  background: radial-gradient(ellipse at center,
    rgba(0,0,0,0) 0%,
    rgba(0,0,0,0) 50%,
    rgba(0,0,0,0.15) 80%,
    rgba(0,0,0,0.35) 100%);
  z-index: 99;
`;
document.body.appendChild(vignetteOverlay);

// Lighting - Sun
const sunLight = new THREE.DirectionalLight(0xfffaf0, 2.5);
sunLight.position.set(5000, 2000, 3000);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 100;
sunLight.shadow.camera.far = 10000;
sunLight.shadow.camera.left = -2000;
sunLight.shadow.camera.right = 2000;
sunLight.shadow.camera.top = 2000;
sunLight.shadow.camera.bottom = -2000;
scene.add(sunLight);

const ambientLight = new THREE.AmbientLight(0x404060, 0.3);
scene.add(ambientLight);

// Create all objects
const planetGroup = new THREE.Group();
scene.add(planetGroup);

const planet = createPlanet(config.planetRadius);
planetGroup.add(planet);

const ocean = createOcean(config.planetRadius);
planetGroup.add(ocean);

const atmosphere = createAtmosphere(config.planetRadius);
planetGroup.add(atmosphere);

const clouds = createClouds(config.planetRadius);
planetGroup.add(clouds);

const aurora = createAurora(config.planetRadius);
planetGroup.add(aurora);

const vegetation = createVegetation(config.planetRadius, planet);
planetGroup.add(vegetation);

const cityLights = createCityLights(config.planetRadius);
planetGroup.add(cityLights);

const sky = createSky(config.planetRadius);
planetGroup.add(sky);

const starfield = createStarfield();
scene.add(starfield);

const moon = createMoon(config.planetRadius);
scene.add(moon);

const distantPlanets = createDistantPlanets();
scene.add(distantPlanets);

const sun = createSun();
scene.add(sun);

const satellites = createSatellites(config.planetRadius);
scene.add(satellites);

// Space dust particles near camera
const dustCount = 300;
const dustGeo = new THREE.BufferGeometry();
const dustPositions = new Float32Array(dustCount * 3);
for (let i = 0; i < dustCount; i++) {
  dustPositions[i * 3] = (Math.random() - 0.5) * 2000;
  dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 2000;
  dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 2000;
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
const dustMat = new THREE.PointsMaterial({
  size: 1.5,
  color: 0xaaaaaa,
  transparent: true,
  opacity: 0.4,
  depthWrite: false
});
const spaceDust = new THREE.Points(dustGeo, dustMat);
scene.add(spaceDust);

// Debris ring around planet (like a faint ring system)
const debrisCount = 5000;
const debrisGeo = new THREE.BufferGeometry();
const debrisPositions = new Float32Array(debrisCount * 3);
const debrisColors = new Float32Array(debrisCount * 3);
const innerRadius = config.planetRadius * 1.3;
const outerRadius = config.planetRadius * 1.8;

for (let i = 0; i < debrisCount; i++) {
  const angle = Math.random() * Math.PI * 2;
  const radius = innerRadius + Math.random() * (outerRadius - innerRadius);
  const height = (Math.random() - 0.5) * config.planetRadius * 0.05;

  debrisPositions[i * 3] = Math.cos(angle) * radius;
  debrisPositions[i * 3 + 1] = height;
  debrisPositions[i * 3 + 2] = Math.sin(angle) * radius;

  // Gray/brown colors
  const gray = 0.4 + Math.random() * 0.3;
  debrisColors[i * 3] = gray;
  debrisColors[i * 3 + 1] = gray * 0.9;
  debrisColors[i * 3 + 2] = gray * 0.8;
}
debrisGeo.setAttribute('position', new THREE.BufferAttribute(debrisPositions, 3));
debrisGeo.setAttribute('color', new THREE.BufferAttribute(debrisColors, 3));

const debrisMat = new THREE.PointsMaterial({
  size: 2,
  vertexColors: true,
  transparent: true,
  opacity: 0.3,
  depthWrite: false
});
const debrisRing = new THREE.Points(debrisGeo, debrisMat);
debrisRing.rotation.x = Math.PI * 0.4; // Tilt the ring
planetGroup.add(debrisRing);

// Planet rim glow effect
const rimGlowGeo = new THREE.SphereGeometry(config.planetRadius * 1.02, 64, 64);
const rimGlowMat = new THREE.ShaderMaterial({
  uniforms: {
    sunDirection: { value: new THREE.Vector3(1, 0.3, 0.5) }
  },
  vertexShader: `
    varying vec3 vNormal;
    varying vec3 vViewDir;
    void main() {
      vNormal = normalize(normalMatrix * normal);
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      vViewDir = normalize(-mvPos.xyz);
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: `
    uniform vec3 sunDirection;
    varying vec3 vNormal;
    varying vec3 vViewDir;
    void main() {
      float rim = 1.0 - max(dot(vViewDir, vNormal), 0.0);
      rim = pow(rim, 3.0);
      float sun = max(dot(vNormal, sunDirection), 0.0);
      vec3 color = mix(vec3(0.2, 0.4, 0.8), vec3(1.0, 0.8, 0.6), sun);
      float alpha = rim * 0.5;
      gl_FragColor = vec4(color * rim, alpha);
    }
  `,
  transparent: true,
  side: THREE.BackSide,
  depthWrite: false,
  blending: THREE.AdditiveBlending
});
const rimGlow = new THREE.Mesh(rimGlowGeo, rimGlowMat);
planetGroup.add(rimGlow);
planetGroup.userData.rimGlow = rimGlow;

// Camera setup
camera.position.set(0, 0, config.planetRadius * 3);
camera.lookAt(0, 0, 0);

// Orbit controls
const orbitControls = new OrbitControls(camera, renderer.domElement);
orbitControls.enableDamping = true;
orbitControls.dampingFactor = 0.05;
orbitControls.minDistance = config.planetRadius * 1.1;
orbitControls.maxDistance = config.planetRadius * 10;

// Player controller
const playerController = new PlayerController(camera, planet, config.planetRadius, renderer.domElement);

// Mode switching
let isPlayerMode = false;
const modeDisplay = document.getElementById('mode');
const crosshair = document.getElementById('crosshair');

function toggleMode() {
  isPlayerMode = !isPlayerMode;
  config.playerMode = isPlayerMode;

  if (isPlayerMode) {
    orbitControls.enabled = false;
    playerController.enable();
    modeDisplay.textContent = 'Mode: Player (Surface)';
    crosshair.style.display = 'block';
  } else {
    playerController.disable();
    orbitControls.enabled = true;
    modeDisplay.textContent = 'Mode: Orbit';
    crosshair.style.display = 'none';
  }
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'p' || e.key === 'P') {
    toggleMode();
  }

  // Camera preset keys (1-5)
  if (!isPlayerMode) {
    const presets = {
      '1': { pos: [0, 0, config.planetRadius * 3], look: [0, 0, 0] },           // Front view
      '2': { pos: [config.planetRadius * 2, config.planetRadius * 2, config.planetRadius * 2], look: [0, 0, 0] }, // Orbital view
      '3': { pos: [0, config.planetRadius * 3, 0], look: [0, 0, 0] },           // Top view
      '4': { pos: [config.planetRadius * 1.2, 0, 0], look: [0, 0, 0] },         // Close surface
      '5': { pos: [-config.planetRadius * 2, config.planetRadius * 0.5, config.planetRadius * 2], look: [0, 0, 0] } // Cinematic
    };

    if (presets[e.key]) {
      const preset = presets[e.key];
      camera.position.set(...preset.pos);
      camera.lookAt(...preset.look);
      orbitControls.target.set(...preset.look);
    }
  }
});

// Visibility config
const visibility = {
  clouds: true,
  aurora: true,
  vegetation: true,
  atmosphere: true,
  ocean: true,
  stars: true,
  moon: true,
  distantPlanets: true,
  sun: true,
  sky: true,
  cityLights: true,
  satellites: true,
  debrisRing: true
};

// GUI
const gui = new GUI();

const timeFolder = gui.addFolder('Time');
timeFolder.add(config, 'dayNightSpeed', 0, 0.2).name('Day/Night Speed');
timeFolder.add(config, 'timeOfDay', 0, Math.PI * 2).name('Time of Day').listen();

const renderFolder = gui.addFolder('Render');
renderFolder.add(renderer, 'toneMappingExposure', 0.5, 2.0).name('Exposure');

const visFolder = gui.addFolder('Visibility');
visFolder.add(visibility, 'clouds').name('Clouds').onChange(v => clouds.visible = v);
visFolder.add(visibility, 'aurora').name('Aurora').onChange(v => aurora.visible = v);
visFolder.add(visibility, 'vegetation').name('Trees').onChange(v => vegetation.visible = v);
visFolder.add(visibility, 'atmosphere').name('Atmosphere').onChange(v => atmosphere.visible = v);
visFolder.add(visibility, 'ocean').name('Ocean').onChange(v => ocean.visible = v);
visFolder.add(visibility, 'stars').name('Stars').onChange(v => starfield.visible = v);
visFolder.add(visibility, 'moon').name('Moon').onChange(v => moon.visible = v);
visFolder.add(visibility, 'distantPlanets').name('Planets').onChange(v => distantPlanets.visible = v);
visFolder.add(visibility, 'sun').name('Sun').onChange(v => sun.visible = v);
visFolder.add(visibility, 'sky').name('Sky').onChange(v => sky.visible = v);
visFolder.add(visibility, 'cityLights').name('City Lights').onChange(v => cityLights.visible = v);
visFolder.add(visibility, 'satellites').name('Satellites').onChange(v => satellites.visible = v);
visFolder.add(visibility, 'debrisRing').name('Debris Ring').onChange(v => debrisRing.visible = v);

// FPS counter
let frameCount = 0;
let lastTime = performance.now();
const fpsDisplay = document.getElementById('fps');

// Animation loop
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const delta = clock.getDelta();
  const elapsed = clock.getElapsedTime();

  // Update time of day
  config.timeOfDay += config.dayNightSpeed * delta;
  if (config.timeOfDay > Math.PI * 2) config.timeOfDay -= Math.PI * 2;

  // Update sun position for day/night cycle
  const sunAngle = config.timeOfDay;
  sunLight.position.set(
    Math.cos(sunAngle) * 5000,
    1000,
    Math.sin(sunAngle) * 5000
  );

  // Update all components
  updatePlanet(planet, elapsed);
  updateOcean(ocean, elapsed, sunLight.position, camera.position);
  updateAtmosphere(atmosphere, sunLight.position, camera.position);
  updateClouds(clouds, elapsed, sunLight.position);
  updateAurora(aurora, elapsed, sunLight.position, camera.position);
  updateVegetation(vegetation, elapsed);
  updateCityLights(cityLights, sunLight.position);
  updateSky(sky, sunLight.position);
  updateMoon(moon, elapsed);
  updateDistantPlanets(distantPlanets, elapsed);
  updateStarfield(starfield, elapsed);
  updateSatellites(satellites, elapsed);
  updateSun(sun, sunLight.position, camera);

  // Update rim glow sun direction
  if (planetGroup.userData.rimGlow) {
    planetGroup.userData.rimGlow.material.uniforms.sunDirection.value.copy(sunLight.position).normalize();
  }

  // Space dust follows camera
  spaceDust.position.copy(camera.position);

  // Update controls
  if (isPlayerMode) {
    playerController.update(delta);
  } else {
    orbitControls.update();
  }

  // Dynamic lens effects based on sun position
  const sunScreenPos = sunLight.position.clone().project(camera);
  const sunVisible = sunScreenPos.z < 1 && Math.abs(sunScreenPos.x) < 1.2 && Math.abs(sunScreenPos.y) < 1.2;

  if (sunVisible) {
    const intensity = Math.max(0, 1 - Math.sqrt(sunScreenPos.x * sunScreenPos.x + sunScreenPos.y * sunScreenPos.y));
    const sunX = (sunScreenPos.x + 1) * 50;
    const sunY = (-sunScreenPos.y + 1) * 50;

    // Multi-layer god rays effect
    lensDustOverlay.style.background = `
      radial-gradient(ellipse at ${sunX}% ${sunY}%,
        rgba(255,250,220,${intensity * 0.12}) 0%,
        rgba(255,220,150,${intensity * 0.06}) 20%,
        rgba(255,180,100,${intensity * 0.02}) 50%,
        rgba(0,0,0,0) 80%),
      linear-gradient(${Math.atan2(sunScreenPos.y, sunScreenPos.x) * 180 / Math.PI}deg,
        rgba(255,240,200,${intensity * 0.03}) 0%,
        rgba(0,0,0,0) 100%)`;
  } else {
    lensDustOverlay.style.background = 'none';
  }

  // FPS calculation
  frameCount++;
  const currentTime = performance.now();
  if (currentTime - lastTime >= 1000) {
    fpsDisplay.textContent = `FPS: ${frameCount}`;
    frameCount = 0;
    lastTime = currentTime;
  }

  renderer.render(scene, camera);
}

// Handle resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
