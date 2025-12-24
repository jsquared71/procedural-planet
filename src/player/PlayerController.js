import * as THREE from 'three';

export class PlayerController {
  constructor(camera, planet, planetRadius, domElement) {
    this.camera = camera;
    this.planet = planet;
    this.planetRadius = planetRadius;
    this.domElement = domElement;

    // Player state
    this.enabled = false;
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.onGround = false;

    // Movement settings
    this.walkSpeed = 50;
    this.runSpeed = 120;
    this.moveSpeed = this.walkSpeed;
    this.jumpForce = 80;
    this.jetpackForce = 100;
    this.gravity = 50;
    this.playerHeight = 5;
    this.acceleration = 8;
    this.friction = 6;

    // Mouse look
    this.euler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.mouseSensitivity = 0.002;
    this.minPolarAngle = 0;
    this.maxPolarAngle = Math.PI;

    // Input state
    this.keys = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      jump: false,
      jetpack: false,
      sprint: false
    };

    // Smooth movement velocity
    this.horizontalVelocity = new THREE.Vector3();

    // Bind methods
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onMouseMove = this.onMouseMove.bind(this);
    this.onPointerLockChange = this.onPointerLockChange.bind(this);

    // Local coordinate frame (tangent space on sphere)
    this.up = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.forward = new THREE.Vector3();

    // Raycaster for terrain detection
    this.raycaster = new THREE.Raycaster();

