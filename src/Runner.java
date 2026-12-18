import javax.tools.Diagnostic;
import javax.tools.DiagnosticCollector;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileObject;
import javax.tools.StandardJavaFileManager;
import javax.tools.ToolProvider;
import java.io.BufferedReader;
import java.io.File;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

// Wraps your method(s) in a test class, compiles it, runs every test, and reports PASS / FAIL
public final class Runner {

    private static final String MARK = "@@J86|";
    // Lines added above your code in the generated file (import + class line)
    private static final int HEADER_LINES = 2;
    private static final int TIMEOUT_SECONDS = 4;
    private static final Pattern CLASS_DECL = Pattern.compile("\\bclass\\s+\\w+");
    private static final Pattern MAIN_DECL = Pattern.compile("static\\s+void\\s+main\\s*\\(");

    private static Boolean compilerCache;

    private Runner() {
    }

    // Everything the console and the AI need to know about one run
    public static class Result {
        public boolean compiled = true;
        // True when a quick check failed before compiling (blanks, class, main): not counted as a run
        public boolean precheckFailed = false;
        public String compileErrors = "";
        public final List<String> report = new ArrayList<>();
        public String userOutput = "";
        public int passed;
        public int total;
        public boolean timedOut;

        public boolean allPassed() {
            return compiled && !timedOut && total > 0 && passed == total;
        }

        public String summary() {
            if (!compiled) {
                return "DID NOT COMPILE:\n" + compileErrors;
            }
            StringBuilder sb = new StringBuilder();
            for (String line : report) {
                sb.append(line).append('\n');
            }
            if (timedOut) {
                sb.append("TIMED OUT after ").append(TIMEOUT_SECONDS)
                  .append("s (infinite loop/recursion, or too slow)\n");
            }
            sb.append("PASSED ").append(passed).append("/").append(total).append('\n');
            if (!userOutput.isBlank()) {
                sb.append("PRINTED OUTPUT:\n").append(userOutput);
            }
            return sb.toString();
        }
    }

    public static boolean compilerAvailable() {
        if (compilerCache == null) {
            boolean found = ToolProvider.getSystemJavaCompiler() != null;
            if (!found) {
                try {
                    Process p = new ProcessBuilder("javac", "-version").redirectErrorStream(true).start();
                    found = p.waitFor(10, TimeUnit.SECONDS) && p.exitValue() == 0;
                } catch (Exception ignored) {
                    found = false;
                }
            }
            compilerCache = found;
        }
        return compilerCache;
    }

    public static Result run(Problem problem, String userCode) throws IOException, InterruptedException {
        Result result = new Result();
        result.total = problem.tests.size();

        // Quick checks with friendly messages before compiling
        result.precheckFailed = true;
        if (userCode.contains("___")) {
            return fail(result, "YOUR CODE STILL HAS ___ BLANKS. REPLACE EVERY ___ FIRST.");
        }
        if (CLASS_DECL.matcher(userCode).find()) {
            return fail(result, "WRITE ONLY THE METHOD(S). REMOVE THE class DECLARATION.");
        }
        if (MAIN_DECL.matcher(userCode).find()) {
            return fail(result, "REMOVE main(). THE TESTS CALL YOUR METHOD DIRECTLY.");
        }
        if (result.total == 0) {
            return fail(result, "THIS PROBLEM FILE HAS NO TEST: LINES.");
        }
        result.precheckFailed = false;

        Path folder = Files.createTempDirectory("java86-");
        try {
            Path source = folder.resolve("Solution.java");
            Files.write(source, buildSource(problem, userCode).getBytes(StandardCharsets.UTF_8));

            int userLines = userCode.split("\n", -1).length;
            String errors = compile(source, folder, userLines, problem);
            if (errors != null) {
                return fail(result, errors);
            }

            execute(folder, problem, result);
            return result;
        } finally {
            deleteQuietly(folder);
        }
    }

    private static Result fail(Result result, String message) {
        result.compiled = false;
        result.compileErrors = message;
        return result;
    }

    // Ready-made ListNode class (int val, ListNode next) plus ListNode.of(1, 2, 3) for tests
    private static final String LISTNODE = ""
        + "    static class ListNode {\n"
        + "        int val;\n"
        + "        ListNode next;\n"
        + "        ListNode() { }\n"
        + "        ListNode(int val) { this.val = val; }\n"
        + "        ListNode(int val, ListNode next) { this.val = val; this.next = next; }\n"
        + "        static ListNode of(int... values) {\n"
        + "            ListNode dummy = new ListNode(0);\n"
        + "            ListNode tail = dummy;\n"
        + "            for (int v : values) { tail.next = new ListNode(v); tail = tail.next; }\n"
        + "            return dummy.next;\n"
        + "        }\n"
        + "        public String toString() {\n"
        + "            StringBuilder sb = new StringBuilder(\"[\");\n"
        + "            ListNode n = this;\n"
        + "            int count = 0;\n"
        + "            while (n != null && count < 1000) {\n"
        + "                if (count > 0) sb.append(\", \");\n"
        + "                sb.append(n.val);\n"
        + "                n = n.next;\n"
        + "                count++;\n"
        + "            }\n"
        + "            if (n != null) sb.append(\", ... (cycle?)\");\n"
        + "            return sb.append(\"]\").toString();\n"
        + "        }\n"
        + "    }\n"
        ;

