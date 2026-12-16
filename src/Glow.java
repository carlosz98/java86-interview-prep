import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.awt.image.ConvolveOp;
import java.awt.image.Kernel;
import java.util.Arrays;

// Makes a blurred, brightened copy of an image; drawn under sharp text it looks like CRT glow
public final class Glow {

    private static final int SCALE = 3;
    private static final ConvolveOp BLUR;

    static {
        float[] kernel = new float[25];
        // 1.6 instead of 1.0 brightens the halo
        Arrays.fill(kernel, 1.6f / 25f);
        BLUR = new ConvolveOp(new Kernel(5, 5, kernel), ConvolveOp.EDGE_NO_OP, null);
    }

    private Glow() {
    }

    // Shrinks the image (fast), blurs it, and returns the small blurred copy.
    // The caller scales it back up with bilinear filtering, which blurs it even more.
    public static BufferedImage blur(BufferedImage source) {
        int w = Math.max(1, source.getWidth() / SCALE);
        int h = Math.max(1, source.getHeight() / SCALE);
        BufferedImage small = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB_PRE);
        Graphics2D g = small.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g.drawImage(source, 0, 0, w, h, null);
        g.dispose();
        return BLUR.filter(small, null);
    }
}
