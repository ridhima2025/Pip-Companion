# Working on Pip

Explain important decisions in a sentence or two, using everyday language.
Prefer small, incremental changes with an easy way to try each one.

- The owner manages all Git staging, commits and pushes. Never stage, commit,
  push, rewrite history or discard their work.
- Keep personal images in `references/` private, local and ignored by Git.
  Use the app's independent artwork at runtime.
- Keep the desktop app local by default. Do not add telemetry, AI services,
  editor access or requests for OS permissions without an explicit task.
- Keep Electron privileges in the main process. Expose only the specific
  operations the UI needs through the sandboxed preload.
- Add characters to the character registry. Keep artwork and motion separate
  from the window, settings and message code.
- When asked to verify a change, start with `npm run check` and try the
  relevant desktop interactions using `npm run dev`.
