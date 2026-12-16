import java.util.ArrayList;
import java.util.List;

// PROGRESS REPORT: ASCII bars per track, totals, fastest solve, and what to practice again
public class ProgressScreen extends RetroScreen {

    private static final int BAR_WIDTH = 20;

    private final Navigator nav;
    private final ProblemBank bank;
    private final Progress progress;

    public ProgressScreen(Navigator nav, ProblemBank bank, Progress progress) {
        this.nav = nav;
        this.bank = bank;
        this.progress = progress;
    }

    @Override
    protected int itemCount() {
        return 1;
    }

    @Override
    protected void activate(int index) {
        nav.goMenu();
    }

    @Override
    protected void back() {
        nav.goMenu();
    }

    @Override
    protected void paintScreen(Painter p) {
        p.blank();
        p.text("PROGRESS REPORT");
        p.rule();

        int solvedTotal = 0;
        int starsTotal = 0;
        int runsTotal = 0;
        int hintsTotal = 0;

        // One bar per track:  TRACK 1  RECURSION BASICS     [########............]  4/6
        for (String track : bank.tracks()) {
            List<Integer> indexes = bank.indexesInTrack(track);
            int solved = 0;
            for (int i : indexes) {
                Problem problem = bank.get(i);
                if (progress.isSolved(problem.id)) {
                    solved++;
                }
                starsTotal += progress.stars(problem.id);
                Progress.Record r = progress.get(problem.id);
                if (r != null) {
                    runsTotal += r.runs;
                    hintsTotal += r.hints;
                }
            }
            solvedTotal += solved;
            int filled = indexes.isEmpty() ? 0 : solved * BAR_WIDTH / indexes.size();
            String bar = "[" + "#".repeat(filled) + ".".repeat(BAR_WIDTH - filled) + "]";
            String name = bank.trackName(track).toUpperCase();
            if (name.length() > 22) {
                name = name.substring(0, 22);
            }
            p.text(String.format("TRACK %-2s %-22s %s %d/%d", track, name, bar, solved, indexes.size()));
        }

        p.blank();
        p.text(String.format("SOLVED %d/%d     STARS %d/%d     TOTAL RUNS %d     HINTS USED %d",
                solvedTotal, bank.size(), starsTotal, bank.size() * 3, runsTotal, hintsTotal));
        paintFastest(p);
        p.blank();
        paintPracticeAgain(p);

        p.blank();
        p.item("BACK TO MENU", false);
        p.footer("ENTER OR ESC: BACK TO MENU");
    }

    private void paintFastest(Painter p) {
        Problem fastest = null;
        int best = Integer.MAX_VALUE;
        for (Problem problem : bank.all()) {
            Progress.Record r = progress.get(problem.id);
            if (r != null && r.stars > 0 && r.bestSeconds >= 0 && r.bestSeconds < best) {
                best = r.bestSeconds;
                fastest = problem;
            }
        }
        if (fastest != null) {
            p.dim(String.format("FASTEST SOLVE: %s %s IN %02d:%02d", fastest.id, fastest.title.toUpperCase(), best / 60, best % 60));
        }
    }

    // Problems worth redoing: solved with fewer than 3 stars, or tried but not solved yet
    private void paintPracticeAgain(Painter p) {
        List<String> lines = new ArrayList<>();
        for (Problem problem : bank.all()) {
            Progress.Record r = progress.get(problem.id);
            if (r == null) {
                continue;
            }
            if (r.stars > 0 && r.stars < 3) {
                lines.add(String.format("  %-5s %-28s %s  REDO IN INTERVIEW MODE", problem.id, problem.title.toUpperCase(), SelectScreen.starText(r.stars)));
            } else if (r.stars == 0 && r.runs > 0) {
                lines.add(String.format("  %-5s %-28s %s  %d RUNS, NOT SOLVED", problem.id, problem.title.toUpperCase(), SelectScreen.starText(0), r.runs));
            }
        }
        p.text("PRACTICE AGAIN");
        if (lines.isEmpty()) {
            p.dim("  NOTHING YET. SOLVE PROBLEMS WITHOUT HINTS FOR 3 STARS.");
        }
        for (int i = 0; i < Math.min(lines.size(), 5); i++) {
            p.dim(lines.get(i));
        }
    }
}
