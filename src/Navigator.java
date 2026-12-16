import javax.swing.JComponent;
import javax.swing.JPanel;
import java.awt.CardLayout;
import java.util.HashMap;
import java.util.Map;

// Switches between screens (like pages). All screens live in one CardLayout inside the "tube".
public class Navigator {

    public static final String MENU = "menu";
    public static final String SELECT = "select";
    public static final String PROGRESS = "progress";
    public static final String SETTINGS = "settings";
    public static final String WORK = "work";
    public static final String VICTORY = "victory";

    private final JPanel root;
    private final CardLayout cards;
    private final Map<String, JComponent> screens = new HashMap<>();

    private MainScreen workspace;
    private VictoryScreen victory;
    private CrtOverlay overlay;

    public Navigator(JPanel root, CardLayout cards) {
        this.root = root;
        this.cards = cards;
    }

    public void add(String name, JComponent screen) {
        screens.put(name, screen);
        root.add(screen, name);
        if (screen instanceof MainScreen) {
            workspace = (MainScreen) screen;
        }
        if (screen instanceof VictoryScreen) {
            victory = (VictoryScreen) screen;
        }
    }

    public void setOverlay(CrtOverlay overlay) {
        this.overlay = overlay;
    }

    public void show(String name) {
        cards.show(root, name);
        JComponent screen = screens.get(name);
        if (screen instanceof RetroScreen) {
            ((RetroScreen) screen).onShow();
            screen.requestFocusInWindow();
        }
    }

    public void goMenu() {
        show(MENU);
    }

    public void goSelect() {
        show(SELECT);
    }

    public void goProgress() {
        show(PROGRESS);
    }

    public void goSettings() {
        show(SETTINGS);
    }

    // Back to the editor without changing anything
    public void goWork() {
        show(WORK);
        workspace.focusEditor();
    }

    // Open a problem in the workspace. mode = "LEARN", "INTERVIEW", or null to keep the current mode
    public void openProblem(int index, String mode) {
        show(WORK);
        workspace.openProblem(index, mode);
    }

    // Run a workspace command, e.g. "NEXT" or "REVIEW"
    public void workspaceCommand(String command) {
        show(WORK);
        workspace.runCommand(command);
    }

    public void celebrate(Problem problem, int stars, int seconds, int runs, int hints, boolean newBest) {
        victory.setup(problem, stars, seconds, runs, hints, newBest);
        show(VICTORY);
    }

    // After SETTINGS changes colors: refresh everything that cached the old ones
    public void themeChanged() {
        root.setBackground(Theme.BG);
        if (overlay != null) {
            overlay.refresh();
        }
        if (workspace != null) {
            workspace.applyTheme();
        }
        root.repaint();
    }
}
