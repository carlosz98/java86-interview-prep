import java.awt.event.KeyEvent;
import java.util.List;

// Level select: one track per page, problems ordered easy to hard, stars and locks
public class SelectScreen extends RetroScreen {

    private final Navigator nav;
    private final ProblemBank bank;
    private final Progress progress;
    private final Settings settings;

    // Which track page is showing (position in bank.tracks())
    private int trackPage = 0;
    private boolean showLockedMessage = false;

    public SelectScreen(Navigator nav, ProblemBank bank, Progress progress, Settings settings) {
        this.nav = nav;
        this.bank = bank;
        this.progress = progress;
        this.settings = settings;
    }

    private List<String> tracks() {
        return bank.tracks();
    }

    private String currentTrack() {
        return tracks().isEmpty() ? "" : tracks().get(trackPage);
    }

    // Positions (in the full problem list) of the problems on this page
    private List<Integer> rows() {
        return bank.indexesInTrack(currentTrack());
    }

    private boolean isLocked(String track) {
        return settings.locks && !bank.isTrackUnlocked(track, progress);
    }

    @Override
    protected int itemCount() {
        return tracks().isEmpty() ? 0 : rows().size();
    }

    // Open on the page of the last problem you worked on
    @Override
    public void onShow() {
        showLockedMessage = false;
        int last = bank.indexOf(progress.lastId());
        if (last >= 0) {
            trackPage = Math.max(0, tracks().indexOf(bank.get(last).track));
            selected = Math.max(0, rows().indexOf(last));
        }
        super.onShow();
    }

    @Override
    protected void handleKey(KeyEvent e) {
        int pages = tracks().size();
        showLockedMessage = false;
        if (e.getKeyCode() == KeyEvent.VK_RIGHT && pages > 0) {
            trackPage = (trackPage + 1) % pages;
            selected = 0;
            Beep.play(800, 20);
        } else if (e.getKeyCode() == KeyEvent.VK_LEFT && pages > 0) {
            trackPage = (trackPage + pages - 1) % pages;
            selected = 0;
            Beep.play(800, 20);
        } else if (e.getKeyCode() == KeyEvent.VK_I) {
            open(selected, "INTERVIEW");
        } else {
            super.handleKey(e);
        }
    }

    @Override
    protected void activate(int index) {
        open(index, "LEARN");
    }

    @Override
    protected void back() {
        nav.goMenu();
    }

    private void open(int row, String mode) {
        if (row < 0 || row >= itemCount()) {
            return;
        }
        if (isLocked(currentTrack())) {
            showLockedMessage = true;
            Beep.play(180, 160);
            repaint();
            return;
        }
        Beep.play(990, 40);
        nav.openProblem(rows().get(row), mode);
    }

    @Override
    protected void paintScreen(Painter p) {
        p.blank();
        p.text("PROBLEM SELECT");

        // Page tabs: [1]  2   3#   (# = locked)
        StringBuilder tabs = new StringBuilder();
        for (int k = 0; k < tracks().size(); k++) {
            String t = tracks().get(k);
            String lock = isLocked(t) ? "#" : " ";
            tabs.append(k == trackPage ? "[" + t + "]" : " " + t + " ").append(lock).append(" ");
        }
        p.dim(tabs + "     # = LOCKED");
        p.rule();

        if (tracks().isEmpty()) {
            p.warn("NO PROBLEMS FOUND IN THE problems FOLDER.");
            return;
        }

        boolean locked = isLocked(currentTrack());
        p.text("TRACK " + currentTrack() + "  " + bank.trackName(currentTrack()).toUpperCase() + (locked ? "   [LOCKED]" : ""));
        p.blank();

        for (int index : rows()) {
            Problem problem = bank.get(index);
            String title = problem.title.toUpperCase();
            if (title.length() > 28) {
                title = title.substring(0, 27) + ".";
            }
            String badge = locked ? "LOCKED" : starText(progress.stars(problem.id));
            p.item(String.format("%-5s %-28s %-7s %s", problem.id, title, problem.difficulty, badge), locked);
        }

        p.blank();
        p.rule();
        paintDetail(p, locked);
        p.footer("ENTER LEARN   I INTERVIEW   LEFT/RIGHT TRACK   ESC MENU");
    }

    // The info line about the highlighted problem
    private void paintDetail(Painter p, boolean locked) {
        if (itemCount() == 0) {
            return;
        }
        Problem problem = bank.get(rows().get(selected));
        if (locked) {
            int k = tracks().indexOf(currentTrack());
            p.warn("LOCKED: SOLVE EVERY PROBLEM IN TRACK " + tracks().get(k - 1) + " TO UNLOCK.");
            if (showLockedMessage) {
                p.dim("(TIP: SETTINGS > TRACK LOCKS OFF TO PRACTICE IN ANY ORDER)");
            }
            return;
        }
        Progress.Record r = progress.get(problem.id);
        if (r != null && r.stars > 0) {
            String time = r.bestSeconds >= 0 ? String.format("%02d:%02d", r.bestSeconds / 60, r.bestSeconds % 60) : "--:--";
            p.text("BEST: " + r.stars + "/3 STARS   FASTEST " + time + "   TOTAL RUNS " + r.runs + "   HINTS " + r.hints);
        } else if (r != null && r.runs > 0) {
            p.text("NOT SOLVED YET   RUNS SO FAR " + r.runs + "   HINTS " + r.hints);
        } else {
            p.text("NOT ATTEMPTED YET");
        }
        p.dim("TAGS: " + problem.tags + (problem.leetcode.isEmpty() ? "" : "   LEETCODE: " + problem.leetcode));
    }

    // [***] [**.] [*..] [...]
    static String starText(int stars) {
        return "[" + "*".repeat(stars) + ".".repeat(3 - stars) + "]";
    }
}
