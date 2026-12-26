# MDZ Viewer

Open local [MDZip](https://mdzip.org/) archives in the ChatGPT Desktop side panel on Windows. With the published **MDZ Viewer 0.5.0**, you can ask for a preview link to an existing `.mdz` or to one ChatGPT saves on your computer.

The viewer renders offline, blocks remote images and leaves the archive unchanged. Opening a preview does not automatically add its contents to the chat. See the [privacy and permission policy](https://github.com/arglebargle-sandbox/mdz-viewer/blob/v0.5.0/docs/POLICY.md).

[User guide](https://github.com/arglebargle-sandbox/mdz-viewer/blob/v0.5.0/docs/How-the-plugin-works.md) · [Download the two-page MDZ guide](https://github.com/arglebargle-sandbox/mdz-viewer/raw/refs/tags/v0.5.0/docs/How-the-plugin-works.mdz) · [Architecture](https://github.com/arglebargle-sandbox/mdz-viewer/blob/v0.5.0/docs/MDZ-Viewer-Architecture.md) · [Download the seven-page MDZ guide](https://github.com/arglebargle-sandbox/mdz-viewer/raw/refs/tags/v0.5.0/docs/MDZ-Viewer-Architecture.mdz)

The production plugin exposes one MCP tool, the `.mdz` file handler. A local helper checks archives and formats preview links without uploading or extracting files.

## Install or update on Windows

1. Install [Bun](https://bun.sh/) and the [Codex CLI](https://developers.openai.com/codex/cli/). Check that `bun --version` and `codex --version` work in PowerShell.
2. Download the versioned **MDZ-Viewer** ZIP from the [latest release](https://github.com/arglebargle-sandbox/mdz-viewer/releases/latest). Extract the entire archive into a permanent folder without `#` in its path. Codex uses this folder as its local marketplace.
3. For an update, fully quit ChatGPT Desktop, including the tray app. Leave the previous folder in place.
4. Open PowerShell in the new folder and run the command below. It tests the package, updates the marketplace path if needed, verifies the installed files and checks file handler registration.
5. Restart ChatGPT Desktop and try a sample. Once the new version works, you can remove the old folder if you used a different one.

```powershell
bun .\check.mjs --install
```

Starting with 0.4.1, the new installer handles upgrades from older releases without a manual uninstall. It only switches the dedicated local marketplace for this viewer. If registration or file verification fails during a folder change, it tries to restore the previous source and plugin. If only app-server discovery fails, the new files stay installed. Retry with `bun .\check.mjs --host`.

## Open a local archive

In a Desktop chat on the same computer, try either request. For an existing file, substitute its full Windows path.

> Give me a preview link for `C:\Notes\Orbit Notes.mdz`.

> Create a two-page MDZ about lunar eclipses with a Mermaid diagram, an equation and links between the pages. Save it locally as `Astronomy Notes\Lunar Eclipse.mdz` and give me a preview link.

Click the returned filename and choose **MDZ Viewer** if prompted. Check the folder and filename in the side panel. Keep the archive at that path for the link to keep working.

**Space and attachments.** In our Windows tests, direct Space links opened the host’s own preview. Selecting a file with `@` can supply a local path or just a Library reference. The production plugin needs a local file. If Desktop supplies only a reference, save a copy locally and use its full path.

### Print a link from PowerShell

Run either command in the extracted folder. The first prints both sample links. The second checks one archive and prints its link. Paste the Markdown into a local chat and ask ChatGPT to return it unchanged as a clickable link.

```powershell
bun .\check.mjs --link
bun .\check.mjs --link 'C:\Notes\Orbit Notes.mdz'
```

The helper checks the extension, file size and ZIP boundaries. The viewer checks the archive contents when opened. For paths with spaces or parentheses, keep the angle brackets around the destination.

```markdown
[Orbit Notes.mdz](<C:/Notes/Orbit Notes.mdz>)
```

Windows file associations are unchanged. To read an MDZip archive named `.md.zip`, make a copy ending in `.mdz`.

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
| `[^note]` and a matching `[^note]: Note text` | Hover or focus for a text preview. Click to pin it and press Esc to dismiss. |
| YAML between opening and closing `---` lines | Expand **Properties** to read the original text. The viewer does not interpret YAML settings. |
| `==important==` | Highlight text, including formatted spans. |

Wiki links try the current folder, then the archive root, then a unique filename. Use a path when names collide. Search indexes each source page once. A match inside math shows the TeX source so the match stays visible.

Each view allows three levels of embeds, 24 embedded pages and 4 MiB of additional Markdown. A circular reference or missing section shows a message in place. The viewer typesets up to 256 expressions per view.

## Reading controls

| Action | Controls |
| --- | --- |
| Search all pages | Press `/`, type a phrase, then use ↑, ↓ and Enter. Matches include code and page names. Select **Show more results** after 100 matches. |
| Jump to a section | Press lowercase `o` for **Contents**. The outline tracks your position. Use the chevrons to fold sections. |
| Back or forward | Use the toolbar arrows or Alt+← and Alt+→. |
| Inspect a graphic | Click an image or choose **Expand** above a diagram. Drag to pan, scroll or press +/− to zoom, and press 0 to reset. |
| Read a wide table | Choose **Expand table** and scroll in either direction. |
| Work with code | Choose **Wrap**, **Collapse**, or **Copy**. If Desktop blocks copying, press Ctrl+C while the code is selected. |
| Close a panel | Press Esc to return to the document. |

Shortcuts depend on Desktop passing the key to the viewer. If typing after opening search does nothing, click the search field. Use **A−** and **A+** to adjust text size. **Reload** reads the file again and restores your page and position if the page still exists. Reload clears navigation history. Closing the panel discards the reading position.

## Troubleshooting

- **Archive previews aren't supported yet** or **Couldn't load this file** - A `sandbox:/C:/...` link can open Desktop's built-in archive preview or fail before the viewer loads. Ask for a direct Windows path link or [print one from PowerShell](#print-a-link-from-powershell).
- **Module not found** - If Bun cannot load the helper from the installed plugin cache, the chat can retry with Node.js if available. You can also run `bun .\check.mjs --link` with the archive's absolute path from the extracted package.
- **Path rejected** - Use an absolute drive path to a regular file. The helper rejects UNC paths, device names, relative segments, `#` and encoded sequences such as `%20`. Use literal spaces.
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

This branch builds **0.6.0-alpha.1** for both the regular viewer and MDZ Viewer Dev. The regular candidate uses the same plugin ID as the stable viewer. Installing it updates that installation. Use the separate Dev plugin to test alongside 0.5.0.

From a source checkout, `bun run package` writes the regular candidate to `dist/candidates/` and `bun run package:dev` writes the Dev ZIP to `dist/dev/`. Stable versions use `dist/releases/`. Identical ZIPs stay untouched. A different ZIP at the same path stops packaging by default. See the [packaging instructions](https://github.com/arglebargle-sandbox/mdz-viewer/blob/feature/0.6.0-dev-thread/dev/webmcp/README.md#packaging) for replacement rules.

The [developer guide](https://github.com/arglebargle-sandbox/mdz-viewer/blob/feature/0.6.0-dev-thread/dev/webmcp/README.md) covers builds, tests and the separate `.mdzdev` file handler. Dev 0.6.0-alpha.1 also includes a [thread tab](https://github.com/arglebargle-sandbox/mdz-viewer/blob/feature/0.6.0-dev-thread/dev/webmcp/README.md#thread-tab) for manually selecting an archive. The tab shares the reader, keeps Library downloads disabled by default and does not register WebMCP tools.

[Roadmap](ROADMAP.md) · [Wishlist](https://github.com/arglebargle-sandbox/mdz-viewer/blob/main/WISHLIST.md) · [Third-party notices](plugin/THIRD_PARTY_NOTICES.txt)
