import javax.sound.sampled.AudioFormat;
import javax.sound.sampled.AudioSystem;
import javax.sound.sampled.SourceDataLine;

// PC-speaker style beeps, generated as square waves (no sound files needed)
public final class Beep {

    // Toggled by the SOUND ON / SOUND OFF command
    public static boolean enabled = true;

    private Beep() {
    }

    public static void play(int hertz, int millis) {
        melody(new int[] {hertz}, millis);
    }

    // Plays several notes one after another, e.g. a victory jingle
    public static void melody(int[] notes, int millisPerNote) {
        if (!enabled) {
            return;
        }
        // Play on a background thread so the screen never freezes
        Thread thread = new Thread(() -> {
            try {
                float rate = 44100f;
                int perNote = (int) (rate * millisPerNote / 1000);
                byte[] samples = new byte[perNote * notes.length];
                for (int n = 0; n < notes.length; n++) {
                    double period = rate / notes[n];
                    for (int i = 0; i < perNote; i++) {
                        // First half of each period high, second half low = square wave
                        samples[n * perNote + i] = (byte) ((i % period) < period / 2 ? 30 : -30);
                    }
                }
                AudioFormat format = new AudioFormat(rate, 8, 1, true, false);
                try (SourceDataLine line = AudioSystem.getSourceDataLine(format)) {
                    line.open(format);
                    line.start();
                    line.write(samples, 0, samples.length);
                    line.drain();
                }
            } catch (Exception ignored) {
                // No sound device: stay silent
            }
        }, "beep");
        thread.setDaemon(true);
        thread.start();
    }
}
