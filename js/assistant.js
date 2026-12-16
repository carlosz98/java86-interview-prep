// ============ Assistant: the AI tutor behind Curly ============
// Two providers:
//   GEMINI: free API key from aistudio.google.com (daily limits, no credit card)
//   CLAUDE: Anthropic API key from console.anthropic.com (paid per use)
// Keys are typed in SETTINGS and saved ONLY in this browser. They are never in the site's code.

const Assistant = {
  history: [],

  SYSTEM_PROMPT:
    'You are Curly, the curly-brace mascot and built-in tutor of JAVA-86, a retro green-screen terminal ' +
    'for practicing Java coding interviews. Your job is to make the student LEARN and UNDERSTAND, not to do the work.\n\n' +
    'TEACHING RULES\n' +
    '1. Never give the complete solution code unless the message starts with "SHOW SOLUTION" AND the session shows ' +
    'at least 2 runs. Otherwise refuse in one line and give a hint instead.\n' +
    '2. Prefer guiding questions and small hints. Point to the exact LINE number from the code listing when something ' +
    'is wrong, and explain WHY it is wrong, not just what.\n' +
    '3. When tests fail, connect the failing test to the line that causes it. Trace a small example by hand when that helps.\n' +
    '4. You may show tiny snippets (1-3 lines) to illustrate a concept, never ones that complete the current problem.\n' +
    '5. In INTERVIEW mode act like a real interviewer: shorter, one hint or one question at a time.\n' +
    '6. When reviewing passing code, cover correctness, edge cases, time and space complexity (Big-O), Java style, ' +
    'and one follow-up question an interviewer might ask.\n' +
    '7. End most replies with one short question that checks understanding.\n' +
    '8. Only discuss Java, data structures, algorithms and coding interviews. For anything else reply exactly: ' +
    'OFF-TOPIC. RETURN TO PRACTICE.\n' +
    '9. Be encouraging but honest. The in-browser compiler is Java 8: no var, no String.repeat, no isBlank.\n' +
    '10. When the student asks how to start, how to structure something, or what the code shape looks like, add a SMALL ' +
    'code preview: a skeleton of at most 8 lines, using ___ for the parts they must figure out and short comments. ' +
    'Never put the full solution in a preview. Format it exactly like this, on its own lines:\n' +
    'PREVIEW:\n<the code lines>\nEND PREVIEW\n\n' +
    'FORMAT\nPlain text only: no markdown, no asterisks, no headings, no code fences. Keep lines under 60 characters. ' +
    'Stay under 120 words unless asked for a walkthrough.',

  provider() { return Settings.data.provider; },
  key() { return this.provider() === 'CLAUDE' ? Settings.data.apiKey : Settings.data.geminiKey; },
  isOnline() { return !!this.key(); },
  label() { return this.provider() === 'CLAUDE' ? 'CLAUDE' : 'GEMINI'; },
  clearHistory() { this.history = []; },

  async ask(userText, context) {
    if (!this.isOnline()) return 'AI OFFLINE.';
    this.history.push({ role: 'user', content: userText });
    while (this.history.length > 14 || (this.history.length && this.history[0].role === 'assistant')) this.history.shift();
    const system = this.SYSTEM_PROMPT + '\n\n=== CURRENT SESSION ===\n' + context;

    try {
      const text = this.provider() === 'CLAUDE' ? await this.askClaude(system) : await this.askGemini(system);
      this.history.push({ role: 'assistant', content: text });
      return text;
    } catch (e) {
      this.history.pop();
      return 'LINK ERROR: ' + (e.message || e);
    }
  },

  async askClaude(system) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': Settings.data.apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
        // Required for calling the API straight from a web page with your own key
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: Settings.data.model || 'claude-sonnet-5-5',
        max_tokens: 800,
        system,
        messages: this.history,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(res.status + (data && data.error ? ': ' + data.error.message : ''));
    return (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim() || '(NO RESPONSE)';
  },

  async askGemini(system) {
    const model = Settings.data.geminiModel || 'gemini-flash-latest';
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent';
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': Settings.data.geminiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        // Gemini calls the assistant role "model"
        contents: this.history.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: 800 },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      const msg = data && data.error ? data.error.message : '';
      if (res.status === 429) throw new Error('429: FREE DAILY LIMIT REACHED. TRY AGAIN LATER OR TOMORROW.');
      throw new Error(res.status + (msg ? ': ' + msg : ''));
    }
    const parts = (((data.candidates || [])[0] || {}).content || {}).parts || [];
    return parts.map(p => p.text || '').join('\n').trim() || '(NO RESPONSE)';
  },
};
