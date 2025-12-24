import * as THREE from 'three';

const skyVertexShader = `
  varying vec3 vWorldPosition;
  varying vec3 vSunDirection;
  varying float vSunfade;
  varying vec3 vBetaR;
  varying vec3 vBetaM;
  varying float vSunE;

  uniform vec3 sunPosition;

  const float e = 2.71828182845904523536028747135266249775724709369995957;
  const float pi = 3.141592653589793238462643383279502884197169;

  const float n = 1.0003; // refractive index of air
  const float N = 2.545E25; // number of molecules per unit volume

  const float pn = 0.035; // depolatization factor

  const vec3 lambda = vec3(680E-9, 550E-9, 450E-9);

  const vec3 K = vec3(0.686, 0.678, 0.666);

  const float v = 4.0;

  const float rayleighZenithLength = 8.4E3;
  const float mieZenithLength = 1.25E3;
  const vec3 up = vec3(0.0, 1.0, 0.0);

  const float EE = 1000.0;
  const float sunAngularDiameterCos = 0.999956676946448443553574619906976478926848692873900859324;

  float sunIntensity(float zenithAngleCos) {
    return EE * max(0.0, 1.0 - exp(-((1.0 / 0.15) * zenithAngleCos)));
  }

  vec3 totalMie(vec3 lambda, vec3 K, float T) {
    float c = (0.2 * T) * 10E-18;
    return 0.434 * c * pi * pow((2.0 * pi) / lambda, vec3(v - 2.0)) * K;
  }

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);

    vSunDirection = normalize(sunPosition);

    vSunE = sunIntensity(dot(vSunDirection, up));

    vSunfade = 1.0 - clamp(1.0 - exp((sunPosition.y / 450000.0)), 0.0, 1.0);

    float rayleighCoefficient = 2.0 - (1.0 * (1.0 - vSunfade));

    vBetaR = vec3(5.176821E-6, 1.2785348E-5, 2.8530756E-5) * rayleighCoefficient;

    float mieCoefficient = 0.005;
    vBetaM = totalMie(lambda, K, 2.0) * mieCoefficient;
  }
`;

const skyFragmentShader = `
  varying vec3 vWorldPosition;
  varying vec3 vSunDirection;
  varying float vSunfade;
  varying vec3 vBetaR;
  varying vec3 vBetaM;
  varying float vSunE;

  uniform float luminance;
  uniform float mieDirectionalG;

  const vec3 cameraPos = vec3(0.0, 0.0, 0.0);

  const float pi = 3.141592653589793238462643383279502884197169;

  const float n = 1.0003;
  const float N = 2.545E25;

  const float pn = 0.035;

  const vec3 lambda = vec3(680E-9, 550E-9, 450E-9);

  const vec3 K = vec3(0.686, 0.678, 0.666);

  const float v = 4.0;

  const float rayleighZenithLength = 8.4E3;
  const float mieZenithLength = 1.25E3;
  const vec3 up = vec3(0.0, 1.0, 0.0);

  const float sunAngularDiameterCos = 0.999956676946448443553574619906976478926848692873900859324;

  float rayleighPhase(float cosTheta) {
    return (3.0 / (16.0 * pi)) * (1.0 + pow(cosTheta, 2.0));
  }

  float hgPhase(float cosTheta, float g) {
    return (1.0 / (4.0 * pi)) * ((1.0 - pow(g, 2.0)) / pow(1.0 - 2.0 * g * cosTheta + pow(g, 2.0), 1.5));
  }

  void main() {
    vec3 direction = normalize(vWorldPosition - cameraPos);

    float zenithAngle = acos(max(0.0, dot(up, direction)));
    float denom = cos(zenithAngle) + 0.15 * pow(93.885 - ((zenithAngle * 180.0) / pi), -1.253);
    float sR = rayleighZenithLength / denom;
    float sM = mieZenithLength / denom;

    vec3 Fex = exp(-(vBetaR * sR + vBetaM * sM));

    float cosTheta = dot(direction, vSunDirection);

    float rPhase = rayleighPhase(cosTheta * 0.5 + 0.5);
    vec3 betaRTheta = vBetaR * rPhase;

    float mPhase = hgPhase(cosTheta, mieDirectionalG);
    vec3 betaMTheta = vBetaM * mPhase;

    vec3 Lin = pow(vSunE * ((betaRTheta + betaMTheta) / (vBetaR + vBetaM)) * (1.0 - Fex), vec3(1.5));
    Lin *= mix(vec3(1.0), pow(vSunE * ((betaRTheta + betaMTheta) / (vBetaR + vBetaM)) * Fex, vec3(0.5)), clamp(pow(1.0 - dot(up, vSunDirection), 5.0), 0.0, 1.0));

    vec3 L0 = vec3(0.1) * Fex;

    float sundisk = smoothstep(sunAngularDiameterCos, sunAngularDiameterCos + 0.00002, cosTheta);
    L0 += (vSunE * 19000.0 * Fex) * sundisk;

    vec3 texColor = (Lin + L0);
    texColor *= 0.04;
    texColor += vec3(0.0, 0.001, 0.0025) * 0.3;

    vec3 retColor = pow(texColor, vec3(1.0 / (1.2 + (1.2 * vSunfade))));

    gl_FragColor = vec4(retColor, 1.0);
  }
`;

export function createSky(planetRadius) {
  const skyRadius = planetRadius * 0.99; // Slightly inside the planet for surface view

  const geometry = new THREE.SphereGeometry(skyRadius, 32, 32);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      sunPosition: { value: new THREE.Vector3(5000, 2000, 3000) },
      luminance: { value: 1.0 },
      mieDirectionalG: { value: 0.8 }
    },
    vertexShader: skyVertexShader,
    fragmentShader: skyFragmentShader,
    side: THREE.BackSide,
    depthWrite: false
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -1; // Render first
  return mesh;
}

export function updateSky(sky, sunPosition) {
  sky.material.uniforms.sunPosition.value.copy(sunPosition);
}
