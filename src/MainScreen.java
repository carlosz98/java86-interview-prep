import javax.swing.AbstractAction;
import javax.swing.ActionMap;
import javax.swing.BorderFactory;
import javax.swing.InputMap;
import javax.swing.JButton;
import javax.swing.JComponent;
import javax.swing.JPanel;
import javax.swing.JScrollBar;
import javax.swing.JScrollPane;
import javax.swing.JSplitPane;
import javax.swing.JTextField;
import javax.swing.JViewport;
import javax.swing.KeyStroke;
import javax.swing.SwingUtilities;
import javax.swing.SwingWorker;
import javax.swing.border.Border;
import javax.swing.border.TitledBorder;
import javax.swing.plaf.basic.BasicScrollBarUI;
import javax.swing.plaf.basic.BasicSplitPaneDivider;
import javax.swing.plaf.basic.BasicSplitPaneUI;
import java.awt.BorderLayout;
import java.awt.Dimension;
import java.awt.Graphics;
import java.awt.Rectangle;
import java.awt.event.ActionEvent;
import java.awt.event.KeyEvent;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutionException;

// The workspace: header, PROBLEM panel, EDITOR, CONSOLE / AI and the command prompt
public class MainScreen extends JPanel {

    private static final int INTERVIEW_MINUTES = 25;

    private final ProblemBank bank;
    private final Assistant assistant;
    private final Progress progress;
    private final Settings settings;
    private final Navigator nav;

    private final GlowLabel header = new GlowLabel(17f);
    private final GlowLabel status = new GlowLabel(14f);
    private final GlowTextArea problemArea = new GlowTextArea(10, 36);
    private final GlowTextArea editor = new GlowTextArea(10, 60);
    private final GlowTextArea console = new GlowTextArea(8, 80);
    private final JTextField prompt = new JTextField();
    private final GlowLabel arrow = new GlowLabel(16f);
    // Kept so their frames can be recolored when the phosphor changes
    private final List<JScrollPane> frames = new ArrayList<>();
    private final List<JSplitPane> splits = new ArrayList<>();

    // Your code is kept per problem AND per mode, so switching never loses work
    private final Map<String, String> savedCode = new HashMap<>();
    private final Map<String, Integer> runs = new HashMap<>();
    private final Map<String, Integer> hintsUsed = new HashMap<>();
    private final Map<String, String> lastRun = new HashMap<>();
    private final Map<String, Integer> aiHints = new HashMap<>();
    private final Set<String> usedSolution = new HashSet<>();

    private int current = -1;
    private boolean started = false;
    // When the current problem was opened, for the solve time
    private long problemStartMs = 0;
    private String mode = "LEARN";
    private int secondsLeft = -1;
    private boolean aiBusy = false;

    // Console text is typed out a few characters at a time, like an old terminal
    private final StringBuilder pending = new StringBuilder();
    private final javax.swing.Timer typer;
    private final javax.swing.Timer countdown;

    public MainScreen(ProblemBank bank, Assistant assistant, Progress progress, Settings settings, Navigator nav) {
        this.bank = bank;
        this.assistant = assistant;
        this.progress = progress;
        this.settings = settings;
        this.nav = nav;

        setBackground(Theme.BG);
        setLayout(new BorderLayout(0, 6));

        // Panels
        problemArea.setEditable(false);
        problemArea.setLineWrap(true);
        problemArea.setWrapStyleWord(true);
        console.setEditable(false);
        console.setLineWrap(true);
        console.setWrapStyleWord(true);

        // Command prompt
        prompt.setOpaque(false);
        prompt.setForeground(Theme.FG);
        prompt.setCaretColor(Theme.FG);
        prompt.setFont(Theme.font(16f));
        prompt.setBorder(BorderFactory.createEmptyBorder(4, 4, 4, 4));
        prompt.addActionListener(e -> {
            String command = prompt.getText();
            prompt.setText("");
            execute(command);
        });

        // Top half: PROBLEM | EDITOR
        JSplitPane work = new JSplitPane(JSplitPane.HORIZONTAL_SPLIT, framed(problemArea, "PROBLEM"), framed(editor, "EDITOR"));
        work.setResizeWeight(0.38);
        styleSplit(work);

        // Bottom half: CONSOLE / AI + prompt line
        JPanel consolePanel = new JPanel(new BorderLayout());
        consolePanel.setOpaque(false);
        consolePanel.add(framed(console, "CONSOLE / AI"), BorderLayout.CENTER);
        JPanel promptRow = new JPanel(new BorderLayout());
        promptRow.setOpaque(false);
        arrow.setText(">");
        arrow.setPreferredSize(new Dimension(26, 30));
        promptRow.add(arrow, BorderLayout.WEST);
        promptRow.add(prompt, BorderLayout.CENTER);
        consolePanel.add(promptRow, BorderLayout.SOUTH);

        JSplitPane main = new JSplitPane(JSplitPane.VERTICAL_SPLIT, work, consolePanel);
        main.setResizeWeight(0.64);
        styleSplit(main);

        add(header, BorderLayout.NORTH);
        add(main, BorderLayout.CENTER);
        add(status, BorderLayout.SOUTH);
        status.setColor(Theme.DIM);
        status.setText("F1 HELP  F2 HINT  F3 REVIEW  F4 ASK  F5 RUN  F6 MODE  F7 PREV  F8 NEXT  F9 LIST  F10 MENU  ESC PROMPT");

        typer = new javax.swing.Timer(12, e -> flushTyping());
        countdown = new javax.swing.Timer(1000, e -> tick());
        bindKeys();
    }

