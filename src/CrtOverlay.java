import javax.swing.JComponent;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.Rectangle;
import java.awt.image.BufferedImage;
import java.awt.RadialGradientPaint;
import java.awt.RenderingHints;
import java.awt.Shape;
import java.awt.geom.Area;
import java.awt.geom.Point2D;
import java.awt.geom.RoundRectangle2D;

// Drawn on top of the whole window: scanlines, dark edges, glass reflection and the monitor bezel
public class CrtOverlay extends JComponent {

    // The overlay never changes, so it is drawn once into this image and reused (much faster)
    private BufferedImage cache;

    public CrtOverlay() {
        setOpaque(false);
    }

    // Redraw with the current theme colors (after SETTINGS changes the phosphor)
    public void refresh() {
        cache = null;
        repaint();
    }

    // Never catch mouse clicks, so everything underneath still works
    @Override
    public boolean contains(int x, int y) {
        return false;
    }

    @Override
    protected void paintComponent(Graphics g) {
        int w = getWidth();
        int h = getHeight();
        if (w <= 0 || h <= 0) {
            return;
        }
        // Rebuild the image only when the window size changes
        if (cache == null || cache.getWidth() != w || cache.getHeight() != h) {
            cache = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB);
            Graphics2D cg = cache.createGraphics();
            drawOverlay(cg, w, h);
            cg.dispose();
        }
        g.drawImage(cache, 0, 0, null);
    }

    private void drawOverlay(Graphics2D g2, int w, int h) {
        g2.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        int b = Theme.BEZEL_SIZE;
        RoundRectangle2D screen = new RoundRectangle2D.Float(b, b, w - 2f * b, h - 2f * b, 70, 70);

        // Everything in this block stays inside the rounded glass
        Shape oldClip = g2.getClip();
        g2.clip(screen);

        // 1. Scanlines: a thin dark line every 3 pixels
        g2.setColor(new Color(0, 0, 0, 60));
        for (int y = b; y < h - b; y += 3) {
            g2.fillRect(b, y, w - 2 * b, 1);
        }

        // 2. Vignette: the tube gets darker toward the edges
        float radius = Math.max(w, h) * 0.72f;
        g2.setPaint(new RadialGradientPaint(
                new Point2D.Float(w / 2f, h / 2f), radius,
                new float[] {0f, 0.6f, 1f},
                new Color[] {new Color(0, 0, 0, 0), new Color(0, 0, 0, 40), new Color(0, 0, 0, 190)}));
        g2.fill(screen);

        // 3. Glass reflection: a soft light patch near the top-left
        g2.setPaint(new RadialGradientPaint(
                new Point2D.Float(w * 0.28f, h * 0.14f), w * 0.38f,
                new float[] {0f, 1f},
                new Color[] {new Color(255, 255, 255, 24), new Color(255, 255, 255, 0)}));
        g2.fill(screen);

        g2.setClip(oldClip);

        // 4. Bezel: fill everything outside the glass with the monitor's plastic color
        Area bezel = new Area(new Rectangle(0, 0, w, h));
        bezel.subtract(new Area(screen));
        g2.setColor(Theme.BEZEL);
        g2.fill(bezel);

        // Dark inner edge where plastic meets glass, plus a faint highlight
        g2.setStroke(new BasicStroke(3f));
        g2.setColor(new Color(0, 0, 0, 160));
        g2.draw(screen);
        g2.setStroke(new BasicStroke(1f));
        g2.setColor(new Color(255, 255, 255, 25));
        g2.draw(new RoundRectangle2D.Float(b - 3, b - 3, w - 2f * b + 6, h - 2f * b + 6, 76, 76));

        // 5. Badge and power LED on the bottom of the bezel
        g2.setFont(new Font(Font.MONOSPACED, Font.BOLD, 11));
        g2.setColor(new Color(141, 138, 128));
        g2.drawString(Main.APP_NAME, b + 10, h - 7);
        g2.setColor(Theme.FG);
        g2.fillOval(w - b - 18, h - 15, 8, 8);
    }
}
