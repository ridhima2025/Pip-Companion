# How Pip works

Electron runs the desktop side. React draws what you see in a separate
process, called a renderer. A preload is a small bridge between them.
TypeScript checks that both sides agree on the data, and Vite turns the
source into the files Electron opens.

## Follow one click

1. You click a painted part of Gojo's face.
2. React calls `window.pip.sayHello()` through the preload.
3. Electron checks which window sent the action, wakes Pip if needed and
   tells both views about the greeting.
4. The character switches to its hello pose. The local message list supplies
   the words, and a timer clears the bubble after 3.9 seconds.

The desktop and preview share the character drawings and motion code.
Settings owns the controls, and Electron owns the saved values. A drag moves
the small window with the cursor. Electron saves the sitting point instead
of the window corner so changing size can keep Pip's feet in place.

## Follow an error

The editor sends a line number. While Electron moves the window,
it reports whether Pip is moving or has arrived. In **Walk & point** mode,
React uses the walking pose for the trip and the pointing pose on arrival.
The CSS offsets one leg by half a stride so the feet take turns. Clearing
the error cancels the trip and lets Pip rest at the saved spot.

## File guide

### Desktop

| File | What it does |
| --- | --- |
| [src/main/index.ts](../src/main/index.ts) | Starts Pip and coordinates movement, settings, visibility, sleep and saving. |
| [windows.ts](../src/main/windows.ts) | Creates a transparent companion that leaves your typing alone and a separate window for settings. |
| [placement.ts](../src/main/placement.ts) | Chooses a visible position on the current display and finds space for the bubble. |
| [editorLink.ts](../src/main/editorLink.ts) | Receives hints and code for chat over the local editor connection. |
| [assistant.ts](../src/main/assistant.ts) | Puts the question, recent messages and relevant context together for the local model. |
| [offline.ts](../src/main/offline.ts) | Checks simple syntax mistakes and answers common questions when the model is unavailable. |
| [memory.ts](../src/main/memory.ts) | Recognises introductions, preferences and requests to remember or forget something. |
| [learning.ts](../src/main/learning.ts) | Saves the small memory profile and counts recurring kinds of mistakes. |
| [preferences.ts](../src/main/preferences.ts) | Checks saved values and writes a small local settings file. |
| [menu.ts](../src/main/menu.ts) | Builds the menu shared by the menu bar and right-click. |
| [content.ts](../src/main/content.ts) | Restricts the files Pip can load and denies device and site permissions. |
| [ipc.ts](../src/main/ipc.ts) | Checks which window sent each request before running the action. |
| [src/preload/index.ts](../src/preload/index.ts) | Gives React a few named actions without exposing the operating system. |
| [catalog.ts](../src/shared/catalog.ts) | Lists the characters, proportions, themes, defaults and slider limits. |
| [bridge.ts](../src/shared/bridge.ts) | Describes the messages and values that the two sides can exchange. |

### Companion and settings