    // ===================== CALLED BY OTHER SCREENS =====================

    // Opens a problem from the menu or problem select. mode null = keep the current mode
    public void openProblem(int index, String newMode) {
        start();
        saveCode();
        if (newMode != null) {
            mode = newMode;
        }
        loadIndex(index, false);
    }

    // Runs a command as if it was typed at the prompt
    public void runCommand(String command) {
        start();
        execute(command);
        focusEditor();
    }

    public void focusEditor() {
        editor.requestFocusInWindow();
    }

    // Re-reads the Theme colors (green or amber) into every component
    public void applyTheme() {
        setBackground(Theme.BG);
        for (GlowTextArea area : new GlowTextArea[] {problemArea, editor, console}) {
            area.setForeground(Theme.FG);
            area.setCaretColor(Theme.FG);
            area.setSelectionColor(Theme.FAINT);
            area.setSelectedTextColor(Theme.FG);
        }
        prompt.setForeground(Theme.FG);
        prompt.setCaretColor(Theme.FG);
        arrow.setColor(Theme.FG);
        status.setColor(Theme.DIM);
        for (JScrollPane frame : frames) {
            TitledBorder old = (TitledBorder) frame.getBorder();
            frame.setBorder(BorderFactory.createTitledBorder(BorderFactory.createLineBorder(Theme.FAINT), old.getTitle(),
                    TitledBorder.LEFT, TitledBorder.TOP, Theme.font(14f), Theme.DIM));
        }
        for (JSplitPane split : splits) {
            split.setBackground(Theme.BG);
        }
        updateHeader();
        repaint();
    }

    // Prints the welcome text the first time the workspace opens
    private void start() {
        if (started) {
            return;
        }
        started = true;
        out(Main.APP_NAME + " READY. " + bank.size() + " PROBLEMS LOADED. AI "
                + (assistant.isOnline() ? "ONLINE (" + assistant.model() + ")" : "OFFLINE"));
        if (!assistant.isOnline()) {
            out("  SET THE ANTHROPIC_API_KEY ENVIRONMENT VARIABLE TO ENABLE THE AI (SEE README).");
        }
        if (!Runner.compilerAvailable()) {
            out("  WARNING: NO JAVA COMPILER FOUND. INSTALL A JDK 17+ (NOT JUST A JRE).");
        }
        out("TYPE HELP OR PRESS F1 FOR COMMANDS. F10 GOES BACK TO THE MENU.");
        out("");
        if (bank.size() == 0) {
            out("?NO PROBLEMS FOUND. PUT .txt FILES IN THE problems FOLDER AND RESTART.");
        }
        updateHeader();
    }

    // ===================== COMMANDS =====================

