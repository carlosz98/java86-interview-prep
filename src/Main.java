import javax.swing.BorderFactory;
import javax.swing.JFrame;
import javax.swing.JPanel;
import javax.swing.SwingUtilities;
import javax.swing.UIManager;
import java.awt.CardLayout;
import java.awt.Dimension;
import java.io.File;
import java.util.ArrayList;
import java.util.List;

// Entry point. Run from the project folder so problems/ and fonts/ are found.
public class Main {

    // Change the program's name here and it updates everywhere
    public static final String APP_NAME = "JAVA-86";
    public static final String VERSION = "v2.0";

    public static void main(String[] args) {
        System.setProperty("awt.useSystemAAFontSettings", "on");
        System.setProperty("swing.aatext", "true");
        SwingUtilities.invokeLater(Main::start);
    }

    private static void start() {
        try {
            UIManager.setLookAndFeel(UIManager.getCrossPlatformLookAndFeelClassName());
        } catch (Exception ignored) {
            // default look and feel is fine
        }

        // Settings first, so every screen is built with the right colors
        Settings settings = Settings.load();
        settings.apply();

        ProblemBank bank = ProblemBank.load(new File("problems"));
        Assistant assistant = new Assistant();
        Progress progress = Progress.load();

        JFrame frame = new JFrame(APP_NAME + " INTERVIEW TERMINAL");
        frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        frame.setSize(1280, 820);
        frame.setMinimumSize(new Dimension(1000, 680));
        frame.setLocationRelativeTo(null);

        // Every screen shares the same "tube"; the Navigator switches between them
        CardLayout cards = new CardLayout();
        JPanel root = new JPanel(cards);
        root.setBackground(Theme.BG);
        int b = Theme.BEZEL_SIZE;
        root.setBorder(BorderFactory.createEmptyBorder(b + 16, b + 26, b + 16, b + 26));
        Navigator nav = new Navigator(root, cards);

        BootScreen boot = new BootScreen(bootScript(bank, assistant), nav::goMenu);
        nav.add("boot", boot);
        nav.add(Navigator.MENU, new MenuScreen(nav, bank, progress, settings));
        nav.add(Navigator.SELECT, new SelectScreen(nav, bank, progress, settings));
        nav.add(Navigator.PROGRESS, new ProgressScreen(nav, bank, progress));
        nav.add(Navigator.SETTINGS, new SettingsScreen(nav, settings, progress));
        nav.add(Navigator.WORK, new MainScreen(bank, assistant, progress, settings, nav));
        nav.add(Navigator.VICTORY, new VictoryScreen(nav, assistant));
        frame.setContentPane(root);

        // Scanlines, dark edges, reflection and bezel drawn over everything
        CrtOverlay overlay = new CrtOverlay();
        frame.setGlassPane(overlay);
        overlay.setVisible(true);
        nav.setOverlay(overlay);

        frame.setVisible(true);
        boot.start();
    }

    // {text, style, pauseAfterMs}. "CLR" clears the screen, "CUP" plays the coffee cup animation under the text (ms).
    private static List<String[]> bootScript(ProblemBank bank, Assistant assistant) {
        List<String[]> s = new ArrayList<>();
        add(s, APP_NAME + " BIOS " + VERSION + "    (C) 1986 CARLOS Z. SYSTEMS", "dim", 120);
        add(s, "", "", 60);
        add(s, "MEMORY TEST ......... 640K OK", "", 110);
        add(s, "JVM CORE ............ " + System.getProperty("java.version"), "", 100);
        add(s, "COMPILER (javac) .... " + (Runner.compilerAvailable() ? "READY" : "NOT FOUND"), "", 100);
        add(s, "PROBLEM BANK ........ " + bank.size() + " FOUND", "", 100);
        add(s, "ASSISTANT LINK ...... " + (assistant.isOnline() ? "ONLINE" : "OFFLINE (NO API KEY)"), "", 350);
        add(s, "CLR", "", 0);
        add(s, "", "", 60);
        add(s, "      * * *  INTRODUCING  * * *", "dim", 250);
        add(s, "", "", 60);
        add(s, "    " + spaced(APP_NAME), "big", 300);
        add(s, "    INTERVIEW TERMINAL", "big", 350);
        add(s, "", "", 60);
        add(s, "    THE PERFECT SOFTWARE FOR", "", 120);
        add(s, "    JAVA INTERVIEW PRACTICE!", "", 300);
        add(s, "", "", 40);
        add(s, "    > REAL PROBLEMS      > LIVE COMPILER", "", 150);
        add(s, "    > SMART ASSISTANT    > NO DISTRACTIONS", "", 300);
        add(s, "", "", 40);
        add(s, "    AVAILABLE NOW ON YOUR PERSONAL COMPUTER", "dim", 200);
        add(s, "CUP", "", 3400);
        return s;
    }

    // "JAVA-86" -> "J A V A - 8 6"
    private static String spaced(String text) {
        return String.join(" ", text.split(""));
    }

    private static void add(List<String[]> script, String text, String style, int pauseMs) {
        script.add(new String[] {text, style, String.valueOf(pauseMs)});
    }
}
