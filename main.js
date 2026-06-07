import * as THREE from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CONFIG } from './config.js';
import { audioController } from './audio.js';
import { Universe3D } from './scene3d.js';

// Register GSAP plugins
gsap.registerPlugin(ScrollTrigger);

class MainController {
  constructor() {
    // Reset scroll restoration to top on load/reload
    if (history.scrollRestoration) {
      history.scrollRestoration = 'manual';
    }
    window.scrollTo(0, 0);

    this.universe = null;
    this.cameraParams = {
      x: 0,
      y: 0,
      z: 120,
      tx: 0,
      ty: 0,
      tz: 0
    };

    this.scrollTimeline = null;
    this.isIntroComplete = false;
    this.isCakeBlown = false;
    this.isScanning = false;
    this.activeFloatingMsgs = [];
    this.finalCall1 = null;
    this.finalCall2 = null;
    this.isFinalActive = false;

    // Custom Section Snap Scroll State
    this.sections = [];
    this.currentSectionIndex = 0;
    this.isTransitioning = false;

    // Audio SFX instances
    this.fireworkAudio = null;

    this.init();
  }

  init() {
    // 1. Set dynamic content from config
    this.setupDynamicContent();

    // 2. Initialize 3D Universe
    const urlParams = new URLSearchParams(window.location.search);
    const showPhotos = urlParams.get('secret') === 'you';
    this.universe = new Universe3D('bg-canvas', showPhotos);

    // Gather sections
    this.sections = Array.from(document.querySelectorAll('.scroll-section'));

    // 3. Register 3D Click Handlers (Memory and Reason reveals)
    this.setupClickCallbacks();

    // 4. Setup Main Interactive Listeners
    this.setupInteractionListeners();

    // 5. Setup Custom Section Snap Scroll Listeners
    this.setupSnapScroll();

    // Lock scroll during intro
    document.body.classList.add('no-scroll');
  }

  setupDynamicContent() {
    // Inject configured herName into HTML placeholders
    const revealNames = document.querySelectorAll('.her-name-reveal');
    revealNames.forEach(el => {
      el.textContent = CONFIG.herName;
    });

    const revealLastNames = document.querySelectorAll('.her-last-name-reveal');
    revealLastNames.forEach(el => {
      el.textContent = CONFIG.herLastName || '';
    });

    const finalName = document.querySelector('.her-name-final');
    if (finalName) {
      if (CONFIG.herLastName) {
        finalName.innerHTML = `${CONFIG.herName}<br><span class="final-last-name" style="font-size: 0.6em; opacity: 0.8; letter-spacing: 0.3em; display: block; margin-top: 5px;">${CONFIG.herLastName.toUpperCase()}</span>`;
      } else {
        finalName.textContent = CONFIG.herName;
      }
    }

    const targetVal = document.getElementById('target-name-val');
    if (targetVal) {
      targetVal.textContent = CONFIG.herName;
    }

    // Populate Letter Content
    const letterBody = document.getElementById('letter-body-text');
    if (letterBody) {
      letterBody.textContent = CONFIG.letter;
    }

    const letterTitle = document.getElementById('letter-title-text');
    if (letterTitle) {
      letterTitle.textContent = CONFIG.letterTitle;
    }
  }

  // --- MILESTONE POPUPS (CARD REVEALERS) ---

  setupClickCallbacks() {
    // Memory constellation node click
    this.universe.setClickCallback('memory', (data, index, mesh) => {
      this.openPopup({
        date: data.date,
        title: data.title,
        description: data.description,
        isMemory: true,
        imageUrl: data.image || null
      });

      // Trigger a small burst of stardust fireworks at the star's coordinate
      const absolutePos = new THREE.Vector3();
      mesh.getWorldPosition(absolutePos);
      this.universe.fireworks.launch(absolutePos, 'spherical', 'rosegold', 60);
    });

    // Orbit planet click
    this.universe.setClickCallback('reason', (data, index, mesh) => {
      this.openPopup({
        date: `REASON ${index + 1} OF 22`,
        title: "Why I Love You",
        description: data.text || data,
        isMemory: false,
        imageUrl: data.image || null
      });

      // Trigger small thematic firework at the planet coordinate
      const absolutePos = new THREE.Vector3();
      mesh.getWorldPosition(absolutePos);
      this.universe.fireworks.launch(absolutePos, 'spherical', 'gold', 50);
    });
  }