    private void execute(String raw) {
        String line = raw.trim();
        if (line.isEmpty()) {
            return;
        }
        out("> " + line);
        String[] parts = line.split("\\s+", 2);
        String cmd = parts[0].toUpperCase();
        String arg = parts.length > 1 ? parts[1].trim() : "";

        switch (cmd) {
            case "HELP": case "?": help(); break;
            case "MENU": nav.goMenu(); break;
            case "LIST": case "DIR": listProblems(); break;
            case "LOAD": load(arg); break;
            case "NEXT": move(1); break;
            case "PREV": move(-1); break;
            case "MODE": setMode(arg); break;
            case "LEARN": setMode("LEARN"); break;
            case "INTERVIEW": setMode("INTERVIEW"); break;
            case "RUN": run(); break;
            case "RESET": resetCode(); break;
            case "HINT": hint(); break;
            case "ASK": ask(arg); break;
            case "REVIEW": review(); break;
            case "WHY": why(); break;
            case "EXPLAIN": explain(arg); break;
            case "SOLUTION": solution(); break;
            case "TIMER": timerCommand(arg); break;
            case "PROGRESS": progressReport(); break;
            case "GLOW":
                settings.glow = !arg.equalsIgnoreCase("OFF");
                settings.apply();
                settings.save();
                out("GLOW " + (settings.glow ? "ON" : "OFF") + ".");
                SwingUtilities.getWindowAncestor(this).repaint();
                break;
            case "SOUND":
                settings.sound = !arg.equalsIgnoreCase("OFF");
                settings.apply();
                settings.save();
                out("SOUND " + (settings.sound ? "ON" : "OFF") + ".");
                break;
            case "CLS": case "CLEAR":
                pending.setLength(0);
                console.setText("");
                break;
            case "EXIT": case "QUIT":
                System.exit(0);
                break;
            default:
                // A question typed straight at the prompt goes to the AI
                if (line.endsWith("?") && assistant.isOnline()) {
                    ask(line);
                } else {
                    out("?SYNTAX ERROR  (TYPE HELP)");
                }
        }
    }

    private void help() {
        out("COMMANDS");
        out("  MENU              BACK TO THE MAIN MENU              (F10)");
        out("  LIST              SHOW ALL PROBLEMS BY TRACK");
        out("  LOAD 1.2          OPEN A PROBLEM BY ID (OR LOAD 3 = 3RD IN LIST)");
        out("  NEXT / PREV       MOVE THROUGH PROBLEMS              (F8 / F7)");
        out("  MODE LEARN        STARTER CODE WITH ___ BLANKS + HINTS");
        out("  MODE INTERVIEW    SIGNATURE ONLY, 25 MIN TIMER       (F6 TOGGLES)");
        out("  RUN               COMPILE AND RUN THE TESTS          (F5)");
        out("  RESET             RESTORE THE STARTER CODE");
        out("  HINT              NEXT HINT                          (F2)");
        out("  WHY               AI: EXPLAIN WHAT WENT WRONG IN YOUR LAST RUN");
        out("  REVIEW            AI: REVIEW YOUR CODE               (F3)");
        out("  ASK <QUESTION>    AI: ASK ABOUT JAVA OR THIS PROBLEM (F4)");
        out("  EXPLAIN <TOPIC>   AI: EXPLAIN A CONCEPT, E.G. EXPLAIN TERNARY");
        out("  SOLUTION          AI: GUIDED WALKTHROUGH (UNLOCKS AFTER 2 RUNS)");
        out("  TIMER 25 / OFF    SET OR STOP THE COUNTDOWN");
        out("  PROGRESS          SOLVED COUNT PER TRACK");
        out("  GLOW ON|OFF   SOUND ON|OFF   CLS   EXIT");
        if (assistant.isOnline()) {
            out("TIP: ANY LINE ENDING IN ? IS SENT STRAIGHT TO THE AI.");
        }
        out("");
    }

    private void listProblems() {
        String lastTrack = null;
        for (int i = 0; i < bank.size(); i++) {
            Problem p = bank.get(i);
            if (!p.track.equals(lastTrack)) {
                out("TRACK " + p.track + "  " + p.trackName.toUpperCase());
                lastTrack = p.track;
            }
            String mark = isLocked(i) ? "LOCKED" : SelectScreen.starText(progress.stars(p.id));
            String here = i == current ? " <" : "";
            out(String.format("  %-6s %-5s %-34s %s%s", mark, p.id, p.title.toUpperCase(), p.difficulty, here));
        }
        out("");
    }

