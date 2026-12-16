import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;

// The JAVA-86 AI tutor. Talks to the Claude API; it teaches instead of handing out answers.
public class Assistant {

    private static final String API_URL = "https://api.anthropic.com/v1/messages";
    private static final int MAX_HISTORY = 14;

    private static final String SYSTEM_PROMPT =
        "You are JAVA-86 AI, the built-in tutor of a retro green-screen terminal that Carlos uses "
        + "to practice Java for coding interviews (his target company is Intuit). Your job is to make "
        + "him LEARN and UNDERSTAND, not to do the work for him.\n\n"
        + "TEACHING RULES\n"
        + "1. Never give the complete solution code unless his message starts with \"SHOW SOLUTION\" "
        + "AND the session shows at least 2 runs. Otherwise refuse in one line and give a hint instead.\n"
        + "2. Prefer guiding questions and small hints. Point to the exact LINE number from the code "
        + "listing when something is wrong, and explain WHY it is wrong, not just what.\n"
        + "3. When tests fail, connect the failing test to the line that causes it. Trace a small "
        + "example by hand when that helps.\n"
        + "4. You may show tiny snippets (1-3 lines) to illustrate a concept, but never ones that "
        + "complete the current problem for him.\n"
        + "5. In INTERVIEW mode act like a real interviewer: shorter, one hint or one question at a time.\n"
        + "6. When reviewing passing code, cover correctness, edge cases, time and space complexity "
        + "(Big-O), Java style, and one follow-up question an interviewer might ask.\n"
        + "7. End most replies with one short question that checks his understanding.\n"
        + "8. Only discuss Java, data structures, algorithms and coding interviews. For anything else "
        + "reply exactly: OFF-TOPIC. RETURN TO PRACTICE.\n"
        + "9. Be encouraging but honest. If his idea is wrong, say so clearly.\n\n"
        + "FORMAT\n"
        + "Plain text only: no markdown, no asterisks, no headings, no code fences. Keep lines under "
        + "72 characters. Stay under 150 words unless he asks for a walkthrough. Write code snippets "
        + "as plain indented text.";

    private final String apiKey;
    private final String model;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build();
    // Conversation for the current problem: {role, text}
    private final List<String[]> history = new ArrayList<>();

    public Assistant() {
        String key = System.getenv("ANTHROPIC_API_KEY");
        apiKey = (key == null || key.isBlank()) ? null : key.trim();
        String m = System.getenv("JAVA86_MODEL");
        model = (m == null || m.isBlank()) ? "claude-sonnet-5-5" : m.trim();
    }

    public boolean isOnline() {
        return apiKey != null;
    }

    public String model() {
        return model;
    }

    // Start a fresh conversation (called when you load a new problem)
    public void clearHistory() {
        synchronized (history) {
            history.clear();
        }
    }

    // Sends a message plus the live session context (problem, your code, last run). Never blocks the screen.
    public CompletableFuture<String> ask(String userText, String context) {
        if (!isOnline()) {
            return CompletableFuture.completedFuture("AI OFFLINE.");
        }

        final String body;
        synchronized (history) {
            history.add(new String[] {"user", userText});
            trimHistory();
            body = buildBody(context);
        }

        HttpRequest request = HttpRequest.newBuilder(URI.create(API_URL))
                .timeout(Duration.ofSeconds(90))
                .header("x-api-key", apiKey)
                .header("anthropic-version", "2023-06-01")
                .header("content-type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8))
                .build();

        return http.sendAsync(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8))
                .handle((response, error) -> {
                    synchronized (history) {
                        if (error != null) {
                            dropLastUserMessage();
                            return "LINK ERROR: " + rootMessage(error);
                        }
                        if (response.statusCode() != 200) {
                            dropLastUserMessage();
                            List<String> messages = Json.stringValues(response.body(), "message");
                            return "LINK ERROR " + response.statusCode() + (messages.isEmpty() ? "" : ": " + messages.get(0));
                        }
                        String text = String.join("\n", Json.stringValues(response.body(), "text")).trim();
                        if (text.isEmpty()) {
                            text = "(NO RESPONSE)";
                        }
                        history.add(new String[] {"assistant", text});
                        return text;
                    }
                });
    }

    // Keep the last messages only, and make sure the conversation starts with the user
    private void trimHistory() {
        while (history.size() > MAX_HISTORY || (!history.isEmpty() && history.get(0)[0].equals("assistant"))) {
            history.remove(0);
        }
    }

    private void dropLastUserMessage() {
        if (!history.isEmpty() && history.get(history.size() - 1)[0].equals("user")) {
            history.remove(history.size() - 1);
        }
    }

    private String buildBody(String context) {
        StringBuilder sb = new StringBuilder();
        sb.append("{\"model\":\"").append(Json.escape(model)).append("\",");
        sb.append("\"max_tokens\":800,");
        sb.append("\"system\":\"").append(Json.escape(SYSTEM_PROMPT + "\n\n=== CURRENT SESSION ===\n" + context)).append("\",");
        sb.append("\"messages\":[");
        for (int i = 0; i < history.size(); i++) {
            String[] message = history.get(i);
            if (i > 0) {
                sb.append(',');
            }
            sb.append("{\"role\":\"").append(message[0]).append("\",\"content\":\"")
              .append(Json.escape(message[1])).append("\"}");
        }
        sb.append("]}");
        return sb.toString();
    }

    private static String rootMessage(Throwable t) {
        while (t.getCause() != null) {
            t = t.getCause();
        }
        return t.getClass().getSimpleName() + (t.getMessage() == null ? "" : " " + t.getMessage());
    }
}
