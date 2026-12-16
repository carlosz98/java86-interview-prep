// ============ Curly: the {} mascot. Faces, moods, speech bubble, and offline tips ============

const Curly = {
  FACES: {
    idle: '{•‿•}',
    blink: '{-‿-}',
    lookLeft: '{••‿ }',
    lookRight: '{ ‿••}',
    think: ['{@_@}', '{o_O}', '{O_o}'],
    worried: '{•︵•}',
    happy: '{^‿^}',
    wow: '{°o°}',
  },
  face: null,
  bubble: null,
  mood: 'idle',
  timer: null,
  thinkTimer: null,
  hideTimer: null,

  init() {
    this.face = document.getElementById('curly-face');
    this.bubble = document.getElementById('curly-bubble');
    // Idle life: blink and glance around now and then
    this.timer = setInterval(() => this.idleTick(), 2200);
  },

  idleTick() {
    if (this.mood !== 'idle') return;
    const r = Math.random();
    const pose = r < 0.5 ? 'blink' : r < 0.7 ? 'lookLeft' : r < 0.9 ? 'lookRight' : 'idle';
    this.face.textContent = this.FACES[pose];
    setTimeout(() => { if (this.mood === 'idle') this.face.textContent = this.FACES.idle; }, pose === 'blink' ? 160 : 700);
  },

  setMood(mood, ms) {
    clearInterval(this.thinkTimer);
    this.mood = mood;
    this.face.classList.remove('bounce', 'shake');
    void this.face.offsetWidth; // restart CSS animation
    if (mood === 'think') {
      let i = 0;
      this.thinkTimer = setInterval(() => { this.face.textContent = this.FACES.think[i++ % 3]; }, 250);
    } else {
      this.face.textContent = this.FACES[mood] || this.FACES.idle;
    }
    if (mood === 'happy') this.face.classList.add('bounce');
    if (mood === 'worried') this.face.classList.add('shake');
    if (ms) setTimeout(() => { if (this.mood === mood) this.setMood('idle'); }, ms);
  },

  say(text, ms = 12000) {
    clearTimeout(this.hideTimer);
    this.bubble.textContent = text;
    this.bubble.classList.add('show');
    this.bubble.scrollTop = 0;
    if (ms) this.hideTimer = setTimeout(() => this.hide(), ms);
  },

  hide() { this.bubble.classList.remove('show'); },

  // ---- Offline tips: plain-English help without any API key ----

  explainCompile(errors) {
    const e = errors.toLowerCase();
    const line = (errors.match(/LINE (\d+)/) || [])[1];
    const at = line ? `Look at line ${line}. ` : '';
    if (e.includes('___')) return 'Fill in every ___ blank first.\nEach one is a small piece of the recipe!';
    if (e.includes("';' expected")) return at + "Java wants a ; at the end\nof that statement.";
    if (e.includes('cannot find symbol') && e.includes('test call')) return 'The tests can\'t find your method.\nCheck the name, parameters and\nreturn type match the SIGNATURE.';
    if (e.includes('cannot find symbol')) return at + 'Java doesn\'t know that name.\nTypo? Wrong capital letter?\nVariable declared somewhere else?';
    if (e.includes('missing return')) return at + 'Some path through your method\nends without a return.\nEvery if needs an else path that returns.';
    if (e.includes('incompatible types')) return at + 'Type mismatch: you give one type\nwhere another is expected.\nint vs long? String vs char?';
    if (e.includes('unreachable')) return at + 'That code can never run,\nusually because a return is above it.';
    if (e.includes('expected')) return at + 'Java expected a symbol it didn\'t find.\nCheck brackets { } and ( ) pairs.';
    if (e.includes('already defined')) return at + 'That name is declared twice.\nRename or remove one.';
    if (e.includes('not a statement')) return at + 'That line isn\'t valid on its own.\nMissing = or a method call?';
    return at + 'Read the first error carefully:\nit usually causes the others.\nType WHY if the AI is on.';
  },

  explainRun(r) {
    const txt = r.report.join('\n');
    if (r.timedOut) return 'Timed out! Either an infinite\nloop/recursion, or too slow.\nIs your base case reachable?\nFor big inputs, try memoization.';
    if (txt.includes('StackOverflowError')) return 'StackOverflowError means the\nrecursion never stops.\nCheck your base case: can every\ninput reach it?';
    if (txt.includes('NullPointerException')) return 'NullPointerException: something\nis null when you use it.\nCheck empty inputs.';
    if (txt.includes('ArrayIndexOutOfBounds') || txt.includes('StringIndexOutOfBounds')) return 'Index out of bounds!\nIndexes go from 0 to length - 1.\nCheck your loop limits.';
    const fail = r.report.find(l => l.includes(' FAIL '));
    if (fail) {
      const call = fail.split(/\s+/)[3];
      return `Wrong answer for ${call}.\nTrace it by hand on paper,\nline by line. Where does it\ndrift from what you expect?`;
    }
    return 'Almost! Check the failing tests\nin the console.';
  },
};
