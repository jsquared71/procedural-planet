import * as THREE from 'three';

const oceanVertexShader = `
  uniform float time;
  uniform vec3 sunPosition;

  varying vec3 vWorldPosition;
  varying vec3 vNormal;
  varying vec3 vTangent;
  varying vec3 vBinormal;
  varying float vWaveHeight;

  // Gerstner wave function
  vec3 gerstnerWave(vec3 pos, float steepness, float wavelength, vec2 direction, float time) {
    float k = 2.0 * 3.14159 / wavelength;
    float c = sqrt(9.8 / k);
    vec2 d = normalize(direction);
    float f = k * (dot(d, pos.xz) - c * time);
    float a = steepness / k;

    return vec3(
      d.x * (a * cos(f)),
      a * sin(f),
      d.y * (a * cos(f))
    );
  }

  void main() {
    vec3 pos = position;
    float radius = length(pos);
    vec3 normal = normalize(pos);

    // Apply multiple Gerstner waves for realistic ocean movement
    vec3 wave1 = gerstnerWave(pos, 0.25, 60.0, vec2(1.0, 0.6), time * 0.8);
    vec3 wave2 = gerstnerWave(pos, 0.15, 31.0, vec2(-0.4, 0.9), time * 1.2);
    vec3 wave3 = gerstnerWave(pos, 0.1, 18.0, vec2(0.7, -0.5), time * 1.5);
    vec3 wave4 = gerstnerWave(pos, 0.05, 8.0, vec2(-0.8, -0.3), time * 2.0);

    vec3 waveOffset = wave1 + wave2 + wave3 + wave4;
    vWaveHeight = waveOffset.y;

    // Displaced position
    vec3 displaced = pos + waveOffset * 0.5;
    // Ensure it stays on sphere surface
    displaced = normalize(displaced) * radius;

    vec4 worldPosition = modelMatrix * vec4(displaced, 1.0);
    vWorldPosition = worldPosition.xyz;

    // Calculate perturbed normal for proper lighting
    vec3 tangent = normalize(cross(normal, vec3(0.0, 0.0, 1.0)));
    vec3 binormal = normalize(cross(normal, tangent));

    vNormal = normalize(normalMatrix * normal);
    vTangent = normalize(normalMatrix * tangent);
    vBinormal = normalize(normalMatrix * binormal);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const oceanFragmentShader = `
  uniform float time;
  uniform vec3 sunPosition;
  uniform vec3 cameraPos;
  uniform vec3 deepColor;
  uniform vec3 shallowColor;
  uniform vec3 foamColor;
  uniform vec3 skyColor;

  varying vec3 vWorldPosition;
  varying vec3 vNormal;
  varying vec3 vTangent;
  varying vec3 vBinormal;
  varying float vWaveHeight;

  // Noise for surface detail
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0/6.0, 1.0/3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ *ns.x + ns.yyyy;
    vec4 y = y_ *ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0)*2.0 + 1.0;
    vec4 s1 = floor(b1)*2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
  }

  void main() {
    vec3 viewDir = normalize(cameraPos - vWorldPosition);
    vec3 sunDir = normalize(sunPosition);

    // Enhanced normal with surface detail
    vec3 detailNormal = vNormal;
    float detailScale = 0.015;
    vec3 noisePos = vWorldPosition * detailScale + time * 0.1;
    float nx = snoise(noisePos + vec3(100.0, 0.0, 0.0));
    float ny = snoise(noisePos + vec3(0.0, 100.0, 0.0));
    detailNormal += vTangent * nx * 0.15 + vBinormal * ny * 0.15;
    detailNormal = normalize(detailNormal);

    // Fresnel effect (Schlick approximation)
    float F0 = 0.02;
    float cosTheta = max(dot(viewDir, detailNormal), 0.0);
    float fresnel = F0 + (1.0 - F0) * pow(1.0 - cosTheta, 5.0);

    // Base ocean color with depth
    vec3 oceanColor = mix(shallowColor, deepColor, 0.3 + fresnel * 0.4);

    // Sun reflection (Blinn-Phong)
    vec3 halfDir = normalize(sunDir + viewDir);
    float spec = pow(max(dot(detailNormal, halfDir), 0.0), 512.0);
    vec3 sunReflection = vec3(1.0, 0.95, 0.85) * spec * 3.0;

    // Secondary broader specular
    float broadSpec = pow(max(dot(detailNormal, halfDir), 0.0), 32.0);
    sunReflection += vec3(1.0, 0.9, 0.7) * broadSpec * 0.5;

    // Sky reflection
    vec3 reflectDir = reflect(-viewDir, detailNormal);
    float skyFactor = smoothstep(-0.2, 0.5, reflectDir.y);
    vec3 skyReflection = mix(vec3(0.1, 0.15, 0.3), skyColor, skyFactor) * fresnel * 0.4;

    // Subsurface scattering (light passing through waves)
    float sss = pow(max(dot(viewDir, -sunDir), 0.0), 4.0) * 0.4;
    sss *= smoothstep(0.0, 0.3, vWaveHeight + 0.5);
    vec3 subsurface = vec3(0.0, 0.6, 0.5) * sss;

    // Foam at wave peaks
    float foamFactor = smoothstep(0.3, 0.8, vWaveHeight);
    foamFactor += snoise(vWorldPosition * 0.05 + time * 0.3) * 0.2;
    foamFactor = clamp(foamFactor, 0.0, 1.0);

    // Caustics effect (underwater light patterns)
    vec3 causticPos = vWorldPosition * 0.02 + time * 0.15;
    float caustic1 = snoise(causticPos);
    float caustic2 = snoise(causticPos * 1.5 + vec3(50.0));
    float caustics = pow(abs(caustic1 * caustic2), 0.5) * 0.3;
    caustics *= daylight;

    // Combine all lighting
    vec3 finalColor = oceanColor + vec3(0.1, 0.15, 0.2) * caustics;
    finalColor += sunReflection;
    finalColor += skyReflection;
    finalColor += subsurface;
    finalColor = mix(finalColor, foamColor, foamFactor * 0.3);

    // Day/night adjustment
    float daylight = max(dot(vNormal, sunDir), 0.0);
    float nightDarkening = 0.2 + daylight * 0.8;
    finalColor *= nightDarkening;

    // Transparency based on view angle
    float alpha = 0.8 + fresnel * 0.15;

    gl_FragColor = vec4(finalColor, alpha);
  }
`;

export function createOcean(planetRadius) {
  const geometry = new THREE.IcosahedronGeometry(planetRadius * 0.995, 80);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      sunPosition: { value: new THREE.Vector3(5000, 2000, 3000) },
      cameraPos: { value: new THREE.Vector3() },
      deepColor: { value: new THREE.Color(0x001030) },
      shallowColor: { value: new THREE.Color(0x0088cc) },
      foamColor: { value: new THREE.Color(0xeeffff) },
      skyColor: { value: new THREE.Color(0x87ceeb) }
    },
    vertexShader: oceanVertexShader,
    fragmentShader: oceanFragmentShader,
    transparent: true,
    side: THREE.FrontSide,
    depthWrite: false
  });

  const mesh = new THREE.Mesh(geometry, material);
  return mesh;
}

export function updateOcean(ocean, elapsed, sunPosition, cameraPosition) {
  ocean.material.uniforms.time.value = elapsed;
  ocean.material.uniforms.sunPosition.value.copy(sunPosition);
  if (cameraPosition) {
    ocean.material.uniforms.cameraPos.value.copy(cameraPosition);
  }
}
