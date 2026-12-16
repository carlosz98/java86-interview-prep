import javax.swing.JPanel;
import java.awt.AlphaComposite;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Font;
import java.awt.FontMetrics;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.Shape;
import java.awt.event.KeyAdapter;
import java.awt.event.KeyEvent;
import java.awt.event.MouseAdapter;
import java.awt.event.MouseEvent;
import java.awt.geom.Arc2D;
import java.awt.geom.Line2D;
import java.awt.geom.Path2D;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

// Boot sequence: BIOS check (with machine sounds) -> commercial -> a small coffee cup animation
// under the text: saucer draws in, cup drops onto it, coffee fills, steam curls up.
// Any key or click skips straight to the menu.
public class BootScreen extends JPanel {

    private static final int TICK_MS = 16;   // about 60 frames per second
    private static final int LEFT = 40;
    private static final int CHARS_PER_SECOND = 220;

    // Cup timeline, in milliseconds after the cup animation starts
    private static final int SAUCER_END = 400;
    private static final int DROP_START = 250;
    private static final int DROP_END = 900;
    private static final int FILL_START = 900;
    private static final int FILL_END = 1500;
    private static final int STEAM_START = 1300;
    private static final int GLARE_START = 2000;
    private static final int GLARE_END = 2600;

    // Cup size in pixels
    private static final int CUP_W = 74;
    private static final int CUP_H = 58;
    private static final int SAUCER_W = 140;
    private static final int STEAM_HEIGHT = 95;

    // Each script entry is {text, style, delayAfterMs}. "CLR" clears, "CUP" plays the cup animation.
    private final List<String[]> script;
    private final Runnable onDone;
    private final List<String[]> shown = new ArrayList<>();
    private final Random random = new Random();
    private final javax.swing.Timer timer;

    private int line = 0;
    private int chars = 0;
    private int pauseMs = 0;
    private int elapsedMs = 0;
    private long lastTick = 0;
    private double typed = 0;
    private boolean finished = false;
    private boolean biosPhase = true;

    private boolean cupActive = false;
    private int cupStart = 0;
    private int cupLength = 0;
    private boolean clinkPlayed = false;
    private boolean glarePlayed = false;

    public BootScreen(List<String[]> script, Runnable onDone) {
        this.script = script;
        this.onDone = onDone;
        setBackground(Theme.BG);
        setFocusable(true);
        timer = new javax.swing.Timer(TICK_MS, e -> step());

        addKeyListener(new KeyAdapter() {
            @Override
            public void keyPressed(KeyEvent e) {
                finish();
            }
        });
        addMouseListener(new MouseAdapter() {
            @Override
            public void mousePressed(MouseEvent e) {
                finish();
            }
        });
    }

    public void start() {
        requestFocusInWindow();
        SoundFx.powerOn();
        SoundFx.startHum();
        lastTick = System.currentTimeMillis();
        timer.start();
    }

    private int cupTime() {
        return elapsedMs - cupStart;
    }

    // Runs about 60 times a second: types text, waits, or animates the cup
    private void step() {
        long now = System.currentTimeMillis();
        int dt = (int) (now - lastTick);
        lastTick = now;
        elapsedMs += dt;

        if (cupActive) {
            animateCup();
            return;
        }

        if (pauseMs > 0) {
            pauseMs -= dt;
            repaint();
            return;
        }

        if (line >= script.size()) {
            finish();
            return;
        }

        String[] entry = script.get(line);
        String text = entry[0];
        String style = entry[1];
        int delay = Integer.parseInt(entry[2]);

        // The cup plays BELOW the text that's already on screen
        if (text.equals("CUP")) {
            cupActive = true;
            cupStart = elapsedMs;
            cupLength = delay;
            line++;
            repaint();
            return;
        }

        if (text.equals("CLR")) {
            shown.clear();
            biosPhase = false;
            line++;
            pauseMs = 120;
            repaint();
            return;
        }

        // Starting a new line (the hard drive "seeks" for each BIOS line)
        if (chars == 0) {
            shown.add(new String[] {"", style});
            typed = 0;
            if (biosPhase && !text.isEmpty()) {
                SoundFx.seek();
            }
        }

        typed += dt * CHARS_PER_SECOND / 1000.0;
        chars = Math.min(text.length(), Math.max(1, (int) typed));
        shown.get(shown.size() - 1)[0] = text.substring(0, chars);

        if (chars >= text.length()) {
            line++;
            chars = 0;
            pauseMs = delay;
        }
        repaint();
    }

