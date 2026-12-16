import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;

// Loads every .txt problem file from the problems folder, sorted by file name
public class ProblemBank {

    private final List<Problem> problems = new ArrayList<>();

    public static ProblemBank load(File folder) {
        ProblemBank bank = new ProblemBank();
        File[] files = folder.listFiles((dir, name) -> name.toLowerCase().endsWith(".txt"));
        if (files == null) {
            return bank;
        }
        Arrays.sort(files, Comparator.comparing(File::getName));
        for (File file : files) {
            try {
                Problem p = parse(Files.readAllLines(file.toPath(), StandardCharsets.UTF_8));
                if (p.id.isEmpty()) {
                    p.id = file.getName();
                }
                bank.problems.add(p);
            } catch (IOException e) {
                System.err.println("Could not read " + file + ": " + e.getMessage());
            }
        }
        return bank;
    }

    // File format: "KEY: value" lines. DESCRIPTION: and STARTER: with nothing after
    // the colon read every following line until a line that says END.
    static Problem parse(List<String> lines) {
        Problem p = new Problem();
        for (int i = 0; i < lines.size(); i++) {
            String line = lines.get(i);
            if (line.isBlank() || line.startsWith("#")) {
                continue;
            }
            int colon = line.indexOf(':');
            if (colon < 0) {
                continue;
            }
            String key = line.substring(0, colon).trim().toUpperCase();
            String value = line.substring(colon + 1).trim();

            // Multi-line block
            if (value.isEmpty() && (key.equals("DESCRIPTION") || key.equals("STARTER"))) {
                StringBuilder block = new StringBuilder();
                i++;
                while (i < lines.size() && !lines.get(i).trim().equals("END")) {
                    block.append(lines.get(i)).append('\n');
                    i++;
                }
                value = block.toString();
            }

            switch (key) {
                case "ID": p.id = value; break;
                case "TRACK": p.track = value; break;
                case "TRACKNAME": p.trackName = value; break;
                case "TITLE": p.title = value; break;
                case "DIFFICULTY": p.difficulty = value.toUpperCase(); break;
                case "TAGS": p.tags = value.toUpperCase(); break;
                case "SOURCE": p.source = value; break;
                case "LEETCODE": p.leetcode = value; break;
                case "DESCRIPTION": p.description = value; break;
                case "SIGNATURE": p.signature = value; break;
                case "STARTER": p.starter = value; break;
                case "EXAMPLE": p.examples.add(value); break;
                case "HINT": p.hints.add(value); break;
                case "TEST":
                    // "call => expected"
                    int arrow = value.lastIndexOf("=>");
                    if (arrow > 0) {
                        p.tests.add(new String[] {value.substring(0, arrow).trim(), value.substring(arrow + 2).trim()});
                    }
                    break;
                default:
                    break;
            }
        }
        return p;
    }

    public int size() {
        return problems.size();
    }

    public Problem get(int index) {
        return problems.get(index);
    }

    public List<Problem> all() {
        return problems;
    }

    // Position of a problem in the list, or -1 if there's no such id
    public int indexOf(String id) {
        for (int i = 0; i < problems.size(); i++) {
            if (problems.get(i).id.equalsIgnoreCase(id)) {
                return i;
            }
        }
        return -1;
    }

    // Track ids in the order they first appear, e.g. ["1", "2", "3", "4"]
    public List<String> tracks() {
        List<String> tracks = new ArrayList<>();
        for (Problem p : problems) {
            if (!tracks.contains(p.track)) {
                tracks.add(p.track);
            }
        }
        return tracks;
    }

    public String trackName(String track) {
        for (Problem p : problems) {
            if (p.track.equals(track)) {
                return p.trackName;
            }
        }
        return "";
    }

    // Positions (in the full list) of every problem in one track
    public List<Integer> indexesInTrack(String track) {
        List<Integer> result = new ArrayList<>();
        for (int i = 0; i < problems.size(); i++) {
            if (problems.get(i).track.equals(track)) {
                result.add(i);
            }
        }
        return result;
    }

    // A track unlocks once every problem in the track before it is solved
    public boolean isTrackUnlocked(String track, Progress progress) {
        List<String> tracks = tracks();
        int k = tracks.indexOf(track);
        if (k <= 0) {
            return true;
        }
        for (int i : indexesInTrack(tracks.get(k - 1))) {
            if (!progress.isSolved(problems.get(i).id)) {
                return false;
            }
        }
        return true;
    }
}
