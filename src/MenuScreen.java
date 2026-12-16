// The main menu shown after the boot sequence
public class MenuScreen extends RetroScreen {

    private static final String[] OPTIONS = {"PROBLEM SELECT", "PROGRESS REPORT", "SETTINGS", "EXIT TO DOS"};

    private final Navigator nav;
    private final ProblemBank bank;
    private final Progress progress;
    private final Settings settings;

    public MenuScreen(Navigator nav, ProblemBank bank, Progress progress, Settings settings) {
        this.nav = nav;
        this.bank = bank;
        this.progress = progress;
        this.settings = settings;
    }

    @Override
    protected int itemCount() {
        return 1 + OPTIONS.length;
    }

    // Always start on CONTINUE
    @Override
    public void onShow() {
        selected = 0;
        super.onShow();
    }

    // CONTINUE opens the last problem you worked on, or the first unsolved one you're allowed to open
    private int continueIndex() {
        int last = bank.indexOf(progress.lastId());
        if (last >= 0 && canOpen(last)) {
            return last;
        }
        for (int i = 0; i < bank.size(); i++) {
            if (!progress.isSolved(bank.get(i).id) && canOpen(i)) {
                return i;
            }
        }
        return 0;
    }

    private boolean canOpen(int index) {
        return !settings.locks || bank.isTrackUnlocked(bank.get(index).track, progress);
    }

    @Override
    protected void paintScreen(Painter p) {
        int solved = 0;
        int stars = 0;
        for (Problem problem : bank.all()) {
            if (progress.isSolved(problem.id)) {
                solved++;
            }
            stars += progress.stars(problem.id);
        }

        p.blank();
        p.title(Main.APP_NAME);
        p.dim(String.format("INTERVIEW TERMINAL " + Main.VERSION + "     %d/%d SOLVED     %d/%d STARS",
                solved, bank.size(), stars, bank.size() * 3));
        p.rule();
        p.blank();

        if (bank.size() == 0) {
            p.item("CONTINUE        (NO PROBLEMS FOUND)", true);
        } else {
            Problem next = bank.get(continueIndex());
            p.item("CONTINUE        " + next.id + "  " + next.title.toUpperCase(), false);
        }
        for (String option : OPTIONS) {
            p.item(option, false);
        }

        p.footer("ARROWS MOVE   ENTER SELECT   (CLICKING WORKS TOO)");
    }

    @Override
    protected void activate(int index) {
        Beep.play(990, 40);
        switch (index) {
            case 0:
                if (bank.size() > 0) {
                    nav.openProblem(continueIndex(), null);
                }
                break;
            case 1: nav.goSelect(); break;
            case 2: nav.goProgress(); break;
            case 3: nav.goSettings(); break;
            case 4: System.exit(0); break;
            default: break;
        }
    }
}
