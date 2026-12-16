import java.util.ArrayList;
import java.util.List;

// Tiny JSON helpers, so the project needs no external libraries
public final class Json {

    private Json() {
    }

    // Makes a Java string safe to put inside JSON quotes
    public static String escape(String s) {
        StringBuilder sb = new StringBuilder(s.length() + 16);
        for (char c : s.toCharArray()) {
            switch (c) {
                case '"': sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                default:
                    if (c < 0x20) {
                        sb.append(String.format("\\u%04x", (int) c));
                    } else {
                        sb.append(c);
                    }
            }
        }
        return sb.toString();
    }

    // Finds every "key": "string value" pair in the JSON and returns the decoded values
    public static List<String> stringValues(String json, String key) {
        List<String> values = new ArrayList<>();
        String needle = "\"" + key + "\"";
        int from = 0;
        while (true) {
            int k = json.indexOf(needle, from);
            if (k < 0) {
                break;
            }
            int i = skipSpaces(json, k + needle.length());
            // Must be a key (followed by a colon), not a value like "type":"text"
            if (i >= json.length() || json.charAt(i) != ':') {
                from = k + 1;
                continue;
            }
            i = skipSpaces(json, i + 1);
            if (i >= json.length() || json.charAt(i) != '"') {
                from = i;
                continue;
            }
            i++;

            StringBuilder sb = new StringBuilder();
            while (i < json.length()) {
                char c = json.charAt(i);
                if (c == '"') {
                    break;
                }
                if (c == '\\' && i + 1 < json.length()) {
                    char n = json.charAt(++i);
                    switch (n) {
                        case 'n': sb.append('\n'); break;
                        case 't': sb.append('\t'); break;
                        case 'r': sb.append('\r'); break;
                        case 'b': sb.append('\b'); break;
                        case 'f': sb.append('\f'); break;
                        case 'u':
                            if (i + 4 < json.length()) {
                                sb.append((char) Integer.parseInt(json.substring(i + 1, i + 5), 16));
                                i += 4;
                            }
                            break;
                        default: sb.append(n);
                    }
                } else {
                    sb.append(c);
                }
                i++;
            }
            values.add(sb.toString());
            from = i + 1;
        }
        return values;
    }

    private static int skipSpaces(String s, int i) {
        while (i < s.length() && Character.isWhitespace(s.charAt(i))) {
            i++;
        }
        return i;
    }
}
