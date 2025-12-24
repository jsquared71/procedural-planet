import * as THREE from 'three';

function createMilkyWay() {
  // Create a milky way band across the sky
  const milkyGeo = new THREE.PlaneGeometry(120000, 20000, 64, 16);
  const positions = milkyGeo.attributes.position;

  // Curve the plane to wrap around the sky
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);

    // Curve around X axis
    const angle = (x / 60000) * Math.PI * 0.8;
    const radius = 55000;

    positions.setX(i, x);
    positions.setY(i, Math.sin(angle) * radius + y * 0.5);
    positions.setZ(i, Math.cos(angle) * radius - radius);
  }

  milkyGeo.computeVertexNormals();

  const milkyMat = new THREE.ShaderMaterial({
    uniforms: {},
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;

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

      void main() {
        vec2 uv = vUv;

        // Create band shape
        float band = 1.0 - abs(uv.y - 0.5) * 2.0;
        band = pow(band, 0.5);

        // Add noise for cloud structure
        float n1 = noise(uv * vec2(20.0, 5.0));
        float n2 = noise(uv * vec2(40.0, 10.0));
        float n3 = noise(uv * vec2(80.0, 20.0));

        float cloudiness = n1 * 0.5 + n2 * 0.3 + n3 * 0.2;

        // Dark lane through center
        float darkLane = smoothstep(0.45, 0.5, uv.y) * smoothstep(0.55, 0.5, uv.y);
        darkLane *= noise(uv * vec2(30.0, 3.0));

        float intensity = band * cloudiness * (1.0 - darkLane * 0.6);

        // Subtle color
        vec3 color = vec3(0.9, 0.85, 0.8) * intensity;

        // Add star dust particles
        float stars = step(0.97, noise(uv * 200.0)) * 0.3;
        color += vec3(1.0) * stars * band;

        float alpha = intensity * 0.12;

        gl_FragColor = vec4(color, alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const milky = new THREE.Mesh(milkyGeo, milkyMat);
  milky.rotation.y = Math.PI * 0.3;
  milky.rotation.z = Math.PI * 0.1;

  return milky;
}

function createNebula() {
  // Create a subtle nebula in the background
  const nebulaGeo = new THREE.PlaneGeometry(80000, 80000);
  const nebulaMat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float time;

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
        float amp = 0.5;
        for (int i = 0; i < 5; i++) {
          value += amp * noise(p);
          p *= 2.0;
          amp *= 0.5;
        }
        return value;
      }

      void main() {
        vec2 uv = vUv - 0.5;

        // Create nebula clouds
        float n1 = fbm(uv * 3.0 + time * 0.01);
        float n2 = fbm(uv * 5.0 + vec2(100.0) + time * 0.02);
        float n3 = fbm(uv * 8.0 + vec2(200.0));

        // Combine for cloud structure
        float cloud = n1 * 0.5 + n2 * 0.3 + n3 * 0.2;
        cloud = smoothstep(0.3, 0.7, cloud);

        // Color gradient - purple/blue/pink nebula
        vec3 color1 = vec3(0.4, 0.1, 0.6);  // Purple
        vec3 color2 = vec3(0.1, 0.2, 0.5);  // Blue
        vec3 color3 = vec3(0.6, 0.2, 0.4);  // Pink

        vec3 nebulaColor = mix(color1, color2, n1);
        nebulaColor = mix(nebulaColor, color3, n2 * 0.5);

        float alpha = cloud * 0.15;

        gl_FragColor = vec4(nebulaColor, alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const nebula = new THREE.Mesh(nebulaGeo, nebulaMat);
  nebula.position.z = -60000;

  return nebula;
}

export function createStarfield() {
  const starsGroup = new THREE.Group();

  // Add milky way band
  const milkyWay = createMilkyWay();
  starsGroup.add(milkyWay);

  // Add nebula background
  const nebula = createNebula();
  starsGroup.add(nebula);
  starsGroup.userData.nebula = nebula;

  // Create multiple layers of stars for depth
  const starCounts = [5000, 3000, 2000];
  const distances = [50000, 40000, 30000];
  const sizes = [2.0, 1.5, 1.0];
  const starLayers = [];

  for (let layer = 0; layer < 3; layer++) {
    const geometry = new THREE.BufferGeometry();
    const count = starCounts[layer];
    const distance = distances[layer];

    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const starSizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Random position on sphere
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);

      const x = distance * Math.sin(phi) * Math.cos(theta);
      const y = distance * Math.sin(phi) * Math.sin(theta);
      const z = distance * Math.cos(phi);

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      // Star colors - mostly white with some blue and orange giants
      const colorRand = Math.random();
      let r, g, b;

      if (colorRand < 0.7) {
        // White/yellow stars
        r = 0.9 + Math.random() * 0.1;
        g = 0.9 + Math.random() * 0.1;
        b = 0.85 + Math.random() * 0.15;
      } else if (colorRand < 0.85) {
        // Blue stars
        r = 0.7 + Math.random() * 0.2;
        g = 0.8 + Math.random() * 0.2;
        b = 1.0;
      } else {
        // Orange/red giants
        r = 1.0;
        g = 0.6 + Math.random() * 0.3;
        b = 0.4 + Math.random() * 0.2;
      }

      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;

      // Vary star sizes
      starSizes[i] = sizes[layer] * (0.5 + Math.random() * 1.5);
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(starSizes, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        pixelRatio: { value: window.devicePixelRatio },
        time: { value: 0 }
      },
      vertexShader: `
        attribute float size;
        varying vec3 vColor;
        varying float vTwinklePhase;
        uniform float pixelRatio;

        void main() {
          vColor = color;
          vTwinklePhase = position.x * 0.01 + position.y * 0.02 + position.z * 0.015;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * pixelRatio * (300.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vTwinklePhase;
        uniform float time;

        void main() {
          float dist = length(gl_PointCoord - vec2(0.5));
          if (dist > 0.5) discard;

          float intensity = 1.0 - smoothstep(0.0, 0.5, dist);
          intensity = pow(intensity, 1.5);

          vec3 finalColor = vColor * intensity;
          float twinkle = 0.7 + 0.3 * sin(time * 3.0 + vTwinklePhase * 100.0);

          gl_FragColor = vec4(finalColor * twinkle, intensity);
        }
      `,
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const stars = new THREE.Points(geometry, material);
    starsGroup.add(stars);
    starLayers.push(stars);
  }

  starsGroup.userData.starLayers = starLayers;

  // Add a few bright stars (like Sirius, etc.)
  const brightStarGeometry = new THREE.BufferGeometry();
  const brightStarCount = 50;
  const brightPositions = new Float32Array(brightStarCount * 3);
  const brightColors = new Float32Array(brightStarCount * 3);
  const brightSizes = new Float32Array(brightStarCount);

  for (let i = 0; i < brightStarCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const distance = 45000;

    brightPositions[i * 3] = distance * Math.sin(phi) * Math.cos(theta);
    brightPositions[i * 3 + 1] = distance * Math.sin(phi) * Math.sin(theta);
    brightPositions[i * 3 + 2] = distance * Math.cos(phi);

    brightColors[i * 3] = 1.0;
    brightColors[i * 3 + 1] = 1.0;
    brightColors[i * 3 + 2] = 1.0;

    brightSizes[i] = 4.0 + Math.random() * 3.0;
  }

  brightStarGeometry.setAttribute('position', new THREE.BufferAttribute(brightPositions, 3));
  brightStarGeometry.setAttribute('color', new THREE.BufferAttribute(brightColors, 3));
  brightStarGeometry.setAttribute('size', new THREE.BufferAttribute(brightSizes, 1));

  const brightStarMaterial = new THREE.ShaderMaterial({
    uniforms: {
      pixelRatio: { value: window.devicePixelRatio }
    },
    vertexShader: `
      attribute float size;
      varying vec3 vColor;
      uniform float pixelRatio;

      void main() {
        vColor = color;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * pixelRatio * (400.0 / -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;

      void main() {
        float dist = length(gl_PointCoord - vec2(0.5));
        if (dist > 0.5) discard;

        // Star with glow
        float core = 1.0 - smoothstep(0.0, 0.15, dist);
        float glow = 1.0 - smoothstep(0.0, 0.5, dist);
        glow = pow(glow, 2.0);

        float intensity = core * 0.8 + glow * 0.4;

        gl_FragColor = vec4(vColor * intensity, intensity);
      }
    `,
    transparent: true,
    vertexColors: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const brightStars = new THREE.Points(brightStarGeometry, brightStarMaterial);
  starsGroup.add(brightStars);

  // Add shooting stars (meteors)
  const meteorCount = 8;
  const meteors = [];

  for (let i = 0; i < meteorCount; i++) {
    const meteorGeo = new THREE.BufferGeometry();
    const trailLength = 50;
    const positions = new Float32Array(trailLength * 3);
    const alphas = new Float32Array(trailLength);

    for (let j = 0; j < trailLength; j++) {
      positions[j * 3] = 0;
      positions[j * 3 + 1] = 0;
      positions[j * 3 + 2] = 0;
      alphas[j] = 1.0 - (j / trailLength);
    }

    meteorGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    meteorGeo.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1));

    const meteorMat = new THREE.ShaderMaterial({
      uniforms: {
        color: { value: new THREE.Color(1.0, 0.9, 0.7) }
      },
      vertexShader: `
        attribute float alpha;
        varying float vAlpha;
        void main() {
          vAlpha = alpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = 3.0 * alpha;
        }
      `,
      fragmentShader: `
        uniform vec3 color;
        varying float vAlpha;
        void main() {
          float dist = length(gl_PointCoord - vec2(0.5));
          if (dist > 0.5) discard;
          float intensity = (1.0 - dist * 2.0) * vAlpha;
          gl_FragColor = vec4(color, intensity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const meteorPoints = new THREE.Points(meteorGeo, meteorMat);
    meteorPoints.visible = false;

    meteors.push({
      mesh: meteorPoints,
      active: false,
      startTime: 0,
      duration: 0,
      startPos: new THREE.Vector3(),
      direction: new THREE.Vector3()
    });

    starsGroup.add(meteorPoints);
  }

  starsGroup.userData.meteors = meteors;

  return starsGroup;
}

export function updateStarfield(starfield, elapsed) {
  // Update nebula
  if (starfield.userData.nebula) {
    starfield.userData.nebula.material.uniforms.time.value = elapsed;
  }

  // Update star twinkling
  if (starfield.userData.starLayers) {
    starfield.userData.starLayers.forEach(layer => {
      if (layer.material.uniforms && layer.material.uniforms.time) {
        layer.material.uniforms.time.value = elapsed;
      }
    });
  }

  const meteors = starfield.userData.meteors;
  if (!meteors) return;

  // Randomly spawn meteors
  for (const meteor of meteors) {
    if (!meteor.active && Math.random() < 0.002) {
      // Start a new meteor
      meteor.active = true;
      meteor.startTime = elapsed;
      meteor.duration = 0.5 + Math.random() * 0.5;

      // Random start position on sky sphere
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const distance = 20000;

      meteor.startPos.set(
        distance * Math.sin(phi) * Math.cos(theta),
        distance * Math.sin(phi) * Math.sin(theta),
        distance * Math.cos(phi)
      );

      // Random direction (downward-ish)
      meteor.direction.set(
        (Math.random() - 0.5) * 0.5,
        -0.5 - Math.random() * 0.5,
        (Math.random() - 0.5) * 0.5
      ).normalize().multiplyScalar(8000);

      meteor.mesh.visible = true;
    }

    if (meteor.active) {
      const t = (elapsed - meteor.startTime) / meteor.duration;

      if (t > 1) {
        meteor.active = false;
        meteor.mesh.visible = false;
        continue;
      }

      // Update trail positions
      const positions = meteor.mesh.geometry.attributes.position.array;
      const trailLength = positions.length / 3;

      for (let i = 0; i < trailLength; i++) {
        const trailT = t - (i / trailLength) * 0.1;
        const clampedT = Math.max(0, Math.min(1, trailT));

        positions[i * 3] = meteor.startPos.x + meteor.direction.x * clampedT;
        positions[i * 3 + 1] = meteor.startPos.y + meteor.direction.y * clampedT;
        positions[i * 3 + 2] = meteor.startPos.z + meteor.direction.z * clampedT;
      }

      meteor.mesh.geometry.attributes.position.needsUpdate = true;
    }
  }
}
