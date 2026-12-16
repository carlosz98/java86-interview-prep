import javax.swing.JPanel;
import java.awt.Font;
import java.awt.FontMetrics;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.Rectangle;
import java.awt.RenderingHints;
import java.awt.event.KeyAdapter;
import java.awt.event.KeyEvent;
import java.awt.event.MouseAdapter;
import java.awt.event.MouseEvent;
import java.util.ArrayList;
import java.util.List;

// Base class for every full-screen text menu (main menu, problem select, progress, settings, victory).
// It handles the highlight bar, arrow keys, Enter, Esc and mouse clicks.
// Each subclass only says WHAT to draw (paintScreen) and WHAT happens on Enter (activate).
public abstract class RetroScreen extends JPanel {

    protected static final int LEFT = 40;

    // Which menu item the highlight bar is on
    protected int selected = 0;

    // Where each item was drawn last time, so mouse clicks know what was clicked
    private final List<Rectangle> itemBounds = new ArrayList<>();

    protected RetroScreen() {
        setFocusable(true);
        addKeyListener(new KeyAdapter() {
            @Override
            public void keyPressed(KeyEvent e) {
                handleKey(e);
                repaint();
            }
        });
        addMouseListener(new MouseAdapter() {
            @Override
            public void mousePressed(MouseEvent e) {
                requestFocusInWindow();
                for (int i = 0; i < itemBounds.size(); i++) {
                    if (itemBounds.get(i).contains(e.getPoint())) {
                        selected = i;
                        repaint();
                        activate(i);
                        return;
                    }
                }
            }
        });
    }

    // ---- What every subclass must provide ----

    // How many selectable items this screen has right now
    protected abstract int itemCount();

    // Draw the screen using the Painter helper
    protected abstract void paintScreen(Painter p);

    // Enter (or a click) on item number index
    protected abstract void activate(int index);

    // ---- Optional overrides ----

    // Esc
    protected void back() {
    }

    // Called every time the screen is shown
    public void onShow() {
        if (selected >= itemCount()) {
            selected = 0;
        }
        repaint();
    }

    // Default keys: Up/Down move the bar, Enter activates, Esc goes back.
    // Subclasses can override this and call super.handleKey(e) for the defaults.
    protected void handleKey(KeyEvent e) {
        int n = itemCount();
        switch (e.getKeyCode()) {
            case KeyEvent.VK_UP:
                if (n > 0) {
                    selected = (selected + n - 1) % n;
                    Beep.play(1200, 12);
                }
                break;
            case KeyEvent.VK_DOWN:
                if (n > 0) {
                    selected = (selected + 1) % n;
                    Beep.play(1200, 12);
                }
                break;
            case KeyEvent.VK_ENTER:
                if (n > 0) {
                    activate(selected);
                }
                break;
            case KeyEvent.VK_ESCAPE:
                back();
                break;
            default:
                break;
        }
    }

    @Override
    protected void paintComponent(Graphics g) {
        // Read the theme every time, so a phosphor change shows up immediately
        setBackground(Theme.BG);
        super.paintComponent(g);
        itemBounds.clear();
        Graphics2D g2 = (Graphics2D) g.create();
        g2.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        paintScreen(new Painter(g2));
        g2.dispose();
    }

    // Draws text lines from top to bottom, like a terminal printing rows
    protected class Painter {

        public final Graphics2D g;
        private final Font normal = Theme.font(20f);
        private final Font big = Theme.font(40f);
        private int y = 16;

        Painter(Graphics2D g) {
            this.g = g;
        }

        public void title(String text) {
            line(text, big, Theme.FG, false);
        }

        public void centerTitle(String text) {
            line(text, big, Theme.FG, true);
        }

        public void text(String text) {
            line(text, normal, Theme.FG, false);
        }

        public void center(String text) {
            line(text, normal, Theme.FG, true);
        }

        public void dim(String text) {
            line(text, normal, Theme.DIM, false);
        }

        public void warn(String text) {
            line(text, normal, Theme.ERROR, false);
        }

        public void blank() {
            g.setFont(normal);
            y += g.getFontMetrics().getHeight() / 2;
        }

        public void rule() {
            dim("=".repeat(64));
        }

        // A selectable row. faded = drawn darker (for example a locked problem)
        public void item(String text, boolean faded) {
            int index = itemBounds.size();
            g.setFont(normal);
            FontMetrics fm = g.getFontMetrics();
            Rectangle row = new Rectangle(LEFT - 8, y, getWidth() - 2 * LEFT + 16, fm.getHeight());
            itemBounds.add(row);
            int baseline = y + fm.getAscent();

            if (index == selected) {
                // Inverted highlight bar: solid color with dark text
                g.setColor(Theme.FG);
                g.fillRect(row.x, row.y, row.width, row.height);
                g.setColor(Theme.BG);
                g.drawString("> " + text, LEFT, baseline);
            } else {
                Theme.drawGlowString(g, "  " + text, LEFT, baseline, faded ? Theme.DIM : Theme.FG);
            }
            y += fm.getHeight();
        }

        // A line pinned to the bottom of the screen (key help)
        public void footer(String text) {
            g.setFont(normal);
            FontMetrics fm = g.getFontMetrics();
            Theme.drawGlowString(g, text, LEFT, getHeight() - 20 - fm.getDescent(), Theme.DIM);
        }

        public int currentY() {
            return y;
        }

        private void line(String text, Font font, java.awt.Color color, boolean centered) {
            g.setFont(font);
            FontMetrics fm = g.getFontMetrics();
            int x = centered ? (getWidth() - fm.stringWidth(text)) / 2 : LEFT;
            Theme.drawGlowString(g, text, x, y + fm.getAscent(), color);
            y += fm.getHeight();
        }
    }
}
