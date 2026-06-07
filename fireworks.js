import * as THREE from 'three';

// Create a procedural glowing particle texture
function createParticleTexture() {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Radial gradient for a soft volumetric glow
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gradient.addColorStop(0.2, 'rgba(255, 255, 255, 0.8)');
  gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.2)');
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

export class CosmicFireworks {
  constructor(scene) {
    this.scene = scene;
    this.explosions = [];
    this.particleTexture = createParticleTexture();
    
    // Curated luxury colors mapping
    this.colors = {
      gold: new THREE.Color('#FFD9B3'),
      rosegold: new THREE.Color('#E5BDA6'),
      violet: new THREE.Color('#B19FFB'),
      silver: new THREE.Color('#E2E8F0'),
      white: new THREE.Color('#FFFFFF')
    };
  }

  // Launch a new firework at a given 3D position
  launch(position, type = 'spherical', colorName = 'gold', count = 250) {
    const geo = new THREE.BufferGeometry();
    const posArr = [];
    const velArr = [];
    const colArr = [];
    const sizes = [];
    
    const baseColor = this.colors[colorName] || this.colors.gold;
    const center = new THREE.Vector3().copy(position);

    for (let i = 0; i < count; i++) {
      // Starting position is exactly the center
      posArr.push(center.x, center.y, center.z);

      // Define velocity depending on firework type
      let vel = new THREE.Vector3();
      const speed = 15 + Math.random() * 25;

      if (type === 'spherical') {
        // Standard spherical shell expansion
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos((Math.random() * 2) - 1);
        vel.x = Math.sin(phi) * Math.cos(theta);
        vel.y = Math.sin(phi) * Math.sin(theta);
        vel.z = Math.cos(phi);
        vel.multiplyScalar(speed);
      } 
      else if (type === 'heart') {
        // Romantic mathematical 3D heart shape
        // Using standard heart equations scaled randomly
        const t = Math.random() * Math.PI * 2;
        const phi = (Math.random() - 0.5) * Math.PI;
        
        // 2D heart shape on XY plane, extruded with Z
        const x = 16 * Math.pow(Math.sin(t), 3);
        const y = 13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t);
        const z = (Math.random() - 0.5) * 8; // Extrusion thickness
        
        vel.set(x, y, z).normalize().multiplyScalar(speed * 1.2);
      }
      else if (type === 'galaxy') {
        // Spiral galaxy structure
        const angle = Math.random() * Math.PI * 2;
        const radius = Math.random() * 5;
        const spiralFactor = 2.0;
        
        vel.x = Math.cos(angle + spiralFactor * radius) * radius;
        vel.y = Math.sin(angle + spiralFactor * radius) * radius;
        vel.z = (Math.random() - 0.5) * 2;
        vel.normalize().multiplyScalar(speed * 0.9);
      }
      else if (type === 'nebula') {
        // Slow volumetric cloud drifting outwards
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos((Math.random() * 2) - 1);
        vel.x = Math.sin(phi) * Math.cos(theta);
        vel.y = Math.sin(phi) * Math.sin(theta);
        vel.z = Math.cos(phi);
        vel.multiplyScalar(speed * 0.4); // slow expansion
      }

      velArr.push(vel.x, vel.y, vel.z);

      // Color variation: mix in white/gold/violet for premium stardust look
      const mixedColor = baseColor.clone();
      const mixRatio = Math.random() * 0.4;
      if (Math.random() > 0.5) {
        mixedColor.lerp(this.colors.white, mixRatio);
      } else {
        mixedColor.lerp(this.colors.violet, mixRatio);
      }
      colArr.push(mixedColor.r, mixedColor.g, mixedColor.b);

      // Random particle sizes
      sizes.push(2.5 + Math.random() * 4.0);
    }

    geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
    
    // Custom shader material or PointsMaterial
    const mat = new THREE.PointsMaterial({
      size: 1.5,
      map: this.particleTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexColors: true,
      opacity: 1.0
    });

    const points = new THREE.Points(geo, mat);
    this.scene.add(points);

    // Track state of this explosion
    this.explosions.push({
      points: points,
      velocities: velArr,
      sizes: sizes,
      life: 1.0, // starts at 1.0, decreases to 0
      decay: 0.35 + Math.random() * 0.2, // speed of fading
      type: type,
      gravity: type === 'nebula' ? 0 : 3.0, // gravity pulls sparks down
      drag: type === 'nebula' ? 0.96 : 0.98 // air resistance
    });
  }

  // Update particles over time
  update(deltaTime) {
    for (let eIdx = this.explosions.length - 1; eIdx >= 0; eIdx--) {
      const exp = this.explosions[eIdx];
      exp.life -= exp.decay * deltaTime;

      if (exp.life <= 0) {
        // Clean up resources from Three.js scene
        this.scene.remove(exp.points);
        exp.points.geometry.dispose();
        exp.points.material.dispose();
        this.explosions.splice(eIdx, 1);
        continue;
      }

      // Update opacity
      exp.points.material.opacity = exp.life;

      // Access particle positions and update them
      const posAttr = exp.points.geometry.attributes.position;
      const count = posAttr.count;

      for (let i = 0; i < count; i++) {
        let x = posAttr.getX(i);
        let y = posAttr.getY(i);
        let z = posAttr.getZ(i);

        // Fetch velocity elements
        let vx = exp.velocities[i * 3];
        let vy = exp.velocities[i * 3 + 1];
        let vz = exp.velocities[i * 3 + 2];

        // Apply drag and gravity
        vx *= exp.drag;
        vy *= exp.drag;
        vz *= exp.drag;
        
        vy -= exp.gravity * deltaTime; // gravity pull

        // Write velocities back
        exp.velocities[i * 3] = vx;
        exp.velocities[i * 3 + 1] = vy;
        exp.velocities[i * 3 + 2] = vz;

        // Apply velocities to positions
        x += vx * deltaTime;
        y += vy * deltaTime;
        z += vz * deltaTime;

        posAttr.setXYZ(i, x, y, z);
      }

      posAttr.needsUpdate = true;
    }
  }

  // Clean up all fireworks
  clearAll() {
    this.explosions.forEach(exp => {
      this.scene.remove(exp.points);
      exp.points.geometry.dispose();
      exp.points.material.dispose();
    });
    this.explosions = [];
  }
}
