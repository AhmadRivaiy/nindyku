import * as THREE from 'three';
import { CONFIG } from './config.js';
import { CosmicFireworks } from './fireworks.js';

export class Universe3D {
  constructor(canvasId, showPhotos = false) {
    this.canvas = document.getElementById(canvasId);
    this.showPhotos = showPhotos;
    
    // Core Engine Components
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.clock = new THREE.Clock();
    this.fireworks = null;
    
    // Interactive Raycasting
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.hoveredObj = null;
    this.clickCallbacks = {
      memory: null,
      reason: null
    };

    // Asset Lists
    this.constellationStars = []; // Array of mesh nodes for clicking
    this.planets = [];             // Array of planet objects
    this.candleFlames = [];        // Candle flame meshes
    this.candleLights = [];        // Light sources
    this.smokeParticles = null;    // Blow out smoke
    this.cakeGroup = null;         // Pedestal, cake and candles
    this.nebulaClouds = [];        // Nebula planes
    this.number22Points = null;    // 22 stardust reveal
    
    // Configurable parameters
    this.starsCount = 12000;
    
    this.init();
  }

  init() {
    // 1. Scene Setup
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x02030a, 0.0015);

    // 2. Camera Setup
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 2500);
    // Start at hero position
    this.camera.position.set(0, 0, 120);

    // 3. Renderer Setup
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance"
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    // 4. Lighting Setup
    const ambientLight = new THREE.AmbientLight(0x1a1a3a, 1.2);
    this.scene.add(ambientLight);

    const mainDirectionalLight = new THREE.DirectionalLight(0xe5bda6, 1.8);
    mainDirectionalLight.position.set(50, 100, 50);
    this.scene.add(mainDirectionalLight);

    // Subtle violet glow point light near constellations
    const violetLight = new THREE.PointLight(0x7c5dfa, 3, 200, 0.5);
    violetLight.position.set(0, -40, -100);
    this.scene.add(violetLight);

    // Initialize Fireworks
    this.fireworks = new CosmicFireworks(this.scene);

    // 5. Build Procedural Environment
    this.buildStarfield();
    this.buildNebulae();
    this.buildMemoryConstellations();
    this.buildOrbitOfReasons();
    this.buildCelestialCake();
    this.buildNumber22();

    // 6. Event Listeners
    window.addEventListener('resize', () => this.onWindowResize());
    window.addEventListener('mousemove', (e) => this.onMouseMove(e));
    window.addEventListener('click', (e) => this.onClick(e));

    // 7. Start Animation Loop
    this.animate();
  }

  // --- BUILD PROCEDURAL SCENERY ---

  buildStarfield() {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(this.starsCount * 3);
    const colors = new Float32Array(this.starsCount * 3);

    const roseColor = new THREE.Color('#E5BDA6');
    const goldColor = new THREE.Color('#EBD2B0');
    const violetColor = new THREE.Color('#B19FFB');
    const silverColor = new THREE.Color('#E2E8F0');

    for (let i = 0; i < this.starsCount * 3; i += 3) {
      // Scatter in a massive spherical boundary
      const radius = 500 + Math.random() * 800;
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);

      positions[i] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i+1] = radius * Math.sin(phi) * Math.sin(theta);
      positions[i+2] = radius * Math.cos(phi);

      // Color variation
      let chosenColor = silverColor;
      const rand = Math.random();
      if (rand < 0.1) chosenColor = roseColor;
      else if (rand < 0.25) chosenColor = goldColor;
      else if (rand < 0.45) chosenColor = violetColor;

      colors[i] = chosenColor.r;
      colors[i+1] = chosenColor.g;
      colors[i+2] = chosenColor.b;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // Generate soft circular particle map
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 16);
    const starTexture = new THREE.CanvasTexture(canvas);

    const mat = new THREE.PointsMaterial({
      size: 1.8,
      map: starTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexColors: true
    });

    const starPoints = new THREE.Points(geo, mat);
    this.scene.add(starPoints);
  }

  buildNebulae() {
    // Procedural nebula clouds: transparent planes with volumetric glow
    const count = 5;
    const size = 300;
    const nebulaGeo = new THREE.PlaneGeometry(size, size);

    // Create a beautiful radial gradient nebula texture
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(124, 93, 250, 0.15)'); // Soft violet
    grad.addColorStop(0.4, 'rgba(229, 146, 119, 0.08)'); // Rose-gold tint
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const nebulaTex = new THREE.CanvasTexture(canvas);

    const positions = [
      new THREE.Vector3(100, -50, -200),
      new THREE.Vector3(-150, 80, -400),
      new THREE.Vector3(50, 150, -600),
      new THREE.Vector3(-80, -100, -800),
      new THREE.Vector3(0, 50, -1100)
    ];

    positions.forEach((pos, idx) => {
      const mat = new THREE.MeshBasicMaterial({
        map: nebulaTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        opacity: 0.85
      });

      const mesh = new THREE.Mesh(nebulaGeo, mat);
      mesh.position.copy(pos);
      // Give random rotations for organic look
      mesh.rotation.z = Math.random() * Math.PI;
      mesh.rotation.x = Math.random() * 0.5;
      mesh.rotation.y = Math.random() * 0.5;
      
      this.scene.add(mesh);
      this.nebulaClouds.push(mesh);
    });
  }

  // --- MILESTONE I: MEMORY CONSTELLATIONS ---

  buildMemoryConstellations() {
    this.constellationGroup = new THREE.Group();
    // Center around y:-40, z:-100
    this.constellationGroup.position.set(0, -45, -120);
    this.scene.add(this.constellationGroup);

    const memoriesData = CONFIG.memories;
    const numMemories = memoriesData.length;

    // Define 12 structural coordinates for the memories in a beautiful organic shape (e.g. spiral grid)
    const points3D = [];
    for (let i = 0; i < numMemories; i++) {
      const theta = (i / numMemories) * Math.PI * 2.8; // spiral angle
      const rad = 25 + (i * 2.2); // expanding radius
      const x = Math.cos(theta) * rad;
      const y = Math.sin(theta) * rad * 0.7; // slight oval compression
      const z = (i - numMemories / 2) * 8; // depth spread
      points3D.push(new THREE.Vector3(x, y, z));
    }

    // 1. Create connection lines between consecutive memory anchors to simulate constellation paths
    const lineMaterial = new THREE.LineBasicMaterial({
      color: 0xb19ffb,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending
    });

    const lineGeo = new THREE.BufferGeometry();
    const lineIndices = [];
    const linePositions = [];

    // Connect stars in a beautiful network (consecutive and crossed links)
    points3D.forEach((p, idx) => {
      linePositions.push(p.x, p.y, p.z);
      
      // Connect to next star
      if (idx < numMemories - 1) {
        lineIndices.push(idx, idx + 1);
      }
      // Cross connection to create geometric constellation feel
      if (idx < numMemories - 3) {
        lineIndices.push(idx, idx + 3);
      }
    });

    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
    lineGeo.setIndex(lineIndices);
    
    const lines = new THREE.LineSegments(lineGeo, lineMaterial);
    this.constellationGroup.add(lines);

    // 2. Create the interactive central stars
    const starGeo = new THREE.SphereGeometry(0.8, 16, 16);
    const ringGeo = new THREE.RingGeometry(1.2, 1.4, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xe5bda6,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide
    });

    const photoStarGeo = new THREE.CircleGeometry(1.4, 32);
    const photoFrameGeo = new THREE.RingGeometry(1.4, 1.55, 32);

    points3D.forEach((p, idx) => {
      const memory = memoriesData[idx];
      let starMesh;

      if (memory.image) {
        const customTexture = new THREE.TextureLoader().load(memory.image);
        const photoMat = new THREE.MeshBasicMaterial({
          map: customTexture,
          side: THREE.DoubleSide
        });
        starMesh = new THREE.Mesh(photoStarGeo, photoMat);

        starMesh.userData = {
          type: 'memory',
          index: idx,
          data: memory,
          originalScale: 1.0
        };

        // Add a rotating halo ring around each photo frame
        const frameMesh = new THREE.Mesh(photoFrameGeo, ringMat);
        frameMesh.userData = { isRing: true };
        starMesh.add(frameMesh);
      } else {
        const starMat = new THREE.MeshStandardMaterial({
          color: 0xffd9b3,
          emissive: 0xe5bda6,
          emissiveIntensity: 1.5,
          roughness: 0.1,
          metalness: 0.9
        });
        starMesh = new THREE.Mesh(starGeo, starMat);

        starMesh.userData = {
          type: 'memory',
          index: idx,
          data: memory,
          originalScale: 1.0,
          originalEmissive: 1.5
        };

        // Add a rotating halo ring around each primary star
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.userData = { isRing: true };
        starMesh.add(ringMesh);
      }

      starMesh.position.copy(p);

      // Add local point light for glowing scene elements
      const localLight = new THREE.PointLight(0xffd9b3, 0.4, 25);
      starMesh.add(localLight);

      this.constellationGroup.add(starMesh);
      this.constellationStars.push(starMesh);
    });
  }

  // --- MILESTONE II: ORBIT OF REASONS ---

  buildOrbitOfReasons() {
    this.reasonsGroup = new THREE.Group();
    // Position the solar system at x: 100, y: 15, z: -250
    this.reasonsGroup.position.set(110, 15, -270);
    this.scene.add(this.reasonsGroup);

    // 1. Central Star (Sun)
    const sunGeo = new THREE.SphereGeometry(7, 32, 32);
    const sunMat = new THREE.MeshBasicMaterial({
      color: 0xffd9b3,
      transparent: true,
      opacity: 0.95
    });
    const sunMesh = new THREE.Mesh(sunGeo, sunMat);
    this.reasonsGroup.add(sunMesh);

    // Outer glow halo for central star
    const haloGeo = new THREE.SphereGeometry(9, 32, 32);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xe5bda6,
      transparent: true,
      opacity: 0.2,
      side: THREE.BackSide
    });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    this.reasonsGroup.add(haloMesh);

    const sunLight = new THREE.PointLight(0xffd9b3, 5, 200, 0.6);
    this.reasonsGroup.add(sunLight);

    // 2. 22 Planets orbiting the Central Star
    const reasonsData = CONFIG.reasons;
    const numPlanets = 22;

    // Luxury planet material colors
    const planetColors = [
      0xe5bda6, // Rose Gold
      0xebd2b0, // Champagne Gold
      0xb19ffb, // Soft Violet
      0xe2e8f0, // Moonlight Silver
      0xffa07a  // Peach/Soft Orange
    ];

    let photoGeo = null;
    let frameGeo = null;
    let frameMat = null;
    let planetGeo = null;

    if (this.showPhotos) {
      photoGeo = new THREE.CircleGeometry(1.6, 32);
      frameGeo = new THREE.RingGeometry(1.6, 1.75, 32);
      frameMat = new THREE.MeshBasicMaterial({
        color: 0xe5bda6,
        side: THREE.DoubleSide
      });
    } else {
      planetGeo = new THREE.SphereGeometry(0.9, 16, 16);
    }

    for (let i = 0; i < numPlanets; i++) {
      const reason = reasonsData[i];

      // Spread orbital distances outwards
      const orbitRadius = 16 + (i * 2.1);
      const angleOffset = Math.random() * Math.PI * 2;
      const speed = 0.15 + (12 / orbitRadius) * 0.3; // Keplerian-like speeds: closer goes faster
      const orbitTilt = (Math.random() - 0.5) * 0.15; // Subtle orbital inclination

      // Create orbital ring line
      const ringGeo = new THREE.RingGeometry(orbitRadius - 0.05, orbitRadius + 0.05, 64);
      ringGeo.rotateX(Math.PI / 2 + orbitTilt);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x555577,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide
      });
      const orbitRing = new THREE.Mesh(ringGeo, ringMat);
      this.reasonsGroup.add(orbitRing);

      // Planet Mesh
      let planetMesh;
      if (this.showPhotos) {
        const textureUrl = reason.image || '/images/photo.png';
        const customTexture = new THREE.TextureLoader().load(textureUrl);
        const photoMat = new THREE.MeshBasicMaterial({
          map: customTexture,
          side: THREE.DoubleSide
        });
        planetMesh = new THREE.Mesh(photoGeo, photoMat);

        // Add rose gold frame ring
        const frameMesh = new THREE.Mesh(frameGeo, frameMat);
        planetMesh.add(frameMesh);
      } else {
        const colorVal = planetColors[i % planetColors.length];
        const planetMat = new THREE.MeshStandardMaterial({
          color: colorVal,
          emissive: colorVal,
          emissiveIntensity: 0.65,
          roughness: 0.15,
          metalness: 0.8
        });
        planetMesh = new THREE.Mesh(planetGeo, planetMat);
      }
      
      // Save orbit dynamics in userData
      planetMesh.userData = {
        type: 'reason',
        index: i,
        data: reasonsData[i],
        radius: orbitRadius,
        speed: speed,
        angle: angleOffset,
        tilt: orbitTilt,
        originalScale: 1.0,
        originalEmissive: 0.65
      };

      // Add miniature orbiting moon for a premium detail on a few outer planets
      if (!this.showPhotos && i > 8 && i % 3 === 0) {
        const moonGeo = new THREE.SphereGeometry(0.2, 8, 8);
        const moonMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
        const moonMesh = new THREE.Mesh(moonGeo, moonMat);
        moonMesh.position.set(1.8, 0.4, 0);
        planetMesh.add(moonMesh);
      }

      this.reasonsGroup.add(planetMesh);
      this.planets.push(planetMesh);
    }
  }

  // --- MILESTONE VI: CELESTIAL CAKE ---

  buildCelestialCake() {
    this.cakeGroup = new THREE.Group();
    // Position cake at x: 0, y: -18, z: -750
    this.cakeGroup.position.set(0, -18, -750);
    this.scene.add(this.cakeGroup);

    // 1. Pedestal Stand
    const standGeo = new THREE.CylinderGeometry(23, 25, 2.5, 32);
    const standMat = new THREE.MeshStandardMaterial({
      color: 0xe5bda6, // Rose Gold
      metalness: 0.9,
      roughness: 0.1
    });
    const stand = new THREE.Mesh(standGeo, standMat);
    stand.position.y = -7;
    this.cakeGroup.add(stand);

    // Pedestal stem
    const stemGeo = new THREE.CylinderGeometry(6, 7, 7, 32);
    const stem = new THREE.Mesh(stemGeo, standMat);
    stem.position.y = -11.5;
    this.cakeGroup.add(stem);

    // 2. Bottom Tier (Deep Violet / Obsidian Cake)
    const bottomGeo = new THREE.CylinderGeometry(18, 18, 9, 64);
    const bottomMat = new THREE.MeshStandardMaterial({
      color: 0x060816, // Cosmic dark
      emissive: 0x0b1026,
      emissiveIntensity: 0.25,
      metalness: 0.3,
      roughness: 0.25
    });
    const bottomTier = new THREE.Mesh(bottomGeo, bottomMat);
    bottomTier.position.y = -1.5;
    this.cakeGroup.add(bottomTier);

    // 3. Top Tier (Champagne cream)
    const topGeo = new THREE.CylinderGeometry(13, 13, 7.5, 64);
    const topMat = new THREE.MeshStandardMaterial({
      color: 0xffe6d0, // Champagne/rose cream
      roughness: 0.4,
      metalness: 0.05
    });
    const topTier = new THREE.Mesh(topGeo, topMat);
    topTier.position.y = 6.5;
    this.cakeGroup.add(topTier);

    // 4. Gold Frosting Piping Trims
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xe5bda6,
      metalness: 0.85,
      roughness: 0.15
    });
    
    // Bottom Tier Trim
    const trimBottomGeo = new THREE.TorusGeometry(18.1, 0.45, 12, 100);
    trimBottomGeo.rotateX(Math.PI / 2);
    const trimBottom = new THREE.Mesh(trimBottomGeo, trimMat);
    trimBottom.position.y = -6.0;
    this.cakeGroup.add(trimBottom);

    // Middle Trim (between tiers)
    const trimMidGeo = new THREE.TorusGeometry(13.1, 0.45, 12, 100);
    trimMidGeo.rotateX(Math.PI / 2);
    const trimMid = new THREE.Mesh(trimMidGeo, trimMat);
    trimMid.position.y = 2.85;
    this.cakeGroup.add(trimMid);

    // Top Trim
    const trimTopGeo = new THREE.TorusGeometry(13.05, 0.4, 12, 100);
    trimTopGeo.rotateX(Math.PI / 2);
    const trimTop = new THREE.Mesh(trimTopGeo, trimMat);
    trimTop.position.y = 10.2;
    this.cakeGroup.add(trimTop);

    // 5. 22 Glowing Candles
    const candleGeo = new THREE.CylinderGeometry(0.25, 0.25, 3.8, 16);
    const candleMat = new THREE.MeshStandardMaterial({
      color: 0xe5bda6, // Rose gold body
      metalness: 0.8,
      roughness: 0.2
    });

    const flameGeo = new THREE.ConeGeometry(0.35, 1.1, 12);
    flameGeo.translate(0, 0.5, 0); // shift pivot to base of flame
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xffa044,
      transparent: true,
      opacity: 0.95
    });

    const circleRadius = 9.5; // Place candles in a ring on top tier
    
    for (let i = 0; i < 22; i++) {
      const angle = (i / 22) * Math.PI * 2;
      const x = Math.cos(angle) * circleRadius;
      const z = Math.sin(angle) * circleRadius;
      
      const candle = new THREE.Mesh(candleGeo, candleMat);
      candle.position.set(x, 12.1, z);
      this.cakeGroup.add(candle);

      // Flame cone
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(x, 14.0, z);
      this.cakeGroup.add(flame);
      this.candleFlames.push(flame);
    }

    // Shared volumetric cake lights (performance optimized: only 2 point lights instead of 22)
    const cakeLight1 = new THREE.PointLight(0xffa54f, 4.0, 75, 0.6);
    cakeLight1.position.set(0, 18, 0);
    this.cakeGroup.add(cakeLight1);
    this.candleLights.push(cakeLight1);

    const cakeLight2 = new THREE.PointLight(0xff7f24, 2.5, 40, 0.8);
    cakeLight2.position.set(0, 14, 0);
    this.cakeGroup.add(cakeLight2);
    this.candleLights.push(cakeLight2);

    // 6. Upward floating gold spark particles
    this.buildCakeSparks();
  }

  buildCakeSparks() {
    const count = 100;
    const sparkGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const velocities = [];

    // Spread coordinates above cake top
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * 10;
      positions[i*3] = Math.cos(angle) * r;
      positions[i*3+1] = 14 + Math.random() * 25; // height offset
      positions[i*3+2] = Math.sin(angle) * r;

      velocities.push(
        (Math.random() - 0.5) * 1.5,
        1.5 + Math.random() * 3.0,
        (Math.random() - 0.5) * 1.5
      );
    }

    sparkGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    
    // Canvas texture for particles
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
    gradient.addColorStop(0, 'rgba(255, 170, 68, 0.8)');
    gradient.addColorStop(1, 'rgba(255, 170, 68, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 16, 16);
    const tex = new THREE.CanvasTexture(canvas);

    const sparkMat = new THREE.PointsMaterial({
      size: 1.2,
      map: tex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.65
    });

    const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    this.cakeGroup.add(sparkPoints);

    this.cakeSparks = {
      points: sparkPoints,
      velocities: velocities,
      count: count
    };
  }

  buildNumber22() {
    const positions = [];
    const colors = [];
    
    const R = 7;
    const centers = [-9, 9]; // Left and right "2"
    
    const goldColor = new THREE.Color('#FFD9B3');
    const roseColor = new THREE.Color('#E5BDA6');
    
    centers.forEach(cx => {
      // 1. Semi-circle (top curve of '2')
      const curvePoints = 80;
      for (let i = 0; i <= curvePoints; i++) {
        const theta = Math.PI - (i / curvePoints) * (Math.PI * 1.25);
        const x = cx + R * Math.cos(theta);
        const y = 10 + R * Math.sin(theta);
        const z = 0;
        positions.push(x, y, z);
      }
      
      // 2. Diagonal line (from bottom-right of curve to bottom-left base)
      const startX = cx + R * Math.cos(-0.25 * Math.PI);
      const startY = 10 + R * Math.sin(-0.25 * Math.PI);
      const endX = cx - R;
      const endY = 10 - 1.5 * R;
      
      const diagPoints = 60;
      for (let i = 1; i <= diagPoints; i++) {
        const t = i / diagPoints;
        const x = startX + (endX - startX) * t;
        const y = startY + (endY - startY) * t;
        const z = 0;
        positions.push(x, y, z);
      }
      
      // 3. Base horizontal line
      const basePoints = 60;
      for (let i = 1; i <= basePoints; i++) {
        const t = i / basePoints;
        const x = (cx - R) + (2 * R) * t;
        const y = 10 - 1.5 * R;
        const z = 0;
        positions.push(x, y, z);
      }
    });
    
    // Add small random noise to positions to make it look organic
    const finalPositions = new Float32Array(positions.length);
    const finalColors = new Float32Array(positions.length);
    
    for (let i = 0; i < positions.length; i += 3) {
      // position
      finalPositions[i] = positions[i] + (Math.random() - 0.5) * 0.4;
      finalPositions[i+1] = positions[i+1] + (Math.random() - 0.5) * 0.4;
      finalPositions[i+2] = positions[i+2] + (Math.random() - 0.5) * 0.4;
      
      // color
      const t = Math.random();
      const c = new THREE.Color().lerpColors(goldColor, roseColor, t);
      finalColors[i] = c.r;
      finalColors[i+1] = c.g;
      finalColors[i+2] = c.b;
    }
    
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(finalPositions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(finalColors, 3));
    
    // Glowing particle texture
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255, 217, 179, 1)');
    grad.addColorStop(0.3, 'rgba(229, 189, 166, 0.8)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);
    const tex = new THREE.CanvasTexture(canvas);
    
    const mat = new THREE.PointsMaterial({
      size: 2.2,
      map: tex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexColors: true,
      opacity: 0 // Start invisible, fade in on blowout!
    });
    
    this.number22Points = new THREE.Points(geo, mat);
    this.number22Points.position.set(0, 35, -800); // Placed above and behind the cake
    this.scene.add(this.number22Points);
  }

  // Extinguish all candles with smoke animation
  extinguishCandles() {
    // 1. Hide candle flames
    this.candleFlames.forEach(flame => {
      flame.visible = false;
    });

    // 2. Turn off lights
    this.candleLights.forEach(light => {
      light.intensity = 0;
    });

    // 3. Stop rising sparks
    if (this.cakeSparks && this.cakeSparks.points) {
      this.cakeSparks.points.visible = false;
    }

    // 4. Generate smoke puff particles
    this.spawnSmoke();
  }

  spawnSmoke() {
    const count = 75;
    const smokeGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const velocities = [];

    // Spawn smoke at the tips of the 22 candles
    for (let i = 0; i < count; i++) {
      const candleIdx = i % 22;
      const angle = (candleIdx / 22) * Math.PI * 2;
      const radius = 9.5;
      
      // Candle tip location
      positions[i*3] = Math.cos(angle) * radius + (Math.random() - 0.5) * 0.6;
      positions[i*3+1] = 14.0 + (Math.random() * 0.4);
      positions[i*3+2] = Math.sin(angle) * radius + (Math.random() - 0.5) * 0.6;

      velocities.push(
        (Math.random() - 0.5) * 1.0,
        1.2 + Math.random() * 2.0, // Rising speed
        (Math.random() - 0.5) * 1.0
      );
    }

    smokeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    // Smoke canvas texture (grey/white cloud)
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(220, 220, 220, 0.45)');
    grad.addColorStop(0.3, 'rgba(180, 180, 180, 0.2)');
    grad.addColorStop(1, 'rgba(180, 180, 180, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);
    const smokeTex = new THREE.CanvasTexture(canvas);

    const smokeMat = new THREE.PointsMaterial({
      size: 2.5,
      map: smokeTex,
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      opacity: 0.8
    });

    const smokePoints = new THREE.Points(smokeGeo, smokeMat);
    this.cakeGroup.add(smokePoints);

    this.smokeParticles = {
      points: smokePoints,
      velocities: velocities,
      life: 1.0,
      count: count
    };
  }

  // --- RENDERING LOOP & INTERACTIONS ---

  animate() {
    requestAnimationFrame(() => this.animate());

    const deltaTime = Math.min(this.clock.getDelta(), 0.1);
    const elapsed = this.clock.getElapsedTime();

    // 1. Animate Constellation halos and billboard photo stars
    this.constellationStars.forEach(star => {
      const ring = star.children.find(c => c.userData.isRing);
      if (ring) {
        ring.rotation.z += 0.8 * deltaTime;
        ring.rotation.x += 0.3 * deltaTime;
      }

      // If this memory star is a flat photo circle, make it billboarded to face the camera
      if (star.userData.data && star.userData.data.image) {
        star.lookAt(this.camera.position);
      }
    });

    // 2. Orbit reasons planets around central sun
    this.planets.forEach(planet => {
      const data = planet.userData;
      // Increment orbit angle
      data.angle += data.speed * deltaTime;

      // Calculate new polar coordinates
      const x = Math.cos(data.angle) * data.radius;
      const z = Math.sin(data.angle) * data.radius;
      const y = Math.sin(data.angle) * data.radius * Math.sin(data.tilt); // Apply inclined orbit tilt

      planet.position.set(x, y, z);
      
      if (this.showPhotos) {
        planet.lookAt(this.camera.position);
      } else {
        // Spin planet on its own axis
        planet.rotation.y += 1.0 * deltaTime;
      }
    });

    // 3. Slowly rotate the Cake
    if (this.cakeGroup) {
      this.cakeGroup.rotation.y += 0.15 * deltaTime;
      
      // Animate candle flames flicker (slight scaling oscillations)
      if (this.candleFlames.length > 0 && this.candleFlames[0].visible) {
        this.candleFlames.forEach((flame, idx) => {
          const flicker = 1.0 + Math.sin(elapsed * 15 + idx) * 0.12;
          flame.scale.set(flicker, flicker, flicker);
        });
      }

      // Animate cake particles upward drift
      if (this.cakeSparks && this.cakeSparks.points && this.cakeSparks.points.visible) {
        const posAttr = this.cakeSparks.points.geometry.attributes.position;
        const count = this.cakeSparks.count;

        for (let i = 0; i < count; i++) {
          let y = posAttr.getY(i);
          y += this.cakeSparks.velocities[i*3+1] * deltaTime;
          
          // Recycle particles once they float high enough
          if (y > 45) {
            y = 14.0 + Math.random() * 2;
          }
          posAttr.setY(i, y);
        }
        posAttr.needsUpdate = true;
      }

      // Animate smoke particles drift
      if (this.smokeParticles) {
        this.smokeParticles.life -= 0.6 * deltaTime;
        if (this.smokeParticles.life <= 0) {
          this.cakeGroup.remove(this.smokeParticles.points);
          this.smokeParticles.points.geometry.dispose();
          this.smokeParticles.points.material.dispose();
          this.smokeParticles = null;
        } else {
          this.smokeParticles.points.material.opacity = this.smokeParticles.life;
          const posAttr = this.smokeParticles.points.geometry.attributes.position;
          const count = this.smokeParticles.count;

          for (let i = 0; i < count; i++) {
            let x = posAttr.getX(i);
            let y = posAttr.getY(i);
            let z = posAttr.getZ(i);

            x += this.smokeParticles.velocities[i*3] * deltaTime;
            y += this.smokeParticles.velocities[i*3+1] * deltaTime;
            z += this.smokeParticles.velocities[i*3+2] * deltaTime;

            // Slow down smoke expansion slightly
            this.smokeParticles.velocities[i*3] *= 0.98;
            this.smokeParticles.velocities[i*3+1] *= 0.98;
            this.smokeParticles.velocities[i*3+2] *= 0.98;

            posAttr.setXYZ(i, x, y, z);
          }
          posAttr.needsUpdate = true;
        }
      }
    }

    // 4. Update fireworks particles
    if (this.fireworks) {
      this.fireworks.update(deltaTime);
    }

    // 5. Nebula rotations
    this.nebulaClouds.forEach((neb, idx) => {
      neb.rotation.z += (0.015 + (idx * 0.005)) * deltaTime;
    });

    // 6. Camera look direction smoothly updates if target exists
    if (this.cameraTarget) {
      this.camera.lookAt(this.cameraTarget);
    }

    this.renderer.render(this.scene, this.camera);
  }

  // --- RAYCASTING & CLICK LOGIC ---

  onMouseMove(event) {
    // Convert to normalized coordinates
    this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    
    // Test interactive objects: constellation stars and planets
    const targets = [...this.constellationStars, ...this.planets];
    const intersects = this.raycaster.intersectObjects(targets);

    if (intersects.length > 0) {
      const hitObj = intersects[0].object;
      
      if (this.hoveredObj !== hitObj) {
        // Reset old hover
        this.resetHover();

        // Highlight new hover
        this.hoveredObj = hitObj;
        document.body.style.cursor = 'pointer';

        // Animate hover scale up
        const isPhoto = (hitObj.userData.data && hitObj.userData.data.image) || (this.showPhotos && hitObj.userData.type === 'reason');
        const targetScale = isPhoto ? 1.4 : 2.0; // Slightly smaller hover scale for photos to avoid overlaps
        hitObj.scale.set(targetScale, targetScale, targetScale);
        
        if (hitObj.material && hitObj.material.emissiveIntensity !== undefined) {
          hitObj.material.emissiveIntensity = 2.0;
        }
      }
    } else {
      this.resetHover();
    }
  }

  resetHover() {
    if (this.hoveredObj) {
      const origScale = this.hoveredObj.userData.originalScale;
      this.hoveredObj.scale.set(origScale, origScale, origScale);
      
      if (this.hoveredObj.material && this.hoveredObj.material.emissiveIntensity !== undefined) {
        this.hoveredObj.material.emissiveIntensity = this.hoveredObj.userData.originalEmissive !== undefined ? this.hoveredObj.userData.originalEmissive : 0.65;
      }
      this.hoveredObj = null;
      document.body.style.cursor = 'default';
    }
  }

  onClick(event) {
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const targets = [...this.constellationStars, ...this.planets];
    const intersects = this.raycaster.intersectObjects(targets);

    if (intersects.length > 0) {
      const hitObj = intersects[0].object;
      const type = hitObj.userData.type;
      const callback = this.clickCallbacks[type];
      
      if (callback) {
        callback(hitObj.userData.data, hitObj.userData.index, hitObj);
      }
    }
  }

  onWindowResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  setClickCallback(type, callback) {
    this.clickCallbacks[type] = callback;
  }
}