    private void animateCup() {
        int t = cupTime();
        if (t >= DROP_END - 120 && !clinkPlayed) {
            clinkPlayed = true;
            SoundFx.clink();
        }
        if (t >= GLARE_START && !glarePlayed) {
            glarePlayed = true;
            SoundFx.glare();
        }
        if (t >= cupLength) {
            finish();
            return;
        }
        repaint();
    }

    private void finish() {
        if (finished) {
            return;
        }
        finished = true;
        timer.stop();
        SoundFx.stopHum();
        onDone.run();
    }

    // ===================== PAINTING =====================

    @Override
    protected void paintComponent(Graphics g) {
        setBackground(Theme.BG);
        super.paintComponent(g);
        Graphics2D g2 = (Graphics2D) g.create();
        g2.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g2.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE);

        // Tube "warming up": fade in over the first 0.4 seconds
        float fade = Math.min(1f, elapsedMs / 400f);
        g2.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, fade));

        Font normal = Theme.font(20f);
        Font big = Theme.font(36f);
        int y = 40;
        FontMetrics lastMetrics = null;
        String lastText = "";

        for (String[] row : shown) {
            g2.setFont(row[1].equals("big") ? big : normal);
            FontMetrics fm = g2.getFontMetrics();
            y += fm.getHeight();
            Theme.drawGlowString(g2, row[0], LEFT, y, flicker(row[1].equals("dim") ? Theme.DIM : Theme.FG));
            lastMetrics = fm;
            lastText = row[0];
        }

        if (cupActive) {
            // Saucer sits a little under the text block
            paintCup(g2, getWidth() / 2, y + 60 + STEAM_HEIGHT + CUP_H);
        } else if (lastMetrics != null && (elapsedMs / 450) % 2 == 0) {
            // Blinking block cursor after the last character
            int x = LEFT + lastMetrics.stringWidth(lastText) + 4;
            g2.setColor(Theme.FG);
            g2.fillRect(x, y - lastMetrics.getAscent() + 2, lastMetrics.charWidth('M'), lastMetrics.getAscent() - 2);
        }
        g2.dispose();
    }

    // Slight random brightness = CRT flicker
    private Color flicker(Color base) {
        float f = 0.92f + random.nextFloat() * 0.08f;
        return new Color((int) (base.getRed() * f), (int) (base.getGreen() * f), (int) (base.getBlue() * f));
    }

    // cx = center of the cup, saucerY = the saucer line
    private void paintCup(Graphics2D g2, int cx, int saucerY) {
        int t = cupTime();

        // 1. Saucer grows out from the middle
        double saucer = ease(clamp(t / (double) SAUCER_END));
        double half = SAUCER_W / 2.0 * saucer;
        glowStroke(g2, new Line2D.Double(cx - half, saucerY, cx + half, saucerY), Theme.FG, 2.5f);
        glowStroke(g2, new Line2D.Double(cx - half * 0.7, saucerY + 6, cx + half * 0.7, saucerY + 6), Theme.DIM, 2f);

        if (t < DROP_START) {
            return;
        }

        // 2. Cup drops from above and bounces once when it lands
        double drop = bounce(clamp((t - DROP_START) / (double) (DROP_END - DROP_START)));
        int cupBottom = (int) (saucerY - 2 - (1 - drop) * 110);
        int left = cx - CUP_W / 2 - 8;
        int top = cupBottom - CUP_H;
        float alpha = (float) clamp((t - DROP_START) / 200.0);
        java.awt.Composite oldComposite = g2.getComposite();
        g2.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, alpha));

        // 3. Coffee fills from the bottom; the surface wobbles a little
        double fill = ease(clamp((t - FILL_START) / (double) (FILL_END - FILL_START)));
        if (fill > 0) {
            int level = (int) ((CUP_H - 10) * fill);
            int surface = cupBottom - 4 - level;
            Color coffee = new Color(Theme.FAINT.getRed(), Theme.FAINT.getGreen(), Theme.FAINT.getBlue(), 230);
            g2.setColor(coffee);
            g2.fillRoundRect(left + 4, surface, CUP_W - 8, level, 14, 14);
            double wobble = Math.sin(t * 0.012) * 1.5;
            glowStroke(g2, new Line2D.Double(left + 6, surface + wobble, left + CUP_W - 6, surface - wobble), Theme.DIM, 2f);
        }

        // Cup body: open top, straight sides, rounded bottom
        Path2D body = new Path2D.Double();
        body.moveTo(left, top);
        body.lineTo(left + 4, cupBottom - 14);
        body.quadTo(left + 6, cupBottom, left + 20, cupBottom);
        body.lineTo(left + CUP_W - 20, cupBottom);
        body.quadTo(left + CUP_W - 6, cupBottom, left + CUP_W - 4, cupBottom - 14);
        body.lineTo(left + CUP_W, top);
        glowStroke(g2, body, Theme.FG, 2.5f);
        glowStroke(g2, new Line2D.Double(left - 2, top, left + CUP_W + 2, top), Theme.FG, 2.5f);

        // Handle on the right
        Shape handle = new Arc2D.Double(left + CUP_W - 14, top + 10, 30, 30, -90, 180, Arc2D.OPEN);
        glowStroke(g2, handle, Theme.FG, 2.5f);

        // 4. Glare: a soft light streak slides across the cup
        if (t >= GLARE_START && t <= GLARE_END) {
            double p = (t - GLARE_START) / (double) (GLARE_END - GLARE_START);
            double gx = left - 10 + p * (CUP_W + 20);
            Color shine = new Color(255, 255, 255, (int) (120 * Math.sin(p * Math.PI)));
            g2.setColor(shine);
            g2.setStroke(new BasicStroke(5f, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
            g2.draw(new Line2D.Double(gx + 8, top + 6, gx - 4, cupBottom - 8));
        }
        g2.setComposite(oldComposite);

        // 5. Steam: three wisps that grow upward, then keep curling
        if (t >= STEAM_START) {
            double grow = ease(clamp((t - STEAM_START) / 900.0));
            for (int w = 0; w < 3; w++) {
                paintWisp(g2, cx - 8 + (w - 1) * 20, top - 6, STEAM_HEIGHT * grow * (w == 1 ? 1.0 : 0.8), t, w);
            }
        }

        // 6. Name under the saucer
        if (t >= FILL_END) {
            g2.setFont(Theme.font(18f));
            FontMetrics fm = g2.getFontMetrics();
            String label = Main.APP_NAME + "  -  FRESHLY BREWED";
            float a = (float) clamp((t - FILL_END) / 400.0);
            g2.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, a));
            Theme.drawGlowString(g2, label, cx - fm.stringWidth(label) / 2, saucerY + 36, Theme.DIM);
            g2.setComposite(oldComposite);
        }
    }

    // One steam wisp: a wavy line whose waves travel upward, fading toward the top
    private void paintWisp(Graphics2D g2, double baseX, double baseY, double length, int t, int index) {
        if (length < 4) {
            return;
        }
        double prevX = baseX;
        double prevY = baseY;
        for (double d = 4; d <= length; d += 4) {
            // Waves move up over time (minus t), and sway more the higher they go
            double sway = Math.sin(d * 0.06 - t * 0.0045 + index * 2.1) * (2 + d * 0.09);
            double x = baseX + sway;
            double y = baseY - d;
            double fadeOut = 1 - d / length;
            int alpha = (int) (200 * fadeOut * fadeOut);
            Color c = new Color(Theme.FG.getRed(), Theme.FG.getGreen(), Theme.FG.getBlue(), Math.max(0, alpha));
            g2.setColor(new Color(c.getRed(), c.getGreen(), c.getBlue(), Math.max(0, alpha / 4)));
            g2.setStroke(new BasicStroke(6f, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
            g2.draw(new Line2D.Double(prevX, prevY, x, y));
            g2.setColor(c);
            g2.setStroke(new BasicStroke(2f, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
            g2.draw(new Line2D.Double(prevX, prevY, x, y));
            prevX = x;
            prevY = y;
        }
    }

    // Draws a shape with a phosphor glow: wide faint strokes underneath, the sharp line on top
    private static void glowStroke(Graphics2D g2, Shape shape, Color color, float width) {
        int[] widths = {10, 6};
        int[] alphas = {22, 45};
        for (int i = 0; i < widths.length; i++) {
            g2.setColor(new Color(color.getRed(), color.getGreen(), color.getBlue(), alphas[i]));
            g2.setStroke(new BasicStroke(widths[i], BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
            g2.draw(shape);
        }
        g2.setColor(color);
        g2.setStroke(new BasicStroke(width, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
        g2.draw(shape);
    }

    private static double clamp(double v) {
        return Math.max(0, Math.min(1, v));
    }

    // Smooth start-and-stop curve (ease in-out)
    private static double ease(double p) {
        return p * p * (3 - 2 * p);
    }

    // Falls and bounces once, like setting a cup down
    private static double bounce(double p) {
        if (p < 0.7) {
            double q = p / 0.7;
            return q * q;
        }
        double q = (p - 0.7) / 0.3;
        return 1 - Math.sin(q * Math.PI) * 0.08;
    }
}
