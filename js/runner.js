// ============ Runner: compiles and tests your Java code IN THE BROWSER with CheerpJ ============
// Same idea as Runner.java: wrap your method(s) in a class with tests, run javac, run the class,
// then read the PASS/FAIL lines it prints.

const Runner = {
  MARK: '@@J86|',
  HEADER_LINES: 2,          // lines added above your code (import + class)
  TIMEOUT_MS: 8000,         // the browser JVM is slower than a desktop one
  state: 'idle',            // idle | loading | ready | failed
  error: '',
  runCount: 0,
  initPromise: null,

  // Starts the Java runtime (takes a few seconds the first time; cached after)
  init() {
    if (this.initPromise) return this.initPromise;
    this.state = 'loading';
    this.initPromise = (async () => {
      try {
        if (typeof cheerpjInit !== 'function') throw new Error('CheerpJ did not load (blocked or offline?)');
        await cheerpjInit({ status: 'none', version: 8 });
        this.state = 'ready';
      } catch (e) {
        this.state = 'failed';
        this.error = String(e && e.message ? e.message : e);
      }
    })();
    return this.initPromise;
  },

  // CheerpJ's /app/ folder is the root of this website; tools.jar sits next to index.html
  toolsJar() {
    const folder = location.pathname.replace(/[^/]*$/, '');
    return '/app' + folder + 'tools.jar';
  },

  // Everything CheerpJ printed (System.out of javac or of the tests)
  consoleText() {
    return document.getElementById('console').innerText || '';
  },
  clearConsole() {
    document.getElementById('console').innerHTML = '';
  },

  emptyResult(problem) {
    return {
      precheckFailed: false, compiled: true, compileErrors: '', report: [], userOutput: '',
      passed: 0, total: problem.tests.length, timedOut: false,
    };
  },

  async run(problem, userCode) {
    const r = this.emptyResult(problem);

    // Quick checks before compiling (don't count as a run)
    const fail = msg => { r.precheckFailed = true; r.compiled = false; r.compileErrors = msg; return r; };
    if (userCode.includes('___')) return fail('YOUR CODE STILL HAS ___ BLANKS. REPLACE EVERY ___ FIRST.');
    if (/\bclass\s+\w+/.test(userCode)) return fail('WRITE ONLY THE METHOD(S). REMOVE THE class DECLARATION.');
    if (/static\s+void\s+main\s*\(/.test(userCode)) return fail('REMOVE main(). THE TESTS CALL YOUR METHOD DIRECTLY.');
    if (!r.total) return fail('THIS PROBLEM FILE HAS NO TEST: LINES.');

    await this.init();
    if (this.state !== 'ready') return fail('JAVA RUNTIME NOT AVAILABLE: ' + this.error + ' (TRY RELOADING THE PAGE)');

    // A new class name every run: the browser JVM keeps old classes loaded
    const className = 'Solution' + (++this.runCount);
    const source = this.buildSource(problem, userCode, className);
    const path = '/str/' + className + '.java';
    cheerpjAddStringFile(path, source);
    const classPath = this.toolsJar() + ':/files/';

    // 1. Compile with the real javac
    this.clearConsole();
    const compileCode = await cheerpjRunMain('com.sun.tools.javac.Main', classPath, path, '-d', '/files/', '-nowarn');
    await this.settle();
    if (compileCode !== 0) {
      r.compiled = false;
      r.compileErrors = this.readCompileErrors(this.consoleText(), userCode, problem);
      return r;
    }

    // 2. Run the tests (the class itself enforces a time limit with a watchdog thread)
    this.clearConsole();
    await cheerpjRunMain(className, classPath);
    await this.settle();
    this.readResults(this.consoleText(), problem, r);
    return r;
  },

  // Give CheerpJ a moment to finish writing to the console element
  settle() { return new Promise(res => setTimeout(res, 60)); },

  // Linked-list problems get a ListNode class for free (unless you wrote your own)
  LISTNODE: `    static class ListNode {
        int val;
        ListNode next;
        ListNode() { }
        ListNode(int val) { this.val = val; }
        ListNode(int val, ListNode next) { this.val = val; this.next = next; }
        static ListNode of(int... values) {
            ListNode dummy = new ListNode(0);
            ListNode tail = dummy;
            for (int v : values) { tail.next = new ListNode(v); tail = tail.next; }
            return dummy.next;
        }
        public String toString() {
            StringBuilder sb = new StringBuilder("[");
            ListNode n = this;
            int count = 0;
            while (n != null && count < 1000) {
                if (count > 0) sb.append(", ");
                sb.append(n.val);
                n = n.next;
                count++;
            }
            if (n != null) sb.append(", ... (cycle?)");
            return sb.append("]").toString();
        }
    }
`,
  needsListNode(problem, userCode) {
    const all = userCode + ' ' + (problem.signature || '') + ' ' + problem.tests.map(t => t.join(' ')).join(' ');
    return /\bListNode\b/.test(all) && !/class\s+ListNode\b/.test(userCode);
  },

  // Java 8 source (the in-browser javac is Java 8)
  buildSource(problem, userCode, className) {
    const M = this.MARK;
    let s = 'import java.util.*;\n';
    s += 'public class ' + className + ' {\n';
    s += userCode + '\n';
    if (this.needsListNode(problem, userCode)) s += this.LISTNODE;
    s += `    static String j86Norm(Object o) {
        if (o == null) return "null";
        if (o instanceof int[]) return Arrays.toString((int[]) o);
        if (o instanceof long[]) return Arrays.toString((long[]) o);
        if (o instanceof double[]) return Arrays.toString((double[]) o);
        if (o instanceof char[]) return Arrays.toString((char[]) o);
        if (o instanceof boolean[]) return Arrays.toString((boolean[]) o);
        if (o instanceof Object[]) return Arrays.deepToString((Object[]) o);
        return String.valueOf(o);
    }
    static String j86Show(Object o) {
        if (o instanceof String) return "\\"" + o + "\\"";
        if (o instanceof Character) return "'" + o + "'";
        return j86Norm(o);
    }
    static void j86Tests() {
`;
    problem.tests.forEach(([call, expected], i) => {
      s += `        {
            Object j86Exp = (${expected});
            try {
                Object j86Got = (${call});
                boolean j86Ok = j86Norm(j86Got).equals(j86Norm(j86Exp));
                System.out.println("${M}" + (j86Ok ? "PASS" : "FAIL") + "|${i}|" + j86Show(j86Exp) + "|" + j86Show(j86Got));
            } catch (Throwable j86T) {
                System.out.println("${M}ERROR|${i}|" + j86Show(j86Exp) + "|" + j86T);
            }
        }
`;
    });
    s += `    }
    @SuppressWarnings("deprecation")
    public static void main(String[] j86Args) throws Exception {
        Thread j86Worker = new Thread(new Runnable() { public void run() { j86Tests(); } });
        j86Worker.setDaemon(true);
        j86Worker.start();
        j86Worker.join(${this.TIMEOUT_MS});
        if (j86Worker.isAlive()) {
            System.out.println("${M}TIMEOUT|0|x|x");
            try { j86Worker.stop(); } catch (Throwable ignored) { }
        }
        System.out.flush();
    }
}
`;
    return s;
  },

  // javac prints: /str/Solution3.java:5: error: ';' expected   -> map 5 to YOUR line number
  readCompileErrors(text, userCode, problem) {
    const userLines = userCode.split('\n').length;
    const seen = new Set();
    let harness = false;
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/\.java:(\d+): error: (.*)$/);
      if (!m) continue;
      let message = m[2].trim();
      // javac adds "symbol: ..." on following lines for cannot-find-symbol errors
      for (let k = i + 1; k < Math.min(i + 5, lines.length); k++) {
        const extra = lines[k].trim();
        if (/^symbol:|^location:/.test(extra)) message += ' / ' + extra.replace(/\s+/g, ' ');
      }
      const line = Number(m[1]) - this.HEADER_LINES;
      if (line >= 1 && line <= userLines) {
        seen.add(`LINE ${line}: ${message}`);
      } else {
        harness = true;
        seen.add('TEST CALL: ' + message);
      }
    }
    let out = [...seen].join('\n');
    if (harness) out += '\nHINT: YOUR METHOD MUST MATCH  ' + problem.signature;
    return out || ('COMPILE FAILED.\n' + text.trim().slice(0, 600));
  },

  readResults(text, problem, r) {
    const seen = new Array(problem.tests.length).fill(false);
    const userOut = [];
    for (const line of text.split('\n')) {
      const at = line.indexOf(this.MARK);
      if (at < 0) {
        if (line.trim() && userOut.length < 40) userOut.push(line);
        continue;
      }
      if (at > 0) userOut.push(line.slice(0, at));
      const f = line.slice(at + this.MARK.length).split('|');
      if (f[0] === 'TIMEOUT') { r.timedOut = true; continue; }
      if (f.length < 4) continue;
      const i = Number(f[1]);
      if (!(i >= 0 && i < seen.length)) continue;
      seen[i] = true;
      const call = problem.tests[i][0];
      const got = f.slice(3).join('|');
      if (f[0] === 'PASS') {
        r.passed++;
        r.report.push(`TEST ${i + 1}  PASS   ${call} -> ${got}`);
      } else if (f[0] === 'FAIL') {
        r.report.push(`TEST ${i + 1}  FAIL   ${call}  EXPECTED ${f[2]}, GOT ${got}`);
      } else {
        r.report.push(`TEST ${i + 1}  ERROR  ${call}  EXPECTED ${f[2]}, THREW ${got}`);
      }
    }
    seen.forEach((ok, i) => { if (!ok) r.report.push(`TEST ${i + 1}  NOT RUN ${problem.tests[i][0]}`); });
    r.userOutput = userOut.join('\n');
  },

  allPassed(r) { return r.compiled && !r.timedOut && r.total > 0 && r.passed === r.total; },

  summary(r) {
    if (!r.compiled) return 'DID NOT COMPILE:\n' + r.compileErrors;
    let s = r.report.join('\n') + '\n';
    if (r.timedOut) s += `TIMED OUT after ${this.TIMEOUT_MS / 1000}s (infinite loop/recursion, or too slow)\n`;
    s += `PASSED ${r.passed}/${r.total}\n`;
    if (r.userOutput.trim()) s += 'PRINTED OUTPUT:\n' + r.userOutput;
    return s;
  },
};
