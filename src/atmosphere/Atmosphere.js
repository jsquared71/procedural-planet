import * as THREE from 'three';

const atmosphereVertexShader = `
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

const atmosphereFragmentShader = `
  uniform vec3 sunPosition;
  uniform vec3 cameraPos;
  uniform float planetRadius;
  uniform float atmosphereRadius;

  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec3 vWorldPosition;
  varying vec3 vViewDir;

  // Rayleigh scattering coefficients (wavelength dependent)
  const vec3 betaR = vec3(5.5e-6, 13.0e-6, 22.4e-6);
  // Mie scattering
  const float betaM = 21e-6;
  const float mieG = 0.76; // Mie preferred scattering direction

  // Scale height
  const float HR = 8000.0; // Rayleigh scale height
  const float HM = 1200.0; // Mie scale height

  float rayleighPhase(float cosTheta) {
    return 0.75 * (1.0 + cosTheta * cosTheta);
  }

  float miePhase(float cosTheta, float g) {
    float g2 = g * g;
    float num = 3.0 * (1.0 - g2) * (1.0 + cosTheta * cosTheta);
    float denom = 8.0 * 3.14159 * (2.0 + g2) * pow(1.0 + g2 - 2.0 * g * cosTheta, 1.5);
    return num / denom;
  }

  void main() {
    vec3 sunDir = normalize(sunPosition);
    vec3 viewDir = normalize(vViewDir);
    vec3 normal = normalize(vNormal);

    // Height above surface
    float height = length(vWorldPosition) - planetRadius;
    float normalizedHeight = height / (atmosphereRadius - planetRadius);

    // View angle with surface normal
    float cosViewAngle = dot(viewDir, normal);
    float rim = pow(1.0 - max(cosViewAngle, 0.0), 2.0);

    // Sun angle with surface
    float cosSunAngle = dot(normal, sunDir);

    // Phase functions
    float cosScatterAngle = dot(sunDir, viewDir);
    float rayleigh = rayleighPhase(cosScatterAngle);
    float mie = miePhase(cosScatterAngle, mieG);

    // Optical depth (simplified)
    float opticalDepthR = exp(-normalizedHeight) * rim;
    float opticalDepthM = exp(-normalizedHeight * 2.0) * rim;

    // Scattering colors
    vec3 rayleighColor = vec3(0.2, 0.4, 0.8) * rayleigh * opticalDepthR;
    vec3 mieColor = vec3(1.0, 0.95, 0.8) * mie * opticalDepthM * 0.3;

    // Day/night transition
    float dayFactor = smoothstep(-0.1, 0.3, cosSunAngle);
    float twilightFactor = smoothstep(-0.2, 0.0, cosSunAngle) * smoothstep(0.15, 0.0, cosSunAngle);

    // Sky colors at different times
    vec3 dayColor = vec3(0.3, 0.5, 1.0);
    vec3 sunsetColor = vec3(1.0, 0.4, 0.15);
    vec3 twilightColor = vec3(0.4, 0.2, 0.5);
    vec3 nightColor = vec3(0.02, 0.03, 0.08);

    // Base atmosphere color
    vec3 atmosphereColor = mix(nightColor, dayColor, dayFactor);
    atmosphereColor = mix(atmosphereColor, sunsetColor, twilightFactor * 0.8);

    // Add scattering
    atmosphereColor += rayleighColor * dayFactor;
    atmosphereColor += mieColor * dayFactor;

    // Twilight purple haze
    atmosphereColor = mix(atmosphereColor, twilightColor, twilightFactor * 0.4 * rim);

    // Sun glow effect near sun position
    float sunGlow = pow(max(dot(viewDir, -sunDir), 0.0), 8.0);
    sunGlow *= smoothstep(-0.1, 0.1, cosSunAngle); // Only on day side
    vec3 glowColor = mix(vec3(1.0, 0.6, 0.3), vec3(1.0, 0.95, 0.9), sunGlow);
    atmosphereColor += glowColor * sunGlow * 0.5;

    // Limb brightening
    float limbBrightening = rim * 0.5;
    atmosphereColor *= (1.0 + limbBrightening);

    // Opacity based on viewing angle and time
    float baseAlpha = rim * 0.7;
    float dayAlpha = baseAlpha * (0.4 + dayFactor * 0.4);
    float alpha = dayAlpha;

    // Extra opacity at terminator for nice sunset rim
    alpha += twilightFactor * rim * 0.3;

    gl_FragColor = vec4(atmosphereColor, alpha);
  }
`;

export function createAtmosphere(planetRadius) {
  const atmosphereRadius = planetRadius * 1.025;

  const geometry = new THREE.IcosahedronGeometry(atmosphereRadius, 64);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      sunPosition: { value: new THREE.Vector3(5000, 2000, 3000) },
      cameraPos: { value: new THREE.Vector3() },
      planetRadius: { value: planetRadius },
      atmosphereRadius: { value: atmosphereRadius }
    },
    vertexShader: atmosphereVertexShader,
    fragmentShader: atmosphereFragmentShader,
    transparent: true,
    side: THREE.BackSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const mesh = new THREE.Mesh(geometry, material);
  return mesh;
}

export function updateAtmosphere(atmosphere, sunPosition, cameraPosition) {
  atmosphere.material.uniforms.sunPosition.value.copy(sunPosition);
  atmosphere.material.uniforms.cameraPos.value.copy(cameraPosition);
}
