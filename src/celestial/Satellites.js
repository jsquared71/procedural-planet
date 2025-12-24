import * as THREE from 'three';

export function createSatellites(planetRadius) {
  const satelliteGroup = new THREE.Group();

  const satelliteCount = 15;
  const satellites = [];

  for (let i = 0; i < satelliteCount; i++) {
    // Create a simple satellite
    const satGroup = new THREE.Group();

    // Main body
    const bodyGeo = new THREE.BoxGeometry(2, 2, 4);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xcccccc,
      metalness: 0.8,
      roughness: 0.3
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    satGroup.add(body);

    // Solar panels
    const panelGeo = new THREE.BoxGeometry(8, 0.2, 3);
    const panelMat = new THREE.MeshStandardMaterial({
      color: 0x2244aa,
      metalness: 0.5,
      roughness: 0.4
    });

    const panel1 = new THREE.Mesh(panelGeo, panelMat);
    panel1.position.x = 5;
    satGroup.add(panel1);

    const panel2 = new THREE.Mesh(panelGeo, panelMat);
    panel2.position.x = -5;
    satGroup.add(panel2);

    // Position in orbit
    const orbitRadius = planetRadius * (1.15 + Math.random() * 0.3);
    const orbitAngle = Math.random() * Math.PI * 2;
    const orbitInclination = (Math.random() - 0.5) * Math.PI * 0.5;

    satGroup.userData = {
      orbitRadius,
      orbitAngle,
      orbitInclination,
      orbitSpeed: 0.02 + Math.random() * 0.03,
      rotationSpeed: 0.5 + Math.random()
    };

    satellites.push(satGroup);
    satelliteGroup.add(satGroup);
  }

  satelliteGroup.userData.satellites = satellites;

  return satelliteGroup;
}

export function updateSatellites(satelliteGroup, elapsed) {
  const satellites = satelliteGroup.userData.satellites;
  if (!satellites) return;

  satellites.forEach(sat => {
    const data = sat.userData;
    const angle = data.orbitAngle + elapsed * data.orbitSpeed;

    // Calculate orbital position
    sat.position.x = Math.cos(angle) * data.orbitRadius;
    sat.position.z = Math.sin(angle) * data.orbitRadius;
    sat.position.y = Math.sin(angle * 0.5) * data.orbitRadius * Math.sin(data.orbitInclination);

    // Rotate satellite
    sat.rotation.y = elapsed * data.rotationSpeed;
    sat.rotation.x = Math.sin(elapsed * 0.3) * 0.2;
  });
}