    private void load(String arg) {
        if (arg.isEmpty()) {
            out("USAGE: LOAD 1.2   (OR LOAD 3 FOR THE 3RD PROBLEM)");
            return;
        }
        for (int i = 0; i < bank.size(); i++) {
            if (bank.get(i).id.equalsIgnoreCase(arg)) {
                loadIndex(i, true);
                return;
            }
        }
        try {
            int position = Integer.parseInt(arg);
            if (position >= 1 && position <= bank.size()) {
                loadIndex(position - 1, true);
                return;
            }
        } catch (NumberFormatException ignored) {
            // not a number either
        }
        out("?PROBLEM NOT FOUND: " + arg + "  (TYPE LIST)");
    }

    private void move(int delta) {
        if (bank.size() == 0) {
            return;
        }
        int next = current + delta;
        if (next < 0 || next >= bank.size()) {
            out(delta > 0 ? "?END OF PROBLEM LIST" : "?START OF PROBLEM LIST");
            return;
        }
        loadIndex(next, true);
    }

    private void setMode(String arg) {
        String m = arg.toUpperCase();
        if (!m.equals("LEARN") && !m.equals("INTERVIEW")) {
            out("USAGE: MODE LEARN   OR   MODE INTERVIEW");
            return;
        }
        if (m.equals(mode)) {
            out("ALREADY IN " + mode + " MODE.");
            return;
        }
        saveCode();
        mode = m;
        if (current >= 0) {
            loadIndex(current, false);
        } else {
            updateHeader();
        }
    }

    private void loadIndex(int index, boolean saveFirst) {
        if (bank.size() == 0) {
            return;
        }
        index = Math.max(0, Math.min(index, bank.size() - 1));
        if (isLocked(index)) {
            out("?LOCKED: SOLVE ALL OF THE PREVIOUS TRACK FIRST (OR SETTINGS > TRACK LOCKS OFF).");
            Beep.play(180, 160);
            return;
        }
        if (saveFirst) {
            saveCode();
        }
        current = index;
        Problem p = problem();

        // Fresh attempt: these decide your stars
        runs.remove(p.id);
        hintsUsed.remove(p.id);
        aiHints.remove(p.id);
        usedSolution.remove(p.id);
        problemStartMs = System.currentTimeMillis();
        progress.setLast(p.id);

        problemArea.setText(p.describe(mode, progress.isSolved(p.id)));
        problemArea.setCaretPosition(0);
        editor.setText(savedCode.getOrDefault(codeKey(), starterFor(p)));
        editor.setCaretPosition(0);
        assistant.clearHistory();

        out("LOADED " + p.id + "  " + p.title.toUpperCase() + "  [" + p.difficulty + "]  MODE " + mode);
        if (mode.equals("INTERVIEW")) {
            startTimer(INTERVIEW_MINUTES);
            out("  INTERVIEW: " + INTERVIEW_MINUTES + " MINUTES. HINTS UNLOCK AFTER YOUR FIRST RUN.");
        } else {
            stopTimer();
            if (editor.getText().contains("___")) {
                out("  FILL IN EVERY ___ IN THE EDITOR, THEN PRESS F5 TO RUN.");
            }
        }
        updateHeader();
        editor.requestFocusInWindow();
    }

    private void resetCode() {
        if (current < 0) {
            return;
        }
        editor.setText(starterFor(problem()));
        editor.setCaretPosition(0);
        saveCode();
        out("STARTER CODE RESTORED.");
    }

    private void run() {
        if (current < 0) {
            return;
        }
        Problem p = problem();
        String code = editor.getText();
        saveCode();
        out("COMPILING " + p.id + "...");

        // Compile and run off the screen thread so the UI never freezes
        new SwingWorker<Runner.Result, Void>() {
            @Override
            protected Runner.Result doInBackground() throws Exception {
                return Runner.run(p, code);
            }

            @Override
            protected void done() {
                try {
                    showResult(p, get());
                } catch (InterruptedException | ExecutionException ex) {
                    Throwable cause = ex.getCause() != null ? ex.getCause() : ex;
                    out("?RUN ERROR: " + cause.getMessage());
                }
            }
        }.execute();
    }

