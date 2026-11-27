// All sound is synthesised with WebAudio: no audio files, nothing to download. Every effect
// is a short envelope over an oscillator (or a burst of noise), so the game plays offline and
// the whole soundtrack fits in this one file.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.25;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(frequency, seconds, type, volume, slideTo) {
    if (!ensure() || muted) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(now);
    oscillator.stop(now + seconds + 0.02);
  }

  function noise(seconds, volume, lowpass) {
    if (!ensure() || muted) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    /** Call from any user gesture: browsers only let sound start after one. */
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** A two-note gobble when the turkey jumps. */
    gobble() {
      tone(520, 0.09, 'square', 0.5, 380);
      window.setTimeout(() => tone(660, 0.12, 'square', 0.5, 300), 70);
    },
    /** A bright cluck for a corn cob. */
    cluck() {
      tone(880, 0.07, 'triangle', 0.6, 1200);
    },
    /** A golden chime for golden corn. */
    golden() {
      tone(1046, 0.1, 'sine', 0.6);
      window.setTimeout(() => tone(1318, 0.14, 'sine', 0.6), 80);
    },
    /** A dull thud when the turkey is hit. */
    thud() {
      noise(0.18, 0.8, 400);
      tone(140, 0.2, 'sine', 0.7, 60);
    },
    /** A whoosh for a dash. */
    dash() {
      noise(0.22, 0.5, 2400);
    },
    /** A soft rustle for hiding in a haystack. */
    rustle() {
      noise(0.3, 0.35, 1200);
    },
    /** A two-tone alarm when the farmer is right behind you. */
    alarm() {
      tone(392, 0.12, 'sawtooth', 0.45);
      window.setTimeout(() => tone(311, 0.14, 'sawtooth', 0.45), 120);
    },
    /** A rising fanfare for escaping. */
    fanfare() {
      const notes = [523, 659, 784, 1046];
      notes.forEach((note, index) => {
        window.setTimeout(() => tone(note, 0.22, 'triangle', 0.6), index * 110);
      });
    },
    /** A sad slide for being caught. */
    caught() {
      tone(392, 0.5, 'sawtooth', 0.5, 98);
    },
    /** A soft click for menus. */
    click() {
      tone(700, 0.05, 'sine', 0.4);
    },
  };
}