| File | What it does |
| --- | --- |
| [index.html](../src/renderer/index.html) | Provides the empty page where React starts. |
| [index.tsx](../src/renderer/index.tsx) | Picks the right view for each window and listens for changes. |
| [theme.css](../src/renderer/theme.css) | Defines the shared colour palette and basic appearance. |
| [Companion.tsx](../src/renderer/companion/Companion.tsx) | Recognises clicks and drags and lets the rest of the desktop receive mouse input. |
| [usePersonality.ts](../src/renderer/companion/usePersonality.ts) | Schedules reactions, sleep poses, greetings and quiet time. |
| [localMessages.ts](../src/renderer/companion/localMessages.ts) | Supplies the handwritten greetings and occasional comments. |
| [Bubble.tsx](../src/renderer/companion/Bubble.tsx) | Shows a greeting, a hint or a conversation above or below Pip. |
| [bubble.css](../src/renderer/companion/bubble.css) | Styles the frosted bubble and keeps its little tail pointing toward Pip. |
| [Character.tsx](../src/renderer/characters/Character.tsx) | Chooses the drawing for each character and adds a shadow, heart, sparkles and sleep marks. |
| [Gojo.tsx](../src/renderer/characters/Gojo.tsx) | Draws Gojo in separate layers for his clothes, hands, boots, face, hair and blindfold. |
| [Jelly.tsx](../src/renderer/characters/Jelly.tsx) | Draws the squishy character and times its blinks. |
| [motion.css](../src/renderer/characters/motion.css) | Tells each body part how to move in each pose. |
| [Settings.tsx](../src/renderer/settings/Settings.tsx) | Arranges the settings panel and shows when a save fails. |
| [Controls.tsx](../src/renderer/settings/Controls.tsx) | Provides the character choices, colour swatches, sliders and switches. |
| [Preview.tsx](../src/renderer/settings/Preview.tsx) | Shows a larger live character with Say hi and Sleep controls. |
| [settings.css](../src/renderer/settings/settings.css) | Styles the panel, title bar and form controls. |
| [preview.css](../src/renderer/settings/preview.css) | Layers the moonlit sky, snow, character and preview controls. |
| [winter.png](../src/renderer/art/winter.png) | Provides the painting used only in the settings preview. |
| [pip.svg](../src/renderer/art/pip.svg) | Draws the smiling app icon used in Settings and Finder. |
| [tray.svg](../resources/tray.svg) | Draws the menu bar silhouette used to generate the two small PNG icons. |

### Project and checks

| File | What it does |
| --- | --- |
| [package.json](../package.json) | Lists the dependencies and the commands you can run with npm. |
| [package-lock.json](../package-lock.json) | Records the exact package versions so another install can match yours. |
| [electron.vite.config.ts](../electron.vite.config.ts) | Tells Vite how to build Electron, the bridge and React. |
| [tsconfig.json](../tsconfig.json) | Sets the rules TypeScript uses to check the code. |
| [scripts/tray.mjs](../scripts/tray.mjs) | Renders the menu bar icon at normal and Retina resolutions. |
| [scripts/package-mac.mjs](../scripts/package-mac.mjs) | Creates a local Mac app, applies Electron security options and verifies the app and ZIP. |
| [placement.test.ts](../tests/placement.test.ts) | Checks positions and bubble clearance at display edges and after resizing. |
| [preferences.test.ts](../tests/preferences.test.ts) | Checks that preferences survive restarting and invalid data is handled. |
| [assistant.test.ts](../tests/assistant.test.ts) | Checks what context goes to the model and how Pip helps offline. |
| [learning.test.ts](../tests/learning.test.ts) | Checks memory, corrections and forgetting across restarts. |
| [editor.mjs](../tests/editor.mjs) | Sends sample errors to the desktop app to test both poses and chat. |
| [desktop.mjs](../tests/desktop.mjs) | Runs Pip in a temporary profile and exercises the windows, menu actions and timers. |
| [.gitignore](../.gitignore) | Keeps personal images, dependencies, local tools and build products out of Git. |
| [AGENTS.md](../AGENTS.md) | Records the learning workflow and leaves Git commits and pushes to you. |

## An exercise for later

To add a chick, put the name and width-to-height ratio in `characters` in
`catalog.ts`. Make a drawing that accepts `ArtProps` and put its visible
shapes inside a group with `className="painted"`. Register it in the
`artwork` object in `Character.tsx`. TypeScript points out missing entries.
The picker is generated from the catalog, so a new character gets the same
controls and menu. Add special wing or beak motion in `motion.css` and try
it with the preview before changing anything else.

For more background, see [the art notes](art.md), Electron's
[window interaction guide](https://www.electronjs.org/docs/latest/tutorial/custom-window-interactions),
[security guide](https://www.electronjs.org/docs/latest/tutorial/security)
and [packaging switches](https://www.electronjs.org/docs/latest/tutorial/fuses).
