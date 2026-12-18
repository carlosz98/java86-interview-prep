// ============ Storage: progress + settings saved in this browser (localStorage) ============

// Reads/writes JSON safely (some private-browsing modes block localStorage)
function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    // can't save in this browser mode; the app still works
  }
}

// Same ideas as Progress.java: best stars, fastest time, runs and hints per problem
const Progress = {
  data: loadJson('j86.progress', { records: {}, last: '' }),

  save() { saveJson('j86.progress', this.data); },
  get(id) { return this.data.records[id] || null; },
  getOrCreate(id) {
    if (!this.data.records[id]) this.data.records[id] = { stars: 0, bestSeconds: -1, runs: 0, hints: 0 };
    return this.data.records[id];
  },
  isSolved(id) { const r = this.get(id); return !!r && r.stars > 0; },
  stars(id) { const r = this.get(id); return r ? r.stars : 0; },
  lastId() { return this.data.last || ''; },
  setLast(id) { this.data.last = id; this.save(); },
  addRun(id) { this.getOrCreate(id).runs++; this.save(); },
  addHint(id) { this.getOrCreate(id).hints++; this.save(); },
  markSolved(id, stars, seconds) {
    const r = this.getOrCreate(id);
    r.stars = Math.max(r.stars, stars);
    if (seconds >= 0 && (r.bestSeconds < 0 || seconds < r.bestSeconds)) r.bestSeconds = seconds;
    this.save();
  },
  reset() { this.data = { records: {}, last: '' }; this.save(); },
};

const Settings = {
  data: Object.assign(
    { phosphor: 'GREEN', view: 'MONITOR', glow: true, sound: true, locks: true, autoPair: true, provider: 'GEMINI', geminiKey: '', geminiModel: 'gemini-flash-latest', apiKey: '', model: 'claude-sonnet-5-5' },
    loadJson('j86.settings', {})
  ),

  save() { saveJson('j86.settings', this.data); },

  // Push settings into the page and the sound system
  apply() {
    document.body.classList.toggle('amber', this.data.phosphor === 'AMBER');
    document.body.classList.toggle('white', this.data.phosphor === 'WHITE');
    document.body.classList.toggle('no-glow', !this.data.glow);
    // Two views: MONITOR (computer on the desk) or ZOOM (screen fills the window)
    const zoom = this.data.view === 'ZOOM';
    document.body.classList.toggle('desk', !zoom);
    document.body.classList.toggle('zoom', zoom);
    const btn = document.getElementById('view-btn');
    if (btn) btn.innerHTML = zoom ? '&#10529; MONITOR VIEW' : '&#10530; ZOOM IN';
    Sound.enabled = this.data.sound;
  },
};

// Saved editor code per problem + mode, so a refresh doesn't lose your work
// Flips between the two views with a smooth camera zoom.
// How it works ("FLIP" animation): measure where the screen is now, switch the layout,
// then start the whole computer scaled/moved so the screen looks like it hasn't moved yet,
// and animate it to its new place. Zoom in = the screen grows out of the monitor;
// zoom out = it shrinks back into the monitor on the desk.
function toggleView() {
  const computer = document.querySelector('.computer');
  const glass = document.getElementById('glass');
  const before = glass.getBoundingClientRect();

  Settings.data.view = Settings.data.view === 'ZOOM' ? 'MONITOR' : 'ZOOM';
  Settings.save();
  Settings.apply();

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  setTimeout(degauss, 420);
  const after = glass.getBoundingClientRect();
  const scale = before.width / after.width;
  const dx = before.left - after.left * scale;
  const dy = before.top - after.top * scale;
  computer.style.transformOrigin = '0 0';
  computer.animate(
    [{ transform: `translate(${dx}px, ${dy}px) scale(${scale})` }, { transform: 'none' }],
    { duration: 480, easing: 'cubic-bezier(.22, .9, .25, 1)' }
  );
  if (typeof Sound !== 'undefined') Sound.beep(Settings.data.view === 'ZOOM' ? 880 : 520, 60, 0.03);
}

const CodeStore = {
  data: loadJson('j86.code', {}),
  get(key) { return this.data[key]; },
  set(key, code) { this.data[key] = code; saveJson('j86.code', this.data); },
};
