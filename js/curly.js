// ============ Curly: the {} mascot. Faces, moods, a speech bubble with buttons, and tips ============

const Curly = {
  FACES: {
    idle: '{•‿•}',
    blink: '{-‿-}',
    lookLeft: '{••‿ }',
    lookRight: '{ ‿••}',
    lookUp: '{°‿°}',
    focus: '{•_•}',
    think: ['{@_@}', '{o_O}', '{O_o}'],
    worried: '{•︵•}',
    happy: '{^‿^}',
    wow: '{°o°}',
    wave: '{^‿^}/',
    cool: '{-‿-}',      // after a 3-star solve (CSS draws the sunglasses on top)
    sweat: '{•_•;}',    // under 5 minutes left
    watch: '{._.}',     // eyes down on the console while your code runs
  },
  cool: false,          // keeps the sunglasses on until the next problem
  face: null,
  bubble: null,
  mood: 'idle',
  thinkTimer: 0,
  hideTimer: 0,
  typingTimer: 0,
  lastLook: 0,
  saidTips: new Set(),   // each watch-typing tip is said once per problem

  init() {
    this.face = document.getElementById('curly-face');
    this.bubble = document.getElementById('curly-bubble');
    setInterval(() => this.idleTick(), 2400);
    // Eyes follow the mouse
    document.addEventListener('mousemove', e => this.lookAt(e.clientX, e.clientY));
  },

  // ---------- Faces and moods ----------
  // What Curly looks like when nothing else is going on
  baseFace() {
    if (this.cool) return 'cool';
    if (typeof Work !== 'undefined' && Work.secondsLeft > 0 && Work.secondsLeft < 300) return 'sweat';
    return 'idle';
  },

  idleTick() {
    if (this.mood !== 'idle') return;
    const base = this.baseFace();
    if (base !== 'idle') {
      this.face.textContent = this.FACES[base];
      this.face.classList.toggle('sweat', base === 'sweat');
      this.face.classList.toggle('cool', base === 'cool');
      return;
    }
    this.face.classList.remove('sweat', 'cool');
    if (Math.random() < 0.55) {
      this.face.textContent = this.FACES.blink;
      setTimeout(() => { if (this.mood === 'idle') this.face.textContent = this.FACES.idle; }, 150);
    }
  },

  lookAt(x, y) {
    if (this.mood !== 'idle' || !this.face.offsetParent || this.baseFace() !== 'idle') return;
    const now = Date.now();
    if (now - this.lastLook < 120) return;
    this.lastLook = now;
    const r = this.face.getBoundingClientRect();
    const dx = x - (r.left + r.width / 2);
    const dy = y - (r.top + r.height / 2);
    let pose = 'idle';
    if (Math.abs(dx) > 60 || Math.abs(dy) > 60) {
      pose = Math.abs(dy) > Math.abs(dx) * 1.5 && dy < 0 ? 'lookUp' : dx < 0 ? 'lookLeft' : 'lookRight';
    }
    this.face.textContent = this.FACES[pose];
  },

  setMood(mood, ms) {
    clearInterval(this.thinkTimer);
    this.mood = mood;
    this.face.classList.remove('bounce', 'shake', 'watching', 'sweat', 'cool');
    void this.face.offsetWidth; // restart the CSS animation
    if (mood === 'think') {
      let i = 0;
      this.thinkTimer = setInterval(() => { this.face.textContent = this.FACES.think[i++ % 3]; }, 250);
    } else if (mood === 'idle') {
      const base = this.baseFace();
      this.face.textContent = this.FACES[base];
      if (base === 'sweat') this.face.classList.add('sweat');
      if (base === 'cool') this.face.classList.add('cool');
    } else {
      this.face.textContent = this.FACES[mood] || this.FACES.idle;
    }
    if (mood === 'watch') this.face.classList.add('watching');
    if (mood === 'happy' || mood === 'wave') this.face.classList.add('bounce');
    if (mood === 'worried') this.face.classList.add('shake');
    if (ms) setTimeout(() => { if (this.mood === mood) this.setMood('idle'); }, ms);
  },

  // ---------- Speech bubble (with optional buttons) ----------
  // actions: [{ label: 'GIVE ME A HINT', cmd: 'HINT' }, ...]  cmd 'ASK' focuses the prompt
  // preview: a few lines of code shown in a small box (a skeleton, never the full answer)
  say(text, ms = 12000, actions = [], preview = '') {
    clearTimeout(this.hideTimer);
    this.bubble.innerHTML = '';
    const p = document.createElement('div');
    p.className = 'bubble-text';
    p.textContent = text;
    this.bubble.appendChild(p);
    if (preview) {
      const label = document.createElement('div');
      label.className = 'bubble-label';
      label.textContent = 'PREVIEW';
      const code = document.createElement('pre');
      code.className = 'bubble-code';
      code.textContent = preview;
      this.bubble.appendChild(label);
      this.bubble.appendChild(code);
    }
    if (actions.length) {
      const row = document.createElement('div');
      row.className = 'bubble-actions';
      actions.forEach(a => {
        const b = document.createElement('button');
        b.textContent = a.label;
        b.addEventListener('click', ev => { ev.stopPropagation(); this.hide(); this.run(a.cmd); });
        row.appendChild(b);
      });
      this.bubble.appendChild(row);
    }
    this.bubble.classList.add('show');
    this.bubble.scrollTop = 0;
    if (ms) this.hideTimer = setTimeout(() => this.hide(), ms);
  },

  hide() { this.bubble.classList.remove('show'); },

  run(cmd) {
    if (cmd === 'ASK') {
      const prompt = document.getElementById('prompt');
      prompt.value = '';
      prompt.placeholder = 'TYPE YOUR QUESTION FOR CURLY AND PRESS ENTER (END IT WITH ?)';
      prompt.focus();
      return;
    }
    if (cmd === 'EXPLAIN') {
      const prompt = document.getElementById('prompt');
      prompt.value = 'EXPLAIN ';
      prompt.focus();
      return;
    }
    if (cmd === 'NOOP') return;
    Work.execute(cmd);
  },

  // Splits an AI reply into text + preview (the AI puts code between PREVIEW: and END PREVIEW)
  splitPreview(reply) {
    const m = reply.match(/PREVIEW:\s*\n([\s\S]*?)\n\s*END PREVIEW/i);
    if (!m) return { text: reply.trim(), preview: '' };
    return { text: reply.replace(m[0], '').replace(/\n{3,}/g, '\n\n').trim(), preview: m[1].replace(/\s+$/, '') };
  },

  // ---------- Offline answers with a small preview (no API key needed) ----------
  // Patterns only: they show the SHAPE of the idea, never the current problem's answer.
  OFFLINE: [
    {
      keys: ['begin', 'start', 'how do i', 'first step', 'set up', 'structure'], need: ['recurs'],
      text: 'Every recursive method has two parts. Start with the base case (the smallest input you already know), then make the problem smaller in the recursive call.',
      preview: 'returnType name(input) {\n    // 1. Base case: smallest input\n    if (___) {\n        return ___;\n    }\n    // 2. Recursive case: call yourself\n    //    with a SMALLER input\n    return ___ name(___);\n}',
    },
    {
      keys: ['base case'],
      text: 'The base case is where the recursion STOPS: the smallest input whose answer you know without recursing. Ask: what input makes this trivial?',
      preview: 'if (n <= 1) {        // smallest input\n    return ___;      // answer you know\n}',
    },
    {
      keys: ['memo', 'too slow', 'timeout', 'timed out', 'faster'],
      text: "Memoization: remember answers you've already computed, so each one is only calculated once.",
      preview: 'int[] memo = new int[n + 1];\n...\nif (memo[n] != 0) return memo[n]; // reuse\nmemo[n] = /* compute */ ___;\nreturn memo[n];',
    },
    {
      keys: ['stack'],
      text: 'A Stack is last-in, first-out: push adds on top, pop takes the top, peek looks without removing.',
      preview: 'Stack<Character> stack = new Stack<>();\nstack.push(\'(\');\nchar top = stack.pop();\nboolean empty = stack.isEmpty();',
    },
    {
      keys: ['for each', 'for-each', 'loop through', 'every character', 'each character', 'loop'],
      text: 'To visit every character (or every array item), a for-each loop is the cleanest.',
      preview: 'for (char ch : text.toCharArray()) {\n    // use ch\n}\n\nfor (int i = 0; i < arr.length; i++) {\n    // use arr[i]\n}',
    },
    {
      keys: ['stringbuilder', 'build a string', 'build the string', 'concat'],
      text: 'StringBuilder builds a string piece by piece without making a new String each time.',
      preview: 'StringBuilder sb = new StringBuilder();\nsb.append(\'a\');\nsb.append("bc");\nString result = sb.toString();',
    },
    {
      keys: ['hashmap', 'map', 'count', 'frequency'],
      text: 'A HashMap stores key -> value pairs. Great for counting things.',
      preview: 'Map<Character, Integer> counts = new HashMap<>();\ncounts.put(ch, counts.getOrDefault(ch, 0) + 1);\nint c = counts.get(ch);',
    },
    {
      keys: ['substring', 'charat'],
      text: 'charAt(i) gives one character; substring(a, b) gives the text from index a up to (not including) b.',
      preview: '"Vibe".charAt(0)      // \'V\'\n"Vibe".substring(1)   // "ibe"\n"Vibe".substring(1,3) // "ib"',
    },
  ],

  offlineAnswer(question) {
    const q = question.toLowerCase();
    for (const item of this.OFFLINE) {
      const needOk = !item.need || item.need.some(k => q.includes(k));
      if (needOk && item.keys.some(k => q.includes(k))) return item;
    }
    // "how do I begin" on a recursion problem counts as a recursion question
    if (Work.current >= 0 && /RECURSION/.test(Work.problem().tags) && /begin|start|how do i|first/.test(q)) return this.OFFLINE[0];
    return null;
  },

  // Click on Curly: his menu
  menu() {
    if (this.bubble.classList.contains('show')) { this.hide(); return; }
    this.setMood('wave', 1500);
    const ai = Assistant.isOnline();
    this.say(ai ? 'Hey! What do you need?' : 'Hey! I can help offline, or do more with an AI key (MENU > SETTINGS).', 15000, [
      { label: 'GIVE ME A HINT', cmd: 'HINT' },
      { label: 'WHY DID IT FAIL?', cmd: 'WHY' },
      { label: 'REVIEW MY CODE', cmd: 'REVIEW' },
      { label: 'ASK A QUESTION', cmd: 'ASK' },
      { label: 'EXPLAIN A TOPIC', cmd: 'EXPLAIN' },
      { label: 'RUN MY CODE', cmd: 'RUN' },
    ]);
  },

  // ---------- Greeting when a problem opens ----------
  greet(p, mode) {
    this.saidTips.clear();
    const tags = (p.tags || '').toUpperCase();
    let tip = 'Read the examples first, then write the simplest case.';
    if (tags.includes('MEMO') || tags.includes('DP')) tip = 'Hint for later: if it gets slow, remember answers you already computed.';
    else if (tags.includes('RECURSION')) tip = 'Recursion! First ask: what is the smallest input I already know the answer to?';
    else if (tags.includes('STACK')) tip = 'Think about which item you need to see FIRST when something closes.';
    else if (tags.includes('STRING')) tip = 'Strings: remember charAt(i), substring() and length().';
    else if (tags.includes('ARRAY')) tip = 'Arrays go from index 0 to length - 1. Watch the edges!';
    else if (tags.includes('MATH')) tip = 'Try a few numbers by hand first. Patterns show up fast.';
    const intro = mode === 'INTERVIEW'
      ? `Interview mode, ${p.title}. Talk through your plan, then code it. `
      : `${p.title}! `;
    this.setMood('wave', 1500);
    this.say(intro + tip, 9000, [{ label: 'GIVE ME A HINT', cmd: 'HINT' }, { label: 'GOT IT', cmd: 'NOOP' }]);
  },

  // ---------- Watch typing: after a pause, point out one likely problem ----------
  watchTyping() {
    if (this.mood === 'idle') this.face.textContent = this.FACES.focus;
    clearTimeout(this.typingTimer);
    this.typingTimer = setTimeout(() => this.checkCode(), 4500);
  },

  checkCode() {
    if (this.mood === 'idle') this.face.textContent = this.FACES.idle;
    if (Work.current < 0 || Work.running || this.bubble.classList.contains('show')) return;
    const code = document.getElementById('editor').value;
    const p = Work.problem();
    const name = (p.signature.match(/(\w+)\s*\(/) || [])[1];
    const count = (str, ch) => str.split(ch).length - 1;
    // ignore text inside comments and strings for brace counting
    const bare = code.replace(/\/\/.*$/gm, '').replace(/"(\\.|[^"\\])*"/g, '""').replace(/'(\\.|[^'\\])*'/g, "''");

    const tips = [];
    if (code.includes('___')) {
      tips.push(['blanks', `Still ${count(code, '___')} blank${count(code, '___') > 1 ? 's' : ''} (___) to fill in. You've got this!`]);
    }
    if (count(bare, '{') !== count(bare, '}')) {
      tips.push(['braces', `Your { and } don't match yet: ${count(bare, '{')} open, ${count(bare, '}')} close.`]);
    }
    if (count(bare, '(') !== count(bare, ')')) {
      tips.push(['parens', `Your ( and ) don't match yet: ${count(bare, '(')} open, ${count(bare, ')')} close.`]);
    }
    if (/RECURSION/.test(p.tags) && name && !code.includes('___')) {
      const calls = (bare.match(new RegExp('\\b' + name + '\\s*\\(', 'g')) || []).length;
      if (calls < 2 && !/\bfor\b|\bwhile\b/.test(bare)) tips.push(['norecursion', `This is a recursion problem, but ${name}() never calls itself yet.`]);
    }
    if (!/\bvoid\b/.test(p.signature) && !/\breturn\b/.test(bare) && code.trim().length > p.signature.length + 10) {
      tips.push(['noreturn', "Your method doesn't return anything yet. Java will want a return."]);
    }

    const tip = tips.find(t => !this.saidTips.has(t[0]));
    if (!tip) return;
    this.saidTips.add(tip[0]);
    this.setMood('wow', 1800);
    this.say(tip[1], 9000, [{ label: 'RUN IT', cmd: 'RUN' }, { label: 'HINT', cmd: 'HINT' }]);
  },

  // ---------- Offline tips: plain-English help without any API key ----------

  explainCompile(errors) {
    const e = errors.toLowerCase();
    const line = (errors.match(/LINE (\d+)/) || [])[1];
    const at = line ? `Look at line ${line}. ` : '';
    if (e.includes('___')) return 'Fill in every ___ blank first. Each one is a small piece of the recipe!';
    if (e.includes("';' expected")) return at + 'Java wants a ; at the end of that statement.';
    if (e.includes('cannot find symbol') && e.includes('test call')) return "The tests can't find your method. Check the name, parameters and return type match YOUR METHOD.";
    if (e.includes('cannot find symbol')) return at + "Java doesn't know that name. Typo? Wrong capital letter? Declared somewhere else?";
    if (e.includes('missing return')) return at + 'Some path through your method ends without a return. Every if needs an else path that returns.';
    if (e.includes('incompatible types')) return at + 'Type mismatch: one type is given where another is expected. int vs long? String vs char?';
    if (e.includes('unreachable')) return at + 'That code can never run, usually because a return is above it.';
    if (e.includes('expected')) return at + "Java expected a symbol it didn't find. Check your { } and ( ) pairs.";
    if (e.includes('already defined')) return at + 'That name is declared twice. Rename or remove one.';
    if (e.includes('not a statement')) return at + "That line isn't valid on its own. Missing = or a method call?";
    return at + 'Read the first error carefully: it usually causes the others.';
  },

  explainRun(r) {
    const txt = r.report.join('\n');
    if (r.timedOut) return 'Timed out! Either an infinite loop/recursion, or too slow. Is your base case reachable? For big inputs, try memoization.';
    if (txt.includes('StackOverflowError')) return 'StackOverflowError means the recursion never stops. Check your base case: can every input reach it?';
    if (txt.includes('NullPointerException')) return 'NullPointerException: something is null when you use it. Check empty inputs.';
    if (txt.includes('ArrayIndexOutOfBounds') || txt.includes('StringIndexOutOfBounds')) return 'Index out of bounds! Indexes go from 0 to length - 1. Check your loop limits.';
    const fail = r.report.find(l => l.includes(' FAIL '));
    if (fail) {
      const call = fail.split(/\s+/)[3];
      return `Wrong answer for ${call}. Trace it by hand on paper, line by line. Where does it drift from what you expect?`;
    }
    return 'Almost! Check the failing tests in the console.';
  },
};
