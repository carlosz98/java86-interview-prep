import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

// Remembers your results per problem, in <your home folder>/.java86/progress.txt
public class Progress {

    // One problem's best results
    public static class Record {
        public int stars = 0;          // 0 = not solved yet, 1-3 = solved
        public int bestSeconds = -1;   // fastest solve, -1 = unknown
        public int runs = 0;           // every RUN ever made on this problem
        public int hints = 0;          // every hint ever used on this problem
    }

    private final Path file;
    private final Map<String, Record> records = new TreeMap<>();
    private String lastId = "";

    private Progress(Path file) {
        this.file = file;
    }

    // File lines look like: 1.2,3,74,2,0   (id, stars, bestSeconds, runs, hints)
    public static Progress load() {
        Path folder = Paths.get(System.getProperty("user.home"), ".java86");
        Progress progress = new Progress(folder.resolve("progress.txt"));
        try {
            if (Files.exists(progress.file)) {
                for (String line : Files.readAllLines(progress.file, StandardCharsets.UTF_8)) {
                    line = line.trim();
                    if (line.isEmpty()) {
                        continue;
                    }
                    if (line.startsWith("LAST:")) {
                        progress.lastId = line.substring(5);
                        continue;
                    }
                    String[] f = line.split(",");
                    Record r = new Record();
                    // Old v1 files only had the id, which means "solved"
                    r.stars = f.length > 1 ? parse(f[1]) : 1;
                    r.bestSeconds = f.length > 2 ? parse(f[2]) : -1;
                    r.runs = f.length > 3 ? parse(f[3]) : 0;
                    r.hints = f.length > 4 ? parse(f[4]) : 0;
                    progress.records.put(f[0], r);
                }
            }
        } catch (IOException ignored) {
            // Start fresh if the file can't be read
        }
        return progress;
    }

    private static int parse(String s) {
        try {
            return Integer.parseInt(s.trim());
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    // Returns the record, or null if you never touched this problem
    public Record get(String id) {
        return records.get(id);
    }

    private Record getOrCreate(String id) {
        return records.computeIfAbsent(id, k -> new Record());
    }

    public boolean isSolved(String id) {
        Record r = records.get(id);
        return r != null && r.stars > 0;
    }

    public int stars(String id) {
        Record r = records.get(id);
        return r == null ? 0 : r.stars;
    }

    public String lastId() {
        return lastId;
    }

    public void setLast(String id) {
        lastId = id;
        save();
    }

    public void addRun(String id) {
        getOrCreate(id).runs++;
        save();
    }

    public void addHint(String id) {
        getOrCreate(id).hints++;
        save();
    }

    // Keeps your BEST stars and FASTEST time
    public void markSolved(String id, int stars, int seconds) {
        Record r = getOrCreate(id);
        r.stars = Math.max(r.stars, stars);
        if (seconds >= 0 && (r.bestSeconds < 0 || seconds < r.bestSeconds)) {
            r.bestSeconds = seconds;
        }
        save();
    }

    public void reset() {
        records.clear();
        lastId = "";
        save();
    }

    private void save() {
        List<String> lines = new ArrayList<>();
        for (Map.Entry<String, Record> e : records.entrySet()) {
            Record r = e.getValue();
            lines.add(e.getKey() + "," + r.stars + "," + r.bestSeconds + "," + r.runs + "," + r.hints);
        }
        if (!lastId.isEmpty()) {
            lines.add("LAST:" + lastId);
        }
        try {
            Files.createDirectories(file.getParent());
            Files.write(file, lines, StandardCharsets.UTF_8);
        } catch (IOException ignored) {
            // Progress just won't persist this time
        }
    }
}