    private void showResult(Problem p, Runner.Result r) {
        lastRun.put(p.id, r.summary());

        // Leftover blanks etc. are caught before compiling and don't count as a run
        if (r.precheckFailed) {
            Beep.play(220, 180);
            out("CHECK FAILED");
            out("  " + r.compileErrors);
            out("");
            return;
        }

        int count = runs.merge(p.id, 1, Integer::sum);
        progress.addRun(p.id);

        if (!r.compiled) {
            Beep.play(220, 180);
            out("COMPILE ERROR  (RUN #" + count + ")");
            for (String line : r.compileErrors.split("\n")) {
                out("  " + line);
            }
            out("  TYPE WHY FOR HELP READING THE ERROR.");
            out("");
            updateHeader();
            return;
        }

        for (String line : r.report) {
            out("  " + line);
        }
        if (!r.userOutput.isBlank()) {
            out("  YOUR PRINT OUTPUT:");
            String[] lines = r.userOutput.split("\n");
            for (int i = 0; i < Math.min(lines.length, 15); i++) {
                out("    " + lines[i]);
            }
        }
        if (r.timedOut) {
            out("  TIMEOUT AFTER " + Runner.timeoutSeconds() + "s: INFINITE LOOP/RECURSION, OR TOO SLOW (TRY MEMOIZATION?)");
        }
        out("  RESULT: " + r.passed + "/" + r.total + " PASSED   (RUN #" + count + ")");

        if (r.allPassed()) {
            int hints = hintsUsed.getOrDefault(p.id, 0) + aiHints.getOrDefault(p.id, 0);
            int stars = starsFor(p.id, count, hints);
            int seconds = (int) ((System.currentTimeMillis() - problemStartMs) / 1000);
            Progress.Record before = progress.get(p.id);
            boolean newBest = before != null && before.stars > 0
                    && (stars > before.stars || (before.bestSeconds >= 0 && seconds < before.bestSeconds));
            progress.markSolved(p.id, stars, seconds);

            out("  *** ALL TESTS PASSED ***   " + SelectScreen.starText(stars) + "   TIME " + clock(seconds));
            out("  NEXT: TYPE REVIEW FOR FEEDBACK ON BIG-O AND STYLE, OR NEXT (F8).");
            out("");
            stopTimer();
            problemArea.setText(p.describe(mode, true));
            problemArea.setCaretPosition(0);
            updateHeader();
            nav.celebrate(p, stars, seconds, count, hints, newBest);
            return;
        } else {
            Beep.play(220, 180);
            out("  TYPE WHY TO UNDERSTAND THE FAILURE, OR HINT (F2) FOR A NUDGE.");
        }
        out("");
        updateHeader();
    }

    private void hint() {
        if (current < 0) {
            return;
        }
        Problem p = problem();
        if (mode.equals("INTERVIEW") && runs.getOrDefault(p.id, 0) == 0) {
            out("HINTS ARE LOCKED UNTIL YOUR FIRST RUN (F5). TRY FIRST, EVEN IF IT FAILS.");
            return;
        }
        int used = hintsUsed.getOrDefault(p.id, 0);
        if (used < p.hints.size()) {
            hintsUsed.put(p.id, used + 1);
            progress.addHint(p.id);
            out("HINT " + (used + 1) + "/" + p.hints.size() + ": " + p.hints.get(used));
            return;
        }
        if (assistant.isOnline()) {
            aiHints.merge(p.id, 1, Integer::sum);
            progress.addHint(p.id);
            ai("Give me ONE small next-step hint for exactly where I am now. No code, just a nudge or a guiding question.", "HINT");
        } else {
            out("NO MORE HINTS. RE-READ THE EXAMPLES AND TRACE YOUR CODE BY HAND ON PAPER.");
        }
    }

    private void ask(String question) {
        if (question.isEmpty()) {
            out("USAGE: ASK WHY DOES MY BASE CASE NEVER STOP?");
            return;
        }
        ai(question, "ASK");
    }

    private void review() {
        if (current < 0) {
            return;
        }
        if (runs.getOrDefault(problem().id, 0) == 0) {
            out("RUN YOUR CODE FIRST (F5), THEN REVIEW.");
            return;
        }
        ai("Review my current code: correctness, edge cases, time and space complexity, and Java style. "
                + "Point to specific line numbers. Do not rewrite the whole solution.", "REVIEW");
    }

