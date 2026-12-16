// ============ Editor helpers: auto-closing brackets, smart Enter, snippets ============
// Works on the plain <textarea>. setRangeText() edits the text without breaking Ctrl+Z.

const EditorAssist = {
  PAIRS: { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" },
  CLOSERS: [')', ']', '}', '"', "'"],
  INDENT: '    ',

  // Type the word, then press Tab. "|" marks where the cursor lands.
  SNIPPETS: {
    sout: 'System.out.println(|);',
    fori: 'for (int i = 0; i < |; i++) {\n    \n}',
    fore: 'for (| : ) {\n    \n}',
    ife: 'if (|) {\n    \n} else {\n    \n}',
    whl: 'while (|) {\n    \n}',
  },

  // onChange runs after every edit we make (save code + update line numbers)
  attach(ta, onChange) {
    ta.addEventListener('keydown', e => this.onKey(e, ta, onChange));
  },

  enabled() { return Settings.data.autoPair !== false; },

  onKey(e, ta, onChange) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const v = ta.value;
    const s = ta.selectionStart;
    const en = ta.selectionEnd;
    const before = v.slice(0, s);
    const after = v.slice(en);
    const lineStart = before.lastIndexOf('\n') + 1;
    const line = before.slice(lineStart);              // current line, up to the cursor
    const indent = line.match(/^[ \t]*/)[0];
    const done = () => { e.preventDefault(); onChange(); };

    // ---- Tab: snippet, or 4 spaces. Shift+Tab: remove 4 spaces ----
    if (e.key === 'Tab') {
      if (e.shiftKey) {
        const remove = Math.min(4, (v.slice(lineStart).match(/^ */)[0]).length);
        if (remove) ta.setRangeText('', lineStart, lineStart + remove, 'preserve');
        return done();
      }
      const word = (before.match(/([a-z]+)$/) || [])[1];
      if (this.enabled() && word && this.SNIPPETS[word] && s === en) {
        let text = this.SNIPPETS[word].replace(/\n/g, '\n' + indent);
        const caret = text.indexOf('|');
        text = text.replace('|', '');
        const start = s - word.length;
        ta.setRangeText(text, start, en, 'end');
        ta.setSelectionRange(start + caret, start + caret);
        return done();
      }
      ta.setRangeText(this.INDENT, s, en, 'end');
      return done();
    }

    if (!this.enabled()) return;

    // ---- Enter: keep indentation; open a block after { ( [ ----
    if (e.key === 'Enter') {
      const opens = /[{(\[]\s*$/.test(line);
      const closesNext = /^[ \t]*[}\])]/.test(after);
      let text;
      let caret;
      if (opens && closesNext) {
        // {|}  becomes:  {\n    |\n}
        text = '\n' + indent + this.INDENT + '\n' + indent;
        caret = 1 + indent.length + this.INDENT.length;
      } else {
        text = '\n' + indent + (opens ? this.INDENT : '');
        caret = text.length;
      }
      ta.setRangeText(text, s, en, 'end');
      ta.setSelectionRange(s + caret, s + caret);
      return done();
    }

    // ---- Backspace: delete an empty pair, or a whole indent level ----
    if (e.key === 'Backspace' && s === en && s > 0) {
      const prev = v[s - 1];
      const next = v[s];
      if (this.PAIRS[prev] && this.PAIRS[prev] === next) {
        ta.setRangeText('', s - 1, s + 1, 'end');
        return done();
      }
      if (/^ +$/.test(line)) {
        const remove = line.length % 4 || 4;
        ta.setRangeText('', s - remove, s, 'end');
        return done();
      }
      return;
    }

    if (e.key.length !== 1) return;
    const ch = e.key;

    // ---- Typing a closer that's already next: just step over it ----
    if (this.CLOSERS.includes(ch) && s === en && v[s] === ch) {
      ta.setSelectionRange(s + 1, s + 1);
      e.preventDefault();
      return;
    }

    // ---- } on an empty line moves back one indent level ----
    if (ch === '}' && s === en && /^ +$/.test(line)) {
      ta.setRangeText(line.slice(0, Math.max(0, line.length - 4)) + '}', lineStart, s, 'end');
      return done();
    }

    // ---- Opening a pair ----
    if (this.PAIRS[ch]) {
      const sel = v.slice(s, en);
      if (!sel) {
        // Don't pair quotes right after a letter (it's probably an apostrophe or a closing quote)
        if ((ch === '"' || ch === "'") && /\w$/.test(before)) return;
        // Only pair when the next character is the end of line, a space or a closer
        if (after && !/^[\s)\]};,]/.test(after)) return;
      }
      // With a selection, wrap it: "word" -> (word)
      ta.setRangeText(ch + sel + this.PAIRS[ch], s, en, 'end');
      ta.setSelectionRange(s + 1, s + 1 + sel.length);
      return done();
    }
  },
};
