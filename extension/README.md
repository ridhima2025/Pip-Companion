# Pip · Live Coding

Gentle explanations for persistent diagnostics in VS Code and VSCodium, delivered to your local **Pip** desktop companion.

- With Editor hints enabled, the local link sends the active file name, language, up to 24,000 characters of source and the diagnostic category and line number. A failed terminal command and its recent output may also be included.
- Waits for a typing pause before nudging Pip.
- Lets you jump to a problem line or dismiss a hint from Pip's bubble.

Run `npm run package:extension` in the Pip project. In VS Code or VSCodium,
choose **Extensions → Install from VSIX…** and select the new file in `release/`.
Start the desktop app and look for Pip in the editor status bar.
Turn off **Editor hints** in Pip Settings to stop sharing editor context.
