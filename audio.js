// Audio controller for ambient soundtrack
class AudioController {
  constructor() {
    this.audio = document.getElementById('bg-audio');
    this.toggleBtn = document.getElementById('sound-toggle');
    this.isPlaying = false;
    this.volumeTarget = 0.5;
    this.fadeTimer = null;
    this.fireworkAudio = null;

    if (this.audio) {
      this.audio.volume = 0; // Start at zero for fade-in
    }

    this.setupListeners();
  }

  setupListeners() {
    if (this.toggleBtn) {
      this.toggleBtn.addEventListener('click', () => this.toggle());
    }
  }

  start() {
    if (!this.audio) return;

    // Attempt play
    this.audio.play()
      .then(() => {
        this.isPlaying = true;
        this.toggleBtn.classList.remove('hidden');
        this.fadeIn(1.5); // Fade in over 1.5 seconds
        this.updateUI();
      })
      .catch(err => {
        console.warn("Audio autoplay blocked by browser: click required.", err);
      });
  }

  toggle() {
    if (!this.audio) return;

    if (this.isPlaying) {
      this.fadeOut(0.5, () => {
        this.audio.pause();
        this.isPlaying = false;
        this.updateUI();
        this.stopFireworkLoop();
      });
    } else {
      this.audio.play()
        .then(() => {
          this.isPlaying = true;
          this.fadeIn(0.5);
          this.updateUI();
          // Resume firework audio if we are in the cake section and candles are blown
          if (window.mainController && window.mainController.isCakeBlown) {
            const currentSec = window.mainController.sections[window.mainController.currentSectionIndex];
            if (currentSec && currentSec.id === 'cake-section') {
              this.startFireworkLoop();
            }
          }
        });
    }
  }

  startFireworkLoop() {
    if (!this.fireworkAudio) {
      this.fireworkAudio = new Audio('https://assets.mixkit.co/active_storage/sfx/1689/1689-preview.mp3');
      this.fireworkAudio.volume = 0.6;
      this.fireworkAudio.loop = true;
    }
    if (this.isPlaying) {
      this.fireworkAudio.play().catch(err => console.warn("Firework SFX blocked:", err));
    }
  }

  stopFireworkLoop() {
    if (this.fireworkAudio) {
      this.fireworkAudio.pause();
    }
  }

  fadeTo(targetVolume, duration = 1, callback = null) {
    if (!this.audio) return;

    if (this.fadeTimer) {
      clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }

    let currentVol = this.audio.volume;
    const steps = 20;
    const interval = (duration * 1000) / steps;
    const stepAmount = (targetVolume - currentVol) / steps;

    let count = 0;
    this.fadeTimer = setInterval(() => {
      currentVol += stepAmount;
      count++;

      if (count >= steps) {
        this.audio.volume = targetVolume;
        clearInterval(this.fadeTimer);
        this.fadeTimer = null;
        if (callback) callback();
      } else {
        this.audio.volume = Math.max(0, Math.min(1, currentVol));
      }
    }, interval);
  }

  fadeIn(duration = 1, callback = null) {
    this.fadeTo(this.volumeTarget, duration, callback);
  }

  fadeOut(duration = 1, callback = null) {
    this.fadeTo(0, duration, callback);
  }

  playFireworkSfx() {
    if (!this.isPlaying) return;
    const sfx = new Audio('https://assets.mixkit.co/active_storage/sfx/1689/1689-preview.mp3');
    sfx.volume = 0.55;
    sfx.play().catch(err => console.warn("Firework SFX autoplay blocked:", err));
  }

  updateUI() {
    if (!this.toggleBtn) return;

    const icon = this.toggleBtn.querySelector('.icon');
    const text = this.toggleBtn.querySelector('.text');

    if (this.isPlaying) {
      icon.textContent = '🔊';
      text.textContent = 'SOUND ON';
      this.toggleBtn.classList.remove('muted');
    } else {
      icon.textContent = '🔇';
      text.textContent = 'SOUND OFF';
      this.toggleBtn.classList.add('muted');
    }
  }
}

export const audioController = new AudioController();
