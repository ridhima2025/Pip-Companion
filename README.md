# Pip
An AI-powered coding companion that teaches, debugs and grows alongside developers.

## Meet Pip

Pip is a local desktop companion for macOS. Choose Gojo or Jelly, ask questions
and get help with errors from the optional VS Code or VSCodium extension.

### Run Pip on your Mac

Pip 0.2.0 has been tested on an Apple silicon Mac. The project currently
provides a macOS packaging script. Windows and Linux builds are untested.

1. Install [Node.js](https://nodejs.org/en/download) 22.13 or newer.
2. Download and unzip the source from GitHub, or clone the repository.
3. Open Terminal in the folder containing `package.json` and run

   ```sh
   npm ci
   npm run dev
   ```

The first run downloads dependencies and Electron. Right-click Pip, choose
**Ask Pip…** and try “What is a loop?” You can do this without an editor
extension, an AI model or an API key.

Use the smiling icon in the Mac menu bar to **Quit Pip** before switching
between the development and standalone apps. They share a single profile.
To make your own **Pip.app**, run `npm run package:mac` and look in
`release/Pip-darwin-arm64/` on Apple silicon. The build is signed locally
for use on your Mac. It has no Apple notarization.

### Optional local AI with Ollama

| Chat label | What you can do |
| --- | --- |
| **Offline** | Use built-in explanations for common mistakes and beginner concepts, save preferences and ask what Pip remembers. |
| **Local AI** | Ask a downloaded model more open-ended questions about code. Speed and answer quality depend on your Mac and model. |

Each person runs Ollama on their own computer. GitHub hosts the source
code. Your model, chat and saved preferences stay on your machine.

1. [Install and open Ollama](https://ollama.com/download/mac). Check the
   [macOS requirements](https://docs.ollama.com/macos) first.
2. In Terminal, download Pip’s preferred [Qwen2.5 Coder 3B model](https://ollama.com/library/qwen2.5-coder:3b)
   (about 1.9 GB) with

   ```sh
   ollama pull qwen2.5-coder:3b
   ```

3. Leave Ollama running. In **Ask Pip…**, send a question like “How does a
   Python dictionary work?” Look for **Local AI** above the messages.

If the label stays **Offline**, check that Ollama is open and `ollama list`
shows a local chat model. Pip checks [Ollama’s local API](https://docs.ollama.com/api/introduction)
at `127.0.0.1:11434` and can use another installed local model if the preferred
one is missing. It skips models marked as remote or cloud. If a request fails
or takes too long, Pip uses its built-in replies.

### Play with Pip

| Action | What to expect |
| --- | --- |
| Click Pip | Gojo waves or Jelly bounces, and a short greeting fades away after about four seconds. |
| Drag Pip | Pip lifts up and settles where you let go. A tiny movement still counts as a click. |
| Right-click Pip or click the menu bar icon | Open **Pip Settings…**, show or hide Pip, put Pip to sleep, wake Pip or bring Pip back to the bottom right. |
| Pick a character or colour | The preview and desktop update together. Colour changes the sky, controls, speech bubble and sleep marks. |
| Adjust Size, Opacity and Motion | Size sets the longest side in screen pixels. A larger preview makes expressions easier to see. Zero motion keeps the character still. |
| Click Say hi or tap the preview | Try a greeting, even with automatic comments off. |
| Click Sleep | Pip naps until you click the character, choose **Wake Pip** or select **Wake up**. |
| Leave your Mac idle | After about three minutes, Pip dozes and checks for activity every 15 seconds. |
| Turn off Occasional comments | Automatic notes stop. With them on, expect one every 7–12 active minutes. |
| Turn off Show on desktop | Pip hides and stops drawing. Restore it with **Show Pip** in the menu bar. |
| Choose Reset defaults | Restore Gojo and the Frost theme at 144 px. Your chosen spot stays put. |
| Close Settings with Done, Escape or ⌘W | Changes save automatically and Pip stays running. |

### Follow an error

With [Pip Live](extension/README.md) connected, choose **Editor hints → On error →
Walk & point**. Try leaving the colon off a Python `if` statement and pause.
Pip takes alternating steps, leans toward the line number and holds that pose.
The extension supplies a line number, so the desktop position is approximate.
**Go to line** takes you to the exact spot in the editor.
Fix the error or click **Ignore** to let Pip rest at the original spot.

**Glide** moves without the gesture. **Stay** keeps Pip in place.
Zero motion and the Mac's Reduce Motion setting show the final pose immediately.

### Talk to Pip

Right-click Pip and choose **Ask Pip…**. Enter sends a message. Shift+Enter
starts another line, so you can paste or type a short code example.

| Try saying | What happens |
| --- | --- |
| “Call me Mira. I’m learning Python.” | Pip remembers your name and topic across restarts. |
| “I prefer short answers with examples.” | Pip uses that preference in future explanations. |
| “Remember my project is a timer.” | Pip keeps a short note on this device. |
| “What do you remember about me?” | Shows what Pip saved. The **Memory** button does this too. |
| “Forget my name” or “Forget note 1” | Removes just that entry. |
| “Forget everything” | Clears saved chat details and learning history. |

**Clear chat** clears the conversation and stops a pending answer. Your saved
preferences and notes stay until you ask Pip to forget them. Chat messages
live in memory for the session. Pip saves up to eight short notes, your
preferred name, topic, reply preferences and learning counts in
`~/Library/Application Support/Pip/learning.json`. Keep secrets out of chat.
Desktop settings are separate in `preferences.json` in the same folder.

### What Pip can see

The desktop app works on its own. If you install [Pip Live](extension/README.md),
**Editor hints** is on by default. The extension can share the active file
name, a source excerpt, diagnostics and failed terminal output with Pip on
the same computer. For coding questions, Pip can include relevant context
in a local model request. Turn off **Editor hints** in Pip Settings to stop
sharing editor context. **Silent mode** only quiets hints.

Pip keeps editor contents and terminal logs out of the learning file.
It uses no screen capture, microphone, global keyboard hook or analytics.
Personal images stay in the ignored `references/` folder.

### Check your work

1. Run `npm run check` for TypeScript, unit tests and a production build.
   The broken-file test deliberately loads invalid text to check that Pip
   can recover.
2. Run `npm run test:desktop` to exercise Electron with a temporary profile.
   The check drives the interface, inspects click-through calls, invokes real
   menu actions, advances test timers and relaunches Pip. It deletes its own
   temporary settings when finished. After building, `node tests/editor.mjs`
   exercises both characters, editor hints and chat with a simulated editor.
3. Try `npm run dev` with your editor open. Click Pip, then type in the editor.
   Your cursor should still be there. Click just outside the hair or Jelly's
   outline to check the click reaches the editor. Drag to each corner and
   check that the bubble stays readable.
4. Try every row in **Play with Pip**. Quit from the menu bar and relaunch.
   Check that the last character, size, position, visibility and sleep choice
   return. On a second display, move Pip there, disconnect it and check that
   Pip returns to a visible area.
5. Run `npm run package:mac` on macOS to rebuild the app and ZIP under
   `release/` for the current Mac architecture. The packaging script checks
   a local ad hoc signature and an extracted copy. It doesn't publish anything.
   To keep the app outside your synced Desktop, extract the ZIP and move
   **Pip.app** to Applications.

### Learn the code

Start with [the file guide](docs/guide.md). A small first edit is to change
one greeting in [localMessages.ts](src/renderer/companion/localMessages.ts)
and click Pip. React redraws the companion while you work. Restart
`npm run dev` after changing the Electron main process or preload.

See [assistant.ts](src/main/assistant.ts) for how a conversation works and
[memory.ts](src/main/memory.ts) for which details Pip keeps.
