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
      description: '', signature: '', starter: '', examples: [], hints: [], tests: [], bigO: null,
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
        // BIGO: time | space | why   (used by the Big-O follow-up question)
        case 'BIGO': {
          const [time, space, why] = value.split('|').map(x => x.trim());
          p.bigO = { time, space, why: why || '' };
          break;
        }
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

  // The PROBLEM panel, laid out like a page: title, one info line, description,
  // then small headings. Bright text = what you need; dim text = extra info.
  describe(p, mode, solved) {
    const meta = [p.id, p.difficulty, p.tags, p.leetcode ? 'LEETCODE ' + p.leetcode : ''].filter(Boolean).join('  |  ');
    let h = `<div class="p-title">${esc(p.title.toUpperCase())}${solved ? ' <span class="p-solved">[SOLVED]</span>' : ''}</div>`;
    h += `<div class="p-meta">${esc(meta)}</div>`;
    h += `<div class="p-body">${esc(this.reflow(p.description))}</div>`;
    if (p.examples.length) {
      h += `<div class="p-h">EXAMPLES</div><div class="p-code">${p.examples.map(esc).join('\n')}</div>`;
    }
    h += `<div class="p-h">YOUR METHOD</div><div class="p-code">${esc(p.signature)}</div>`;
    const tip = mode === 'LEARN'
      ? `LEARN MODE: FILL IN EVERY ___  |  F2 HINT  |  F5 RUNS ${p.tests.length} TESTS`
      : `INTERVIEW MODE: WRITE IT FROM SCRATCH  |  HINTS AFTER YOUR FIRST RUN  |  F5 RUNS ${p.tests.length} TESTS`;
    h += `<div class="p-note">${tip}<br>WRITE ONLY THE METHOD(S): NO class, NO main().</div>`;
    if (p.source) h += `<div class="p-note">SOURCE: ${esc(p.source)}  |  TRACK ${esc(p.track)}: ${esc(p.trackName.toUpperCase())}</div>`;
    return h;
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