    private static boolean needsListNode(Problem problem, String userCode) {
        StringBuilder all = new StringBuilder(userCode).append(' ').append(problem.signature);
        for (String[] test : problem.tests) {
            all.append(' ').append(test[0]).append(' ').append(test[1]);
        }
        boolean mentioned = Pattern.compile("\\bListNode\\b").matcher(all).find();
        boolean ownClass = Pattern.compile("class\\s+ListNode\\b").matcher(userCode).find();
        return mentioned && !ownClass;
    }

    // Builds: import java.util.*; public class Solution { <your code> <helpers> <main with tests> }
    private static String buildSource(Problem problem, String userCode) {
        StringBuilder sb = new StringBuilder();
        sb.append("import java.util.*;\n");
        sb.append("public class Solution {\n");
        sb.append(userCode).append("\n");

        // Linked-list problems get a ListNode class for free (unless you wrote your own)
        if (needsListNode(problem, userCode)) {
            sb.append(LISTNODE);
        }

        // Turns any value (including arrays) into comparable text
        sb.append("    static String j86Norm(Object o) {\n");
        sb.append("        if (o == null) return \"null\";\n");
        sb.append("        if (o instanceof int[]) return Arrays.toString((int[]) o);\n");
        sb.append("        if (o instanceof long[]) return Arrays.toString((long[]) o);\n");
        sb.append("        if (o instanceof double[]) return Arrays.toString((double[]) o);\n");
        sb.append("        if (o instanceof char[]) return Arrays.toString((char[]) o);\n");
        sb.append("        if (o instanceof boolean[]) return Arrays.toString((boolean[]) o);\n");
        sb.append("        if (o instanceof Object[]) return Arrays.deepToString((Object[]) o);\n");
        sb.append("        return String.valueOf(o);\n");
        sb.append("    }\n");

        // Shows strings in quotes so "" and spaces are visible
        sb.append("    static String j86Show(Object o) {\n");
        sb.append("        if (o instanceof String) return \"\\\"\" + o + \"\\\"\";\n");
        sb.append("        if (o instanceof Character) return \"'\" + o + \"'\";\n");
        sb.append("        return j86Norm(o);\n");
        sb.append("    }\n");

        sb.append("    public static void main(String[] j86Args) {\n");
        for (int i = 0; i < problem.tests.size(); i++) {
            String call = problem.tests.get(i)[0];
            String expected = problem.tests.get(i)[1];
            sb.append("        {\n");
            sb.append("            Object j86Exp = (").append(expected).append(");\n");
            sb.append("            try {\n");
            sb.append("                Object j86Got = (").append(call).append(");\n");
            sb.append("                boolean j86Ok = j86Norm(j86Got).equals(j86Norm(j86Exp));\n");
            sb.append("                System.out.println(\"").append(MARK)
              .append("\" + (j86Ok ? \"PASS\" : \"FAIL\") + \"|").append(i)
              .append("|\" + j86Show(j86Exp) + \"|\" + j86Show(j86Got));\n");
            sb.append("            } catch (Throwable j86T) {\n");
            sb.append("                System.out.println(\"").append(MARK).append("ERROR|").append(i)
              .append("|\" + j86Show(j86Exp) + \"|\" + j86T);\n");
            sb.append("            }\n");
            sb.append("        }\n");
        }
        sb.append("        System.out.flush();\n");
        sb.append("    }\n");
        sb.append("}\n");
        return sb.toString();
    }

    // Returns null on success, or readable error text with line numbers matching YOUR editor
    private static String compile(Path source, Path folder, int userLines, Problem problem) throws IOException {
        JavaCompiler compiler = ToolProvider.getSystemJavaCompiler();
        if (compiler == null) {
            return compileWithJavac(source, folder);
        }

        DiagnosticCollector<JavaFileObject> diagnostics = new DiagnosticCollector<>();
        try (StandardJavaFileManager files = compiler.getStandardFileManager(diagnostics, Locale.ENGLISH, StandardCharsets.UTF_8)) {
            Iterable<? extends JavaFileObject> units = files.getJavaFileObjects(source.toFile());
            List<String> options = Arrays.asList("-d", folder.toString(), "-nowarn", "-Xlint:none");
            Boolean ok = compiler.getTask(null, files, diagnostics, options, null, units).call();
            if (Boolean.TRUE.equals(ok)) {
                return null;
            }
        }

        StringBuilder sb = new StringBuilder();
        boolean harnessError = false;
        // A Set skips repeats (the same mistake can show up once per test call)
        Set<String> seenMessages = new LinkedHashSet<>();
        for (Diagnostic<? extends JavaFileObject> d : diagnostics.getDiagnostics()) {
            if (d.getKind() != Diagnostic.Kind.ERROR) {
                continue;
            }
            long line = d.getLineNumber() - HEADER_LINES;
            String message = String.join(" / ", d.getMessage(Locale.ENGLISH).trim().split("\\s*\\n\\s*"));
            if (line >= 1 && line <= userLines) {
                seenMessages.add("LINE " + line + ": " + message);
            } else {
                // The error is in a test call, usually a wrong method name, parameters or return type
                harnessError = true;
                seenMessages.add("TEST CALL: " + message);
            }
        }
        for (String m : seenMessages) {
            sb.append(m).append('\n');
        }
        if (harnessError) {
            sb.append("HINT: YOUR METHOD MUST MATCH  ").append(problem.signature).append('\n');
        }
        return sb.length() == 0 ? "COMPILE FAILED." : sb.toString();
    }

