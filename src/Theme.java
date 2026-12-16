import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.io.File;

// Colors, fonts and the glow-text helper shared by every screen
public final class Theme {

    // Not final: SETTINGS can switch between green and amber phosphor
    public static Color BG;
    public static Color FG;
    public static Color DIM;
    public static Color FAINT;

    public static final Color BEZEL = new Color(43, 42, 38);
    public static final Color ERROR = new Color(255, 110, 70);

    // Thickness of the plastic monitor frame drawn around the glass
    public static final int BEZEL_SIZE = 22;

    private static Font baseFont;
    private static boolean retroFont;

    static {
        setPhosphor("GREEN");
    }

    private Theme() {
    }

    // "GREEN" or "AMBER", like the two classic monitor types
    public static void setPhosphor(String name) {
        if ("AMBER".equalsIgnoreCase(name)) {
            BG = new Color(12, 8, 3);
            FG = new Color(255, 176, 0);
            DIM = new Color(190, 125, 0);
            FAINT = new Color(95, 60, 0);
        } else {
            BG = new Color(6, 12, 6);
            FG = new Color(61, 255, 61);
            DIM = new Color(34, 181, 34);
            FAINT = new Color(22, 80, 22);
        }
    }

    // Returns the terminal font: VT323 if fonts/VT323-Regular.ttf exists, otherwise bold Monospaced
    public static Font font(float size) {
        if (baseFont == null) {
            File file = new File("fonts/VT323-Regular.ttf");
            try {
                if (file.exists()) {
                    baseFont = Font.createFont(Font.TRUETYPE_FONT, file);
                    retroFont = true;
                }
            } catch (Exception ignored) {
                // fall back to the built-in font below
            }
            if (baseFont == null) {
                baseFont = new Font(Font.MONOSPACED, Font.BOLD, 12);
            }
        }
        // VT323 is drawn smaller than Monospaced, so scale it up a little
        float finalSize = retroFont ? size * 1.25f : size;
        return baseFont.deriveFont(retroFont ? Font.PLAIN : Font.BOLD, finalSize);
    }

    // Draws text with a soft phosphor halo: faint copies around it, then the sharp text on top
    public static void drawGlowString(Graphics2D g, String text, int x, int y, Color color) {
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        Color halo = new Color(color.getRed(), color.getGreen(), color.getBlue(), 18);
        g.setColor(halo);
        for (int r = 4; r >= 1; r--) {
            g.drawString(text, x - r, y);
            g.drawString(text, x + r, y);
            g.drawString(text, x, y - r);
            g.drawString(text, x, y + r);
        }
        g.setColor(color);
        g.drawString(text, x, y);
    }
}
