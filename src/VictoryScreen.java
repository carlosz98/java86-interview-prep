import java.awt.FontMetrics;
import java.awt.Graphics2D;
import java.awt.event.KeyEvent;
import java.util.Random;

// The "SOLVED!" celebration: code rain, typed banner, stars popping in with beeps, then your stats
public class VictoryScreen extends RetroScreen {

    private static final String RAIN_CHARS = "01{}();=+<>[]*/JAVA";
    private static final String BANNER = "S O L V E D !";

    private final Navigator nav;
    private final Assistant assistant;
    private final Random random = new Random();
    private final javax.swing.Timer timer;

    // Falling characters: one column every few pixels
    private float[] rainY = new float[0];
    private float[] rainSpeed = new float[0];

    private Problem problem;
    private int stars;
    private int seconds;
    private int runs;
    private int hints;
    private boolean newBest;

    private long startMs;
    private int starsShown;

    public VictoryScreen(Navigator nav, Assistant assistant) {
        this.nav = nav;
        this.assistant = assistant;
        timer = new javax.swing.Timer(33, e -> tick());
    }

    // Called right before the screen is shown
    public void setup(Problem problem, int stars, int seconds, int runs, int hints, boolean newBest) {
        this.problem = problem;
        this.stars = stars;
        this.seconds = seconds;
        this.runs = runs;
        this.hints = hints;
        this.newBest = newBest;
        this.selected = 0;
        this.starsShown = 0;
        this.startMs = System.currentTimeMillis();
        rainY = new float[0];
        Beep.melody(new int[] {523, 659, 784, 1047}, 90);
        timer.start();
    }

    private long elapsed() {
        return System.currentTimeMillis() - startMs;
    }

    private void tick() {
        // A star pops in every 300 ms after the banner, each with a higher beep
        int due = (int) Math.min(stars, Math.max(0, (elapsed() - 700) / 300 + 1));
        if (elapsed() >= 700 && due > starsShown) {
            starsShown = due;
            Beep.play(660 + 220 * starsShown, 70);
        }
        repaint();
    }

    // The buttons only appear once the animation has played
    private boolean menuReady() {
        return elapsed() > 700 + 300L * stars + 300;
    }

    @Override
    protected int itemCount() {
        return menuReady() ? 3 : 0;
    }

    @Override
    protected void handleKey(KeyEvent e) {
        // Any key during the animation skips to the end
        if (!menuReady()) {
            startMs -= 10_000;
            starsShown = stars;
            return;
        }
        if (e.getKeyCode() == KeyEvent.VK_R) {
            activate(1);
            return;
        }
        super.handleKey(e);
    }

    @Override
    protected void activate(int index) {
        timer.stop();
        switch (index) {
            case 0: nav.workspaceCommand("NEXT"); break;
            case 1: nav.workspaceCommand("REVIEW"); break;
            default: nav.goWork(); break;
        }
    }

    @Override
    protected void back() {
        timer.stop();
        nav.goWork();
    }

    @Override
    protected void paintScreen(Painter p) {
        paintRain(p.g);

        // Banner typed out over the first 0.6 seconds
        int letters = (int) Math.min(BANNER.length(), elapsed() * BANNER.length() / 600);
        p.blank();
        p.blank();
        p.centerTitle(BANNER.substring(0, letters));
        p.blank();

        // Stars: earned ones appear one by one, missing ones are dots
        StringBuilder row = new StringBuilder();
        for (int i = 0; i < 3; i++) {
            row.append(i < starsShown ? " * " : (i < stars ? "   " : " . "));
        }
        p.centerTitle(row.toString());
        p.blank();

        if (problem == null) {
            return;
        }
        p.center(problem.id + "  " + problem.title.toUpperCase());
        p.center(String.format("TIME %02d:%02d     RUNS %d     HINTS %d", seconds / 60, seconds % 60, runs, hints)
                + (newBest ? "     NEW BEST!" : ""));
        p.blank();
        p.center(message());
        p.blank();

        if (menuReady()) {
            p.item("NEXT PROBLEM", false);
            p.item(assistant.isOnline() ? "AI REVIEW: BIG-O, EDGE CASES, STYLE  (R)" : "AI REVIEW  (OFFLINE: NEEDS API KEY)", !assistant.isOnline());
            p.item("BACK TO EDITOR", false);
            p.footer("ENTER SELECT   R REVIEW   ESC EDITOR");
        }
    }

    private String message() {
        if (stars == 3) {
            return "PERFECT. THAT'S INTERVIEW READY.";
        }
        if (stars == 2) {
            return "NICE! NEXT TIME TRY IT IN INTERVIEW MODE WITH NO HINTS.";
        }
        return "SOLVED WITH HELP. CLOSE IT AND RETYPE IT FROM MEMORY TOMORROW.";
    }

    // Dim characters falling down the screen behind everything
    private void paintRain(Graphics2D g) {
        g.setFont(Theme.font(16f));
        FontMetrics fm = g.getFontMetrics();
        int step = fm.charWidth('M') + 6;
        int columns = Math.max(1, getWidth() / step);
        if (rainY.length != columns) {
            rainY = new float[columns];
            rainSpeed = new float[columns];
            for (int i = 0; i < columns; i++) {
                rainY[i] = -random.nextInt(Math.max(1, getHeight()));
                rainSpeed[i] = 4 + random.nextFloat() * 9;
            }
        }
        g.setColor(Theme.FAINT);
        for (int i = 0; i < columns; i++) {
            rainY[i] += rainSpeed[i];
            if (rainY[i] > getHeight() + 200) {
                rainY[i] = -random.nextInt(200);
            }
            // Each column is a short trail of random characters
            for (int k = 0; k < 6; k++) {
                char c = RAIN_CHARS.charAt(random.nextInt(RAIN_CHARS.length()));
                g.drawString(String.valueOf(c), i * step, (int) rainY[i] - k * fm.getHeight());
            }
        }
    }
}
