// ============ Menu screens: main menu, problem select, progress, settings, victory ============
// Like RetroScreen.java: each screen object says what to draw (render) and what Enter does (activate).
// MenuView handles the highlight bar, arrow keys and clicks for all of them.

const MenuView = {
  screen: null,      // the current screen object
  selected: 0,

  open(screen) {
    this.screen = screen;
    this.selected = screen.startIndex ? screen.startIndex() : 0;
    if (screen.onShow) screen.onShow();
    Nav.showSection('screen-menu');
    this.draw();
  },

  draw() {
    const items = [];
    // Screens call item(text, faded) while rendering; it returns the row's HTML
    const item = (text, faded) => {
      const i = items.length;
      items.push(i);
      const sel = i === this.selected;
      return `<div class="item${sel ? ' selected' : ''}${faded ? ' locked' : ''}" data-i="${i}" role="menuitem" aria-current="${sel}">${sel ? '> ' : '  '}${esc(text)}</div>`;
    };
    document.getElementById('menu-body').innerHTML = this.screen.render(item);
    document.getElementById('menu-footer').textContent = this.screen.footer || '';
    this.count = items.length;
    document.querySelectorAll('#menu-body .item').forEach(el => {
      el.onclick = () => { this.selected = Number(el.dataset.i); this.draw(); this.screen.activate(this.selected); };
      // Hovering moves the highlight bar, so mouse and keyboard always agree
      el.onmouseenter = () => {
        const i = Number(el.dataset.i);
        if (i === this.selected) return;
        this.selected = i;
        this.draw();
      };
    });
  },

  key(e) {
    const n = this.count;
    if (this.screen.key && this.screen.key(e) === true) { this.draw(); return; }
    if (e.key === 'ArrowUp' && n) { this.selected = (this.selected + n - 1) % n; Sound.beep(1200, 12, 0.02); }
    else if (e.key === 'ArrowDown' && n) { this.selected = (this.selected + 1) % n; Sound.beep(1200, 12, 0.02); }
    // preventDefault stops the same key press from also typing into the editor that opens next
    else if (e.key === 'Enter' && n) { e.preventDefault(); this.screen.activate(this.selected); return; }
    else if (e.key === 'Escape' && this.screen.back) { e.preventDefault(); this.screen.back(); return; }
    else return;
    e.preventDefault();
    this.draw();
  },
};

const rule = '='.repeat(64);

// ---------------- MAIN MENU ----------------
const MainMenu = {
  footer: 'ARROWS MOVE   ENTER SELECT   (CLICKING WORKS TOO)',
  OPTIONS: ['PROBLEM SELECT', 'PROGRESS REPORT', 'SETTINGS'],

  continueIndex() {
    const last = Problems.indexOf(Progress.lastId());
    if (last >= 0 && !Problems.isLocked(last)) return last;
    const i = Problems.list.findIndex((p, k) => !Progress.isSolved(p.id) && !Problems.isLocked(k));
    return i >= 0 ? i : 0;
  },

  render(item) {
    const solved = Problems.list.filter(p => Progress.isSolved(p.id)).length;
    const stars = Problems.list.reduce((s, p) => s + Progress.stars(p.id), 0);
    const next = Problems.list[this.continueIndex()];
    let h = `\n<div class="title">JAVA-86</div>`;
    h += `<div class="dim">INTERVIEW TERMINAL v2.0 WEB     ${solved}/${Problems.list.length} SOLVED     ${stars}/${Problems.list.length * 3} STARS</div>`;
    h += `<div class="dim">${rule}</div>\n`;
    h += item(next ? `CONTINUE          ${next.id}  ${next.title.toUpperCase()}` : 'CONTINUE');
    const daily = Daily.problem();
    const streak = Daily.streak();
    h += item(daily ? `DAILY CHALLENGE   ${daily.id}  ${daily.title.toUpperCase()}   ${Daily.doneToday() ? '[DONE] ' : ''}${streak ? 'STREAK ' + streak : ''}` : 'DAILY CHALLENGE');
    const lastMock = Mock.history[0];
    h += item(`MOCK INTERVIEW    3 PROBLEMS, 45 MIN${lastMock ? '   LAST: ' + lastMock.score + '/100 ' + lastMock.verdict : ''}`);
    this.OPTIONS.forEach(o => { h += item(o); });
    h += '\n' + Daily.calendarHtml();
    h += `\n<div class="dim">JAVA RUNTIME: ${Runner.state === 'ready' ? 'READY' : Runner.state === 'failed' ? 'FAILED TO LOAD (' + esc(Runner.error) + '). TRY RELOADING.' : 'LOADING IN THE BACKGROUND... (FIRST VISIT ONLY: A REAL JAVA VM IS DOWNLOADING)'}</div>`;
    h += `<div class="dim">TIP: YOUR FIRST RUN TAKES 10-30 SECONDS WHILE THE COMPILER WARMS UP. AFTER THAT IT'S QUICK.</div>`;
    h += `<div class="dim">CURLY: ${Assistant.isOnline() ? 'FULL AI (' + Assistant.label() + ')' : 'OFFLINE TIPS. ADD A FREE GEMINI KEY IN SETTINGS FOR FULL AI.'}</div>`;
    return h;
  },

  activate(i) {
    Sound.beep(990, 40, 0.03);
    if (i === 0) Nav.openProblem(this.continueIndex(), null);
    if (i === 1) Daily.open();
    if (i === 2) MenuView.open(MockMenu);
    if (i === 3) MenuView.open(SelectMenu);
    if (i === 4) MenuView.open(ProgressMenu);
    if (i === 5) MenuView.open(SettingsMenu);
  },
};

