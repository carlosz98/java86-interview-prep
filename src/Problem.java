import java.util.ArrayList;
import java.util.List;

// One practice problem, loaded from a .txt file in the problems folder
public class Problem {

    public String id = "";
    public String track = "";
    public String trackName = "";
    public String title = "";
    public String difficulty = "";
    public String tags = "";
    public String source = "";
    public String leetcode = "";
    public String description = "";
    public String signature = "";
    public String starter = "";

    public final List<String> examples = new ArrayList<>();
    public final List<String> hints = new ArrayList<>();
    // Each test is {callExpression, expectedExpression}, e.g. {"factorial(5)", "120"}
    public final List<String[]> tests = new ArrayList<>();

    // LEARN mode: starter code with ___ blanks (or the bare signature if the file has none)
    public String learnStarter() {
        return starter.isBlank() ? interviewStarter() : starter;
    }

    // INTERVIEW mode: only the method signature
    public String interviewStarter() {
        return signature + " {\n    // your code here\n}\n";
    }

    // Joins the short lines of a paragraph so the panel can wrap them nicely.
    // Lines that start a list ("1)", "-") or are indented keep their own line.
    private static String reflow(String text) {
        StringBuilder sb = new StringBuilder();
        for (String line : text.trim().split("\n")) {
            boolean startsNewLine = line.isBlank()
                    || line.startsWith(" ")
                    || line.startsWith("-")
                    || (!line.isEmpty() && Character.isDigit(line.charAt(0)) && line.length() > 1
                        && (line.charAt(1) == ')' || line.charAt(1) == '.'));
            if (sb.length() > 0) {
                sb.append(startsNewLine ? "\n" : " ");
            }
            sb.append(line.isBlank() ? "" : line.trim());
        }
        return sb.toString();
    }

    // The text shown in the PROBLEM panel
    public String describe(String mode, boolean solved) {
        StringBuilder sb = new StringBuilder();
        sb.append("PROBLEM ").append(id).append("   [").append(difficulty).append("]");
        if (solved) {
            sb.append("   [SOLVED]");
        }
        sb.append("\n").append(title.toUpperCase()).append("\n\n");

        sb.append("TRACK ").append(track).append(": ").append(trackName).append("\n");
        if (!tags.isEmpty()) {
            sb.append("TAGS: ").append(tags).append("\n");
        }
        if (!source.isEmpty()) {
            sb.append("SOURCE: ").append(source).append("\n");
        }
        if (!leetcode.isEmpty()) {
            sb.append("LEETCODE: ").append(leetcode).append("\n");
        }

        sb.append("\n").append(reflow(description)).append("\n");

        if (!examples.isEmpty()) {
            sb.append("\nEXAMPLES\n");
            for (String example : examples) {
                sb.append("  ").append(example).append("\n");
            }
        }

        sb.append("\nSIGNATURE\n  ").append(signature).append("\n\n");
        sb.append("TESTS: ").append(tests.size()).append(" CHECKS RUN WHEN YOU PRESS F5\n\n");

        if (mode.equals("LEARN")) {
            sb.append("MODE LEARN: FILL IN THE ___ BLANKS.\nHINT (F2) ANY TIME.\n");
        } else {
            sb.append("MODE INTERVIEW: WRITE IT FROM SCRATCH.\nHINTS UNLOCK AFTER YOUR FIRST RUN.\n");
        }
        sb.append("WRITE ONLY THE METHOD(S): NO class, NO main().\n");
        return sb.toString();
    }
}
