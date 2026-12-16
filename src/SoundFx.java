import javax.sound.sampled.AudioFormat;
import javax.sound.sampled.AudioSystem;
import javax.sound.sampled.SourceDataLine;
import java.util.Random;

// Old-computer sound effects, all generated with math (no sound files):
// power-on thunk, machine hum while booting, hard-drive seek clicks, and the logo "glare" shimmer.
public final class SoundFx {

    private static final float RATE = 22050f;
    private static final AudioFormat FORMAT = new AudioFormat(RATE, 16, 1, true, false);
    private static final Random RANDOM = new Random();

    // The hum runs in its own thread until stopHum() sets this to false
    private static volatile boolean humming = false;

    private SoundFx() {
    }

    // Low "thunk" of the power switch, then the fan spinning up
    public static void powerOn() {
        int n = (int) (RATE * 0.7);
        double[] wave = new double[n];
        double phase = 0;
        for (int i = 0; i < n; i++) {
            double t = i / RATE;
            // Thunk: short low boom that dies fast
            double thunk = Math.sin(2 * Math.PI * 55 * t) * Math.exp(-t * 18) * 0.9;
            // Spin-up: pitch glides from 40 Hz to 110 Hz
            double freq = 40 + 70 * Math.min(1, t / 0.6);
            phase += 2 * Math.PI * freq / RATE;
            double spin = Math.sin(phase) * 0.18 * Math.min(1, t / 0.2);
            wave[i] = thunk + spin + (RANDOM.nextDouble() - 0.5) * 0.04;
        }
        play(wave);
    }

    // Machine hum: low drone + soft fan noise, looping until stopHum()
    public static void startHum() {
        if (!Beep.enabled || humming) {
            return;
        }
        humming = true;
        Thread thread = new Thread(() -> {
            try (SourceDataLine line = AudioSystem.getSourceDataLine(FORMAT)) {
                line.open(FORMAT, 8192);
                line.start();
                int chunk = (int) (RATE * 0.1);
                long sample = 0;
                double noise = 0;
                double volume = 0;
                while (humming || volume > 0.001) {
                    byte[] bytes = new byte[chunk * 2];
                    for (int i = 0; i < chunk; i++, sample++) {
                        double t = sample / RATE;
                        // Fade in at start, fade out after stopHum()
                        volume += humming ? (1 - volume) * 0.0004 : -volume * 0.0008;
                        // Smoothed random noise sounds like air from a fan
                        noise = noise * 0.97 + (RANDOM.nextDouble() - 0.5) * 0.03;
                        double drone = Math.sin(2 * Math.PI * 110 * t) * 0.10
                                + Math.sin(2 * Math.PI * 220 * t) * 0.03;
                        writeSample(bytes, i, (drone + noise * 2.5) * 0.35 * volume);
                    }
                    line.write(bytes, 0, bytes.length);
                }
                line.drain();
            } catch (Exception ignored) {
                // no sound device
            }
        }, "hum");
        thread.setDaemon(true);
        thread.start();
    }

    public static void stopHum() {
        humming = false;
    }

    // Hard drive "seek": two or three tiny clicks
    public static void seek() {
        int n = (int) (RATE * 0.09);
        double[] wave = new double[n];
        int clicks = 2 + RANDOM.nextInt(2);
        for (int c = 0; c < clicks; c++) {
            int start = RANDOM.nextInt(n - 200);
            for (int i = 0; i < 120 && start + i < n; i++) {
                wave[start + i] += (RANDOM.nextDouble() - 0.5) * 0.7 * Math.exp(-i / 25.0);
            }
        }
        play(wave);
    }

    // Cup set down on the saucer: a short ceramic "clink"
    public static void clink() {
        int n = (int) (RATE * 0.35);
        double[] wave = new double[n];
        for (int i = 0; i < n; i++) {
            double t = i / RATE;
            wave[i] = (Math.sin(2 * Math.PI * 2350 * t) * 0.25
                    + Math.sin(2 * Math.PI * 3720 * t) * 0.12
                    + Math.sin(2 * Math.PI * 5100 * t) * 0.05) * Math.exp(-t * 14);
            // tiny tap at the very start
            if (i < 60) {
                wave[i] += (RANDOM.nextDouble() - 0.5) * 0.5 * (1 - i / 60.0);
            }
        }
        play(wave);
    }

    // The "glare": quick rising sparkle of high notes that rings out
    public static void glare() {
        int n = (int) (RATE * 0.9);
        double[] wave = new double[n];
        double[] notes = {1568, 2093, 2637, 3136, 4186};
        for (int k = 0; k < notes.length; k++) {
            int start = (int) (RATE * 0.05 * k);
            for (int i = start; i < n; i++) {
                double t = (i - start) / RATE;
                wave[i] += Math.sin(2 * Math.PI * notes[k] * t) * Math.exp(-t * 5) * 0.12;
            }
        }
        play(wave);
    }

    // Plays a finished sound on a background thread
    private static void play(double[] wave) {
        if (!Beep.enabled) {
            return;
        }
        Thread thread = new Thread(() -> {
            byte[] bytes = new byte[wave.length * 2];
            for (int i = 0; i < wave.length; i++) {
                writeSample(bytes, i, wave[i]);
            }
            try (SourceDataLine line = AudioSystem.getSourceDataLine(FORMAT)) {
                line.open(FORMAT);
                line.start();
                line.write(bytes, 0, bytes.length);
                line.drain();
            } catch (Exception ignored) {
                // no sound device
            }
        }, "sfx");
        thread.setDaemon(true);
        thread.start();
    }

    // Converts a value between -1 and 1 into two bytes of 16-bit audio
    private static void writeSample(byte[] bytes, int index, double value) {
        int s = (int) (Math.max(-1, Math.min(1, value)) * 32767);
        bytes[index * 2] = (byte) s;
        bytes[index * 2 + 1] = (byte) (s >> 8);
    }
}