    private void why() {
        if (current < 0) {
            return;
        }
        if (!lastRun.containsKey(problem().id)) {
            out("NOTHING TO EXPLAIN YET. RUN YOUR CODE FIRST (F5).");
            return;
        }
        ai("Look at my last run result. Explain what is going wrong and WHY, pointing to the line "
                + "number that causes it. Do not give me the corrected code.", "WHY");
    }

    private void explain(String topic) {
        if (topic.isEmpty()) {
            out("USAGE: EXPLAIN STACK   (OR: EXPLAIN TERNARY, EXPLAIN SUBSTRING...)");
            return;
        }
        ai("Explain this Java concept simply, with a tiny example that is NOT the solution to my "
                + "current problem: " + topic, "EXPLAIN");
    }

    private void solution() {
        if (current < 0) {
            return;
        }
        int count = runs.getOrDefault(problem().id, 0);
        if (count < 2) {
            out("SOLUTION LOCKED. MAKE AT LEAST 2 RUNS FIRST (YOU HAVE " + count + "). STRUGGLING IS LEARNING.");
            return;
        }
        usedSolution.add(problem().id);
        ai("SHOW SOLUTION: walk me through a correct solution step by step, explaining each block, "
                + "then show the code. Finish by asking me to close it and retype it from memory.", "SOLUTION");
    }

    private void timerCommand(String arg) {
        if (arg.equalsIgnoreCase("OFF")) {
            stopTimer();
            out("TIMER OFF.");
            return;
        }
        try {
            int minutes = Integer.parseInt(arg);
            if (minutes < 1 || minutes > 180) {
                throw new NumberFormatException();
            }
            startTimer(minutes);
            out("TIMER SET: " + minutes + " MINUTES.");
        } catch (NumberFormatException e) {
            out("USAGE: TIMER 25   OR   TIMER OFF");
        }
    }

    private void progressReport() {
        String lastTrack = null;
        int solvedInTrack = 0;
        int totalInTrack = 0;
        for (int i = 0; i <= bank.size(); i++) {
            Problem p = i < bank.size() ? bank.get(i) : null;
            if (lastTrack != null && (p == null || !p.track.equals(lastTrack))) {
                out(String.format("  TRACK %-3s %d/%d", lastTrack, solvedInTrack, totalInTrack));
                solvedInTrack = 0;
                totalInTrack = 0;
            }
            if (p == null) {
                break;
            }
            lastTrack = p.track;
            totalInTrack++;
            if (progress.isSolved(p.id)) {
                solvedInTrack++;
            }
        }
        out("  TOTAL     " + solvedCount() + "/" + bank.size() + " SOLVED");
        out("");
    }

    // ===================== AI =====================

    private void ai(String message, String label) {
        if (!assistant.isOnline()) {
            out("AI OFFLINE. SET THE ANTHROPIC_API_KEY ENVIRONMENT VARIABLE AND RESTART (SEE README).");
            return;
        }
        if (aiBusy) {
            out("AI IS STILL THINKING. ONE QUESTION AT A TIME.");
            return;
        }
        aiBusy = true;
        out("AI> [" + label + "] THINKING...");
        assistant.ask(message, context()).thenAccept(reply -> SwingUtilities.invokeLater(() -> {
            aiBusy = false;
            out("AI> " + reply.trim().replace("\n", "\n    "));
            out("");
        }));
    }

    // Everything the AI sees: the problem, your code with line numbers, and your last run
    private String context() {
        if (current < 0) {
            return "No problem loaded.";
        }
        Problem p = problem();
        StringBuilder sb = new StringBuilder();
        sb.append("PROBLEM ").append(p.id).append(": ").append(p.title).append(" (").append(p.difficulty).append(")\n");
        sb.append("DESCRIPTION:\n").append(p.description.trim()).append("\n");
        sb.append("REQUIRED SIGNATURE: ").append(p.signature).append("\n");
        sb.append("TESTS:\n");
        for (String[] t : p.tests) {
            sb.append("  ").append(t[0]).append(" => ").append(t[1]).append("\n");
        }
        sb.append("MODE: ").append(mode).append("\n");
        sb.append("RUNS SO FAR: ").append(runs.getOrDefault(p.id, 0)).append("\n");
        sb.append("BUILT-IN HINTS USED: ").append(hintsUsed.getOrDefault(p.id, 0)).append("/").append(p.hints.size()).append("\n");
        sb.append("SOLVED BEFORE: ").append(progress.isSolved(p.id) ? "yes" : "no").append("\n");
        sb.append("CURRENT CODE IN EDITOR (line numbers added):\n");
        String[] lines = editor.getText().split("\n", -1);
        for (int i = 0; i < lines.length; i++) {
            sb.append(String.format("%3d| %s%n", i + 1, lines[i]));
        }
        sb.append("LAST RUN RESULT:\n").append(lastRun.getOrDefault(p.id, "(not run yet)")).append("\n");
        return sb.toString();
    }

