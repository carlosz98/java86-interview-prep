// ============ Workspace: PROBLEM | EDITOR | CONSOLE + prompt (port of MainScreen.java) ============

const Work = {
  INTERVIEW_MINUTES: 25,
  current: -1,
  mode: 'LEARN',
  started: false,
  secondsLeft: -1,
  countdown: 0,
  problemStart: 0,
  aiBusy: false,
  running: false,
  // per-attempt counters (they decide your stars)
  runs: {}, hintsUsed: {}, aiHints: {}, usedSolution: {}, lastRun: {},
  pending: '',
  typer: 0,

  el(id) { return document.getElementById(id); },
  problem() { return Problems.list[this.current]; },
  codeKey() { return this.problem().id + '|' + this.mode; },

  init() {
    const editor = this.el('editor');
    // Auto-closing brackets, smart Enter, snippets (js/editor.js)
    EditorAssist.attach(editor, () => { this.saveCode(); this.updateGutter(); Curly.watchTyping(); });
    editor.addEventListener('input', () => { this.saveCode(); this.updateGutter(); Curly.watchTyping(); });
    // Keep the line numbers lined up with the code while scrolling
    editor.addEventListener('scroll', () => { this.el('gutter').scrollTop = editor.scrollTop; Highlight.sync(); });
    const prompt = this.el('prompt');
    prompt.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const cmd = prompt.value;
        prompt.value = '';
        this.execute(cmd);
      }
    });
    // Pop-up console: click the bar or the preview line to show/hide it
    this.el('console-toggle').addEventListener('click', () => this.toggleConsole());
    this.el('console-preview').addEventListener('click', () => this.toggleConsole(true));
    // Click Curly to open his menu of actions
    this.el('curly-face').addEventListener('click', () => Curly.menu());
    // Key bar buttons do the same as their F-keys
    document.querySelectorAll('#work-status .key').forEach(btn => {
      btn.addEventListener('click', () => {
        const cmd = btn.dataset.cmd;
        if (cmd === 'ASKFOCUS') { this.el('prompt').value = 'ASK '; this.el('prompt').focus(); return; }
        if (cmd === 'MODETOGGLE') { this.execute('MODE ' + (this.mode === 'LEARN' ? 'INTERVIEW' : 'LEARN')); return; }
        this.execute(cmd);
      });
    });
  },

  // Line numbers next to the editor
  updateGutter() {
    const n = this.el('editor').value.split('\n').length;
    let text = '';
    for (let i = 1; i <= n; i++) text += i + '\n';
    this.el('gutter').textContent = text;
    this.el('gutter').scrollTop = this.el('editor').scrollTop;
    Highlight.refresh();
  },

  // ---------------- Pop-up console ----------------
  // open = true shows it, false hides it, nothing flips it
  toggleConsole(open) {
    const frame = this.el('console-frame');
    const show = open === undefined ? frame.classList.contains('collapsed') : open;
    frame.classList.toggle('collapsed', !show);
    this.el('console-arrow').innerHTML = show ? '&#9660;' : '&#9650;';
    if (show) {
      const con = this.el('console-out');
      setTimeout(() => { con.scrollTop = con.scrollHeight; }, 260);
    }
  },

  // ---------------- Called by other screens ----------------
  start() {
    if (this.started) return;
    this.started = true;
    this.out('JAVA-86 READY. ' + Problems.list.length + ' PROBLEMS LOADED. ' +
      (Assistant.isOnline() ? 'CURLY: FULL AI (' + Assistant.label() + ').' : 'CURLY: OFFLINE TIPS (ADD A FREE GEMINI KEY IN SETTINGS FOR FULL AI).'));
    this.out('TYPE HELP OR PRESS F1 FOR COMMANDS. F10 GOES BACK TO THE MENU.');
    this.out('NOTE: THE IN-BROWSER COMPILER IS JAVA 8 (NO var, NO String.repeat).');
    this.out('');
  },

  // force = true opens it even if its track is locked (Daily Challenge, Mock Interview)
  openProblem(index, mode, force) {
    this.start();
    this.saveCode();
    if (mode) this.mode = mode;
    this.loadIndex(index, false, force);
  },

  // Commands that would leave the current mock problem
  blockedInMock(cmd) {
    if (!Mock.active) return false;
    this.out(`?${cmd} IS OFF DURING A MOCK INTERVIEW. NEXT SKIPS THIS PROBLEM, END FINISHES THE MOCK.`);
    return true;
  },

  // ---------------- Commands ----------------
  execute(raw) {
    const line = raw.trim();
    if (!line) return;
    this.out('> ' + line);
    const [cmdRaw, ...rest] = line.split(/\s+/);
    const cmd = cmdRaw.toUpperCase();
    const arg = rest.join(' ');
    // A pending "type it again to confirm" only lasts for the very next command
    if (Mock.confirm && Mock.confirm !== cmd) Mock.confirm = '';
    switch (cmd) {
      case 'HELP': case '?': return this.help();
      case 'MENU':
        if (Mock.active) return this.out('?FINISH THE MOCK FIRST: TYPE END (OR NEXT TO SKIP A PROBLEM).');
        return MenuView.open(MainMenu);
      case 'LIST': case 'DIR': return this.list();
      case 'LOAD': return this.blockedInMock(cmd) || this.load(arg);
      case 'NEXT': return Mock.active ? Mock.skip() : this.move(1);
      case 'PREV': return this.blockedInMock(cmd) || this.move(-1);
      case 'MODE': case 'LEARN': case 'INTERVIEW':
        if (this.blockedInMock('MODE')) return;
        return this.setMode(cmd === 'MODE' ? arg : cmd);
      case 'PLAN': return this.current >= 0 && Plan.submit(arg);
      case 'PLANFOCUS': return Plan.focus();
      case 'BIGO': return BigO.answer(arg);
      case 'MOCKNEXT': return Mock.next();
      case 'END': return Mock.active ? Mock.end() : this.out('NO MOCK INTERVIEW RUNNING. START ONE FROM THE MAIN MENU (OR TYPE MOCK).');
      case 'MOCK': return Mock.active ? this.out('A MOCK IS ALREADY RUNNING.') : MenuView.open(MockMenu);
      case 'DAILY': return this.blockedInMock(cmd) || Daily.open();
      case 'RUN': return this.run();
      case 'RESET': return this.resetCode();
      case 'HINT': return this.hint();
      case 'ASK': return this.ask(arg);
      case 'REVIEW': return this.review();
      case 'WHY': return this.why();
      case 'EXPLAIN': return this.explain(arg);
      case 'SOLUTION': return this.blockedInMock(cmd) || this.solution();
      case 'TIMER': return this.timerCommand(arg);
      case 'CONSOLE': return this.toggleConsole();
      case 'VIEW': case 'ZOOM': return toggleView();
      case 'CLS': case 'CLEAR': this.pending = ''; this.el('console-out').textContent = ''; return;
      default:
        if (line.endsWith('?')) return this.ask(line);
        this.out('?SYNTAX ERROR  (TYPE HELP)');
    }
  },

  help() {
    this.toggleConsole(true);
    [
      'COMMANDS',
      '  MENU              BACK TO THE MAIN MENU              (F10)',
      '  LIST              SHOW ALL PROBLEMS BY TRACK         (F9)',
      '  LOAD 1.2          OPEN A PROBLEM BY ID',
      '  NEXT / PREV       MOVE THROUGH PROBLEMS              (F8 / F7)',
      '  MODE LEARN        STARTER CODE WITH ___ BLANKS + HINTS',
      '  MODE INTERVIEW    SIGNATURE ONLY, 25 MIN TIMER       (F6 TOGGLES)',
      '  RUN               COMPILE AND RUN THE TESTS          (F5 / CTRL+ENTER)',
      '  RESET             RESTORE THE STARTER CODE',
      '  HINT              NEXT HINT                          (F2)',
      '  WHY               CURLY EXPLAINS YOUR LAST RUN',
      '  REVIEW            AI: REVIEW YOUR CODE               (F3)',
      '  ASK <QUESTION>    AI: ASK CURLY ANYTHING             (F4)',
      '  EXPLAIN <TOPIC>   AI: EXPLAIN A CONCEPT',
      '  SOLUTION          AI: GUIDED WALKTHROUGH (AFTER 2 RUNS)',
      '  TIMER 25 / OFF    SET OR STOP THE COUNTDOWN',
      '  PLAN <APPROACH>   EXPLAIN YOUR PLAN (REQUIRED BEFORE THE FIRST RUN IN INTERVIEW MODE)',
      '  PLAN SKIP         SKIP THE PLAN (MAX 2 STARS)',
      '  DAILY             OPEN TODAY\'S DAILY CHALLENGE',
      '  MOCK              MOCK INTERVIEW: 3 PROBLEMS, 45 MINUTES',
      '  END               FINISH A MOCK INTERVIEW EARLY',
      '  BIGO O(N)         ANSWER CURLY\'S BIG-O QUESTION',
      '  CONSOLE           SHOW/HIDE THE CONSOLE              (CTRL+`)',
      '  VIEW              MONITOR VIEW / ZOOMED-IN VIEW      (ALT+Z)',
      'EDITOR: { ( [ " CLOSE THEMSELVES. TAB AFTER sout fori fore ife whl EXPANDS A SNIPPET.',
      '  CLS               CLEAR THE CONSOLE',
      'TIP: ANY LINE ENDING IN ? IS SENT TO CURLY.',
      '',
    ].forEach(l => this.out(l));
  },

  list() {
    this.toggleConsole(true);
    let last = null;
    Problems.list.forEach((p, i) => {
      if (p.track !== last) { this.out(`TRACK ${p.track}  ${p.trackName.toUpperCase()}`); last = p.track; }
      const mark = Problems.isLocked(i) ? 'LOCKED' : starText(Progress.stars(p.id));
      this.out(`  ${mark.padEnd(6)} ${p.id.padEnd(5)} ${p.title.toUpperCase().padEnd(34)} ${p.difficulty}${i === this.current ? ' <' : ''}`);
    });
    this.out('');
  },

  load(arg) {
    if (!arg) return this.out('USAGE: LOAD 1.2');
    let i = Problems.indexOf(arg);
    if (i < 0 && /^\d+$/.test(arg)) i = Number(arg) - 1;
    if (i < 0 || i >= Problems.list.length) return this.out('?PROBLEM NOT FOUND: ' + arg + '  (TYPE LIST)');
    this.loadIndex(i, true);
  },

  move(d) {
    const next = this.current + d;
    if (next < 0 || next >= Problems.list.length) return this.out(d > 0 ? '?END OF PROBLEM LIST' : '?START OF PROBLEM LIST');
    this.loadIndex(next, true);
  },

  setMode(arg) {
    const m = arg.toUpperCase();
    if (m !== 'LEARN' && m !== 'INTERVIEW') return this.out('USAGE: MODE LEARN   OR   MODE INTERVIEW');
    if (m === this.mode) return this.out('ALREADY IN ' + m + ' MODE.');
    this.saveCode();
    this.mode = m;
    if (this.current >= 0) this.loadIndex(this.current, false);
  },

  loadIndex(index, saveFirst, force) {
    if (!Problems.list.length) return;
    index = Math.max(0, Math.min(index, Problems.list.length - 1));
    if (Problems.isLocked(index) && !force && !Mock.active) {
      Sound.beep(180, 160, 0.05);
      return this.out('?LOCKED: SOLVE ALL OF THE PREVIOUS TRACK FIRST (OR SETTINGS > TRACK LOCKS OFF).');
    }
    if (saveFirst) this.saveCode();
    this.current = index;
    const p = this.problem();
    [this.runs, this.hintsUsed, this.aiHints, this.usedSolution].forEach(m => delete m[p.id]);
    Plan.forget(p.id);
    Curly.cool = false;
    this.problemStart = Date.now();
    Progress.setLast(p.id);
    Assistant.clearHistory();
    Curly.setMood('idle');
    if (!Mock.active) setTimeout(() => Curly.greet(p, this.mode), 400);

    this.el('problem-text').innerHTML = Problems.describe(p, this.mode, Progress.isSolved(p.id));
    this.el('problem-text').scrollTop = 0;
    const editor = this.el('editor');
    editor.value = CodeStore.get(this.codeKey()) ?? (this.mode === 'LEARN' ? Problems.learnStarter(p) : Problems.interviewStarter(p));
    // Put the cursor at the top so the editor shows the start of the code
    editor.setSelectionRange(0, 0);
    editor.scrollTop = 0;
    this.updateGutter();

    this.out(`LOADED ${p.id}  ${p.title.toUpperCase()}  [${p.difficulty}]  MODE ${this.mode}`);
    if (Mock.active) {
      this.out('  MOCK: EXPLAIN YOUR PLAN FIRST (PLAN ...), THEN CODE AND RUN. THE 45-MINUTE CLOCK KEEPS GOING.');
    } else if (this.mode === 'INTERVIEW') {
      this.startTimer(this.INTERVIEW_MINUTES);
      this.out(`  INTERVIEW: ${this.INTERVIEW_MINUTES} MINUTES. EXPLAIN YOUR PLAN (PLAN ...) BEFORE YOUR FIRST RUN.`);
    } else {
      this.stopTimer();
      if (editor.value.includes('___')) this.out('  FILL IN EVERY ___ IN THE EDITOR, THEN PRESS F5 (OR CTRL+ENTER) TO RUN.');
    }
    this.updateHeader();
    editor.focus({ preventScroll: true });
    editor.scrollTop = 0;
  },

  resetCode() {
    if (this.current < 0) return;
    const p = this.problem();
    this.el('editor').value = this.mode === 'LEARN' ? Problems.learnStarter(p) : Problems.interviewStarter(p);
    this.saveCode();
    this.updateGutter();
    this.out('STARTER CODE RESTORED.');
  },

  async run() {
    if (this.current < 0 || this.running) return;
    const p = this.problem();
    const code = this.el('editor').value;
    this.saveCode();
    // INTERVIEW mode: say your plan before the first run, like a real interview
    if (Plan.needed(p) && !code.includes('___')) return Plan.request();
    if (BigO.question) return this.out('ANSWER THE BIG-O QUESTION FIRST (CLICK AN ANSWER ON CURLY, OR TYPE BIGO O(N)).');
    this.running = true;

    // The very first run is slow: explain why, so nobody thinks it froze
    const firstRun = Runner.runCount === 0 && !code.includes('___');
    let waitTimer = 0;
    if (firstRun) {
      this.out('FIRST RUN: PLEASE WAIT 10-30 SECONDS. THIS ONLY HAPPENS ONCE.');
      this.out('  YOUR BROWSER IS DOWNLOADING AND STARTING A REAL JAVA VIRTUAL MACHINE');
      this.out('  (CHEERPJ) PLUS THE JAVA COMPILER (~18 MB), THEN WARMING THEM UP.');
      this.out('  AFTER THIS, RUNS TAKE JUST A FEW SECONDS. NEXT VISITS ARE FASTER TOO (CACHED).');
      const started = Date.now();
      const tick = () => {
        const sec = Math.floor((Date.now() - started) / 1000);
        const step = Runner.state !== 'ready' ? 'Downloading the Java runtime' : 'Starting the compiler';
        Curly.say(`First run! Brewing Java...\n${step}${'.'.repeat(1 + (sec % 3))}\n${sec}s  (usually 10-30s, only once)`, 0);
      };
      tick();
      waitTimer = setInterval(tick, 1000);
    }
    this.out('COMPILING ' + p.id + '...');
    Curly.setMood(firstRun ? 'think' : 'watch');
    Desk.setCompiling(true);
    let r;
    try {
      r = await Runner.run(p, code);
    } catch (e) {
      r = Runner.emptyResult(p);
      r.compiled = false;
      r.precheckFailed = true;
      r.compileErrors = 'RUN ERROR: ' + (e.message || e);
    }
    clearInterval(waitTimer);
    Desk.setCompiling(false);
    if (firstRun) Curly.hide();
    await this.revealTests(p, r);
    this.running = false;
    this.showResult(p, r);
  },

  showResult(p, r) {
    this.lastRun[p.id] = Runner.summary(r);
    this.toggleConsole(true);

    if (r.precheckFailed) {
      Sound.beep(220, 180, 0.05);
      this.out('CHECK FAILED');
      this.out('  ' + r.compileErrors);
      this.out('');
      Curly.setMood('worried', 2500);
      Curly.say(Curly.explainCompile(r.compileErrors), 8000);
      return;
    }

    const count = (this.runs[p.id] = (this.runs[p.id] || 0) + 1);
    Progress.addRun(p.id);

    if (!r.compiled) {
      Sound.beep(220, 180, 0.05);
      this.out(`COMPILE ERROR  (RUN #${count})`);
      r.compileErrors.split('\n').forEach(l => this.out('  ' + l));
      this.out('  TYPE WHY FOR HELP READING THE ERROR.');
      this.out('');
      Curly.setMood('worried', 3000);
      Curly.say(Curly.explainCompile(r.compileErrors), 15000, [{ label: 'EXPLAIN MORE', cmd: 'WHY' }, { label: 'HINT', cmd: 'HINT' }]);
      this.updateHeader();
      return;
    }

    if (!r.revealed) r.report.forEach(l => this.out('  ' + l));
    if (r.userOutput.trim()) {
      this.out('  YOUR PRINT OUTPUT:');
      r.userOutput.split('\n').slice(0, 15).forEach(l => this.out('    ' + l));
    }
    if (r.timedOut) this.out(`  TIMEOUT AFTER ${Runner.TIMEOUT_MS / 1000}s: INFINITE LOOP/RECURSION, OR TOO SLOW (TRY MEMOIZATION?)`);
    this.out(`  RESULT: ${r.passed}/${r.total} PASSED   (RUN #${count})`);

    if (Runner.allPassed(r)) {
      const hints = (this.hintsUsed[p.id] || 0) + (this.aiHints[p.id] || 0);
      let stars = this.usedSolution[p.id] ? 1 : (hints > 0 || count > 2 ? 2 : 3);
      if (Plan.skipped[p.id]) stars = Math.min(stars, 2);
      const seconds = Math.floor((Date.now() - this.problemStart) / 1000);
      const before = Progress.get(p.id);
      const newBest = !!before && before.stars > 0 && (stars > before.stars || (before.bestSeconds >= 0 && seconds < before.bestSeconds));
      Progress.markSolved(p.id, stars, seconds);
      if (stars === 3) Curly.cool = true;
      this.out(`  *** ALL TESTS PASSED ***   ${starText(stars)}   TIME ${clock(seconds)}`);
      this.out('');
      this.stopTimer();
      this.el('problem-text').innerHTML = Problems.describe(p, this.mode, true);
      const streak = Daily.onSolved(p);
      if (streak) this.out(`  DAILY CHALLENGE DONE!  STREAK: ${streak} DAY${streak === 1 ? '' : 'S'}`);
      this.updateHeader();
      // In a mock, stay here for the Big-O question instead of the victory screen
      if (Mock.active) {
        Sound.melody([523, 659, 784], 80);
        Curly.setMood('happy', 2000);
        Mock.onSolved(p, seconds);
        return;
      }
      Curly.setMood('happy', 4000);
      Curly.hide();
      Victory.show({ p, stars, seconds, runs: count, hints, newBest, streak });
      return;
    }
    Sound.beep(220, 180, 0.05);
    this.out('  TYPE WHY TO UNDERSTAND THE FAILURE, OR HINT (F2) FOR A NUDGE.');
    this.out('');
    Curly.setMood('worried', 3000);
    Curly.say(Curly.explainRun(r), 15000, [{ label: 'WHY?', cmd: 'WHY' }, { label: 'HINT', cmd: 'HINT' }]);
    this.updateHeader();
  },

  // Test results print one line at a time with a beep each: high for PASS, low for FAIL
  async revealTests(p, r) {
    if (!r.compiled || r.precheckFailed || !r.report.length) return;
    r.revealed = true;
    this.toggleConsole(true);
    const fast = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const line of r.report) {
      this.out('  ' + line);
      if (/PASS/.test(line)) Sound.beep(1320, 35, 0.03);
      else if (/FAIL|ERROR|TIMEOUT/.test(line)) Sound.beep(196, 90, 0.04);
      if (!fast) await new Promise(res => setTimeout(res, 170));
    }
  },

  hint() {
    if (this.current < 0) return;
    const p = this.problem();
    if (this.mode === 'INTERVIEW' && !this.runs[p.id]) {
      Curly.say('Hints unlock after your first run.\nTry first, even if it fails!', 5000);
      return this.out('HINTS ARE LOCKED UNTIL YOUR FIRST RUN (F5). TRY FIRST, EVEN IF IT FAILS.');
    }
    const used = this.hintsUsed[p.id] || 0;
    if (used < p.hints.length) {
      this.hintsUsed[p.id] = used + 1;
      Progress.addHint(p.id);
      const text = `HINT ${used + 1}/${p.hints.length}: ${p.hints[used]}`;
      this.out(text);
      Curly.setMood('wow', 1500);
      Curly.say(p.hints[used]);
      return;
    }
    if (Assistant.isOnline()) {
      this.aiHints[p.id] = (this.aiHints[p.id] || 0) + 1;
      Progress.addHint(p.id);
      return this.ai('Give me ONE small next-step hint for exactly where I am now. No code, just a nudge or a guiding question.', 'HINT');
    }
    this.out('NO MORE HINTS. RE-READ THE EXAMPLES AND TRACE YOUR CODE BY HAND ON PAPER.');
    Curly.say("That's all my built-in hints!\nTrace your code on paper,\nline by line.", 6000);
  },

  ask(q) {
    if (!q) return this.out('USAGE: ASK WHY DOES MY BASE CASE NEVER STOP?');
    // Without an AI key, Curly still answers common questions with a small code preview
    if (!Assistant.isOnline()) {
      const a = Curly.offlineAnswer(q);
      if (a) {
        this.out('CURLY> ' + a.text);
        this.out('');
        Curly.setMood('wow', 1500);
        Curly.say(a.text, 30000, [{ label: 'GIVE ME A HINT', cmd: 'HINT' }, { label: 'GOT IT', cmd: 'NOOP' }], a.preview);
        return;
      }
    }
    this.ai(q, 'ASK');
  },

  review() {
    if (this.current < 0) return;
    if (!this.runs[this.problem().id]) return this.out('RUN YOUR CODE FIRST (F5), THEN REVIEW.');
    this.ai('Review my current code: correctness, edge cases, time and space complexity, and Java style. Point to specific line numbers. Do not rewrite the whole solution.', 'REVIEW');
  },

  why() {
    if (this.current < 0) return;
    const p = this.problem();
    const last = this.lastRun[p.id];
    if (!last) return this.out('NOTHING TO EXPLAIN YET. RUN YOUR CODE FIRST (F5).');
    if (!Assistant.isOnline()) {
      // Offline: Curly explains from the result text
      const tip = last.startsWith('DID NOT COMPILE') ? Curly.explainCompile(last) : Curly.explainRun({ report: last.split('\n'), timedOut: last.includes('TIMED OUT') });
      this.out('CURLY> ' + tip.replace(/\n/g, ' '));
      Curly.say(tip);
      return;
    }
    this.ai('Look at my last run result. Explain what is going wrong and WHY, pointing to the line number that causes it. Do not give me the corrected code.', 'WHY');
  },

  explain(topic) {
    if (!topic) return this.out('USAGE: EXPLAIN STACK   (OR: EXPLAIN TERNARY, EXPLAIN SUBSTRING...)');
    this.ai('Explain this Java concept simply, with a tiny example that is NOT the solution to my current problem: ' + topic, 'EXPLAIN');
  },

  solution() {
    if (this.current < 0) return;
    const p = this.problem();
    const n = this.runs[p.id] || 0;
    if (n < 2) {
      Curly.say(`Not yet! Make ${2 - n} more run${n === 1 ? '' : 's'} first.\nStruggling is learning.`, 5000);
      return this.out(`SOLUTION LOCKED. MAKE AT LEAST 2 RUNS FIRST (YOU HAVE ${n}). STRUGGLING IS LEARNING.`);
    }
    this.usedSolution[p.id] = true;
    this.ai('SHOW SOLUTION: walk me through a correct solution step by step, explaining each block, then show the code. Finish by asking me to close it and retype it from memory.', 'SOLUTION');
  },

  async ai(message, label) {
    if (!Assistant.isOnline()) {
      this.out('CURLY IS IN OFFLINE MODE. ADD A FREE GEMINI KEY IN MENU > SETTINGS FOR FULL AI.');
      Curly.say('I need an AI key for that one.\nGet a FREE one at aistudio.google.com\nthen MENU > SETTINGS > AI API KEY.\nOffline I can still do HINT and WHY!', 9000);
      return;
    }
    if (this.aiBusy) return this.out('CURLY IS STILL THINKING. ONE QUESTION AT A TIME.');
    this.aiBusy = true;
    this.out(`CURLY> [${label}] THINKING...`);
    Curly.setMood('think');
    Curly.say('Hmm, let me think...', 0);
    const reply = await Assistant.ask(message, this.context());
    this.aiBusy = false;
    const { text, preview } = Curly.splitPreview(reply);
    this.out('CURLY> ' + text.replace(/\n/g, '\n       '));
    if (preview) this.out('       PREVIEW:\n' + preview.split('\n').map(l => '         ' + l).join('\n'));
    this.out('');
    Curly.setMood(reply.startsWith('LINK ERROR') ? 'worried' : 'idle', 2000);
    Curly.say(text, 60000, [{ label: 'ASK MORE', cmd: 'ASK' }, { label: 'THANKS', cmd: 'NOOP' }], preview);
  },

  // Everything the AI sees: the problem, your code with line numbers, your last run
  context() {
    if (this.current < 0) return 'No problem loaded.';
    const p = this.problem();
    let s = `PROBLEM ${p.id}: ${p.title} (${p.difficulty})\nDESCRIPTION:\n${p.description.trim()}\nREQUIRED SIGNATURE: ${p.signature}\nTESTS:\n`;
    p.tests.forEach(([c, e]) => { s += `  ${c} => ${e}\n`; });
    if (Plan.plans[p.id]) s += `MY PLAN (said before coding): ${Plan.plans[p.id]}\n`;
    if (Mock.active) s += 'THIS IS A MOCK INTERVIEW: act as a friendly interviewer. Do not give full solutions.\n';
    s += `MODE: ${this.mode}\nRUNS SO FAR: ${this.runs[p.id] || 0}\nBUILT-IN HINTS USED: ${this.hintsUsed[p.id] || 0}/${p.hints.length}\n`;
    s += 'CURRENT CODE IN EDITOR (line numbers added):\n';
    this.el('editor').value.split('\n').forEach((l, i) => { s += `${String(i + 1).padStart(3)}| ${l}\n`; });
    s += 'LAST RUN RESULT:\n' + (this.lastRun[p.id] || '(not run yet)') + '\n';
    return s;
  },

  // ---------------- Timer + header ----------------
  timerCommand(arg) {
    if (arg.toUpperCase() === 'OFF') { this.stopTimer(); return this.out('TIMER OFF.'); }
    const m = parseInt(arg, 10);
    if (!(m >= 1 && m <= 180)) return this.out('USAGE: TIMER 25   OR   TIMER OFF');
    this.startTimer(m);
    this.out(`TIMER SET: ${m} MINUTES.`);
  },
  startTimer(min) {
    this.secondsLeft = min * 60;
    clearInterval(this.countdown);
    this.countdown = setInterval(() => this.tick(), 1000);
    this.updateHeader();
  },
  stopTimer() {
    clearInterval(this.countdown);
    this.secondsLeft = -1;
    this.updateHeader();
  },
  tick() {
    if (this.secondsLeft <= 0) return;
    this.secondsLeft--;
    this.updateHeader();
    if (this.secondsLeft === 300) {
      this.out('5 MINUTES LEFT.');
      Curly.setMood('wow', 2000);
      Curly.say('5 minutes left! If you are stuck, write the simplest version that passes SOME tests.', 8000, [{ label: 'RUN IT', cmd: 'RUN' }]);
    }
    if (this.secondsLeft === 0) {
      clearInterval(this.countdown);
      Sound.beep(440, 400, 0.06);
      this.out("*** TIME'S UP ***  IN A REAL INTERVIEW, KEEP TALKING THROUGH YOUR APPROACH.");
      if (Mock.active) setTimeout(() => Mock.finish('TIME'), 1500);
    }
  },

  // Header: what you're working on (left) and your status (right)
  updateHeader() {
    const p = this.current >= 0 ? this.problem() : null;
    const solved = Problems.list.filter(x => Progress.isSolved(x.id)).length;
    // Only what matters right now: the problem, the clock, the mode, the streak.
    // (Solved count and Curly's AI status live on the main menu.)
    let timer = '';
    if (this.secondsLeft >= 0) {
      const cls = (Mock.active ? 'big-clock' : '') + (this.secondsLeft < 300 ? ' low err' : '') + (Mock.active && this.secondsLeft < 60 ? ' last' : '');
      timer = `<span class="${cls.trim()}">${clock(this.secondsLeft)}</span>  <span class="dim">|</span>  `;
    }
    const mode = Mock.active ? `MOCK ${Mock.active.at + 1}/${Mock.active.problems.length}` : this.mode;
    const streak = Daily.streak() ? `  |  STREAK ${Daily.streak()}` : '';
    void solved;
    this.el('work-header').innerHTML =
      `<span class="h-left">${p ? esc(p.id + '  ' + p.title.toUpperCase()) : 'NO PROBLEM'}</span>` +
      `<span class="h-right">${timer}<span class="dim">${mode}${streak}</span></span>`;
  },

  saveCode() {
    if (this.current >= 0) CodeStore.set(this.codeKey(), this.el('editor').value);
  },

  // Console text types out a few characters at a time, like a terminal
  out(line) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const con = this.el('console-out');
      con.textContent += line + '\n';
      con.scrollTop = con.scrollHeight;
      if (line.trim()) this.el('console-preview').textContent = line.trim();
      return;
    }
    this.pending += line + '\n';
    if (line.trim()) this.el('console-preview').textContent = line.trim();
    if (this.typer) return;
    const con = this.el('console-out');
    this.typer = setInterval(() => {
      if (!this.pending) { clearInterval(this.typer); this.typer = 0; return; }
      const n = Math.min(this.pending.length, this.pending.length > 600 ? 40 : 8);
      con.textContent += this.pending.slice(0, n);
      this.pending = this.pending.slice(n);
      con.scrollTop = con.scrollHeight;
    }, 12);
  },

  // F-keys and shortcuts while the workspace is showing
  key(e) {
    const map = { F1: 'HELP', F2: 'HINT', F3: 'REVIEW', F5: 'RUN', F7: 'PREV', F8: 'NEXT', F9: 'LIST', F10: 'MENU' };
    if (map[e.key]) { e.preventDefault(); this.execute(map[e.key]); return; }
    if (e.key === 'F6') { e.preventDefault(); this.execute('MODE ' + (this.mode === 'LEARN' ? 'INTERVIEW' : 'LEARN')); return; }
    if (e.key === 'F4') { e.preventDefault(); this.el('prompt').value = 'ASK '; this.el('prompt').focus(); return; }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.execute('RUN'); return; }
    if (e.key === '`' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.toggleConsole(); return; }
    if (e.key === 'Escape') { e.preventDefault(); this.el('prompt').focus(); }
  },
};