// ---------------- PROBLEM SELECT ----------------
const SelectMenu = {
  footer: 'ENTER LEARN   I INTERVIEW   LEFT/RIGHT TRACK   ESC MENU',
  page: 0,
  lockedMsg: false,

  onShow() {
    this.lockedMsg = false;
    const last = Problems.indexOf(Progress.lastId());
    if (last >= 0) this.page = Math.max(0, Problems.tracks().indexOf(Problems.list[last].track));
  },
  startIndex() {
    const last = Problems.indexOf(Progress.lastId());
    const rows = this.rows();
    return Math.max(0, rows.indexOf(last));
  },
  track() { return Problems.tracks()[this.page]; },
  rows() { return Problems.indexesInTrack(this.track()); },
  locked() { return Settings.data.locks && !Problems.isTrackUnlocked(this.track()); },

  render(item) {
    const tracks = Problems.tracks();
    const tabs = tracks.map((t, k) => (k === this.page ? `[${t}]` : ` ${t} `) + (Settings.data.locks && !Problems.isTrackUnlocked(t) ? '#' : ' ')).join(' ');
    const locked = this.locked();
    let h = `\nPROBLEM SELECT\n<div class="dim">${tabs}     # = LOCKED</div><div class="dim">${rule}</div>`;
    h += `TRACK ${this.track()}  ${Problems.trackName(this.track()).toUpperCase()}${locked ? '   [LOCKED]' : ''}\n\n`;
    for (const i of this.rows()) {
      const p = Problems.list[i];
      let title = p.title.toUpperCase();
      if (title.length > 28) title = title.slice(0, 27) + '.';
      const badge = locked ? 'LOCKED' : starText(Progress.stars(p.id));
      h += item(`${p.id.padEnd(5)} ${title.padEnd(28)} ${p.difficulty.padEnd(7)} ${badge}`, locked);
    }
    h += `\n<div class="dim">${rule}</div>`;
    const p = Problems.list[this.rows()[MenuView.selected]];
    if (!p) return h;
    if (locked) {
      const prev = tracks[tracks.indexOf(this.track()) - 1];
      h += `<div class="err">LOCKED: SOLVE EVERY PROBLEM IN TRACK ${prev} TO UNLOCK.</div>`;
      if (this.lockedMsg) h += `<div class="dim">(TIP: SETTINGS > TRACK LOCKS OFF TO PRACTICE IN ANY ORDER)</div>`;
      return h;
    }
    const r = Progress.get(p.id);
    if (r && r.stars > 0) h += `BEST: ${r.stars}/3 STARS   FASTEST ${r.bestSeconds >= 0 ? clock(r.bestSeconds) : '--:--'}   TOTAL RUNS ${r.runs}   HINTS ${r.hints}\n`;
    else if (r && r.runs > 0) h += `NOT SOLVED YET   RUNS SO FAR ${r.runs}   HINTS ${r.hints}\n`;
    else h += 'NOT ATTEMPTED YET\n';
    h += `<div class="dim">TAGS: ${esc(p.tags)}${p.leetcode ? '   LEETCODE: ' + esc(p.leetcode) : ''}</div>`;
    return h;
  },

  key(e) {
    const pages = Problems.tracks().length;
    this.lockedMsg = false;
    if (e.key === 'ArrowRight') { this.page = (this.page + 1) % pages; MenuView.selected = 0; Sound.beep(800, 20, 0.03); e.preventDefault(); return true; }
    if (e.key === 'ArrowLeft') { this.page = (this.page + pages - 1) % pages; MenuView.selected = 0; Sound.beep(800, 20, 0.03); e.preventDefault(); return true; }
    if (e.key === 'i' || e.key === 'I') { e.preventDefault(); this.open(MenuView.selected, 'INTERVIEW'); return false; }
    return false;
  },

  activate(i) { this.open(i, 'LEARN'); },

  open(row, mode) {
    if (this.locked()) {
      this.lockedMsg = true;
      Sound.beep(180, 160, 0.05);
      MenuView.draw();
      return;
    }
    Sound.beep(990, 40, 0.03);
    Nav.openProblem(this.rows()[row], mode);
  },

  back() { MenuView.open(MainMenu); },
};

