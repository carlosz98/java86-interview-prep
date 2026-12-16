import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Properties;

// User settings, saved in <your home folder>/.java86/settings.properties
public class Settings {

    public String phosphor = "GREEN";
    public boolean glow = true;
    public boolean sound = true;
    public boolean locks = true;

    private final Path file = Paths.get(System.getProperty("user.home"), ".java86", "settings.properties");

    public static Settings load() {
        Settings s = new Settings();
        Properties props = new Properties();
        if (Files.exists(s.file)) {
            try (InputStream in = Files.newInputStream(s.file)) {
                props.load(in);
            } catch (IOException ignored) {
                // use defaults
            }
        }
        s.phosphor = props.getProperty("phosphor", "GREEN");
        s.glow = Boolean.parseBoolean(props.getProperty("glow", "true"));
        s.sound = Boolean.parseBoolean(props.getProperty("sound", "true"));
        s.locks = Boolean.parseBoolean(props.getProperty("locks", "true"));
        return s;
    }

    public void save() {
        Properties props = new Properties();
        props.setProperty("phosphor", phosphor);
        props.setProperty("glow", String.valueOf(glow));
        props.setProperty("sound", String.valueOf(sound));
        props.setProperty("locks", String.valueOf(locks));
        try {
            Files.createDirectories(file.getParent());
            try (OutputStream out = Files.newOutputStream(file)) {
                props.store(out, "JAVA-86 settings");
            }
        } catch (IOException ignored) {
            // settings just won't persist this time
        }
    }

    // Push the settings into the classes that use them
    public void apply() {
        Theme.setPhosphor(phosphor);
        GlowTextArea.glowEnabled = glow;
        Beep.enabled = sound;
    }
}