  openPopup({ date, title, description, isMemory, imageUrl = null }) {
    const modal = document.getElementById('popup-modal');
    const dateEl = document.getElementById('popup-date-el');
    const titleEl = document.getElementById('popup-title-el');
    const descEl = document.getElementById('popup-description-el');
    const symbolEl = modal.querySelector('.constellation-symbol');
    const imgEl = document.getElementById('popup-custom-img');

    dateEl.textContent = date;
    titleEl.textContent = title;
    descEl.textContent = description;

    // Show/hide custom image
    if (imageUrl) {
      if (imgEl) {
        imgEl.src = imageUrl;
        imgEl.classList.remove('hidden');
      }
      if (symbolEl) {
        symbolEl.classList.add('hidden');
      }
    } else {
      if (imgEl) {
        imgEl.classList.add('hidden');
      }
      if (symbolEl) {
        symbolEl.classList.remove('hidden');
      }
    }

    // Custom styling depending on type
    if (isMemory) {
      if (symbolEl) symbolEl.textContent = '✦';
      modal.style.borderColor = 'rgba(229, 189, 166, 0.2)';
    } else {
      if (symbolEl) symbolEl.textContent = '🪐';
      modal.style.borderColor = 'rgba(177, 159, 251, 0.2)';
    }

    modal.classList.add('show');
    // Lock background scrolling momentarily
    document.body.classList.add('no-scroll');
  }

  closePopup() {
    const modal = document.getElementById('popup-modal');
    modal.classList.remove('show');
    if (this.isIntroComplete) {
      document.body.classList.remove('no-scroll');
    }
  }

  // --- BUTTON CLICKS & NARRATIVE TRIGGERS ---

  setupInteractionListeners() {
    // 1. Begin Journey / Start Overlay
    const enterBtn = document.getElementById('enter-btn');
    enterBtn.addEventListener('click', () => this.startIntroSequence());

    // 2. Close Popup Modal
    const closeBtn = document.getElementById('close-popup-btn');
    closeBtn.addEventListener('click', () => this.closePopup());

    // Close modal on background click
    document.getElementById('popup-modal').addEventListener('click', (e) => {
      if (e.target === document.getElementById('popup-modal')) {
        this.closePopup();
      }
    });

    // 3. Scan Target Button (Love Detector)
    const scanBtn = document.getElementById('scan-btn');
    if (scanBtn) {
      scanBtn.addEventListener('click', () => this.runLoveDetectorScan());
    }

    // 4. Blow Out Candles Button
    const blowBtn = document.getElementById('blow-candles-btn');
    if (blowBtn) {
      blowBtn.addEventListener('click', () => this.blowOutCandles());
    }

    // 5. Replay Journey Button
    const replayBtn = document.getElementById('replay-btn');
    if (replayBtn) {
      replayBtn.addEventListener('click', () => this.replayJourney());
    }
  }

