// ============ Sound: old-computer effects made with the Web Audio API (no sound files) ============
const Sound = {
  ctx: null,
  enabled: true,
  hum: null,

  // Browsers only allow audio after a click or key press, so this runs on POWER ON
  unlock() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },

  ok() {
    return this.enabled && this.ctx;
  },

  // A short tone: square wave like a PC speaker
  beep(freq, ms, volume = 0.05, type = 'square', delay = 0) {
    if (!this.ok()) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + ms / 1000 + 0.02);
  },

  melody(notes, ms) {
    notes.forEach((f, i) => this.beep(f, ms, 0.05, 'square', (i * ms) / 1000));
  },

  // White noise buffer used for fan air and drive clicks
  noiseBuffer(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  },

  // Power switch "thunk" + fan spinning up
  powerOn() {
    if (!this.ok()) return;
    const t = this.ctx.currentTime;
    const thunk = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thunk.frequency.value = 55;
    tg.gain.setValueAtTime(0.6, t);
    tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    thunk.connect(tg).connect(this.ctx.destination);
    thunk.start(t);
    thunk.stop(t + 0.3);

    const spin = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    spin.frequency.setValueAtTime(40, t);
    spin.frequency.linearRampToValueAtTime(110, t + 0.6);
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.linearRampToValueAtTime(0.08, t + 0.2);
    sg.gain.linearRampToValueAtTime(0.0001, t + 0.8);
    spin.connect(sg).connect(this.ctx.destination);
    spin.start(t);
    spin.stop(t + 0.85);
  },

  // Machine hum: low drone + filtered fan noise, until stopHum()
  startHum() {
    if (!this.ok() || this.hum) return;
    const t = this.ctx.currentTime;
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.0001, t);
    master.gain.linearRampToValueAtTime(0.05, t + 1.2);
    master.connect(this.ctx.destination);

    const drone = this.ctx.createOscillator();
    drone.frequency.value = 110;
    const droneGain = this.ctx.createGain();
    droneGain.gain.value = 0.35;
    drone.connect(droneGain).connect(master);

    const fan = this.ctx.createBufferSource();
    fan.buffer = this.noiseBuffer(2);
    fan.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    fan.connect(filter).connect(master);

    drone.start();
    fan.start();
    this.hum = { master, drone, fan };
  },

  stopHum() {
    if (!this.hum) return;
    const { master, drone, fan } = this.hum;
    const t = this.ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(0.0001, t + 0.8);
    drone.stop(t + 0.9);
    fan.stop(t + 0.9);
    this.hum = null;
  },

  // Hard drive "seek": a few tiny clicks
  seek() {
    if (!this.ok()) return;
    const clicks = 2 + Math.floor(Math.random() * 2);
    for (let c = 0; c < clicks; c++) {
      const t = this.ctx.currentTime + Math.random() * 0.08;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer(0.006);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.25, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.006);
      src.connect(g).connect(this.ctx.destination);
      src.start(t);
    }
  },

  // Cup set down on the saucer: ceramic "clink"
  clink() {
    [2350, 3720, 5100].forEach((f, i) => this.beep(f, 300, [0.12, 0.06, 0.025][i], 'sine'));
  },

  // The "glare": rising sparkle that rings out
  glare() {
    [1568, 2093, 2637, 3136, 4186].forEach((f, i) => this.beep(f, 700, 0.04, 'sine', i * 0.05));
  },
};
