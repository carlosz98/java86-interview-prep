import javax.swing.JComponent;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.FontMetrics;
import java.awt.Graphics;
import java.awt.Graphics2D;

// A one-line glowing label (header bar, status bar, prompt arrow)
public class GlowLabel extends JComponent {

    private String text = "";
    private Color color = Theme.FG;

    public GlowLabel(float size) {
        setFont(Theme.font(size));
        setOpaque(false);
    }

    public void setText(String newText) {
        text = newText == null ? "" : newText;
        repaint();
    }

    public void setColor(Color newColor) {
        color = newColor;
        repaint();
    }

    @Override
    public Dimension getPreferredSize() {
        if (isPreferredSizeSet()) {
            return super.getPreferredSize();
        }
        FontMetrics fm = getFontMetrics(getFont());
        return new Dimension(fm.stringWidth(text) + 16, fm.getHeight() + 10);
    }

    @Override
    protected void paintComponent(Graphics g) {
        Graphics2D g2 = (Graphics2D) g.create();
        g2.setFont(getFont());
        FontMetrics fm = g2.getFontMetrics();
        // Center the text vertically
        int baseline = (getHeight() - fm.getHeight()) / 2 + fm.getAscent();
        Theme.drawGlowString(g2, text, 8, baseline, color);
        g2.dispose();
    }
}