// ---------------- PROGRESS REPORT ----------------
const ProgressMenu = {
  footer: 'ENTER OR ESC: BACK TO MENU',

  render(item) {
    let h = `\nPROGRESS REPORT\n<div class="dim">${rule}</div>`;
    let solvedTotal = 0, starsTotal = 0, runsTotal = 0, hintsTotal = 0;
    for (const t of Problems.tracks()) {
      const idx = Problems.indexesInTrack(t);
      let solved = 0;
      for (const i of idx) {
        const p = Problems.list[i];
        if (Progress.isSolved(p.id)) solved++;
        starsTotal += Progress.stars(p.id);
        const r = Progress.get(p.id);
        if (r) { runsTotal += r.runs; hintsTotal += r.hints; }
      }
      solvedTotal += solved;
      const filled = idx.length ? Math.floor(solved * 20 / idx.length) : 0;
      const name = Problems.trackName(t).toUpperCase().slice(0, 22).padEnd(22);
      h += `TRACK ${t.padEnd(2)} ${name} [${'#'.repeat(filled)}${'.'.repeat(20 - filled)}] ${solved}/${idx.length}\n`;
    }
    const n = Problems.list.length;
    h += `\nSOLVED ${solvedTotal}/${n}     STARS ${starsTotal}/${n * 3}     TOTAL RUNS ${runsTotal}     HINTS USED ${hintsTotal}\n`;

    let fastest = null;
    for (const p of Problems.list) {
      const r = Progress.get(p.id);
      if (r && r.stars > 0 && r.bestSeconds >= 0 && (!fastest || r.bestSeconds < fastest.s)) fastest = { p, s: r.bestSeconds };
    }
    if (fastest) h += `<div class="dim">FASTEST SOLVE: ${fastest.p.id} ${esc(fastest.p.title.toUpperCase())} IN ${clock(fastest.s)}</div>`;

    h += '\nPRACTICE AGAIN\n';
    const again = [];
    for (const p of Problems.list) {
      const r = Progress.get(p.id);
      if (!r) continue;
      if (r.stars > 0 && r.stars < 3) again.push(`  ${p.id.padEnd(5)} ${p.title.toUpperCase().padEnd(28)} ${starText(r.stars)}  REDO IN INTERVIEW MODE`);
      else if (r.stars === 0 && r.runs > 0) again.push(`  ${p.id.padEnd(5)} ${p.title.toUpperCase().padEnd(28)} ${starText(0)}  ${r.runs} RUNS, NOT SOLVED`);
    }
    h += `<div class="dim">${again.length ? again.slice(0, 5).map(esc).join('\n') : '  NOTHING YET. SOLVE PROBLEMS WITHOUT HINTS FOR 3 STARS.'}</div>\n`;
    h += item('BACK TO MENU');
    return h;
  },
  activate() { MenuView.open(MainMenu); },
  back() { MenuView.open(MainMenu); },
};