  setupSnapScroll() {
    // 1. Wheel Listener (desktop scrolling)
    window.addEventListener('wheel', (e) => {
      if (!this.isIntroComplete || this.isScanning || document.body.classList.contains('no-scroll')) return;

      const letterBody = e.target.closest('.letter-body');
      if (letterBody) {
        const isScrollingDown = e.deltaY > 0;
        const isAtBottom = Math.ceil(letterBody.scrollTop + letterBody.clientHeight) >= letterBody.scrollHeight;
        const isAtTop = letterBody.scrollTop <= 0;

        if ((isScrollingDown && !isAtBottom) || (!isScrollingDown && !isAtTop)) {
          // Allow normal scroll inside the letter-body
          return;
        }
      }

      e.preventDefault();

      if (this.isTransitioning) return;

      if (e.deltaY > 0) {
        this.scrollToSection(this.currentSectionIndex + 1);
      } else if (e.deltaY < 0) {
        this.scrollToSection(this.currentSectionIndex - 1);
      }
    }, { passive: false });

    // 2. Touch Listeners (mobile swipe gestures)
    let touchStartY = 0;
    window.addEventListener('touchstart', (e) => {
      if (!this.isIntroComplete || this.isScanning || document.body.classList.contains('no-scroll')) return;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (!this.isIntroComplete || this.isScanning || document.body.classList.contains('no-scroll')) return;

      const letterBody = e.target.closest('.letter-body');
      if (letterBody) {
        const currentY = e.touches[0].clientY;
        const swipeDeltaY = touchStartY - currentY;
        const isScrollingDown = swipeDeltaY > 0;
        const isAtBottom = Math.ceil(letterBody.scrollTop + letterBody.clientHeight) >= letterBody.scrollHeight;
        const isAtTop = letterBody.scrollTop <= 0;

        if ((isScrollingDown && !isAtBottom) || (!isScrollingDown && !isAtTop)) {
          // Allow normal touch scroll inside the letter-body
          return;
        }
      }

      if (e.cancelable) {
        e.preventDefault();
      }
    }, { passive: false });

    window.addEventListener('touchend', (e) => {
      if (!this.isIntroComplete || this.isScanning || document.body.classList.contains('no-scroll')) return;
      if (this.isTransitioning) return;

      const touchEndY = e.changedTouches[0].clientY;
      const deltaY = touchStartY - touchEndY;

      if (Math.abs(deltaY) > 50) {
        if (deltaY > 0) {
          this.scrollToSection(this.currentSectionIndex + 1);
        } else {
          this.scrollToSection(this.currentSectionIndex - 1);
        }
      }
    }, { passive: true });

    // 3. Keydown Listener (keyboard navigation)
    window.addEventListener('keydown', (e) => {
      if (!this.isIntroComplete || this.isScanning || document.body.classList.contains('no-scroll')) return;

      const keys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'];
      if (keys.includes(e.key)) {
        e.preventDefault();
        if (this.isTransitioning) return;

        if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
          this.scrollToSection(this.currentSectionIndex + 1);
        } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
          this.scrollToSection(this.currentSectionIndex - 1);
        } else if (e.key === 'Home') {
          this.scrollToSection(0);
        } else if (e.key === 'End') {
          this.scrollToSection(this.sections.length - 1);
        }
      }
    });

    // 4. Synchronize current section index with manual scrolls
    window.addEventListener('scroll', () => {
      if (this.isTransitioning || !this.isIntroComplete) return;

      const scrollY = window.scrollY || window.pageYOffset;
      let closestIndex = 0;
      let minDistance = Infinity;

      this.sections.forEach((section, idx) => {
        const distance = Math.abs(section.offsetTop - scrollY);
        if (distance < minDistance) {
          minDistance = distance;
          closestIndex = idx;
        }
      });

      const oldIndex = this.currentSectionIndex;
      this.currentSectionIndex = closestIndex;
      if (oldIndex !== closestIndex) {
        this.onSectionChange(closestIndex);
      }
    });
  }

  onSectionChange(newIndex) {
    const section = this.sections[newIndex];
    if (!section) return;

    // Check if entering cake section dynamically by ID
    if (section.id === 'cake-section') {
      if (!this.isCakeBlown) {
        // Volume down for cake scene to keep it intimate
        audioController.fadeTo(0.15, 1.5);
      } else {
        // If already blown, keep volume up
        audioController.fadeTo(0.75, 1.5);
      }
    } else {
      // Normal volume for other sections
      audioController.fadeTo(0.5, 1.5);
    }
  }


  scrollToSection(index) {
    if (index < 0 || index >= this.sections.length) return;

    this.onSectionChange(index);

    this.isTransitioning = true;
    this.currentSectionIndex = index;

    const targetSection = this.sections[index];
    const targetScrollTop = targetSection.offsetTop;

    const startScroll = window.scrollY || window.pageYOffset;
    const scrollObj = { y: startScroll };

    gsap.to(scrollObj, {
      y: targetScrollTop,
      duration: 1.2,
      ease: "power2.inOut",
      onUpdate: () => {
        window.scrollTo(0, scrollObj.y);
      },
      onComplete: () => {
        this.isTransitioning = false;
      }
    });
  }

  startIntroSequence() {
    // Start background music
    audioController.start();

    // Check if in development mode to skip intro sequence
    if (!import.meta.env.DEV) {
      document.getElementById('enter-overlay').classList.add('hidden');
      this.universe.camera.position.set(0, 0, 120);
      this.unlockScrollJourney();
      return;
    }

    // Fade out start screen
    gsap.to('#enter-overlay', {
      opacity: 0,
      duration: 1.2,
      onComplete: () => {
        document.getElementById('enter-overlay').classList.add('hidden');
      }
    });

    // Display narrative overlay step-by-step
    const narrativeContainer = document.getElementById('intro-narrative');
    narrativeContainer.classList.remove('hidden');

    const steps = [
      document.getElementById('narrative-1'),
      document.getElementById('narrative-2'),
      document.getElementById('narrative-3'),
      document.getElementById('narrative-4'),
      document.getElementById('narrative-5')
    ];

    const tl = gsap.timeline({
      onComplete: () => {
        // Fade out narrative container
        gsap.to('#intro-narrative', {
          opacity: 0,
          duration: 1.5,
          onComplete: () => {
            document.getElementById('intro-narrative').classList.add('hidden');
            this.unlockScrollJourney();
          }
        });
      }
    });

    // Slowly fly camera in from deep space during text reveal
    this.universe.camera.position.set(0, 0, 750);
    gsap.to(this.universe.camera.position, {
      z: 120,
      duration: 16.5,
      ease: "power2.out"
    });

    // Step-by-step fade animations
    steps.forEach((step, idx) => {
      const displayDuration = idx === 4 ? 3.8 : 2.5; // Stay longer on the name reveal

      tl.to(step, {
        onStart: () => step.classList.add('active'),
        opacity: 1,
        scale: 1,
        duration: 1.0
      })
        .to(step, {
          opacity: 1, // hold
          duration: displayDuration
        })
        .to(step, {
          onStart: () => {
            step.classList.remove('active');
            step.classList.add('exit');
          },
          opacity: 0,
          duration: 0.8
        });
    });
  }

  unlockScrollJourney() {
    this.isIntroComplete = true;
    document.body.classList.remove('no-scroll');

    // Show UI indicators
    document.getElementById('scroll-indicator').classList.remove('hidden');

    // Initialize ScrollTrigger Timeline for camera flight
    this.setupScrollAnimation();
  }

  // --- SCROLLTRIGGER ENGINE: CAM COMPOSITION ---

  setupScrollAnimation() {
    // Create master camera timeline
    this.scrollTimeline = gsap.timeline({
      scrollTrigger: {
        trigger: '#scroll-container',
        start: 'top top',
        end: 'bottom bottom',
        scrub: 1.5, // Smooth lag effect
        onUpdate: (self) => {
          // Sync animated parameters to active camera
          this.universe.camera.position.set(this.cameraParams.x, this.cameraParams.y, this.cameraParams.z);
          this.universe.cameraTarget = new THREE.Vector3(this.cameraParams.tx, this.cameraParams.ty, this.cameraParams.tz);

          // Custom triggers at key percentages of scroll path
          this.checkScrollEvents(self.progress);
        }
      }
    });

    // Initialize parameters
    this.cameraParams = {
      x: 0, y: 0, z: 120,
      tx: 0, ty: 0, tz: 0
    };

    // Static mapping of section IDs to camera parameters and transition/pause durations
    const sectionCameraConfigs = {
      'memories-section': {
        x: 0, y: -45, z: -60,
        tx: 0, ty: -45, tz: -120,
        ease: 'none',
        transDur: 10,
        pauseDur: 4
      },
      'reasons-section': {
        x: 82, y: 15, z: -230,
        tx: 110, ty: 15, tz: -270,
        ease: 'power1.inOut',
        transDur: 12,
        pauseDur: 4
      },
      'messages-section': {
        x: -50, y: 20, z: -360,
        tx: -80, ty: 20, tz: -400,
        ease: 'power1.inOut',
        transDur: 10,
        pauseDur: 4
      },
      'detector-section': {
        x: 0, y: 10, z: -500,
        tx: 0, ty: 10, tz: -550,
        ease: 'power1.inOut',
        transDur: 10,
        pauseDur: 4
      },
      'cake-section': {
        x: 0, y: 0, z: -710,
        tx: 0, ty: -10, tz: -750,
        ease: 'power2.inOut',
        transDur: 12,
        pauseDur: 6
      },
      'letter-section': {
        x: -25, y: -5, z: -910,
        tx: -40, ty: -10, tz: -950,
        ease: 'power1.inOut',
        transDur: 12,
        pauseDur: 4
      },
      'final-section': {
        x: 0, y: 10, z: -1020,
        tx: 0, ty: 0, tz: -1200,
        ease: 'power2.out',
        transDur: 12,
        pauseDur: 0
      }
    };

    // Build timeline sections dynamically based on present DOM elements
    this.sections.forEach((section) => {
      const id = section.id;
      if (id === 'hero-section') return; // Skip hero since we start there

      const config = sectionCameraConfigs[id];
      if (config) {
        this.scrollTimeline.to(this.cameraParams, {
          x: config.x,
          y: config.y,
          z: config.z,
          tx: config.tx,
          ty: config.ty,
          tz: config.tz,
          ease: config.ease,
          duration: config.transDur
        });

        if (config.pauseDur > 0) {
          this.scrollTimeline.to(this.cameraParams, {
            duration: config.pauseDur
          });
        }
      }
    });

    // Wire HTML section card triggers (fade out body text as we scroll)
    const sections = ['hero-section', 'memories-section', 'reasons-section', 'messages-section', 'detector-section', 'cake-section', 'letter-section', 'final-section'];
    sections.forEach(id => {
      const content = document.querySelector(`#${id} .section-content`);
      if (content) {
        gsap.fromTo(content,
          { opacity: 0, y: 30 },
          {
            opacity: 1,
            y: 0,
            duration: 1,
            scrollTrigger: {
              trigger: `#${id}`,
              start: 'top center',
              end: 'bottom center',
              toggleActions: 'play reverse play reverse',
              scrub: true
            }
          }
        );
      }
    });

    // Special listener to pin the scanner and cake card (guarded for DOM existence)
    if (document.getElementById('detector-section') && document.querySelector('#detector-section .section-content')) {
      ScrollTrigger.create({
        trigger: '#detector-section',
        start: 'top top',
        end: 'bottom bottom',
        pin: '#detector-section .section-content',
        scrub: true
      });
    }

    if (document.getElementById('cake-section') && document.querySelector('#cake-ui-overlay')) {
      ScrollTrigger.create({
        trigger: '#cake-section',
        start: 'top top',
        end: 'bottom bottom',
        pin: '#cake-ui-overlay',
        scrub: true
      });
    }
  }

  // Handle mid-scroll events triggers
  checkScrollEvents(progress) {
    const messagesIdx = this.sections.findIndex(s => s.id === 'messages-section');
    const finalIdx = this.sections.findIndex(s => s.id === 'final-section');

    // 1. Cosmic Floating Messages Trigger
    if (messagesIdx !== -1 && this.currentSectionIndex === messagesIdx) {
      this.triggerFloatingMessages();
    } else {
      this.clearFloatingMessages();
    }

    // 2. Hide scroll hint towards the end
    const scrollHint = document.getElementById('scroll-indicator');
    if (scrollHint) {
      if (progress > 0.88) {
        scrollHint.style.opacity = 0;
      } else {
        scrollHint.style.opacity = 1;
      }
    }

    // 3. Final scene connection & heart formation
    if (finalIdx !== -1 && this.currentSectionIndex === finalIdx) {
      this.triggerFinalSceneGlow();
    } else {
      this.resetFinalSceneGlow();
    }
  }

  // --- FLOATING MESSAGES SYSTEM ---

  triggerFloatingMessages() {
    if (this.activeFloatingMsgs.length > 0) return; // Already running

    const count = CONFIG.messages.length;

    CONFIG.messages.forEach((msg, idx) => {
      const div = document.createElement('div');
      div.className = 'floating-cosmic-msg glass';
      div.textContent = msg;

      // Random space distributions
      const topPos = 20 + Math.random() * 50; // 20% to 70% height
      const leftPos = Math.random() > 0.5 ? 5 + Math.random() * 20 : 65 + Math.random() * 20; // Spread left/right

      div.style.top = `${topPos}%`;
      div.style.left = `${leftPos}%`;

      document.body.appendChild(div);
      this.activeFloatingMsgs.push(div);

      // Float upwards and fade in/out via GSAP
      gsap.fromTo(div,
        { opacity: 0, y: 60, scale: 0.9 },
        {
          opacity: 0.9,
          y: -80,
          scale: 1,
          duration: 6.0 + Math.random() * 4.0,
          delay: idx * 1.5,
          repeat: -1,
          yoyo: false,
          ease: 'power1.inOut'
        }
      );
    });
  }

  clearFloatingMessages() {
    if (this.activeFloatingMsgs.length === 0) return;

    this.activeFloatingMsgs.forEach(div => {
      gsap.killTweensOf(div);
      div.remove();
    });
    this.activeFloatingMsgs = [];
  }

  // --- LOVE DETECTOR SCANNERS ---

  runLoveDetectorScan() {
    if (this.isScanning) return;
    this.isScanning = true;

    const scanBtn = document.getElementById('scan-btn');
    const scanLine = document.querySelector('.scan-line');
    const resultsPanel = document.getElementById('scanner-results');
    const statusText = document.getElementById('scan-progress-text');
    const scannerCard = document.getElementById('scanner-card');
    const dot = document.querySelector('.scan-status-dot');

    // UI Feedback
    scanBtn.disabled = true;
    scanBtn.style.opacity = 0.5;
    scanLine.classList.add('scanning');
    statusText.textContent = "INITIALIZING BIOMETRIC SCAN...";
    scannerCard.classList.add('laser-glowing-effect');

    // Change dot to pulsing red alert
    dot.classList.remove('green');
    dot.classList.add('pulsing-red');

    // Scanning progress text timeline
    const textStates = [
      "ACQUIRING NEURAL ALIGNMENT...",
      "MEASURING BEAUTY INDEX...",
      "CALCULATING CUTENESS THRESHOLD...",
      "ANOMALY DETECTED: VALUE OVERFLOW",
      "COMPILING SYSTEM SUMMARY..."
    ];

    let t = gsap.timeline({
      onComplete: () => {
        // Complete Scan
        scanLine.classList.remove('scanning');
        statusText.textContent = "SCAN COMPLETED WITH ANOMALIES";
        resultsPanel.classList.remove('hidden');

        // Final sound and luxury firework pop!
        this.universe.fireworks.launch(new THREE.Vector3(0, 10, -550), 'heart', 'violet', 120);
      }
    });

    textStates.forEach((state, i) => {
      t.call(() => {
        statusText.textContent = state;
      }, null, i * 0.9 + 0.5);
    });
  }

  // --- CELESTIAL CAKE EVENT (BLOW CANDLES) ---

  blowOutCandles() {
    if (this.isCakeBlown) return;
    this.isCakeBlown = true;

    // 1. Trigger Three.js candle blowout smoke and lights off
    this.universe.extinguishCandles();

    // 2. Play firework sound effect
    if (!this.fireworkAudio) {
      this.fireworkAudio = new Audio('https://assets.mixkit.co/active_storage/sfx/1689/1689-preview.mp3');
      this.fireworkAudio.volume = 0.6;
      this.fireworkAudio.loop = true;
    }
    if (audioController.isPlaying) {
      this.fireworkAudio.play().catch(err => console.warn("Firework SFX blocked:", err));
    }

    // 3. Fade music volume UP to 0.75 for grand finale
    audioController.fadeTo(0.75, 2.0);

    // 4. Fade in number 22 points in sky
    if (this.universe.number22Points) {
      gsap.to(this.universe.number22Points.material, {
        opacity: 0.95,
        duration: 3.5,
        ease: "power2.out"
      });
    }

    // 5. Lock scroll temporarily and animate cinematic zoom out
    document.body.classList.add('no-scroll');
    gsap.to(this.universe.camera.position, {
      x: 0,
      y: 14,
      z: -630,
      duration: 5.0,
      ease: "power2.inOut",
      onUpdate: () => {
        this.universe.cameraTarget = new THREE.Vector3(0, 16, -800);
      },
      onComplete: () => {
        setTimeout(() => {
          if (this.isIntroComplete && !document.getElementById('replay-overlay').classList.contains('active')) {
            document.body.classList.remove('no-scroll');
          }
        }, 1500);
      }
    });

    // 6. Play elegant blowout buttons fade out
    const blowBtn = document.getElementById('blow-candles-btn');
    const wishPrompt = document.getElementById('wish-prompt');

    gsap.to(blowBtn, {
      opacity: 0,
      scale: 0.9,
      duration: 0.6,
      onComplete: () => {
        blowBtn.style.display = 'none';
        wishPrompt.classList.remove('hidden');

        // Launch a romantic shooting star!
        this.launchShootingStar();
      }
    });

    // 7. Trigger massive celebratory fireworks and gold particles storm
    setTimeout(() => {
      this.universe.fireworks.launch(new THREE.Vector3(0, 25, -780), 'spherical', 'gold', 250);
    }, 1000);

    setTimeout(() => {
      this.universe.fireworks.launch(new THREE.Vector3(-30, 45, -800), 'galaxy', 'violet', 180);
    }, 1800);

    setTimeout(() => {
      this.universe.fireworks.launch(new THREE.Vector3(30, 40, -800), 'heart', 'rosegold', 220);
    }, 2600);

    // Gold particles storm (stardust filling the sky)
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        const x = (Math.random() - 0.5) * 80;
        const y = 20 + Math.random() * 40;
        const z = -800 + (Math.random() - 0.5) * 60;
        this.universe.fireworks.launch(new THREE.Vector3(x, y, z), 'spherical', 'gold', 150);
      }, 3500 + i * 500);
    }
  }

  launchShootingStar() {
    // Make a beautiful glowing particle cross the sky in 3D
    const starGeo = new THREE.SphereGeometry(0.6, 8, 8);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const star = new THREE.Mesh(starGeo, starMat);
    this.universe.scene.add(star);

    // Initial position
    star.position.set(-100, 80, -780);

    // Trail particles
    const trailCount = 20;
    const trailGeo = new THREE.BufferGeometry();
    const trailPos = new Float32Array(trailCount * 3);
    for (let i = 0; i < trailCount * 3; i++) trailPos[i] = star.position.toArray()[i % 3];
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
    const trailMat = new THREE.PointsMaterial({
      size: 0.8,
      color: 0xe5bda6,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending
    });
    const trailPoints = new THREE.Points(trailGeo, trailMat);
    this.universe.scene.add(trailPoints);

    // Animate star diagonal path across the screen
    gsap.to(star.position, {
      x: 100,
      y: -60,
      z: -780,
      duration: 1.6,
      ease: 'none',
      onUpdate: () => {
        // Shift trail points back
        const posAttr = trailPoints.geometry.attributes.position;
        for (let i = trailCount - 1; i > 0; i--) {
          posAttr.setXYZ(i, posAttr.getX(i - 1), posAttr.getY(i - 1), posAttr.getZ(i - 1));
        }
        posAttr.setXYZ(0, star.position.x, star.position.y, star.position.z);
        posAttr.needsUpdate = true;
      },
      onComplete: () => {
        // Clean up
        this.universe.scene.remove(star);
        this.universe.scene.remove(trailPoints);
        starGeo.dispose();
        starMat.dispose();
        trailGeo.dispose();
        trailMat.dispose();
      }
    });
  }

  // --- FINAL CLIMAX SCENE ---

  triggerFinalSceneGlow() {
    if (this.isFinalActive) return;
    this.isFinalActive = true;

    // 1. Move memory constellation and solar system objects toward the final cluster to merge!
    gsap.to(this.universe.constellationGroup.position, {
      x: -30, y: 15, z: -1180,
      duration: 5,
      ease: 'power2.out'
    });
    gsap.to(this.universe.reasonsGroup.position, {
      x: 30, y: 15, z: -1180,
      duration: 5,
      ease: 'power2.out'
    });

    // 2. Animate the final typographic reveals
    const finalHeading = document.getElementById('final-birthday-heading');
    const quote1 = document.getElementById('final-subquote-1');
    const quote2 = document.getElementById('final-subquote-2');

    finalHeading.classList.add('show');

    // Sequence subquotes and save references so they can be cleaned up on scroll-up
    this.finalCall1 = gsap.delayedCall(2.2, () => {
      quote1.classList.add('show');
      this.universe.fireworks.launch(new THREE.Vector3(0, 30, -1200), 'heart', 'rosegold', 250);
    });

    this.finalCall2 = gsap.delayedCall(4.8, () => {
      quote2.classList.add('show');
      this.universe.fireworks.launch(new THREE.Vector3(0, 30, -1200), 'spherical', 'gold', 300);

      // Start grand finale looping fireworks
      this.startGrandFinaleExplosions();
    });
  }

  resetFinalSceneGlow() {
    if (!this.isFinalActive) return;
    this.isFinalActive = false;

    // Kill any active delayed call timers to prevent background triggers on scroll-up
    if (this.finalCall1) {
      this.finalCall1.kill();
      this.finalCall1 = null;
    }
    if (this.finalCall2) {
      this.finalCall2.kill();
      this.finalCall2 = null;
    }

    // Return to original coordinate slots
    gsap.to(this.universe.constellationGroup.position, {
      x: 0, y: -45, z: -120,
      duration: 3,
      ease: 'power1.inOut'
    });
    gsap.to(this.universe.reasonsGroup.position, {
      x: 110, y: 15, z: -270,
      duration: 3,
      ease: 'power1.inOut'
    });

    // Hide text cards
    document.getElementById('final-birthday-heading').classList.remove('show');
    document.getElementById('final-subquote-1').classList.remove('show');
    document.getElementById('final-subquote-2').classList.remove('show');

    // Stop looping fireworks
    if (this.finaleTimer) {
      clearInterval(this.finaleTimer);
      this.finaleTimer = null;
    }
  }

  startGrandFinaleExplosions() {
    if (this.finaleTimer) return;

    let iterations = 0;
    const maxIterations = 8; // Number of loops before fading out

    this.finaleTimer = setInterval(() => {
      iterations++;

      if (iterations >= maxIterations) {
        clearInterval(this.finaleTimer);
        this.finaleTimer = null;
        this.climaxFadeToBlack();
        return;
      }

      // Spawn random colored fireworks in sky
      const x = (Math.random() - 0.5) * 120;
      const y = 10 + Math.random() * 45;
      const z = -1200 + (Math.random() - 0.5) * 50;

      const types = ['spherical', 'heart', 'galaxy', 'nebula'];
      const colors = ['gold', 'rosegold', 'violet', 'silver', 'white'];

      const chosenType = types[Math.floor(Math.random() * types.length)];
      const chosenColor = colors[Math.floor(Math.random() * colors.length)];

      this.universe.fireworks.launch(new THREE.Vector3(x, y, z), chosenType, chosenColor, 180);
    }, 1800);
  }

  climaxFadeToBlack() {
    // 1. Slow down sound volume target
    audioController.fadeOut(5.0);

    // 2. Slow fade universe to absolute dark (fog and camera rise)
    gsap.to(this.universe.camera.position, {
      y: 150,
      duration: 6.0,
      ease: 'power1.inOut'
    });

    // 3. Reveal and fade in the Replay screen
    const replayOverlay = document.getElementById('replay-overlay');
    if (replayOverlay) {
      replayOverlay.classList.remove('hidden');
      document.body.classList.add('no-scroll');
      gsap.to(replayOverlay, {
        opacity: 1,
        duration: 5.0,
        ease: 'power1.inOut'
      });
    }
  }

  replayJourney() {
    const replayOverlay = document.getElementById('replay-overlay');
    if (replayOverlay) {
      gsap.to(replayOverlay, {
        opacity: 0,
        duration: 1.0,
        onComplete: () => {
          replayOverlay.classList.add('hidden');
        }
      });
    }

    // Reset scroll back to top immediately
    window.scrollTo(0, 0);
    this.currentSectionIndex = 0;
    this.isTransitioning = false;

    // Reset GSAP scroll timeline back to start
    if (this.scrollTimeline) {
      this.scrollTimeline.progress(0);
    }

    // Reset state variables
    this.isCakeBlown = false;
    this.isScanning = false;
    this.isFinalActive = false;

    // Stop firework SFX
    if (this.fireworkAudio) {
      this.fireworkAudio.pause();
      this.fireworkAudio.currentTime = 0;
    }

    // Hide 22 Points
    if (this.universe.number22Points) {
      this.universe.number22Points.material.opacity = 0;
    }
    if (this.finaleTimer) {
      clearInterval(this.finaleTimer);
      this.finaleTimer = null;
    }
    if (this.finalCall1) {
      this.finalCall1.kill();
      this.finalCall1 = null;
    }
    if (this.finalCall2) {
      this.finalCall2.kill();
      this.finalCall2 = null;
    }

    // Reset Love Detector UI
    const scanBtn = document.getElementById('scan-btn');
    const scanLine = document.querySelector('.scan-line');
    const resultsPanel = document.getElementById('scanner-results');
    const statusText = document.getElementById('scan-progress-text');
    const scannerCard = document.getElementById('scanner-card');
    const dot = document.querySelector('.scan-status-dot');

    if (scanBtn) {
      scanBtn.disabled = false;
      scanBtn.style.opacity = 1;
    }
    if (scanLine) scanLine.classList.remove('scanning');
    if (resultsPanel) resultsPanel.classList.add('hidden');
    if (statusText) statusText.textContent = "READY TO SCAN TARGET";
    if (scannerCard) scannerCard.classList.remove('laser-glowing-effect');
    if (dot) {
      dot.classList.add('green');
      dot.classList.remove('pulsing-red');
    }

    // Reset Cake UI
    const blowBtn = document.getElementById('blow-candles-btn');
    const wishPrompt = document.getElementById('wish-prompt');
    if (blowBtn) {
      blowBtn.style.display = 'inline-block';
      blowBtn.style.opacity = 1;
      blowBtn.style.transform = 'scale(1)';
    }
    if (wishPrompt) {
      wishPrompt.classList.add('hidden');
    }

    // Reset 3D Scene Elements
    // Relight 3D cake candles
    this.universe.candleFlames.forEach(flame => {
      flame.visible = true;
    });
    this.universe.candleLights[0].intensity = 4.0;
    this.universe.candleLights[1].intensity = 2.5;

    if (this.universe.cakeSparks && this.universe.cakeSparks.points) {
      this.universe.cakeSparks.points.visible = true;
    }
    // Remove smoke particles if any
    if (this.universe.smokeParticles) {
      this.universe.cakeGroup.remove(this.universe.smokeParticles.points);
      this.universe.smokeParticles = null;
    }

    // Restore 3D group locations
    this.universe.constellationGroup.position.set(0, -45, -120);
    this.universe.reasonsGroup.position.set(110, 15, -270);
    this.universe.scene.fog.density = 0.0015;

    // Reset text cards
    document.getElementById('final-birthday-heading').classList.remove('show');
    document.getElementById('final-subquote-1').classList.remove('show');
    document.getElementById('final-subquote-2').classList.remove('show');

    // Restart the soundtrack
    audioController.start();

    // Re-enable scroll
    document.body.classList.remove('no-scroll');
  }
}

// Instantiate on load
window.addEventListener('DOMContentLoaded', () => {
  new MainController();
});
