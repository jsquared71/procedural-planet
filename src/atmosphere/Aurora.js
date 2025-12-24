import * as THREE from 'three';

const auroraVertexShader = `
  varying vec3 vPosition;
  varying vec3 vNormal;
  varying vec3 vWorldPosition;
  varying float vAltitude;

  void main() {
    vPosition = position;
    vNormal = normalize(normalMatrix * normal);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    vAltitude = length(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const auroraFragmentShader = `
  uniform float time;
  uniform vec3 sunPosition;
  uniform float planetRadius;
  uniform vec3 cameraPosition;

  varying vec3 vPosition;
  varying vec3 vNormal;
  varying vec3 vWorldPosition;
  varying float vAltitude;

  // Hash and noise functions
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

  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 5; i++) {
      value += amplitude * noise(p);
      p *= 2.0;
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vec3 sunDir = normalize(sunPosition);
    vec3 posNorm = normalize(vPosition);

    // Aurora only visible on night side
    float nightSide = smoothstep(0.2, -0.2, dot(posNorm, sunDir));

    // Aurora band at polar regions (60-80 degrees latitude)
    float latitude = abs(posNorm.y);
    float polarBand = smoothstep(0.55, 0.7, latitude) * smoothstep(0.92, 0.82, latitude);

    // Create flowing curtain effect
    float angle = atan(posNorm.z, posNorm.x);
    float curtainFlow = angle * 3.0 + time * 0.3;

    // Multiple layers of curtains
    float curtain1 = sin(curtainFlow * 2.0) * 0.5 + 0.5;
    float curtain2 = sin(curtainFlow * 3.0 + 1.0) * 0.5 + 0.5;
    float curtain3 = sin(curtainFlow * 5.0 + 2.0) * 0.5 + 0.5;

    // Add noise-based distortion for organic look
    vec2 noiseCoord = vec2(angle * 2.0, posNorm.y * 4.0 + time * 0.1);
    float noiseVal = fbm(noiseCoord);
    float noiseVal2 = fbm(noiseCoord * 2.0 + vec2(100.0, 0.0));

    // Vertical ray structure
    float rays = pow(noiseVal, 2.0) * (0.5 + curtain1 * 0.5);
    rays += pow(noiseVal2, 2.0) * 0.3;

    // Height variation (aurora extends upward)
    float heightNorm = (vAltitude - planetRadius) / (planetRadius * 0.05);
    float heightFade = smoothstep(0.0, 0.3, heightNorm) * smoothstep(1.0, 0.6, heightNorm);

    // Combine effects
    float intensity = polarBand * nightSide;
    intensity *= curtain1 * 0.4 + curtain2 * 0.3 + curtain3 * 0.3;
    intensity *= rays * 0.7 + 0.3;
    intensity *= heightFade;

    // Pulsing/breathing effect
    float pulse = 0.8 + 0.2 * sin(time * 0.5 + angle * 2.0);
    intensity *= pulse;

    // Aurora colors - green is primary, with blue and purple at edges
    vec3 auroraGreen = vec3(0.3, 1.0, 0.5);
    vec3 auroraBlue = vec3(0.2, 0.6, 1.0);
    vec3 auroraPurple = vec3(0.7, 0.2, 0.9);
    vec3 auroraRed = vec3(0.9, 0.3, 0.3);

    // Color varies with height and position
    float colorMix = sin(curtainFlow + noiseVal * 3.14159) * 0.5 + 0.5;
    float heightColorMix = smoothstep(0.3, 0.7, heightNorm);

    vec3 baseColor = mix(auroraGreen, auroraBlue, colorMix * 0.5);
    baseColor = mix(baseColor, auroraPurple, heightColorMix * 0.4);

    // Occasional red highlights at top
    float redHighlight = smoothstep(0.6, 0.9, heightNorm) * noiseVal;
    baseColor = mix(baseColor, auroraRed, redHighlight * 0.3);

    // Brightness variation
    float brightness = 1.2 + sin(time * 1.5 + angle * 4.0) * 0.3;
    baseColor *= brightness;

    // Final alpha - boosted for visibility
    float alpha = intensity * 1.2;
    alpha = clamp(alpha, 0.0, 1.0);

    // Make aurora glow brighter against dark sky
    vec3 finalColor = baseColor * (1.5 + alpha * 1.5);

    // Add subtle edge glow
    float edgeGlow = pow(1.0 - abs(dot(vNormal, normalize(cameraPosition - vWorldPosition))), 2.0);
    finalColor += baseColor * edgeGlow * 0.3;

    gl_FragColor = vec4(finalColor, alpha);
  }
`;

export function createAurora(planetRadius) {
  // Create aurora at multiple heights for depth
  const auroraGroup = new THREE.Group();

  const heights = [1.04, 1.05, 1.06];
  const opacities = [0.6, 1.0, 0.4];

  heights.forEach((heightMult, i) => {
    const auroraRadius = planetRadius * heightMult;
    const geometry = new THREE.IcosahedronGeometry(auroraRadius, 48);

    const material = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        sunPosition: { value: new THREE.Vector3(5000, 2000, 3000) },
        planetRadius: { value: planetRadius },
        cameraPosition: { value: new THREE.Vector3() }
      },
      vertexShader: auroraVertexShader,
      fragmentShader: auroraFragmentShader,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.baseOpacity = opacities[i];
    auroraGroup.add(mesh);
  });

  return auroraGroup;
}

export function updateAurora(aurora, elapsed, sunPosition, cameraPosition) {
  aurora.children.forEach((mesh) => {
    mesh.material.uniforms.time.value = elapsed;
    mesh.material.uniforms.sunPosition.value.copy(sunPosition);
    if (cameraPosition) {
      mesh.material.uniforms.cameraPosition.value.copy(cameraPosition);
    }
  });
}
