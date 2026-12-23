# MDZ Viewer

Read local [MDZip](https://mdzip.org/) archives in the ChatGPT Desktop side panel on Windows. Search across Markdown pages, follow internal links and inspect images, Mermaid diagrams and tables without unpacking the archive.

The viewer renders offline, blocks remote images and leaves the archive unchanged. Its only MCP tool is the `.mdz` file handler. A local helper checks archives and formats preview links without uploading or extracting files.

## Install or update on Windows

1. Install [Bun](https://bun.sh/) and the [Codex CLI](https://developers.openai.com/codex/cli/). Check that `bun --version` and `codex --version` work in PowerShell.
2. Download the **MDZ-Viewer** ZIP from the [latest release](https://github.com/arglebargle-sandbox/mdz-viewer/releases/latest). Extract the entire ZIP into a folder you can keep. Codex uses this folder as its local marketplace.
3. For an update, fully quit ChatGPT Desktop, including the tray app. Leave the previous folder in place.
4. Open PowerShell in the new folder and run the command below. It tests the package, updates the marketplace path if needed, verifies the installed files and checks file handler registration.
5. Restart ChatGPT Desktop and try a sample. Once the new version works, you can remove the old folder if you used a different one.

```powershell
bun .\check.mjs --install
```

Starting with 0.4.1, the new installer handles upgrades from older releases without a manual uninstall. It only switches the dedicated local marketplace for this viewer. If registration or file verification fails during a folder change, it tries to restore the previous source and plugin. If only app-server discovery fails, the new files stay installed. Retry with `bun .\check.mjs --host`.

## Open a local archive

In a Windows Desktop chat, ask for a preview link and give the full path. Click the returned filename and choose **MDZ Viewer** if prompted. Try a request like this one.

> Give me a preview link for C:\Notes\Orbit Notes.mdz

For an archive generated in the chat, ask to save it locally and include a preview link. The file must stay on this computer at that path. A Space selection works for local preview only when Desktop supplies an accessible local file. A Space link by itself opens Desktop's own preview.

To generate the Markdown yourself, run either command from the extracted folder. The first prints both sample links. The second checks one file and prints its link.

```powershell
bun .\check.mjs --link
bun .\check.mjs --link 'C:\Notes\Orbit Notes.mdz'
```

The helper checks the extension, file size and ZIP boundaries. The viewer checks the archive contents when opened. For paths with spaces or parentheses, keep the angle brackets around the destination.

```markdown
[Orbit Notes.mdz](<C:/Notes/Orbit Notes.mdz>)
```

If Desktop shows **Archive previews aren't supported yet** or **Couldn't load this file**, check the link. A `sandbox:/C:/...` link can open the built-in archive preview or fail before the plugin loads. Use the direct drive path above. Windows file associations are unchanged. To read an MDZip archive named `.md.zip`, make a copy ending in `.mdz`.

## Try the samples

Open **Orbit-Notes.mdz** for a three-page notebook. Expand **Properties** to see the original YAML, hover over the footnote, then search for `centripetal`. Selecting the result opens **Show the derivation**. Follow **glossary** inside the embedded section and use **Back** to return.

Open **Inside-MDZ.mdz** to test diagrams and navigation.

- On the first page, **Auto** uses [Pele](https://pele.run/) for the flowchart and falls back to [Mermaid.js](https://mermaid.js.org/) for ZenUML. Use the menu above either diagram to change engines or **Source** to inspect the code.
- Open **Contents** and select `notes/contents.md` to see the embedded SVG. Follow the return link to jump back to the flowchart.
- Search for `illustration`, open the second result, then use **Back** to return to your previous position.

## Markdown and Obsidian notes

| In the archive | In the viewer |
| --- | --- |
| `$x^2$` or `$$x^2$$` | Inline or display math using bundled [KaTeX](https://katex.org/) and offline fonts. Unsupported expressions stay readable as source. |
| `> [!tip] Title` | Callout. Use `[!tip]-` to start folded or `[!tip]+` to start open. |
| `[[Page]]` or `[[Page#Heading\|label]]` | Jump to a page or heading. Use `[[#Heading]]` within a page. |
| `![[Page]]` or `![[Page#Section]]` | Read another page or section in place. Its links and images resolve from the original page. |
| `[^note]` and a matching `[^note]: …` | Hover or focus for a text preview. Click to pin it and press Esc to dismiss. |
| YAML between opening and closing `---` lines | Expand **Properties** to read the original text. The viewer does not interpret YAML settings. |
| `==important==` | Highlight text, including formatted spans. |

Wiki links try the current folder, then the archive root, then a unique filename. Use a path when names collide. Search indexes each source page once. A match inside math shows the TeX source so the match stays visible.

Each view allows three levels of embeds, 24 embedded pages and 4 MiB of additional Markdown. A circular reference or missing section shows a message in place. The viewer typesets up to 256 expressions per view.

## Reading controls

| Action | Controls |
| --- | --- |
| Search all pages | Press `/`, type a phrase, then use ↑, ↓ and Enter. Matches include code and page names. Select **Show more results** after 100 matches. |
| Jump to a section | Press `O` for **Contents**. The outline tracks your position. Use the chevrons to fold sections. |
| Back or forward | Use the toolbar arrows or Alt+← and Alt+→. |
| Inspect a graphic | Click an image or choose **Expand** above a diagram. Drag to pan, scroll or press +/− to zoom, and press 0 to reset. |
| Read a wide table | Choose **Expand table** and scroll in either direction. |
| Work with code | Choose **Wrap**, **Collapse**, or **Copy**. If Desktop blocks copying, press Ctrl+C while the code is selected. |
| Close a panel | Press Esc to return to the document. |

Shortcuts depend on Desktop passing the key to the viewer. If typing after opening search does nothing, click the search field. Use **A−** and **A+** to adjust text size. **Reload** reads the file again and restores your page and position if the page still exists. Reload clears navigation history. Closing the panel discards the reading position.

## Troubleshooting

- **Missing viewer** — Check `codex plugin list -m mdz-viewer-local`. This checks the local marketplace even when the global catalog lookup stalls. If installed, run `bun .\check.mjs --host` in the installation folder to retry discovery. Run `bun .\check.mjs` alone to test the plugin without installing it.
- **Access denied during removal** — Exit the Desktop tray app and retry in a separate PowerShell window.
- **Large archives** — Limits are 24 MiB compressed, 64 MiB uncompressed, 4,096 entries, 16 MiB per entry and 2 MiB per Markdown page. Desktop may impose lower limits.

## Uninstall

Fully quit ChatGPT Desktop, including the tray app, to release the plugin cache. Run these commands in a separate PowerShell window.

```powershell
codex plugin remove mdz-viewer@mdz-viewer-local
codex plugin marketplace remove mdz-viewer-local
```

## Development

The [developer guide](https://github.com/arglebargle-sandbox/mdz-viewer/blob/main/dev/webmcp/README.md) covers builds, tests and the separate `.mdzdev` handler. Both targets share the reader. Only the development build includes WebMCP tools, diagnostics and an external source map.

[Roadmap](ROADMAP.md) · [Third-party notices](plugin/THIRD_PARTY_NOTICES.txt)