    // Initialize position on planet surface
    this.initializePosition();
  }

  initializePosition() {
    // Start at a random position on the planet surface
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.PI * 0.4; // Start in temperate zone

    const x = Math.sin(phi) * Math.cos(theta);
    const y = Math.cos(phi);
    const z = Math.sin(phi) * Math.sin(theta);

    this.position.set(x, y, z).multiplyScalar(this.planetRadius * 1.05);

    // Get actual terrain height
    this.snapToTerrain();
  }

  snapToTerrain() {
    const direction = this.position.clone().normalize();

    // Cast ray from above the planet toward center
    this.raycaster.set(
      direction.clone().multiplyScalar(this.planetRadius * 1.5),
      direction.clone().negate()
    );

    const intersects = this.raycaster.intersectObject(this.planet);

    if (intersects.length > 0) {
      const terrainPoint = intersects[0].point;
      this.position.copy(terrainPoint);
      this.position.add(direction.multiplyScalar(this.playerHeight));
    }
  }

  enable() {
    this.enabled = true;

    // Request pointer lock
    this.domElement.addEventListener('click', () => {
      this.domElement.requestPointerLock();
    });

    document.addEventListener('keydown', this.onKeyDown);
    document.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    // Move camera to player position
    this.snapToTerrain();
    this.camera.position.copy(this.position);

    // Initialize look direction
    this.up.copy(this.position).normalize();
    this.euler.y = Math.atan2(this.up.x, this.up.z);
    this.euler.x = 0;
  }

  disable() {
    this.enabled = false;

    document.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    if (document.pointerLockElement) {
      document.exitPointerLock();
    }

    // Reset keys
    Object.keys(this.keys).forEach(key => this.keys[key] = false);
  }

  onKeyDown(event) {
    switch (event.code) {
      case 'KeyW': this.keys.forward = true; break;
      case 'KeyS': this.keys.backward = true; break;
      case 'KeyA': this.keys.left = true; break;
      case 'KeyD': this.keys.right = true; break;
      case 'Space': this.keys.jump = true; break;
      case 'ShiftLeft':
      case 'ShiftRight': this.keys.jetpack = true; break;
      case 'ControlLeft':
      case 'ControlRight': this.keys.sprint = true; break;
    }
  }

  onKeyUp(event) {
    switch (event.code) {
      case 'KeyW': this.keys.forward = false; break;
      case 'KeyS': this.keys.backward = false; break;
      case 'KeyA': this.keys.left = false; break;
      case 'KeyD': this.keys.right = false; break;
      case 'Space': this.keys.jump = false; break;
      case 'ShiftLeft':
      case 'ShiftRight': this.keys.jetpack = false; break;
      case 'ControlLeft':
      case 'ControlRight': this.keys.sprint = false; break;
    }
  }

  onMouseMove(event) {
    if (!document.pointerLockElement) return;

    this.euler.y -= event.movementX * this.mouseSensitivity;
    this.euler.x -= event.movementY * this.mouseSensitivity;

    // Clamp vertical look
    this.euler.x = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.euler.x));
  }

  onPointerLockChange() {
    // Handle pointer lock state change
  }

  update(delta) {
    if (!this.enabled) return;

    // Calculate local coordinate frame based on position on sphere
    this.up.copy(this.position).normalize();

    // Create a reference forward direction
    const worldUp = new THREE.Vector3(0, 1, 0);
    if (Math.abs(this.up.dot(worldUp)) > 0.99) {
      worldUp.set(1, 0, 0);
    }

    this.right.crossVectors(worldUp, this.up).normalize();
    this.forward.crossVectors(this.up, this.right).normalize();

    // Rotate forward/right by player's yaw
    const yawMatrix = new THREE.Matrix4().makeRotationAxis(this.up, this.euler.y);
    this.forward.applyMatrix4(yawMatrix);
    this.right.applyMatrix4(yawMatrix);

    // Calculate movement input
    const moveInput = new THREE.Vector3();

    if (this.keys.forward) moveInput.add(this.forward);
    if (this.keys.backward) moveInput.sub(this.forward);
    if (this.keys.left) moveInput.sub(this.right);
    if (this.keys.right) moveInput.add(this.right);

    // Update move speed based on sprint
    this.moveSpeed = this.keys.sprint ? this.runSpeed : this.walkSpeed;

    if (moveInput.lengthSq() > 0) {
      moveInput.normalize();

      // Target speed based on ground state
      const targetSpeed = this.onGround ? this.moveSpeed : this.moveSpeed * 0.5;

      // Smooth acceleration
      const targetVel = moveInput.clone().multiplyScalar(targetSpeed);
      this.horizontalVelocity.lerp(targetVel, this.acceleration * delta);
    } else {
      // Apply friction when not moving
      this.horizontalVelocity.multiplyScalar(1 - this.friction * delta);
    }

    // Apply horizontal movement
    this.position.add(this.horizontalVelocity.clone().multiplyScalar(delta));

    // Gravity (toward planet center)
    if (!this.onGround) {
      const gravityDir = this.up.clone().negate();
      this.velocity.add(gravityDir.multiplyScalar(this.gravity * delta));
    }

    // Jump
    if (this.keys.jump && this.onGround) {
      this.velocity.add(this.up.clone().multiplyScalar(this.jumpForce));
      this.onGround = false;
    }

    // Jetpack
    if (this.keys.jetpack) {
      this.velocity.add(this.up.clone().multiplyScalar(this.jetpackForce * delta));
      this.onGround = false;
    }

    // Apply velocity
    this.position.add(this.velocity.clone().multiplyScalar(delta));

    // Ground check
    this.checkGround();

    // Damping
    this.velocity.multiplyScalar(0.95);

    // Update camera
    this.updateCamera();
  }

  checkGround() {
    const direction = this.position.clone().normalize();

    // Cast ray downward (toward planet center)
    this.raycaster.set(
      this.position.clone(),
      direction.clone().negate()
    );

    const intersects = this.raycaster.intersectObject(this.planet);

    if (intersects.length > 0) {
      const distance = intersects[0].distance;

      if (distance < this.playerHeight + 2) {
        // On or near ground
        this.onGround = true;

        if (distance < this.playerHeight) {
          // Push up to correct height
          const correction = this.playerHeight - distance;
          this.position.add(direction.multiplyScalar(correction));

          // Cancel downward velocity
          const downSpeed = this.velocity.dot(direction.clone().negate());
          if (downSpeed > 0) {
            this.velocity.add(direction.clone().negate().multiplyScalar(-downSpeed));
          }
        }
      } else {
        this.onGround = false;
      }
    } else {
      // Far from ground
      this.onGround = false;

      // Safety check: if too far from planet, teleport back
      const distanceFromCenter = this.position.length();
      if (distanceFromCenter > this.planetRadius * 1.5) {
        this.initializePosition();
        this.velocity.set(0, 0, 0);
      }
    }
  }

  updateCamera() {
    // Position camera at player position
    this.camera.position.copy(this.position);

    // Calculate look direction
    const lookDir = new THREE.Vector3();

    // Start with forward direction
    lookDir.copy(this.forward);

    // Apply pitch (rotation around right axis)
    const pitchMatrix = new THREE.Matrix4().makeRotationAxis(this.right, this.euler.x);
    lookDir.applyMatrix4(pitchMatrix);

    // Set camera look target
    const lookTarget = this.position.clone().add(lookDir);
    this.camera.lookAt(lookTarget);

    // Update camera up vector to match local up
    this.camera.up.copy(this.up);
  }

  getPosition() {
    return this.position.clone();
  }
}
