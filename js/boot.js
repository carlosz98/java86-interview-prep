// ============ Boot: BIOS check -> commercial -> coffee cup animation ============

const Boot = {
  CHARS_PER_SECOND: 220,
  CUP_MS: 3400,
  running: false,
  onDone: null,

  script() {
    const runtime = 'JAVA RUNTIME ........ ' + (Runner.state === 'ready' ? 'READY' : 'LOADING IN BACKGROUND');
    return [
      ['JAVA-86 BIOS v2.0    (C) 1986 CARLOS Z. SYSTEMS', 'dim', 120],
      ['', '', 60],
      ['MEMORY TEST ......... 640K OK', '', 110],
      [runtime, '', 100],
      ['COMPILER (javac) .... JAVA 8, IN-BROWSER', '', 100],
      ['PROBLEM BANK ........ ' + Problems.list.length + ' FOUND', '', 100],
      ['ASSISTANT LINK ...... ' + (Assistant.isOnline() ? 'ONLINE (' + Assistant.label() + ')' : 'CURLY OFFLINE MODE (NO API KEY)'), '', 350],
      ['CLR'],
      ['', '', 60],
      ['      * * *  INTRODUCING  * * *', 'dim', 250],
      ['', '', 60],
      ['    J A V A - 8 6', 'big', 300],
      ['    INTERVIEW TERMINAL', 'big', 350],
      ['', '', 60],
      ['    THE PERFECT SOFTWARE FOR', '', 120],
      ['    JAVA INTERVIEW PRACTICE!', '', 300],
      ['', '', 40],
      ['    > REAL PROBLEMS      > LIVE COMPILER', '', 150],
      ['    > SMART ASSISTANT    > NO DISTRACTIONS', '', 300],
      ['', '', 40],
      ['    AVAILABLE NOW ON YOUR PERSONAL COMPUTER', 'dim', 200],
      ['CUP'],
    ];
  },

  start(onDone) {
    this.onDone = onDone;
    this.running = true;
    const out = document.getElementById('boot-text');
    const canvas = document.getElementById('cup-canvas');
    canvas.style.visibility = 'hidden';
    out.innerHTML = '';
    const script = this.script();
    const rows = [];
    let line = 0, typed = 0, pause = 0, last = performance.now(), biosPhase = true, cupStart = -1;

    const render = () => {
      out.innerHTML = rows.map((r, i) =>
        `<span class="${r.style}">${esc(r.text)}</span>${i === rows.length - 1 && cupStart < 0 ? '<span class="cursor"></span>' : ''}`
      ).join('\n');
    };

    const frame = now => {
      if (!this.running) return;
      const dt = now - last;
      last = now;

      if (cupStart >= 0) {
        const t = now - cupStart;
        this.drawCup(canvas, t);
        if (t >= this.CUP_MS) return this.finish();
        return requestAnimationFrame(frame);
      }

      if (pause > 0) {
        pause -= dt;
        return requestAnimationFrame(frame);
      }
      if (line >= script.length) return this.finish();

      const [text, style, delay] = script[line];
      if (text === 'CLR') {
        rows.length = 0;
        biosPhase = false;
        line++;
        pause = 120;
        render();
        return requestAnimationFrame(frame);
      }
      if (text === 'CUP') {
        cupStart = now;
        canvas.style.visibility = 'visible';
        this.clinked = this.glared = false;
        render();
        return requestAnimationFrame(frame);
      }

      // New line: the hard drive "seeks"
      if (typed === 0) {
        rows.push({ text: '', style });
        if (biosPhase && text) Sound.seek();
      }
      typed += dt * this.CHARS_PER_SECOND / 1000;
      const chars = Math.min(text.length, Math.max(1, Math.floor(typed)));
      rows[rows.length - 1].text = text.slice(0, chars);
      if (chars >= text.length) {
        line++;
        typed = 0;
        pause = delay;
      }
      render();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  },

  // Any key or click skips the intro
  skip() {
    if (this.running) this.finish();
  },

  finish() {
    if (!this.running) return;
    this.running = false;
    Sound.stopHum();
    this.onDone();
  },

  // ---- The cup, drawn with smooth lines (same timeline as the desktop app) ----
  drawCup(canvas, t) {
    const ctx = canvas.getContext('2d');
    const css = getComputedStyle(document.body);
    const FG = css.getPropertyValue('--fg').trim();
    const DIM = css.getPropertyValue('--dim').trim();
    const FAINT = css.getPropertyValue('--faint').trim();
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const glow = Settings.data.glow ? 10 : 0;

    const clamp = v => Math.max(0, Math.min(1, v));
    const ease = p => p * p * (3 - 2 * p);
    const bounce = p => (p < 0.7 ? (p / 0.7) ** 2 : 1 - Math.sin(((p - 0.7) / 0.3) * Math.PI) * 0.08);
    const stroke = (color, width, draw) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.shadowColor = color;
      ctx.shadowBlur = glow;
      ctx.beginPath();
      draw();
      ctx.stroke();
      ctx.restore();
    };

    const cx = W / 2, saucerY = 250, CUP_W = 74, CUP_H = 58;

    // 1. Saucer grows from the middle
    const half = 70 * ease(clamp(t / 400));
    stroke(FG, 2.5, () => { ctx.moveTo(cx - half, saucerY); ctx.lineTo(cx + half, saucerY); });
    stroke(DIM, 2, () => { ctx.moveTo(cx - half * 0.7, saucerY + 6); ctx.lineTo(cx + half * 0.7, saucerY + 6); });
    if (t < 250) return;

    // 2. Cup drops and bounces once
    const drop = bounce(clamp((t - 250) / 650));
    const bottom = saucerY - 2 - (1 - drop) * 110;
    const left = cx - CUP_W / 2 - 8;
    const top = bottom - CUP_H;
    if (t >= 780 && !this.clinked) { this.clinked = true; Sound.clink(); }
    ctx.globalAlpha = clamp((t - 250) / 200);

    // 3. Coffee fills; the surface wobbles
    const fill = ease(clamp((t - 900) / 600));
    if (fill > 0) {
      const level = (CUP_H - 10) * fill;
      const surface = bottom - 4 - level;
      ctx.fillStyle = FAINT;
      ctx.fillRect(left + 6, surface, CUP_W - 12, level);
      const wobble = Math.sin(t * 0.012) * 1.5;
      stroke(DIM, 2, () => { ctx.moveTo(left + 6, surface + wobble); ctx.lineTo(left + CUP_W - 6, surface - wobble); });
    }

    // Body, rim and handle
    stroke(FG, 2.5, () => {
      ctx.moveTo(left, top);
      ctx.lineTo(left + 4, bottom - 14);
      ctx.quadraticCurveTo(left + 6, bottom, left + 20, bottom);
      ctx.lineTo(left + CUP_W - 20, bottom);
      ctx.quadraticCurveTo(left + CUP_W - 6, bottom, left + CUP_W - 4, bottom - 14);
      ctx.lineTo(left + CUP_W, top);
    });
    stroke(FG, 2.5, () => { ctx.moveTo(left - 2, top); ctx.lineTo(left + CUP_W + 2, top); });
    stroke(FG, 2.5, () => { ctx.arc(left + CUP_W + 1, top + 25, 15, -Math.PI / 2, Math.PI / 2); });

    // 4. Glare streak with shimmer sound
    if (t >= 2000 && t <= 2600) {
      if (!this.glared) { this.glared = true; Sound.glare(); }
      const p = (t - 2000) / 600;
      const gx = left - 10 + p * (CUP_W + 20);
      ctx.save();
      ctx.strokeStyle = `rgba(255,255,255,${0.5 * Math.sin(p * Math.PI)})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gx + 8, top + 6);
      ctx.lineTo(gx - 4, bottom - 8);
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // 5. Steam: three wisps whose waves travel upward and fade
    if (t >= 1300) {
      const grow = ease(clamp((t - 1300) / 900));
      for (let w = 0; w < 3; w++) {
        const baseX = cx - 8 + (w - 1) * 20;
        const length = 95 * grow * (w === 1 ? 1 : 0.8);
        let px = baseX, py = top - 6;
        for (let d = 4; d <= length; d += 4) {
          const x = baseX + Math.sin(d * 0.06 - t * 0.0045 + w * 2.1) * (2 + d * 0.09);
          const y = top - 6 - d;
          const fade = (1 - d / length) ** 2;
          ctx.save();
          ctx.globalAlpha = fade * 0.9;
          ctx.strokeStyle = FG;
          ctx.shadowColor = FG;
          ctx.shadowBlur = glow;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(x, y);
          ctx.stroke();
          ctx.restore();
          px = x;
          py = y;
        }
      }
    }

    // 6. Label fades in
    if (t >= 1500) {
      ctx.save();
      ctx.globalAlpha = clamp((t - 1500) / 400);
      ctx.fillStyle = DIM;
      ctx.shadowColor = DIM;
      ctx.shadowBlur = glow;
      ctx.font = '20px VT323, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('JAVA-86  -  FRESHLY BREWED', cx, saucerY + 36);
      ctx.restore();
    }
  },
};