// ---------------- SETTINGS ----------------
const SettingsMenu = {
  footer: 'ENTER CHANGES THE SETTING   ESC MENU',
  confirmReset: false,

  onShow() { this.confirmReset = false; },

  render(item) {
    const s = Settings.data;
    const onOff = v => (v ? 'ON' : 'OFF');
    const mask = k => (k ? 'SET (' + k.slice(0, 6) + '...' + k.slice(-4) + ')' : 'NOT SET');
    const gemini = s.provider === 'GEMINI';
    let h = `\nSETTINGS\n<div class="dim">${rule}</div>\n`;
    h += item(`PHOSPHOR ........ ${s.phosphor}`);
    h += item(`VIEW ............ ${s.view === 'ZOOM' ? 'ZOOM (SCREEN FILLS THE WINDOW)' : 'MONITOR (COMPUTER ON THE DESK)'}`);
    h += item(`GLOW ............ ${onOff(s.glow)}`);
    h += item(`SOUND ........... ${onOff(s.sound)}`);
    h += item(`TRACK LOCKS ..... ${onOff(s.locks)}`);
    h += item(`AUTO-CLOSE {} ... ${onOff(s.autoPair !== false)}   (BRACKETS, SMART ENTER, SNIPPETS)`);
    h += item(`AI PROVIDER ..... ${gemini ? 'GEMINI (FREE KEY)' : 'CLAUDE (PAID KEY)'}`);
    h += item(`AI API KEY ...... ${mask(gemini ? s.geminiKey : s.apiKey)}`);
    h += item(`AI MODEL ........ ${gemini ? s.geminiModel : s.model}`);
    h += item(this.confirmReset ? 'RESET PROGRESS .. PRESS ENTER AGAIN TO ERASE EVERYTHING' : 'RESET PROGRESS');
    h += item('BACK TO MENU');
    h += gemini
      ? `\n<div class="dim">FREE AI: get a Gemini key at aistudio.google.com (no credit card).
Free keys have daily limits. The key is saved ONLY in this browser
and sent ONLY to Google's API. Without a key, Curly gives offline tips.</div>`
      : `\n<div class="dim">CLAUDE: get a key at console.anthropic.com (paid per use).
The key is saved ONLY in this browser and sent ONLY to api.anthropic.com.
Without a key, Curly gives offline tips.</div>`;
    return h;
  },

  key(e) {
    if (e.key !== 'Enter') this.confirmReset = false;
    return false;
  },

  activate(i) {
    const s = Settings.data;
    const gemini = s.provider === 'GEMINI';
    if (i === 0) {
      // GREEN -> AMBER -> WHITE (paper white) -> GREEN
      const order = ['GREEN', 'AMBER', 'WHITE'];
      s.phosphor = order[(order.indexOf(s.phosphor) + 1) % order.length];
      setTimeout(degauss, 0);
    }
    if (i === 1) { toggleView(); MenuView.draw(); return; }
    if (i === 2) s.glow = !s.glow;
    if (i === 3) s.sound = !s.sound;
    if (i === 4) s.locks = !s.locks;
    if (i === 5) s.autoPair = s.autoPair === false;
    if (i === 6) { s.provider = gemini ? 'CLAUDE' : 'GEMINI'; Assistant.clearHistory(); }
    if (i === 7) {
      const k = prompt(gemini
        ? 'Paste your FREE Gemini API key from aistudio.google.com.\nLeave empty to remove it.'
        : 'Paste your Anthropic API key (starts with sk-ant-).\nLeave empty to remove it.', (gemini ? s.geminiKey : s.apiKey) || '');
      if (k !== null) {
        if (gemini) s.geminiKey = k.trim(); else s.apiKey = k.trim();
        Assistant.clearHistory();
      }
    }
    if (i === 8) {
      const m = prompt(gemini ? 'Gemini model name:' : 'Claude model name:', gemini ? s.geminiModel : s.model);
      if (m) { if (gemini) s.geminiModel = m.trim(); else s.model = m.trim(); }
    }
    if (i === 9) {
      if (!this.confirmReset) { this.confirmReset = true; Sound.beep(300, 120, 0.04); MenuView.draw(); return; }
      Progress.reset();
      this.confirmReset = false;
      Sound.beep(200, 300, 0.05);
    }
    if (i === 10) { MenuView.open(MainMenu); return; }
    Settings.save();
    Settings.apply();
    Work.updateHeader();
    Sound.beep(990, 40, 0.03);
    MenuView.draw();
  },

  back() { MenuView.open(MainMenu); },
};