    // ===================== HELPERS =====================

    private Problem problem() {
        return bank.get(current);
    }

    // 3 stars: no hints and at most 2 runs. 2 stars: solved with hints or more runs. 1 star: used SOLUTION.
    private int starsFor(String id, int runCount, int hintCount) {
        if (usedSolution.contains(id)) {
            return 1;
        }
        if (hintCount > 0 || runCount > 2) {
            return 2;
        }
        return 3;
    }

    private boolean isLocked(int index) {
        return settings.locks && !bank.isTrackUnlocked(bank.get(index).track, progress);
    }

    private String codeKey() {
        return problem().id + "|" + mode;
    }

    private String starterFor(Problem p) {
        return mode.equals("LEARN") ? p.learnStarter() : p.interviewStarter();
    }

    private void saveCode() {
        if (current >= 0) {
            savedCode.put(codeKey(), editor.getText());
        }
    }

    private int solvedCount() {
        int count = 0;
        for (Problem p : bank.all()) {
            if (progress.isSolved(p.id)) {
                count++;
            }
        }
        return count;
    }

    private void startTimer(int minutes) {
        secondsLeft = minutes * 60;
        countdown.restart();
        updateHeader();
    }

    private void stopTimer() {
        countdown.stop();
        secondsLeft = -1;
        updateHeader();
    }

    private void tick() {
        if (secondsLeft <= 0) {
            return;
        }
        secondsLeft--;
        updateHeader();
        if (secondsLeft == 300) {
            out("5 MINUTES LEFT.");
        }
        if (secondsLeft == 0) {
            countdown.stop();
            Beep.play(440, 400);
            out("*** TIME'S UP ***  IN A REAL INTERVIEW, KEEP TALKING THROUGH YOUR APPROACH.");
        }
    }

    private static String clock(int seconds) {
        return String.format("%02d:%02d", seconds / 60, seconds % 60);
    }

    private void updateHeader() {
        String name = current >= 0 ? problem().id + " " + problem().title.toUpperCase() : "NO PROBLEM";
        String time = secondsLeft >= 0 ? clock(secondsLeft) : "--:--";
        header.setText(Main.APP_NAME + "  |  " + name + "  |  MODE " + mode + "  |  " + time + "  |  "
                + solvedCount() + "/" + bank.size() + " SOLVED  |  AI " + (assistant.isOnline() ? "ONLINE" : "OFFLINE"));
        header.setColor(secondsLeft >= 0 && secondsLeft < 300 ? Theme.ERROR : Theme.FG);
    }

    private void out(String line) {
        pending.append(line).append('\n');
        if (!typer.isRunning()) {
            typer.start();
        }
    }

    // Types the pending console text a few characters per tick (faster when there's a lot)
    private void flushTyping() {
        if (pending.length() == 0) {
            typer.stop();
            return;
        }
        int n = Math.min(pending.length(), pending.length() > 600 ? 24 : 6);
        console.append(pending.substring(0, n));
        pending.delete(0, n);
        console.setCaretPosition(console.getDocument().getLength());
    }

    // ===================== KEYS AND STYLING =====================

