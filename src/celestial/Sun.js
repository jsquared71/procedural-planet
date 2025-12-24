import * as THREE from 'three';

export function createSun() {
  const sunGroup = new THREE.Group();

  // Main sun disc
  const sunGeo = new THREE.SphereGeometry(200, 32, 32);
  const sunMat = new THREE.MeshBasicMaterial({
    color: 0xffffee,
    transparent: false
  });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunGroup.add(sunMesh);

  // Sun glow (billboard sprite)
  const glowTexture = createGlowTexture();
  const glowMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0xffff99,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const glowSprite = new THREE.Sprite(glowMat);
  glowSprite.scale.set(1500, 1500, 1);
  sunGroup.add(glowSprite);

  // Lens flare elements (multiple sprites at different positions)
  const flareColors = [0xffffff, 0xffffaa, 0xffaa55, 0x88ccff];
  const flareSizes = [100, 60, 40, 80];
  const flarePositions = [0.3, 0.5, 0.7, 0.9];

  for (let i = 0; i < 4; i++) {
    const flareMat = new THREE.SpriteMaterial({
      map: createFlareTexture(),
      color: flareColors[i],
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.3
    });
    const flare = new THREE.Sprite(flareMat);
    flare.scale.set(flareSizes[i], flareSizes[i], 1);
    flare.userData.positionFactor = flarePositions[i];
    sunGroup.add(flare);
  }

  sunGroup.userData.sunMesh = sunMesh;
  sunGroup.userData.glowSprite = glowSprite;

  return sunGroup;
}

function createGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Multi-layer corona effect
  const gradient = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gradient.addColorStop(0.05, 'rgba(255, 255, 220, 0.95)');
  gradient.addColorStop(0.1, 'rgba(255, 250, 180, 0.7)');
  gradient.addColorStop(0.2, 'rgba(255, 220, 120, 0.4)');
  gradient.addColorStop(0.35, 'rgba(255, 180, 80, 0.2)');
  gradient.addColorStop(0.5, 'rgba(255, 140, 50, 0.1)');
  gradient.addColorStop(0.7, 'rgba(255, 100, 30, 0.04)');
  gradient.addColorStop(1, 'rgba(255, 80, 0, 0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 512);

  // Add corona rays
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const rayGrad = ctx.createLinearGradient(
      256, 256,
      256 + Math.cos(angle) * 256,
      256 + Math.sin(angle) * 256
    );
    rayGrad.addColorStop(0, 'rgba(255, 255, 200, 0.15)');
    rayGrad.addColorStop(0.5, 'rgba(255, 200, 100, 0.05)');
    rayGrad.addColorStop(1, 'rgba(255, 150, 50, 0)');

    ctx.beginPath();
    ctx.moveTo(256, 256);
    ctx.arc(256, 256, 250, angle - 0.15, angle + 0.15);
    ctx.closePath();
    ctx.fillStyle = rayGrad;
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

function createFlareTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
  gradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.3)');
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

export function updateSun(sunGroup, sunPosition, camera) {
  // Position sun at the light position
  sunGroup.position.copy(sunPosition);

  // Update lens flare positions based on sun-camera line
  const sunScreenPos = sunPosition.clone().project(camera);

  // Check if sun is in front of camera
  const sunDir = sunPosition.clone().sub(camera.position).normalize();
  const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const facing = sunDir.dot(camDir);

  if (facing < 0) {
    // Sun is behind camera, hide flares
    sunGroup.children.forEach((child, i) => {
      if (i > 1) {
        child.visible = false;
      }
    });
    return;
  }

  // Update flare positions along the sun-center line
  const centerX = 0;
  const centerY = 0;
  const dx = centerX - sunScreenPos.x;
  const dy = centerY - sunScreenPos.y;

  sunGroup.children.forEach((child, i) => {
    if (i > 1 && child.userData.positionFactor) {
      child.visible = true;
      const factor = child.userData.positionFactor;
      const flareX = sunScreenPos.x + dx * factor;
      const flareY = sunScreenPos.y + dy * factor;

      // Convert back to world position (approximate)
      const flarePos = new THREE.Vector3(flareX, flareY, 0.5).unproject(camera);
      child.position.copy(flarePos).sub(sunGroup.position);

      // Fade based on angle
      child.material.opacity = 0.2 * (1 - Math.abs(sunScreenPos.x)) * facing;
    }
  });
}
