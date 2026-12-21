'use strict';
const ZOO_AUDIO = (() => {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  let context = null, music = null, musicBus = null, animalBus = null, callTimer = null, enabled = false, changing = false;

  function init() {
    if (context) return;
    context = new AudioContext();
    const master = context.createGain();
    musicBus = context.createGain();
    animalBus = context.createGain();
    master.gain.value = 0.55;
    musicBus.gain.value = 0;
    animalBus.gain.value = 0;
    musicBus.connect(master);
    animalBus.connect(master);
    master.connect(context.destination);
    music = new Audio('assets/apple_cider.ogg'); // Apple Cider by Zane Little Music, CC0.
    music.loop = true;
    music.preload = 'auto';
    context.createMediaElementSource(music).connect(musicBus);
  }

  function note(frequency, duration, volume, bus, type) {
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type || 'sine';
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(bus);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  function noise(duration, filterType, frequency, volume) {
    const now = context.currentTime, length = Math.ceil(context.sampleRate * duration);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    filter.type = filterType;
    filter.frequency.setValueAtTime(frequency, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, frequency * 0.45), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(animalBus);
    source.start(now);
    source.stop(now + duration);
  }

  function chirp(id) {
    const bird = id === 'kip' || id === 'pinguin';
    const count = bird ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const now = context.currentTime + i * (bird ? 0.18 : 0.26);
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = bird ? 1000 + Math.random() * 450 : 520 + Math.random() * 180;
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(start, now);
      oscillator.frequency.exponentialRampToValueAtTime(start * (bird ? 1.45 : 0.68), now + 0.13);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.09, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      oscillator.connect(gain);
      gain.connect(animalBus);
      oscillator.start(now);
      oscillator.stop(now + 0.17);
    }
  }

  function call(id, quiet) {
    if (!enabled || !context || !ANIMALS[id]) return;
    const volume = quiet ? 0.055 : 0.12;
    if (id === 'kip' || id === 'pinguin' || id === 'aap' || id === 'paddenstoelwolf') {
      chirp(id);
    } else if (id === 'olifant' || id === 'leeuw' || id === 'tijger' || id === 'trex' || id === 'raptor' || id === 'spinosaurus' || id === 'carnotaurus') {
      noise(0.65, 'lowpass', id === 'olifant' ? 1000 : 650, volume);
      note(id === 'olifant' ? 210 : 95, 0.7, volume * 0.7, animalBus, 'sawtooth');
    } else {
      note(id === 'schaap' || id === 'geit' ? 230 : 330, 0.42, volume, animalBus, 'triangle');
      note(id === 'schaap' || id === 'geit' ? 190 : 275, 0.34, volume * 0.7, animalBus, 'sawtooth');
    }
  }

  function scheduleCall() {
    clearTimeout(callTimer);
    if (!enabled) return;
    callTimer = setTimeout(() => {
      if (typeof S !== 'undefined' && S.animals.length) {
        const animal = S.animals[Math.floor(Math.random() * S.animals.length)];
        call(animal.id, true);
      }
      scheduleCall();
    }, 10000 + Math.random() * 9000);
  }

  async function toggle() {
    if (!AudioContext) return { enabled: false, available: false };
    if (changing) return { enabled, available: true };
    changing = true;
    try {
      init();
      if (enabled) {
        enabled = false;
        const now = context.currentTime;
        musicBus.gain.setTargetAtTime(0, now, 0.4);
        animalBus.gain.setTargetAtTime(0, now, 0.3);
        clearTimeout(callTimer);
        setTimeout(() => { if (!enabled) music.pause(); }, 1200);
        return { enabled, available: true };
      }
      await Promise.all([context.resume(), music.play()]);
      enabled = true;
      const now = context.currentTime;
      musicBus.gain.setTargetAtTime(0.35, now, 0.4);
      animalBus.gain.setTargetAtTime(0.8, now, 0.3);
      scheduleCall();
      return { enabled, available: true };
    } catch (error) {
      console.error('Audio kon niet worden gestart:', error);
      enabled = false;
      if (music) music.pause();
      return { enabled: false, available: false };
    } finally {
      changing = false;
    }
  }

  return { toggle, animal: call };
})();