// ---------------- VICTORY ----------------
const Victory = {
  info: null,
  start: 0,
  selected: 0,
  starsShown: 0,
  raf: 0,
  drops: [],

  show(info) {
    this.info = info;
    this.start = performance.now();
    this.selected = 0;
    this.starsShown = 0;
    this.drops = [];
    Nav.showSection('screen-victory');
    Sound.melody([523, 659, 784, 1047], 90);
    cancelAnimationFrame(this.raf);
    const loop = now => {
      if (Nav.current !== 'screen-victory') return;
      this.tick(now);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  },

  elapsed(now = performance.now()) { return now - this.start; },
  ready() { return this.elapsed() > 700 + 300 * this.info.stars + 300; },

  tick(now) {
    const t = this.elapsed(now);
    const due = Math.min(this.info.stars, Math.max(0, Math.floor((t - 700) / 300) + 1));
    if (t >= 700 && due > this.starsShown) {
      this.starsShown = due;
      Sound.beep(660 + 220 * due, 70, 0.05);
    }
    this.drawRain();
    this.render(t);
  },

  drawRain() {
    const c = document.getElementById('rain-canvas');
    if (c.width !== c.clientWidth) { c.width = c.clientWidth; c.height = c.clientHeight; this.drops = []; }
    const ctx = c.getContext('2d');
    const step = 16;
    const cols = Math.floor(c.width / step);
    if (!this.drops.length) for (let i = 0; i < cols; i++) this.drops.push({ y: -Math.random() * c.height, v: 2 + Math.random() * 5 });
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--faint').trim();
    ctx.font = '16px VT323, monospace';
    const chars = '01{}();=+<>[]*/JAVA';
    this.drops.forEach((d, i) => {
      d.y += d.v;
      if (d.y > c.height + 120) d.y = -Math.random() * 120;
      for (let k = 0; k < 6; k++) ctx.fillText(chars[Math.floor(Math.random() * chars.length)], i * step, d.y - k * 16);
    });
  },

  render(t) {
    const banner = 'S O L V E D !';
    const letters = Math.min(banner.length, Math.floor(t * banner.length / 600));
    let starRow = '';
    for (let i = 0; i < 3; i++) starRow += i < this.starsShown ? ' * ' : i < this.info.stars ? '   ' : ' . ';
    const { p, stars, seconds, runs, hints, newBest, streak } = this.info;
    const msg = stars === 3 ? "PERFECT. THAT'S INTERVIEW READY."
      : stars === 2 ? 'NICE! NEXT TIME TRY IT IN INTERVIEW MODE WITH NO HINTS.'
      : 'SOLVED WITH HELP. CLOSE IT AND RETYPE IT FROM MEMORY TOMORROW.';
    let h = `<div class="banner">${banner.slice(0, letters)}&nbsp;</div><div class="stars">${starRow}</div>`;
    h += `${p.id}  ${esc(p.title.toUpperCase())}\nTIME ${clock(seconds)}     RUNS ${runs}     HINTS ${hints}${newBest ? '     NEW BEST!' : ''}\n${streak ? `DAILY CHALLENGE DONE!  STREAK: ${streak} DAY${streak === 1 ? '' : 'S'}\n` : ''}\n${msg}\n`;
    const opts = ['NEXT PROBLEM', Assistant.isOnline() ? 'AI REVIEW: BIG-O, EDGE CASES, STYLE  (R)' : 'AI REVIEW  (ADD A FREE GEMINI KEY IN SETTINGS)', 'BACK TO EDITOR'];
    if (this.ready()) {
      h += '<div class="items">' + opts.map((o, i) =>
        `<div class="item${i === this.selected ? ' selected' : ''}" data-i="${i}">${i === this.selected ? '> ' : '  '}${o}</div>`).join('') + '</div>';
    }
    const body = document.getElementById('victory-body');
    if (body.innerHTML !== h) {
      body.innerHTML = h;
      body.querySelectorAll('.item').forEach(el => { el.onclick = () => this.activate(Number(el.dataset.i)); });
    }
    document.getElementById('victory-footer').textContent = this.ready() ? 'ENTER SELECT   R REVIEW   ESC EDITOR' : '';
  },

  key(e) {
    e.preventDefault();
    if (!this.ready()) { this.start -= 10000; this.starsShown = this.info.stars; return; }
    if (e.key === 'ArrowUp') this.selected = (this.selected + 2) % 3;
    else if (e.key === 'ArrowDown') this.selected = (this.selected + 1) % 3;
    else if (e.key === 'Enter') this.activate(this.selected);
    else if (e.key === 'r' || e.key === 'R') this.activate(1);
    else if (e.key === 'Escape') this.activate(2);
    else return;
    e.preventDefault();
  },

  activate(i) {
    cancelAnimationFrame(this.raf);
    if (i === 0) Nav.workCommand('NEXT');
    else if (i === 1) Nav.workCommand('REVIEW');
    else Nav.showWork();
  },
};