    private void bindKeys() {
        InputMap im = getInputMap(JComponent.WHEN_IN_FOCUSED_WINDOW);
        ActionMap am = getActionMap();
        bind(im, am, KeyEvent.VK_F1, () -> execute("HELP"));
        bind(im, am, KeyEvent.VK_F2, () -> execute("HINT"));
        bind(im, am, KeyEvent.VK_F3, () -> execute("REVIEW"));
        bind(im, am, KeyEvent.VK_F4, () -> {
            prompt.setText("ASK ");
            prompt.requestFocusInWindow();
        });
        bind(im, am, KeyEvent.VK_F5, () -> execute("RUN"));
        bind(im, am, KeyEvent.VK_F6, () -> execute("MODE " + (mode.equals("LEARN") ? "INTERVIEW" : "LEARN")));
        bind(im, am, KeyEvent.VK_F7, () -> execute("PREV"));
        bind(im, am, KeyEvent.VK_F8, () -> execute("NEXT"));
        bind(im, am, KeyEvent.VK_F9, () -> execute("LIST"));
        bind(im, am, KeyEvent.VK_F10, () -> execute("MENU"));
        bind(im, am, KeyEvent.VK_ESCAPE, () -> prompt.requestFocusInWindow());
    }

    private static void bind(InputMap im, ActionMap am, int key, Runnable action) {
        String name = "j86-key-" + key;
        im.put(KeyStroke.getKeyStroke(key, 0), name);
        am.put(name, new AbstractAction() {
            @Override
            public void actionPerformed(ActionEvent e) {
                action.run();
            }
        });
    }

    // Wraps a text area in a transparent scroll pane with a green titled frame
    private JScrollPane framed(JComponent content, String title) {
        JScrollPane scroll = new JScrollPane(content);
        frames.add(scroll);
        scroll.setOpaque(false);
        scroll.getViewport().setOpaque(false);
        scroll.getViewport().setScrollMode(JViewport.SIMPLE_SCROLL_MODE);
        Border line = BorderFactory.createLineBorder(Theme.FAINT);
        scroll.setBorder(BorderFactory.createTitledBorder(line, " " + title + " ",
                TitledBorder.LEFT, TitledBorder.TOP, Theme.font(14f), Theme.DIM));
        styleBar(scroll.getVerticalScrollBar());
        styleBar(scroll.getHorizontalScrollBar());
        return scroll;
    }

    private static void styleBar(JScrollBar bar) {
        bar.setOpaque(false);
        bar.setUnitIncrement(16);
        bar.setPreferredSize(new Dimension(10, 10));
        bar.setUI(new BasicScrollBarUI() {
            @Override
            protected void configureScrollBarColors() {
                thumbColor = Theme.FAINT;
                trackColor = Theme.BG;
            }

            @Override
            protected JButton createDecreaseButton(int orientation) {
                return zeroButton();
            }

            @Override
            protected JButton createIncreaseButton(int orientation) {
                return zeroButton();
            }

            @Override
            protected void paintTrack(Graphics g, JComponent c, Rectangle r) {
                // Read the theme each paint so green/amber switches apply
                g.setColor(Theme.BG);
                g.fillRect(r.x, r.y, r.width, r.height);
            }

            @Override
            protected void paintThumb(Graphics g, JComponent c, Rectangle r) {
                if (r.isEmpty()) {
                    return;
                }
                g.setColor(Theme.FAINT);
                g.fillRect(r.x + 2, r.y + 2, r.width - 4, r.height - 4);
            }
        });
    }

    private static JButton zeroButton() {
        JButton button = new JButton();
        Dimension zero = new Dimension(0, 0);
        button.setPreferredSize(zero);
        button.setMinimumSize(zero);
        button.setMaximumSize(zero);
        return button;
    }

    private void styleSplit(JSplitPane split) {
        splits.add(split);
        split.setOpaque(true);
        split.setBackground(Theme.BG);
        split.setDividerSize(6);
        split.setContinuousLayout(true);
        split.setUI(new BasicSplitPaneUI() {
            @Override
            public BasicSplitPaneDivider createDefaultDivider() {
                return new BasicSplitPaneDivider(this) {
                    @Override
                    public void paint(Graphics g) {
                        g.setColor(Theme.BG);
                        g.fillRect(0, 0, getWidth(), getHeight());
                    }

                    @Override
                    public void setBorder(Border border) {
                        // no divider border
                    }
                };
            }
        });
        // Remove the gray border AFTER setUI (setUI puts the default one back)
        split.setBorder(null);
        // JSplitPane normally grabs F6 and F8; free them for JAVA-86
        SwingUtilities.replaceUIInputMap(split, JComponent.WHEN_ANCESTOR_OF_FOCUSED_COMPONENT, null);
    }
}
