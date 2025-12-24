import * as THREE from 'three';

const cloudVertexShader = `
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec3 vWorldPosition;
  varying vec3 vViewDir;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPosition = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const cloudFragmentShader = `
  uniform float time;
  uniform vec3 sunPosition;

  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec3 vWorldPosition;
  varying vec3 vViewDir;

  // Hash functions for noise
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    return mix(mix(mix(hash(i + vec3(0, 0, 0)), hash(i + vec3(1, 0, 0)), f.x),
                   mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
                   mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }

  float fbm(vec3 p, int octaves) {
    float value = 0.0;
    float amplitude = 0.5;
    float frequency = 1.0;
    float maxValue = 0.0;

    for (int i = 0; i < 6; i++) {
      if (i >= octaves) break;
      value += amplitude * noise(p * frequency);
      maxValue += amplitude;
      amplitude *= 0.5;
      frequency *= 2.0;
    }

    return value / maxValue;
  }

  void main() {
    vec3 sunDir = normalize(sunPosition);
    vec3 posNorm = normalize(vPosition);
    vec3 viewDir = normalize(vViewDir);

    // Animate cloud position
    vec3 animPos = posNorm;
    animPos.x += time * 0.008;
    animPos.z += time * 0.005;

    // Multi-scale cloud density
    float largeScale = fbm(animPos * 2.0, 4);
    float mediumScale = fbm(animPos * 5.0 + vec3(100.0), 4);
    float smallScale = fbm(animPos * 12.0 + vec3(200.0), 3);

    // Combine scales for cloud shape
    float cloudShape = largeScale * 0.6 + mediumScale * 0.3 + smallScale * 0.1;

    // Cloud coverage threshold
    float coverage = 0.45;
    float cloudDensity = smoothstep(coverage - 0.1, coverage + 0.2, cloudShape);

    // Reduce clouds at poles (ice caps visible)
    float latitude = abs(posNorm.y);
    cloudDensity *= smoothstep(0.88, 0.75, latitude);

    // Add some variation based on "weather patterns"
    float weatherPattern = fbm(animPos * 0.5 + vec3(time * 0.001), 3);
    cloudDensity *= 0.7 + weatherPattern * 0.6;

    // Lighting calculation
    float sunDot = dot(vNormal, sunDir);
    float directLight = max(sunDot, 0.0);

    // Ambient occlusion from cloud thickness
    float thickness = cloudDensity * 0.5;
    float ao = 1.0 - thickness * 0.3;

    // Subsurface scattering (light through thin clouds)
    float backscatter = pow(max(dot(viewDir, -sunDir), 0.0), 3.0) * 0.4;
    backscatter *= (1.0 - cloudDensity * 0.5);

    // Rim lighting
    float rim = pow(1.0 - max(dot(viewDir, vNormal), 0.0), 2.0);
    float rimLight = rim * directLight * 0.3;

    // Base cloud color
    vec3 cloudColor = vec3(1.0);

    // Shading
    float ambient = 0.4;
    float diffuse = directLight * 0.5;
    float lighting = ambient + diffuse + backscatter + rimLight;
    lighting *= ao;

    // Apply lighting
    cloudColor *= lighting;

    // Sunset/sunrise tinting
    float terminator = smoothstep(-0.15, 0.15, sunDot);
    vec3 sunsetTint = mix(vec3(1.0, 0.5, 0.3), vec3(1.0, 0.9, 0.85), terminator);
    cloudColor *= sunsetTint;

    // Night side darkening
    float nightFade = smoothstep(-0.3, 0.1, sunDot);
    cloudColor *= 0.15 + nightFade * 0.85;

    // Soft cloud edges
    float edgeFade = smoothstep(0.0, 0.3, cloudDensity);

    // Final alpha - make clouds semi-transparent
    float alpha = cloudDensity * 0.85 * edgeFade;

    // Add slight blue tint to shadows
    cloudColor = mix(cloudColor, vec3(0.7, 0.8, 1.0), (1.0 - lighting) * 0.15);

    // Storm clouds with lightning flashes on night side
    float stormArea = smoothstep(0.6, 0.8, cloudDensity);
    float lightningTime = fract(time * 2.0 + hash(posNorm * 100.0) * 10.0);
    float lightningFlash = step(0.97, lightningTime) * stormArea;
    lightningFlash *= (1.0 - nightFade) * 0.8; // Only visible at night
    cloudColor += vec3(0.6, 0.7, 1.0) * lightningFlash * 3.0;

    gl_FragColor = vec4(cloudColor, alpha);
  }
`;

export function createClouds(planetRadius) {
  const cloudRadius = planetRadius * 1.012;

  const geometry = new THREE.IcosahedronGeometry(cloudRadius, 64);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      sunPosition: { value: new THREE.Vector3(5000, 2000, 3000) }
    },
    vertexShader: cloudVertexShader,
    fragmentShader: cloudFragmentShader,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  const mesh = new THREE.Mesh(geometry, material);
  return mesh;
}

export function updateClouds(clouds, elapsed, sunPosition) {
  clouds.material.uniforms.time.value = elapsed;
  if (sunPosition) {
    clouds.material.uniforms.sunPosition.value.copy(sunPosition);
  }
}
