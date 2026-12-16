import javax.swing.BorderFactory;
import javax.swing.JTextArea;
import java.awt.AlphaComposite;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.Rectangle;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;

// A text area whose green text glows like phosphor on a CRT
public class GlowTextArea extends JTextArea {

    // Toggled by the GLOW ON / GLOW OFF command
    public static boolean glowEnabled = true;

    public GlowTextArea(int rows, int columns) {
        super(rows, columns);
        // Transparent, so only the text is captured for the glow
        setOpaque(false);
        setForeground(Theme.FG);
        setCaretColor(Theme.FG);
        setSelectionColor(Theme.FAINT);
        setSelectedTextColor(Theme.FG);
        setFont(Theme.font(16f));
        setTabSize(4);
        setBorder(BorderFactory.createEmptyBorder(6, 10, 6, 10));
    }

    @Override
    protected void paintComponent(Graphics g) {
        if (!glowEnabled) {
            super.paintComponent(g);
            return;
        }

        // Only render the visible/dirty region, so long documents stay fast
        Rectangle clip = g.getClipBounds();
        if (clip == null) {
            clip = new Rectangle(0, 0, getWidth(), getHeight());
        }
        if (clip.width <= 0 || clip.height <= 0) {
            return;
        }

        // 1. Paint the normal text (and caret, selection) into an off-screen image
        BufferedImage text = new BufferedImage(clip.width, clip.height, BufferedImage.TYPE_INT_ARGB);
        Graphics2D tg = text.createGraphics();
        tg.translate(-clip.x, -clip.y);
        tg.setClip(clip.x, clip.y, clip.width, clip.height);
        super.paintComponent(tg);
        tg.dispose();

        // 2. Draw a blurred copy first (the halo), then the sharp text on top
        BufferedImage halo = Glow.blur(text);
        Graphics2D g2 = (Graphics2D) g.create();
        g2.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g2.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, 0.85f));
        g2.drawImage(halo, clip.x, clip.y, clip.width, clip.height, null);
        g2.setComposite(AlphaComposite.SrcOver);
        g2.drawImage(text, clip.x, clip.y, null);
        g2.dispose();
    }
}
