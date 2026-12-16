// SETTINGS: phosphor color, glow, sound, track locks, reset progress
public class SettingsScreen extends RetroScreen {

    private final Navigator nav;
    private final Settings settings;
    private final Progress progress;

    // RESET PROGRESS asks for a second Enter before erasing anything
    private boolean confirmReset = false;

    public SettingsScreen(Navigator nav, Settings settings, Progress progress) {
        this.nav = nav;
        this.settings = settings;
        this.progress = progress;
    }

    @Override
    protected int itemCount() {
        return 6;
    }

    @Override
    public void onShow() {
        confirmReset = false;
        super.onShow();
    }

    @Override
    protected void handleKey(java.awt.event.KeyEvent e) {
        // Moving away from RESET cancels the confirmation
        if (e.getKeyCode() != java.awt.event.KeyEvent.VK_ENTER) {
            confirmReset = false;
        }
        super.handleKey(e);
    }

    @Override
    protected void paintScreen(Painter p) {
        p.blank();
        p.text("SETTINGS");
        p.rule();
        p.blank();
        p.item("PHOSPHOR ........ " + settings.phosphor, false);
        p.item("GLOW ............ " + onOff(settings.glow), false);
        p.item("SOUND ........... " + onOff(settings.sound), false);
        p.item("TRACK LOCKS ..... " + onOff(settings.locks), false);
        p.item(confirmReset ? "RESET PROGRESS .. PRESS ENTER AGAIN TO ERASE EVERYTHING" : "RESET PROGRESS", false);
        p.item("BACK TO MENU", false);
        p.blank();
        p.dim("TRACK LOCKS ON: FINISH A TRACK TO UNLOCK THE NEXT ONE.");
        p.footer("ENTER CHANGES THE SETTING   ESC MENU");
    }

    private static String onOff(boolean value) {
        return value ? "ON" : "OFF";
    }

    @Override
    protected void activate(int index) {
        switch (index) {
            case 0:
                settings.phosphor = settings.phosphor.equals("GREEN") ? "AMBER" : "GREEN";
                settings.apply();
                nav.themeChanged();
                break;
            case 1: settings.glow = !settings.glow; break;
            case 2: settings.sound = !settings.sound; break;
            case 3: settings.locks = !settings.locks; break;
            case 4:
                if (!confirmReset) {
                    confirmReset = true;
                    Beep.play(300, 120);
                } else {
                    progress.reset();
                    confirmReset = false;
                    Beep.play(200, 300);
                }
                repaint();
                return;
            case 5:
                nav.goMenu();
                return;
            default:
                return;
        }
        settings.apply();
        settings.save();
        Beep.play(990, 40);
        nav.themeChanged();
        repaint();
    }

    @Override
    protected void back() {
        nav.goMenu();
    }
}
