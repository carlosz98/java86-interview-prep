// ============ Problems: loads the same .txt problem files the desktop app uses ============

const Problems = {
  list: [],

  // problems/index.json lists the files in order
  async load() {
    const names = await (await fetch('problems/index.json')).json();
    const texts = await Promise.all(names.map(n => fetch('problems/' + n).then(r => r.text())));
    this.list = texts.map((t, i) => this.parse(t, names[i]));
  },

  // Same format as ProblemBank.java: "KEY: value", DESCRIPTION:/STARTER: blocks end with END
  parse(text, fileName) {
    const p = {
      id: '', track: '', trackName: '', title: '', difficulty: '', tags: '', source: '', leetcode: '',
      description: '', signature: '', starter: '', examples: [], hints: [], tests: [],
    };
    const lines = text.replace(/\r/g, '').split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim() || line.startsWith('#')) continue;
      const colon = line.indexOf(':');
      if (colon < 0) continue;
      const key = line.slice(0, colon).trim().toUpperCase();
      let value = line.slice(colon + 1).trim();
      if (!value && (key === 'DESCRIPTION' || key === 'STARTER')) {
        const block = [];
        i++;
        while (i < lines.length && lines[i].trim() !== 'END') block.push(lines[i++]);
        value = block.join('\n') + '\n';
      }
      switch (key) {
        case 'ID': p.id = value; break;
        case 'TRACK': p.track = value; break;
        case 'TRACKNAME': p.trackName = value; break;
        case 'TITLE': p.title = value; break;
        case 'DIFFICULTY': p.difficulty = value.toUpperCase(); break;
        case 'TAGS': p.tags = value.toUpperCase(); break;
        case 'SOURCE': p.source = value; break;
        case 'LEETCODE': p.leetcode = value; break;
        case 'DESCRIPTION': p.description = value; break;
        case 'SIGNATURE': p.signature = value; break;
        case 'STARTER': p.starter = value; break;
        case 'EXAMPLE': p.examples.push(value); break;
        case 'HINT': p.hints.push(value); break;
        case 'TEST': {
          const arrow = value.lastIndexOf('=>');
          if (arrow > 0) p.tests.push([value.slice(0, arrow).trim(), value.slice(arrow + 2).trim()]);
          break;
        }
      }
    }
    if (!p.id) p.id = fileName;
    return p;
  },

  learnStarter(p) { return p.starter.trim() ? p.starter : this.interviewStarter(p); },
  interviewStarter(p) { return p.signature + ' {\n    // your code here\n}\n'; },

  // Joins short description lines into paragraphs (keeps lists on their own lines)
  reflow(text) {
    const out = [];
    for (const line of text.trim().split('\n')) {
      const newLine = !line.trim() || line.startsWith(' ') || line.startsWith('-') || /^\d[).]/.test(line);
      if (out.length) out.push(newLine ? '\n' : ' ');
      out.push(line.trim());
    }
    return out.join('');
  },

  describe(p, mode, solved) {
    let s = `PROBLEM ${p.id}   [${p.difficulty}]${solved ? '   [SOLVED]' : ''}\n${p.title.toUpperCase()}\n\n`;
    s += `TRACK ${p.track}: ${p.trackName}\n`;
    if (p.tags) s += `TAGS: ${p.tags}\n`;
    if (p.source) s += `SOURCE: ${p.source}\n`;
    if (p.leetcode) s += `LEETCODE: ${p.leetcode}\n`;
    s += '\n' + this.reflow(p.description) + '\n';
    if (p.examples.length) s += '\nEXAMPLES\n' + p.examples.map(e => '  ' + e).join('\n') + '\n';
    s += `\nSIGNATURE\n  ${p.signature}\n\nTESTS: ${p.tests.length} CHECKS RUN WHEN YOU PRESS F5\n\n`;
    s += mode === 'LEARN'
      ? 'MODE LEARN: FILL IN THE ___ BLANKS.\nHINT (F2) ANY TIME.\n'
      : 'MODE INTERVIEW: WRITE IT FROM SCRATCH.\nHINTS UNLOCK AFTER YOUR FIRST RUN.\n';
    s += 'WRITE ONLY THE METHOD(S): NO class, NO main().\n';
    return s;
  },

  // ---- Tracks and locks (same rules as ProblemBank.java) ----
  tracks() { return [...new Set(this.list.map(p => p.track))]; },
  trackName(t) { const p = this.list.find(x => x.track === t); return p ? p.trackName : ''; },
  indexesInTrack(t) { return this.list.map((p, i) => (p.track === t ? i : -1)).filter(i => i >= 0); },
  indexOf(id) { return this.list.findIndex(p => p.id.toLowerCase() === String(id).toLowerCase()); },
  isTrackUnlocked(t) {
    const tracks = this.tracks();
    const k = tracks.indexOf(t);
    if (k <= 0) return true;
    return this.indexesInTrack(tracks[k - 1]).every(i => Progress.isSolved(this.list[i].id));
  },
  isLocked(index) {
    return Settings.data.locks && !this.isTrackUnlocked(this.list[index].track);
  },
};

function starText(n) { return '[' + '*'.repeat(n) + '.'.repeat(3 - n) + ']'; }
function clock(sec) { return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