    // Fallback when running on a JRE without the built-in compiler
    private static String compileWithJavac(Path source, Path folder) {
        try {
            ProcessBuilder pb = new ProcessBuilder("javac", "-nowarn", "-d", folder.toString(), source.toString());
            pb.redirectErrorStream(true);
            Process process = pb.start();
            String output = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            if (!process.waitFor(30, TimeUnit.SECONDS)) {
                process.destroyForcibly();
                return "COMPILER TIMED OUT.";
            }
            return process.exitValue() == 0 ? null : output.replace(source.toString(), "Solution.java");
        } catch (IOException | InterruptedException e) {
            return "NO JAVA COMPILER FOUND. INSTALL A JDK 17+ (NOT JUST A JRE) AND RESTART.";
        }
    }

    // Runs the compiled class in a separate JVM with a time limit
    private static void execute(Path folder, Problem problem, Result result) throws IOException, InterruptedException {
        ProcessBuilder pb = new ProcessBuilder(javaExecutable(), "-cp", folder.toString(), "Solution");
        pb.redirectErrorStream(true);
        Process process = pb.start();

        List<String> lines = Collections.synchronizedList(new ArrayList<>());
        Thread reader = new Thread(() -> {
            try (BufferedReader br = new BufferedReader(new InputStreamReader(process.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) {
                    if (lines.size() < 2000) {
                        lines.add(line);
                    }
                }
            } catch (IOException ignored) {
                // process was killed
            }
        });
        reader.setDaemon(true);
        reader.start();

        if (!process.waitFor(TIMEOUT_SECONDS, TimeUnit.SECONDS)) {
            process.destroyForcibly();
            result.timedOut = true;
        }
        reader.join(1000);

        boolean[] seen = new boolean[problem.tests.size()];
        StringBuilder userOut = new StringBuilder();
        synchronized (lines) {
            for (String line : lines) {
                // Skip JVM startup notices (they are not your output)
                if (line.startsWith("Picked up ")) {
                    continue;
                }
                int at = line.indexOf(MARK);
                if (at < 0) {
                    appendLimited(userOut, line);
                    continue;
                }
                // Text printed by your code right before the marker (print without newline)
                if (at > 0) {
                    appendLimited(userOut, line.substring(0, at));
                }

                String[] f = line.substring(at + MARK.length()).split("\\|", 4);
                if (f.length < 4) {
                    continue;
                }
                int i;
                try {
                    i = Integer.parseInt(f[1]);
                } catch (NumberFormatException e) {
                    continue;
                }
                if (i < 0 || i >= seen.length) {
                    continue;
                }
                seen[i] = true;
                String call = problem.tests.get(i)[0];
                switch (f[0]) {
                    case "PASS":
                        result.passed++;
                        result.report.add("TEST " + (i + 1) + "  PASS   " + call + " -> " + f[3]);
                        break;
                    case "FAIL":
                        result.report.add("TEST " + (i + 1) + "  FAIL   " + call + "  EXPECTED " + f[2] + ", GOT " + f[3]);
                        break;
                    default:
                        result.report.add("TEST " + (i + 1) + "  ERROR  " + call + "  EXPECTED " + f[2] + ", THREW " + f[3]);
                        break;
                }
            }
        }
        for (int i = 0; i < seen.length; i++) {
            if (!seen[i]) {
                result.report.add("TEST " + (i + 1) + "  NOT RUN " + problem.tests.get(i)[0]);
            }
        }
        result.userOutput = userOut.toString();
    }

    private static void appendLimited(StringBuilder sb, String line) {
        if (sb.length() < 4000) {
            sb.append(line).append('\n');
        }
    }

    private static String javaExecutable() {
        return Paths.get(System.getProperty("java.home"), "bin", "java").toString();
    }

    private static void deleteQuietly(Path folder) {
        try (var walk = Files.walk(folder)) {
            walk.sorted(Comparator.reverseOrder()).map(Path::toFile).forEach(File::delete);
        } catch (IOException ignored) {
            // temp files are cleaned up by the OS eventually
        }
    }

    public static int timeoutSeconds() {
        return TIMEOUT_SECONDS;
    }
}
