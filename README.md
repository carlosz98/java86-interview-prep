# JAVA-86 Interview Terminal

A retro green-screen practice terminal for Java coding interviews. It has an 80s boot sequence, a CRT glow, Programiz-style tracks with LeetCode-style problems, a built-in compiler with tests, and an AI tutor that teaches you instead of solving the problems for you.

```
JAVA-86 BIOS v1.0    (C) 1986 CARLOS Z. SYSTEMS
MEMORY TEST ......... 640K OK
PROBLEM BANK ........ 11 FOUND
ASSISTANT LINK ...... ONLINE
```

## Play it live (no install)

**https://carlosz98.github.io/java86-interview-prep/**

The web version runs entirely in your browser:
- **Same look and flow:** the CRT look, boot sounds and coffee cup, menus, stars and track locks.
- **Real Java compiler:** `javac` runs inside the page thanks to [CheerpJ](https://cheerpj.com), a Java Virtual Machine for the browser.
- **Curly**, the `{•‿•}` tutor mascot, reacts to your runs and explains errors.
  - **Free full AI:** paste a free Gemini key from [aistudio.google.com](https://aistudio.google.com) in SETTINGS. No credit card is needed, and the free tier has daily limits.
  - **Or Claude:** paste an Anthropic key from console.anthropic.com (paid per use).
  - **Without any key:** Curly still gives offline tips: plain-English compile errors, base-case and timeout advice, and built-in hints.
  - Keys are stored only in your browser and sent only to that AI provider's API.

Notes for the web version:
- The in-browser compiler is **Java 8**, so you can't use `var`, `String.repeat` or `isBlank`.
- The first run takes a few seconds while the Java runtime loads, and the first visit downloads a large compiler file (about 18 MB).
- Your progress, settings and code are saved in your browser (localStorage).
- It's built for desktop browsers with a keyboard. F5 is rebound to RUN; Ctrl+Enter also works.

The web version is `index.html`, `css/` and `js/` at the top of the repo (plain HTML/CSS/JS, no build step). It reads the **same** `problems/` folder as the desktop app. When you add a problem `.txt` file, also add its file name to `problems/index.json` so the website loads it.

Built with CheerpJ: free for personal and non-commercial open-source projects under its Community licence. `tools.jar` is the OpenJDK 8 compiler (GPLv2 with Classpath Exception), taken from CheerpJ's open-source JavaFiddle demo.

## Requirements (desktop app)

- **JDK 17 or newer.** It has to be a JDK, not just a JRE, because the app compiles your code. Check with `javac -version`.
- No other libraries. It's plain Java and Swing.

## Run it (Windows)

1. Put the folder on your F: drive, for example `F:\Projects\java86`
2. Double-click `run.bat`, or from a terminal in that folder:

```
run.bat
```

`run.bat` compiles everything into `out\` and starts the app. Always run it **from the project folder**, so the app can find `problems\` and `fonts\`.

On Mac/Linux: `./run.sh`

To build a single double-clickable `java86.jar`, run `build-jar.bat` (or `./build-jar.sh`). Keep the jar next to the `problems` folder.

## Turn on the AI tutor

The tutor uses the Claude API. You need an API key from **console.anthropic.com**. It's separate from a Claude.ai subscription, and you pay per use. Short coding questions are cheap, but check the pricing page.

Windows (run once, then **open a new terminal**):

```
setx ANTHROPIC_API_KEY "sk-ant-...your key..."
```

Mac/Linux: add `export ANTHROPIC_API_KEY="sk-ant-..."` to your `~/.zshrc` or `~/.bashrc`.

Optional: choose a different model with `JAVA86_MODEL` (default: `claude-sonnet-5-5`).

**Never put the key in the code or commit it to GitHub.** The app only reads it from the environment.

Without a key, everything else still works: problems, compiler, tests, built-in hints. The header shows `AI OFFLINE`.

## Optional: the real retro font

Download **VT323** (free, from Google Fonts), and copy `VT323-Regular.ttf` into the `fonts\` folder. Without it, the app uses a bold monospace font.

## Interview practice modes (web version)

- **Mock Interview:** 3 problems (easy, easy, medium), 45 minutes. Curly plays the interviewer.
  Explain your plan, code it, then answer a Big-O question. You get a score out of 100,
  a hiring verdict (STRONG HIRE / HIRE / LEAN HIRE / NOT YET) and what to work on.
- **Explain your plan:** in INTERVIEW mode, your first run waits until you type
  `PLAN <your approach, data structure and Big-O>`. `PLAN SKIP` works but caps you at 2 stars.
- **Daily Challenge:** one problem per day for everyone, picked from the date. Solve it to build a streak.
- **Intuit set:** Two Sum, Best Time to Buy and Sell Stock, Reverse Linked List, Merge Two Sorted Lists,
  Happy Number and Course Schedule II. `ListNode` (with `ListNode.of(1, 2, 3)`) is built in.

## What's new in v2

- **Boot sequence with sound:**
  - Power-on thunk with the fan spinning up, a machine hum through the BIOS check, and hard-drive seek clicks on every BIOS line. All the sounds are generated in `SoundFx.java`, so there are no audio files.
  - It ends with a **small coffee cup animation under the intro text**, drawn with smooth shapes at about 60 fps:
    - The saucer draws in.
    - The cup drops onto it with a little bounce and a ceramic *clink*.
    - Coffee fills it, and its surface wobbles.
    - Three steam wisps curl upward.
    - A glare streak slides across the cup with a shimmer sound, and the name fades in.
  - Any key skips the intro. `SETTINGS > SOUND OFF` silences everything.
- **Main menu:** CONTINUE (your last problem), PROBLEM SELECT, PROGRESS REPORT, SETTINGS, EXIT TO DOS.
- **Problem select (level select):** one track per page (Left/Right), problems ordered easy to hard. Enter = Learn mode, I = Interview mode.
- **Stars:**
  - ★★★ = no hints and at most 2 runs
  - ★★ = solved with hints or more runs
  - ★ = used SOLUTION

  You keep your best stars and fastest time.
- **Track locks:** finish every problem in a track to unlock the next one. They can be turned off in SETTINGS.
- **Victory animation:** code rain, a typed `S O L V E D !`, stars popping in with beeps, then NEXT PROBLEM, AI REVIEW (R) or BACK TO EDITOR.
- **Progress report:** ASCII bars per track, totals, fastest solve, and a "practice again" list.
- **Settings:** green or amber phosphor, glow, sound, track locks, reset progress (asks twice). Saved in `<home>\.java86\settings.properties`.
- In the editor, **F10** or `MENU` goes back to the menu.
- **Renaming the app:** change `APP_NAME` in `Main.java`. It updates the boot screen, logo, menu, header and bezel.

## How to practice

| Key | Command | What it does |
|---|---|---|
| F10 | `MENU` | Back to the main menu |
| F1 | `HELP` | All commands |
| F9 | `LIST` | Problems by track, `[X]` = solved |
| | `LOAD 1.3` | Open a problem |
| F7 / F8 | `PREV` / `NEXT` | Move through problems |
| F6 | `MODE LEARN` / `MODE INTERVIEW` | Switch modes |
| F5 | `RUN` | Compile and run the tests |
| F2 | `HINT` | Next built-in hint (then the AI gives more) |
| | `WHY` | AI explains what went wrong in your last run |
| F3 | `REVIEW` | AI reviews your code: bugs, edge cases, Big-O, style |
| F4 | `ASK <question>` | Ask the AI anything about Java or the problem |
| | `EXPLAIN <topic>` | e.g. `EXPLAIN STACK`, `EXPLAIN TERNARY` |
| | `SOLUTION` | Guided walkthrough, unlocks after 2 runs |
| | `TIMER 25` / `TIMER OFF` | Countdown |
| | `PROGRESS` | Solved count per track |
| | `GLOW OFF`, `SOUND OFF`, `CLS`, `EXIT` | |

Any line ending in `?` goes straight to the AI. ESC jumps to the prompt.

**LEARN mode:** starter code with `___` blanks, plus hints at any time.
**INTERVIEW mode:** only the method signature, a 25-minute timer, and hints locked until your first run.

In the editor, write **only the method(s)**: no `class`, no `main()`. The tests call your method directly, like LeetCode.

How the AI tutor behaves: it sees the problem, your code with line numbers, and your last run. It points to the line that's wrong and explains *why*, asks you questions, and refuses to hand over full solutions (except through `SOLUTION` after 2 real attempts). It only talks about Java and interviews.

Your stars, best times, runs and hints are saved in `<your home folder>\.java86\progress.txt`.

## Adding problems

Create a `.txt` file in `problems\`. Files are sorted by name, so `5-1-two-sum.txt` comes after `4-1-...`.

```
ID: 3.2
TRACK: 3
TRACKNAME: Stacks and HashMaps
TITLE: Two Sum
DIFFICULTY: EASY
TAGS: ARRAY, HASHMAP
SOURCE: LeetCode (Intuit tag)
LEETCODE: #1 Two Sum
DESCRIPTION:
Return the indexes of the two numbers that add up to target.
END
EXAMPLE: twoSum([2, 7, 11, 15], 9) -> [0, 1]
SIGNATURE: public static int[] twoSum(int[] nums, int target)
STARTER:
public static int[] twoSum(int[] nums, int target) {
    Map<Integer, Integer> seen = new HashMap<>();
    ...
}
END
HINT: For each number, what other number do you need?
TEST: twoSum(new int[]{2, 7, 11, 15}, 9) => new int[]{0, 1}
TEST: twoSum(new int[]{3, 2, 4}, 6) => new int[]{1, 2}
```

- `TEST: <call> => <expected>`: both sides are real Java expressions. Strings need quotes, a `long` needs `L`, and arrays use `new int[]{...}`.
- `STARTER` is optional. Without it, LEARN mode shows just the signature.
- `java.util.*` is already imported, so `Stack`, `HashMap`, `ArrayList` and the rest work.

## How the code is organized (what to read first)

Start with the files that use what you already know: classes, objects, lists, maps and loops.

| File | What it is | OOP ideas you'll see |
|---|---|---|
| `Problem.java` | One problem: fields + methods | Class with fields, methods returning String, `List` |
| `ProblemBank.java` | Reads all problem files | `static` factory method, `switch`, file reading |
| `Progress.java` | Saves solved problems | Encapsulation (private fields + public methods), `Set` |
| `MainScreen.java` | Commands, modes, timer, hints | Big `switch` for commands, `HashMap` per problem |
| `Runner.java` | Builds a test class around your code, compiles, runs | Nested `static class Result` |
| `Main.java` | Starts everything | Creating objects and wiring them together |
| `RetroScreen.java` | **Abstract base class** for every menu screen | `abstract` methods, inheritance, an inner class (`Painter`) |
| `MenuScreen`, `SelectScreen`, `ProgressScreen`, `SettingsScreen`, `VictoryScreen` | One class per screen, each `extends RetroScreen` | Polymorphism: same `activate()` call, different behavior per screen |
| `Navigator.java` | Switches between screens | `Map<String, JComponent>`, `instanceof` |
| `Settings.java` | Loads and saves settings | `Properties` file |

Advanced "black boxes" you can skim for now:

| File | What it does |
|---|---|
| `Assistant.java` + `Json.java` | Sends HTTP requests to the Claude API and reads the reply |
| `BootScreen.java` | The animated boot/commercial (custom painting + Swing Timer) |
| `GlowTextArea.java`, `Glow.java`, `GlowLabel.java`, `CrtOverlay.java`, `Theme.java` | The CRT look: blur glow, scanlines, vignette, bezel |
| `Beep.java` | Generates PC-speaker beeps as square waves |
| `SoundFx.java` | Power-on, machine hum, drive clicks, glare shimmer (math-generated audio) |

A nice OOP detail: `GlowTextArea extends JTextArea` and **overrides** `paintComponent` to add the glow. That's inheritance and polymorphism in a real project.

## Ideas for v3

- Mock Interview: 3 random problems, 45 minutes, AI asks you to explain your approach first
- Daily Challenge with a streak counter
- More Intuit problems (Two Sum, Reverse Linked List, Merge Two Sorted Lists...)
- Save your code between sessions
- A GitHub Pages landing page with screenshots and a download link
