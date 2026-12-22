# MDZ Viewer 0.2.0

Read local MDZip archives in the ChatGPT Desktop conversation side panel on Windows. This plugin handles only `.mdz`. It renders Markdown, embedded images and Mermaid diagrams offline.

## Quick start on Windows

Download the project as a ZIP and extract it to a permanent folder, or clone the repository. Both sample archives and the offline viewer are included. With [Bun](https://bun.sh/) and the Codex CLI on your PATH, run this command in PowerShell from that folder for a fresh install.

```powershell
bun .\check.mjs --install
```

Restart ChatGPT Desktop and open `Inside-MDZ.mdz` from a local path to try both diagram engines and the embedded SVG.

If you're replacing MDZ Probe, follow the instructions below instead of running `--install`.

## Installation details

Keep the extracted folder in a stable location. It is the source for your local marketplace. The packaged viewer needs Bun and the Codex CLI on PATH. No build or npm download is required.

**On Windows, fully quit ChatGPT Desktop before replacing or restoring a plugin.** Exit the tray app too. Closing the window can leave the plugin cache locked. Use a separate PowerShell window. The installer checks for Desktop before switching plugins and never closes the app for you.

If MDZ Probe is already installed, run the following command in the folder containing this README.

```powershell
bun .\check.mjs --replace-probe
```

For a fresh installation without the probe, use `bun .\check.mjs --install`. Both commands run a local smoke test, register the marketplace and install the viewer, then check whether the Codex app server sees the viewer tool. The replace command removes the installed probe only after that check passes, leaving its marketplace and original source folder available. No Windows file association is changed.

If the host check fails, the new viewer may already be installed. Keep the probe source folder in place. Run `bun .\check.mjs --host` in a regular PowerShell window to retry discovery. If it succeeds, use `codex plugin remove mdz-probe@mdz-local` to remove any remaining probe registration. To list both handlers, run `codex plugin list`.

If discovery passed but removal failed with `failed to detach plugin cache entry`, the new plugin is already installed. Fully quit Desktop and run `codex plugin list`. If the old plugin is still installed, retry only its removal. For a viewer upgrade from Probe, use `codex plugin remove mdz-probe@mdz-local`. For a rollback to Probe, use `codex plugin remove mdz-viewer@mdz-viewer-local`. If only the intended plugin remains, reopen Desktop.

## Test in Desktop

1. Fully quit and reopen the application. Open **Inside-MDZ.mdz** using a direct Windows path link in a local conversation, or open the extracted project in Codex and use Ctrl+P. Choose MDZ Viewer if prompted. A cloud download link or File Explorer can follow a different route.
2. Look for **Inside an MDZ archive**. The first diagram should say **Pele**. The second uses ZenUML and should say **Mermaid.js · fallback**. Switch engines per diagram or press Source to read its Markdown block.
3. Resize the panel. The Pele flowchart can change orientation. Use the contents button to open **notes/contents.md**. Verify the packaged SVG, then use the return link. A− and A+ adjust text size. Reload requests the host file again.
4. The original **routing-test.mdz** should now show a short Markdown document. It no longer shows probe diagnostics.

## Roll back

Fully exit Desktop before rollback or removal. To restore the probe from its original registered marketplace, run `bun .\check.mjs --restore-probe` and restart Desktop. To uninstall the viewer alone, use `codex plugin remove mdz-viewer@mdz-viewer-local`. Once uninstalled, you can remove the marketplace using `codex plugin marketplace remove mdz-viewer-local`.

## Behavior and limits

- Read-only and offline. The host supplies the archive in memory. The server serves one HTML resource. It never opens a supplied file path. The app sends no document contents to a model or remote renderer.
- The document uses MDZip core and renderer with sanitized HTML. Packaged images can be PNG, JPEG, GIF, SVG, WebP, AVIF or BMP, subject to browser and library support. Remote images are blocked. Only ordinary HTTP(S) links and internal Markdown links are enabled. The Desktop host controls external navigation.
- Pele 1.13.0 renders first. Auto tries Mermaid.js 13.0.0 if Pele rejects syntax or a diagram type. A Pele size-limit error stops automatic retry. Both engines ship in the same HTML. The compatibility engine initializes on demand, so switching never fetches code. They may produce different layouts. Malformed diagrams show their source and an error.
- Up to 24 MiB compressed, 64 MiB declared uncompressed, 4,096 file entries, 16 MiB per entry, 2 MiB per Markdown document and 64 MiB of image data URLs per page. Desktop may impose smaller transfer limits. The viewer processes the first 64 diagram blocks per page, with 48,000 characters and an 800-edge setting per diagram. Other blocks stay as source.
- No editing, live file watching, remote embeds, video or math plugin. The viewer does not claim .zip or .md.zip files.

## Development

Source is included alongside the built plugin. With Node 24, npm, Bun and Chrome available, run `npm ci`, `npm run build` and `npm test`. The browser suite uses a simulated Desktop host and the actual bundled HTML in a sandboxed iframe. Screenshots are written to test-results. Run `npm run sample` to recreate the demonstration archive. The installed viewer runs from the CLI plugin cache, so source edits require a rebuild and plugin refresh.

[MDZip](https://mdzip.org/renderer.html) · [Pele](https://pele.run/api) · [Mermaid](https://mermaid.js.org/) · [MCP file entrypoints](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#file-extension-entrypoint)

Third-party notices are in plugin/THIRD_PARTY_NOTICES.txt.
