// ============ Practice modes: PLAN step, Big-O follow-up, Daily Challenge, Mock Interview ============

// ---------------- Date helpers (your local day, not UTC) ----------------
function dayKey(date = new Date()) {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return date.getFullYear() + '-' + m + '-' + d;
}

function yesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayKey(d);
}

// Whole days since 1970 for your local date (used to pick the daily problem)
function dayNumber(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

// ---------------- PLAN: explain your approach before coding ----------------
// Interviewers grade how you think out loud, not just the code.
// In INTERVIEW mode your first run waits until you type PLAN <your approach>.
const Plan = {
  MIN_WORDS: 8,
  plans: {},     // problem id -> your plan text
  skipped: {},   // problem id -> true if you skipped (caps you at 2 stars)

  forget(id) {
    delete this.plans[id];
    delete this.skipped[id];
  },

  // True when the PLAN step must happen before running
  needed(p) {
    return Work.mode === 'INTERVIEW' && !this.plans[p.id] && !this.skipped[p.id] && !Work.runs[p.id];
  },

  request() {
    Work.out('BEFORE YOU RUN: EXPLAIN YOUR PLAN, LIKE IN A REAL INTERVIEW.');
    Work.out('  TYPE:  PLAN <YOUR APPROACH, DATA STRUCTURE AND BIG-O>');
    Work.out('  OR:    PLAN SKIP   (YOU CAN STILL SOLVE IT, BUT MAX 2 STARS)');
    Work.out('');
    Curly.setMood('wow', 1500);
    Curly.say("Before you run it, talk me through\nyour plan, like an interviewer would ask.\n\nWhat's your approach? Which data\nstructure? What's the Big-O?", 0,
      [{ label: 'TYPE MY PLAN', cmd: 'PLANFOCUS' }, { label: 'SKIP (MAX 2 STARS)', cmd: 'PLAN SKIP' }]);
    this.focus();
  },

  focus() {
    const prompt = document.getElementById('prompt');
    prompt.value = 'PLAN ';
    prompt.focus();
  },

  submit(text) {
    if (Work.current < 0) return;
    const p = Work.problem();
    if (!text) {
      Work.out('USAGE: PLAN I WILL USE A HASHMAP TO REMEMBER EACH NUMBER... O(N) TIME');
      return this.focus();
    }
    if (text.toUpperCase() === 'SKIP') {
      this.skipped[p.id] = true;
      Work.out('PLAN SKIPPED. THIS PROBLEM NOW GIVES AT MOST 2 STARS.');
      Curly.say('OK! In a real interview, always say\nyour plan out loud first, though.', 5000);
      return;
    }
    const words = text.split(/\s+/).filter(Boolean).length;
    if (words < this.MIN_WORDS) {
      Work.out(`PLAN TOO SHORT (${words} WORDS). GIVE AT LEAST ${this.MIN_WORDS}: THE APPROACH, THE DATA STRUCTURE, AND THE BIG-O.`);
      Curly.say('A bit more, please!\nInterviewers want the WHY:\napproach, data structure, Big-O.', 6000);
      return this.focus();
    }
    this.plans[p.id] = text;
    delete this.skipped[p.id];
    Work.out('PLAN SAVED. NOW CODE IT AND PRESS F5.');
    if (Assistant.isOnline()) {
      Work.ai('Here is my plan before coding: "' + text + '". Grade it like an interviewer in at most 4 short lines: '
        + 'is the approach correct, is my Big-O right, and name ONE edge case I should mention. Do not write code.', 'PLAN');
      return;
    }
    const tip = this.offlineFeedback(text, p);
    Work.out('CURLY> ' + tip.replace(/\n/g, ' '));
    Work.out('');
    Curly.setMood('happy', 1500);
    Curly.say(tip, 12000, [{ label: 'RUN IT', cmd: 'RUN' }, { label: 'GOT IT', cmd: 'NOOP' }]);
  },

  // Without AI: check the 3 things interviewers listen for
  offlineFeedback(text, p) {
    const t = text.toLowerCase();
    const good = [];
    const missing = [];
    const approachWords = /hash|map|set|stack|queue|recurs|base case|loop|pointer|memo|array|sort|two|one pass|graph|bfs|dfs|node|count/;
    if (approachWords.test(t)) good.push('you named an approach');
    else missing.push('which data structure or technique you will use');
    if (/o\(|big.?o|linear|constant|log|n\^2|n2|quadratic/.test(t)) good.push('you gave a Big-O');
    else missing.push('the Big-O (time and space)');
    if (/empty|null|zero|negative|single|one element|edge|duplicate|cycle/.test(t)) good.push('you mentioned an edge case');
    else missing.push('one edge case (empty input? one element?)');
    let s = good.length ? 'Good: ' + good.join(', ') + '.' : 'Thanks for the plan!';
    if (missing.length) s += '\nInterviewers would also want:\n- ' + missing.join('\n- ');
    else s += '\nThat is exactly what an interviewer\nwants to hear. Go code it!';
    return s;
  },
};

// ---------------- BIG-O follow-up question (asked after you solve a mock problem) ----------------
const BigO = {
  POOL: ['O(1)', 'O(log n)', 'O(sqrt n)', 'O(n)', 'O(n log n)', 'O(n + m)', 'O(V + E)', 'O(n^2)', 'O(2^n)'],
  question: null,   // { p, onDone }

  // "O(N^2)", "o(n²)" and "n*n" all become "n^2" so answers compare fairly
  normalize(text) {
    let s = text.toLowerCase().replace(/\s+/g, '').replace(/²/g, '^2').replace(/√n/g, 'sqrtn');
    if (s.startsWith('o(') && s.endsWith(')')) s = s.slice(2, -1);
    s = s.replace(/[()]/g, '').replace('n*n', 'n^2').replace('n2', 'n^2').replace('^^', '^');
    return s;
  },

  ask(p, onDone) {
    if (!p.bigO) { onDone(null); return; }
    this.question = { p, onDone };
    // The right answer plus 3 wrong ones, shuffled
    const right = p.bigO.time;
    const wrong = this.POOL.filter(x => this.normalize(x) !== this.normalize(right));
    const choices = [right];
    while (choices.length < 4) {
      const pick = wrong.splice(Math.floor(Math.random() * wrong.length), 1)[0];
      choices.push(pick);
    }
    choices.sort(() => Math.random() - 0.5);
    Work.out('FOLLOW-UP QUESTION: WHAT IS THE TIME COMPLEXITY OF YOUR SOLUTION?');
    Work.out('  CLICK AN ANSWER IN CURLY\'S BUBBLE, OR TYPE:  BIGO O(N)');
    Curly.setMood('think');
    Curly.say('Follow-up question!\nWhat is the TIME complexity\nof your solution?', 0, choices.map(c => ({ label: c, cmd: 'BIGO ' + c })));
  },

  answer(arg) {
    if (!this.question) return Work.out('NO BIG-O QUESTION RIGHT NOW. (THEY COME AFTER YOU SOLVE A MOCK INTERVIEW PROBLEM.)');
    if (!arg) return Work.out('USAGE: BIGO O(N)');
    const { p, onDone } = this.question;
    this.question = null;
    const correct = this.normalize(arg) === this.normalize(p.bigO.time);
    const lines = (correct ? 'Correct! ' : `Not quite: it's ${p.bigO.time}. `) + p.bigO.why + `\nSpace: ${p.bigO.space}.`;
    Work.out((correct ? 'CORRECT. ' : 'NOT QUITE. ') + `TIME ${p.bigO.time}   SPACE ${p.bigO.space}`);
    Work.out('  ' + p.bigO.why);
    Work.out('');
    if (correct) Sound.melody([784, 1047], 80);
    else Sound.beep(300, 120, 0.04);
    Curly.setMood(correct ? 'happy' : 'worried', 2500);
    onDone(correct, lines);
  },
};

// ---------------- DAILY CHALLENGE + streak ----------------
// Everyone gets the same problem on the same day. Solve it to keep your streak going.
const Daily = {
  data: Object.assign({ streak: 0, best: 0, last: '', total: 0, days: [] }, loadJson('j86.daily', {})),

  save() { saveJson('j86.daily', this.data); },

  // Steps through the list by 7 each day, so problems don't repeat for a while
  index() {
    const n = Problems.list.length;
    return n ? (dayNumber() * 7 + 3) % n : -1;
  },
  problem() { return Problems.list[this.index()]; },
  doneToday() { return this.data.last === dayKey(); },

  // Your streak only counts if you solved yesterday's (or today's) daily
  streak() {
    return this.data.last === dayKey() || this.data.last === yesterdayKey() ? this.data.streak : 0;
  },

  // New problem: LEARN mode. Already solved before: INTERVIEW mode (retype it from memory).
  open() {
    const i = this.index();
    if (i < 0) return;
    const mode = Progress.isSolved(Problems.list[i].id) ? 'INTERVIEW' : 'LEARN';
    Nav.showSection('screen-work');
    Work.openProblem(i, mode, true);
    Work.out(`DAILY CHALLENGE FOR ${dayKey()}. ${this.doneToday() ? 'ALREADY DONE TODAY: THIS ONE IS EXTRA PRACTICE.' : 'SOLVE IT TO ' + (this.streak() ? 'KEEP YOUR ' + this.streak() + '-DAY STREAK.' : 'START A STREAK.')}`);
    if (mode === 'INTERVIEW') Work.out('  YOU SOLVED THIS BEFORE, SO IT OPENS IN INTERVIEW MODE: RETYPE IT FROM MEMORY.');
  },

  // Called when any problem is solved. Returns the new streak if it was today's daily.
  onSolved(p) {
    const today = this.problem();
    if (!today || p.id !== today.id || this.doneToday()) return 0;
    this.data.streak = this.data.last === yesterdayKey() ? this.data.streak + 1 : 1;
    this.data.best = Math.max(this.data.best, this.data.streak);
    this.data.total++;
    this.data.last = dayKey();
    this.data.days = (this.data.days || []).concat(dayKey()).slice(-60);
    this.save();
    return this.data.streak;
  },

  // Last 7 days on the main menu: a filled block for each day you did the daily
  calendarHtml() {
    const names = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    const done = new Set(this.data.days || []);
    let blocks = '';
    let labels = '';
    for (let back = 6; back >= 0; back--) {
      const d = new Date();
      d.setDate(d.getDate() - back);
      const on = done.has(dayKey(d));
      const today = back === 0 ? ' day-today' : '';
      blocks += `<span class="cal-day ${on ? 'on' : 'off'}${today}"></span>`;
      labels += names[d.getDay()] + ' ';
    }
    const best = this.data.best ? `   BEST ${this.data.best}` : '';
    return `<div class="dim">DAILY STREAK   ${this.streak()} DAY${this.streak() === 1 ? '' : 'S'}${best}</div>`
      + `<div class="cal">  ${blocks}\n  <span class="dim">${labels}</span></div>`;
  },
};

// ---------------- MOCK INTERVIEW ----------------
// 3 problems (easy, easy, medium), 45 minutes, PLAN before coding, Big-O question after each solve.
const Mock = {
  MINUTES: 45,
  COUNT: 3,
  active: null,      // { problems: [index...], at, results: [...] }
  lastReport: null,
  confirm: '',       // 'NEXT' or 'END' when waiting for you to type it again
  history: loadJson('j86.mocks', []),

  // Prefer problems with the fewest stars, so a mock tests what you know least
  pick() {
    const shuffleByStars = list => list
      .map(i => ({ i, key: Progress.stars(Problems.list[i].id) + Math.random() * 1.5 }))
      .sort((a, b) => a.key - b.key)
      .map(x => x.i);
    const all = Problems.list.map((p, i) => i);
    const easy = shuffleByStars(all.filter(i => Problems.list[i].difficulty === 'EASY'));
    const harder = shuffleByStars(all.filter(i => Problems.list[i].difficulty !== 'EASY'));
    const picks = [easy[0], easy[1], harder.length ? harder[0] : easy[2]];
    return picks.filter(i => i !== undefined);
  },

  start() {
    this.active = { problems: this.pick(), at: 0, results: [], started: Date.now() };
    this.confirm = '';
    Nav.showSection('screen-work');
    Work.start();
    Work.mode = 'INTERVIEW';
    Work.startTimer(this.MINUTES);
    this.loadCurrent();
    Work.out(`MOCK INTERVIEW STARTED: ${this.active.problems.length} PROBLEMS, ${this.MINUTES} MINUTES TOTAL.`);
    Work.out('  1. EXPLAIN YOUR PLAN (PLAN ...)   2. CODE + RUN (F5)   3. ANSWER THE BIG-O QUESTION');
    Work.out('  NEXT SKIPS A PROBLEM. END FINISHES EARLY. NO SOLUTION COMMAND IN A MOCK.');
    Work.out('');
    setTimeout(() => {
      Curly.setMood('wow', 1500);
      Curly.say("Hi! I'm your interviewer today.\n3 problems, 45 minutes.\n\nStart by telling me your plan,\nthen code it. Good luck!", 12000,
        [{ label: 'TYPE MY PLAN', cmd: 'PLANFOCUS' }]);
    }, 600);
  },

  loadCurrent() {
    const a = this.active;
    const index = a.problems[a.at];
    const p = Problems.list[index];
    Plan.forget(p.id);
    CodeStore.set(p.id + '|INTERVIEW', Problems.interviewStarter(p));   // fresh start, like a real interview
    a.results[a.at] = { id: p.id, title: p.title, difficulty: p.difficulty, solved: false, runs: 0, hints: 0, seconds: 0, plan: false, bigO: null };
    Work.loadIndex(index, true, true);
  },

  // Copies the counters from the workspace into this problem's result
  record() {
    const a = this.active;
    const r = a.results[a.at];
    if (!r) return;
    r.runs = Work.runs[r.id] || 0;
    r.hints = (Work.hintsUsed[r.id] || 0) + (Work.aiHints[r.id] || 0);
    r.plan = !!Plan.plans[r.id];
    if (!r.solved) r.seconds = Math.floor((Date.now() - Work.problemStart) / 1000);
  },

  onSolved(p, seconds) {
    const r = this.active.results[this.active.at];
    r.solved = true;
    r.seconds = seconds;
    this.record();
    Work.out('  SOLVED. ONE MORE THING BEFORE THE NEXT PROBLEM...');
    BigO.ask(p, (correct, text) => {
      r.bigO = correct;
      const last = this.active.at >= this.active.problems.length - 1;
      Curly.say((text || '') + '\n\n' + (last ? "That's the last one!" : 'Ready for the next one?'), 0,
        [{ label: last ? 'SEE MY RESULTS' : 'NEXT PROBLEM', cmd: 'MOCKNEXT' }]);
    });
  },

  // NEXT during a mock: skip this problem (asks you to confirm first)
  skip() {
    const r = this.active.results[this.active.at];
    if (!r.solved && this.confirm !== 'NEXT') {
      this.confirm = 'NEXT';
      return Work.out('SKIP THIS PROBLEM? IT COUNTS AS NOT SOLVED. TYPE NEXT AGAIN TO SKIP.');
    }
    this.next();
  },

  next() {
    if (!this.active) return;
    this.confirm = '';
    BigO.question = null;
    this.record();
    Curly.hide();
    this.active.at++;
    if (this.active.at >= this.active.problems.length) return this.finish('DONE');
    Work.out(`--- PROBLEM ${this.active.at + 1} OF ${this.active.problems.length} ---`);
    this.loadCurrent();
    const n = this.active.at + 1;
    setTimeout(() => Curly.say(`Problem ${n} of ${this.active ? this.active.problems.length : n}!\nSame as before: plan first,\nthen code it.`, 8000,
      [{ label: 'TYPE MY PLAN', cmd: 'PLANFOCUS' }]), 500);
  },

  end() {
    if (this.confirm !== 'END') {
      this.confirm = 'END';
      return Work.out('END THE MOCK INTERVIEW NOW? UNFINISHED PROBLEMS COUNT AS NOT SOLVED. TYPE END AGAIN.');
    }
    this.record();
    this.finish('ENDED EARLY');
  },

  // Scores each problem out of 10: solved 6, plan 1, Big-O 1, no hints 1, 3 runs or fewer 1
  finish(reason) {
    const a = this.active;
    if (!a) return;
    this.record();
    Work.stopTimer();
    BigO.question = null;
    Curly.hide();
    // Problems you never reached still count (as not solved)
    for (let k = 0; k < a.problems.length; k++) {
      if (!a.results[k]) {
        const p = Problems.list[a.problems[k]];
        a.results[k] = { id: p.id, title: p.title, difficulty: p.difficulty, solved: false, runs: 0, hints: 0, seconds: 0, plan: false, bigO: null, notReached: true };
      }
    }
    let points = 0;
    a.results.forEach(r => {
      r.points = 0;
      if (r.solved) r.points += 6;
      if (r.plan) r.points += 1;
      if (r.bigO === true) r.points += 1;
      if (r.solved && r.hints === 0) r.points += 1;
      if (r.solved && r.runs <= 3) r.points += 1;
      points += r.points;
    });
    const score = Math.round(points * 100 / (a.results.length * 10));
    const verdict = score >= 85 ? 'STRONG HIRE' : score >= 65 ? 'HIRE' : score >= 45 ? 'LEAN HIRE' : 'NOT YET';
    const minutes = Math.min(this.MINUTES, Math.ceil((Date.now() - a.started) / 60000));
    this.lastReport = { date: dayKey(), score, verdict, reason, minutes, results: a.results };
    this.history.unshift({ date: dayKey(), score, verdict, solved: a.results.filter(r => r.solved).length, of: a.results.length });
    this.history = this.history.slice(0, 20);
    saveJson('j86.mocks', this.history);
    this.active = null;
    this.confirm = '';
    Work.updateHeader();
    Sound.melody(score >= 65 ? [523, 659, 784, 1047] : [392, 330, 262], 110);
    MenuView.open(MockReport);
  },

  // What to practice next, based on what went wrong
  feedback(rep) {
    const tips = [];
    const rs = rep.results;
    if (rs.some(r => !r.plan)) tips.push('SAY YOUR PLAN FIRST ON EVERY PROBLEM. IT IS PART OF THE GRADE.');
    if (rs.some(r => r.bigO === false)) tips.push('REVIEW BIG-O: COUNT THE LOOPS, AND REMEMBER RECURSION USES STACK SPACE.');
    if (rs.some(r => r.solved && r.hints > 0)) tips.push('RETYPE THE PROBLEMS YOU NEEDED HINTS FOR, FROM MEMORY, TOMORROW.');
    if (rs.some(r => r.solved && r.runs > 3)) tips.push('TRACE ONE EXAMPLE BY HAND BEFORE RUNNING. FEWER RUNS LOOKS CONFIDENT.');
    if (rs.some(r => !r.solved)) tips.push('PRACTICE THE UNSOLVED ONES IN LEARN MODE, THEN TRY ANOTHER MOCK.');
    if (!tips.length) tips.push('CLEAN RUN. YOU ARE READY. KEEP YOUR DAILY STREAK GOING TO STAY SHARP.');
    return tips;
  },
};

// ---------------- Menu screens for the mock interview ----------------
const MockMenu = {
  footer: 'ENTER SELECT   ESC MENU',

  render(item) {
    let h = `\nMOCK INTERVIEW\n<div class="dim">${rule}</div>`;
    h += `LIKE THE REAL THING: ${Mock.COUNT} PROBLEMS (EASY, EASY, MEDIUM), ${Mock.MINUTES} MINUTES TOTAL.\n\n`;
    h += '  1. CURLY IS YOUR INTERVIEWER. EXPLAIN YOUR PLAN BEFORE CODING (PLAN ...).\n';
    h += '  2. CODE IT AND RUN THE TESTS (F5). HINTS WORK, BUT THEY COST POINTS.\n';
    h += '  3. AFTER EACH SOLVE, ANSWER A BIG-O QUESTION.\n';
    h += '  4. GET A SCORE OUT OF 100 AND A HIRING VERDICT.\n\n';
    h += '<div class="dim">TRACK LOCKS ARE IGNORED. PROBLEMS YOU KNOW LEAST ARE PICKED FIRST.</div>\n';
    h += item('START MOCK INTERVIEW');
    h += item('BACK');
    if (Mock.history.length) {
      h += `\n<div class="dim">${rule}</div>PAST MOCKS\n`;
      Mock.history.slice(0, 5).forEach(m => {
        h += `<div class="dim">  ${m.date}   SCORE ${String(m.score).padStart(3)}   ${m.verdict.padEnd(12)} SOLVED ${m.solved}/${m.of}</div>`;
      });
    }
    return h;
  },

  activate(i) {
    Sound.beep(990, 40, 0.03);
    if (i === 0) Mock.start();
    else MenuView.open(MainMenu);
  },

  back() { MenuView.open(MainMenu); },
};

const MockReport = {
  footer: 'ENTER SELECT   ESC MENU',
  played: false,   // the print + stamp animation only plays the first time it's drawn

  onShow() {
    this.played = false;
    if (reducedMotion()) return;
    // Printer chatter for each row, then the stamp thud
    for (let i = 0; i < 9; i++) Sound.beep(140 + Math.random() * 90, 22, 0.03, 'square', i * 0.15);
    Sound.beep(70, 220, 0.07, 'square', 1.45);
  },

  render(item) {
    const rep = Mock.lastReport;
    if (!rep) return item('MAIN MENU');
    const yes = b => (b ? 'YES' : 'NO ');
    // Each printed line appears a little after the one before it
    let line = 0;
    const print = text => `<div class="print" style="animation-delay:${(line++ * 0.15).toFixed(2)}s">${text}</div>`;
    let h = `MOCK INTERVIEW RESULTS   ${rep.date}   ${rep.minutes} MIN${rep.reason === 'TIME' ? "   (TIME'S UP)" : rep.reason === 'ENDED EARLY' ? '   (ENDED EARLY)' : ''}\n`;
    h += `<div class="dim">${rule}</div>`;
    const anim = this.played ? '' : ' anim';
    setTimeout(() => { this.played = true; }, 0);
    h += `<div class="${anim}"><span class="stamp${rep.score < 45 ? ' err' : ''}">${rep.verdict}</span>   SCORE ${rep.score}/100</div>`;
    h += `<div class="${anim}">`;
    h += print('<span class="dim">#  PROBLEM                     SOLVED PLAN BIG-O HINTS RUNS TIME  PTS</span>');
    rep.results.forEach((r, k) => {
      let title = (r.id + ' ' + r.title.toUpperCase());
      if (title.length > 26) title = title.slice(0, 25) + '.';
      const bigO = r.bigO === null ? '-  ' : yes(r.bigO);
      const time = r.notReached ? '--:--' : clock(r.seconds);
      h += print(`${k + 1}  ${esc(title.padEnd(27))} ${yes(r.solved)}    ${yes(r.plan)}  ${bigO}   ${String(r.hints).padEnd(5)} ${String(r.runs).padEnd(4)} ${time} ${r.points}/10`);
    });
    h += '</div>';
    h += `<div class="dim">${rule}</div>WHAT TO WORK ON\n`;
    Mock.feedback(rep).forEach(t => { h += `  - ${t}\n`; });
    h += '\n';
    h += item('TRY ANOTHER MOCK INTERVIEW');
    h += item('MAIN MENU');
    return h;
  },

  activate(i) {
    Sound.beep(990, 40, 0.03);
    if (i === 0) MenuView.open(MockMenu);
    else MenuView.open(MainMenu);
  },

  back() { MenuView.open(MainMenu); },
};
