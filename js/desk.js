// ============ Desk + CRT extras: keyboard that mirrors your typing, syntax highlighting, degauss, power-off ============

// ---------------- Keyboard on the desk ----------------
// Each key: [label, KeyboardEvent.code, width in key units, dark?]
const KEY_ROWS = [
  [['ESC', 'Escape', 1.2, 1], ['F1', 'F1'], ['F2', 'F2'], ['F3', 'F3'], ['F4', 'F4'], ['F5', 'F5'], ['F6', 'F6'], ['F7', 'F7'], ['F8', 'F8'], ['F9', 'F9'], ['F10', 'F10'], ['F11', 'F11'], ['F12', 'F12'], ['', '', 1.2, 1]],
  [['`', 'Backquote'], ['1', 'Digit1'], ['2', 'Digit2'], ['3', 'Digit3'], ['4', 'Digit4'], ['5', 'Digit5'], ['6', 'Digit6'], ['7', 'Digit7'], ['8', 'Digit8'], ['9', 'Digit9'], ['0', 'Digit0'], ['-', 'Minus'], ['=', 'Equal'], ['BKSP', 'Backspace', 1.8, 1]],
  [['TAB', 'Tab', 1.4, 1], ['Q', 'KeyQ'], ['W', 'KeyW'], ['E', 'KeyE'], ['R', 'KeyR'], ['T', 'KeyT'], ['Y', 'KeyY'], ['U', 'KeyU'], ['I', 'KeyI'], ['O', 'KeyO'], ['P', 'KeyP'], ['[', 'BracketLeft'], [']', 'BracketRight'], ['\\', 'Backslash', 1.4]],
  [['CAPS', 'CapsLock', 1.7, 1], ['A', 'KeyA'], ['S', 'KeyS'], ['D', 'KeyD'], ['F', 'KeyF'], ['G', 'KeyG'], ['H', 'KeyH'], ['J', 'KeyJ'], ['K', 'KeyK'], ['L', 'KeyL'], [';', 'Semicolon'], ["'", 'Quote'], ['ENTER', 'Enter', 2.1, 1]],
  [['SHIFT', 'ShiftLeft', 2.2, 1], ['Z', 'KeyZ'], ['X', 'KeyX'], ['C', 'KeyC'], ['V', 'KeyV'], ['B', 'KeyB'], ['N', 'KeyN'], ['M', 'KeyM'], [',', 'Comma'], ['.', 'Period'], ['/', 'Slash'], ['SHIFT', 'ShiftRight', 2.6, 1]],
  [['CTRL', 'ControlLeft', 1.5, 1], ['ALT', 'AltLeft', 1.3, 1], ['', 'Space', 8.2], ['ALT', 'AltRight', 1.3, 1], ['CTRL', 'ControlRight', 1.5, 1]],
];

const Desk = {
  keys: {},   // code -> key element

  init() {
    const kb = document.getElementById('keyboard');
    KEY_ROWS.forEach(row => {
      const r = document.createElement('div');
      r.className = 'kb-row';
      row.forEach(([label, code, units = 1, dark]) => {
        const k = document.createElement('div');
        k.className = 'kb-key' + (dark ? ' dark' : '');
        k.style.flex = String(units);
        k.textContent = label;
        r.appendChild(k);
        if (code) this.keys[code] = k;
      });
      kb.appendChild(r);
    });
    // The desk keyboard presses its keys when you press yours
    document.addEventListener('keydown', e => this.press(e.code, true), true);
    document.addEventListener('keyup', e => this.press(e.code, false), true);
    window.addEventListener('blur', () => Object.values(this.keys).forEach(k => k.classList.remove('down')));
  },

  press(code, down) {
    const k = this.keys[code];
    if (!k) return;
    k.classList.toggle('down', down);
    // Some keys never send keyup to the page (like F-keys that open things), so let go anyway
    if (down) {
      clearTimeout(k.upTimer);
      k.upTimer = setTimeout(() => k.classList.remove('down'), 600);
    }
  },

  // The mug steams while Java compiles and runs
  setCompiling(on) { document.body.classList.toggle('compiling', on); },
};

// ---------------- Syntax highlighting (shades of one phosphor color) ----------------
const Highlight = {
  KEYWORDS: new Set(('public private protected static final void class new return if else for while do switch case default break continue '
    + 'try catch finally throw throws this super null true false instanceof import extends implements interface abstract').split(' ')),
  TYPES: new Set(('int long double float char boolean byte short String StringBuilder Integer Long Character Boolean Object Math '
    + 'List ArrayList LinkedList Map HashMap Set HashSet Stack Queue Deque ArrayDeque Arrays Collections ListNode System').split(' ')),

  // One regex finds comments, strings, chars, numbers, ___ blanks and words, in that order
  TOKEN: /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:\\.|[^"\\\n])*"?)|('(?:\\.|[^'\\\n])*'?)|(\b\d[\d_]*(?:\.\d+)?[lLfFdD]?\b)|(___)|([A-Za-z_$][\w$]*)/g,

  html(code) {
    let out = '';
    let last = 0;
    code.replace(this.TOKEN, (m, com, str, chr, num, blank, word, at) => {
      out += esc(code.slice(last, at));
      last = at + m.length;
      let cls = '';
      if (com) cls = 'tk-com';
      else if (str || chr) cls = 'tk-str';
      else if (num) cls = 'tk-num';
      else if (blank) cls = 'tk-blank';
      else if (this.KEYWORDS.has(word)) cls = 'tk-kw';
      else if (this.TYPES.has(word)) cls = 'tk-type';
      out += cls ? `<span class="${cls}">${esc(m)}</span>` : esc(m);
      return m;
    });
    // A trailing newline needs one more line so the layers stay the same height
    return out + esc(code.slice(last)) + '\n';
  },

  refresh() {
    const editor = document.getElementById('editor');
    const pre = document.getElementById('highlight');
    pre.innerHTML = this.html(editor.value);
    this.sync();
  },

  sync() {
    const editor = document.getElementById('editor');
    const pre = document.getElementById('highlight');
    pre.scrollTop = editor.scrollTop;
    pre.scrollLeft = editor.scrollLeft;
  },
};

// ---------------- CRT effects ----------------
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The wobble an old monitor does when it's switched on or its picture changes
function degauss() {
  const glass = document.getElementById('glass');
  glass.classList.remove('degauss');
  void glass.offsetWidth;
  glass.classList.add('degauss');
  setTimeout(() => glass.classList.remove('degauss'), 750);
  if (typeof Sound !== 'undefined') Sound.beep(55, 380, 0.035, 'sawtooth');
}

// Picture collapses to a line, then a dot, then black
function powerOff(done) {
  const glass = document.getElementById('glass');
  Sound.beep(320, 70, 0.04);
  Sound.beep(90, 260, 0.035, 'square', 0.07);
  Sound.stopHum();
  glass.classList.add('power-off');
  setTimeout(() => {
    glass.classList.remove('power-off');
    done();
  }, reducedMotion() ? 50 : 650);
}
