import * as THREE from 'three';
import { createNoise3D } from 'simplex-noise';

const cityNoise = createNoise3D();

const cityLightsVertexShader = `
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec3 vWorldPosition;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPosition = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const cityLightsFragmentShader = `
  uniform vec3 sunPosition;
  uniform sampler2D cityPattern;

  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec3 vWorldPosition;

  // Hash function
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  float cityDensity(vec2 p) {
    float value = 0.0;
    value += noise(p * 50.0) * 0.5;
    value += noise(p * 100.0) * 0.3;
    value += noise(p * 200.0) * 0.2;

    // Cluster cities
    float cluster = noise(p * 5.0);
    cluster = smoothstep(0.4, 0.7, cluster);

    return value * cluster;
  }

  void main() {
    vec3 sunDir = normalize(sunPosition);
    vec3 posNorm = normalize(vPosition);

    // Only show on night side
    float sunAngle = dot(posNorm, sunDir);
    float nightFactor = smoothstep(0.1, -0.2, sunAngle);

    // Convert to lat/long for city pattern
    float lat = asin(posNorm.y);
    float lon = atan(posNorm.z, posNorm.x);
    vec2 uv = vec2(lon / 3.14159 * 0.5 + 0.5, lat / 3.14159 + 0.5);

    // City density - more cities in temperate zones, fewer at poles and equator
    float latFactor = abs(posNorm.y);
    float temperate = smoothstep(0.1, 0.3, latFactor) * smoothstep(0.8, 0.5, latFactor);

    float cities = cityDensity(uv * 20.0);
    cities *= temperate;
    cities = smoothstep(0.3, 0.8, cities);

    // City light color - warm yellow/orange
    vec3 lightColor = mix(vec3(1.0, 0.9, 0.6), vec3(1.0, 0.7, 0.4), cities);

    // Flicker effect
    float flicker = 0.9 + 0.1 * hash(floor(uv * 500.0));

    // Final color
    vec3 finalColor = lightColor * cities * nightFactor * flicker;

    // Intensity
    float alpha = cities * nightFactor * 0.8;

    gl_FragColor = vec4(finalColor, alpha);
  }
`;

export function createCityLights(planetRadius) {
  const geometry = new THREE.IcosahedronGeometry(planetRadius * 1.001, 64);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      sunPosition: { value: new THREE.Vector3(5000, 2000, 3000) }
    },
    vertexShader: cityLightsVertexShader,
    fragmentShader: cityLightsFragmentShader,
    transparent: true,
    side: THREE.FrontSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const mesh = new THREE.Mesh(geometry, material);
  return mesh;
}

export function updateCityLights(cityLights, sunPosition) {
  cityLights.material.uniforms.sunPosition.value.copy(sunPosition);
}
