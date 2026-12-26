# MDZ Viewer

Open [MDZip](https://mdzip.org/) archives in the ChatGPT Desktop side panel on Windows. The regular **MDZ Viewer 0.5.0** supports all four routes below on the tested Desktop build.

| Where the archive starts | How to open it |
| --- | --- |
| Existing file on this PC | Click a [direct Windows link](#open-a-local-archive) to open the viewer in one step. |
| File ChatGPT generated on this PC | Use the direct link if available. For a local `sandbox:` link, click the filename and use the [chat preview menu](#open-a-chat-attachment-or-space-file). |
| Attachment in a chat | Click the attached filename and use the chat preview menu. |
| Space (Library) | Attach the file in chat with `@`, then follow the attachment steps. |

**Chat preview menu** — Click **⋯** or **▾** beside **Open**, then choose **MDZ Viewer** under **Open in ChatGPT**. Files generated in the cloud still need separate testing.

The viewer renders offline, blocks remote images and leaves the archive unchanged. Opening a preview does not automatically add its contents to the chat. See the [privacy and permission policy](https://github.com/arglebargle-sandbox/mdz-viewer/blob/v0.5.0/docs/POLICY.md).

[User guide](https://github.com/arglebargle-sandbox/mdz-viewer/blob/feature/0.6.0-dev-thread/docs/How-the-plugin-works.md) · [Download the two-page MDZ guide](https://github.com/arglebargle-sandbox/mdz-viewer/raw/refs/heads/feature/0.6.0-dev-thread/docs/How-the-plugin-works.mdz) · [Architecture](https://github.com/arglebargle-sandbox/mdz-viewer/blob/feature/0.6.0-dev-thread/docs/MDZ-Viewer-Architecture.md) · [Download the seven-page MDZ guide](https://github.com/arglebargle-sandbox/mdz-viewer/raw/refs/heads/feature/0.6.0-dev-thread/docs/MDZ-Viewer-Architecture.mdz)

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

## Open a chat attachment or Space file

1. If the archive is in Space (Library), use `@` in a Desktop chat to attach the file. Skip this step for a file already linked or attached in chat.
2. Click the filename **in the chat**. If MDZ Viewer opens, you're done.
3. Click **⋯** or **▾** next to **Open** in the preview toolbar. Under **Open in ChatGPT**, choose **MDZ Viewer**.

**Use the menu beside Open.** The main **Open** button can launch an external app such as VS Code. The separate download icon saves a copy. You can use the menu even when Desktop says **Archive previews aren't supported yet**.

Desktop can create a temporary copy for the viewer even when the agent cannot read the attachment. You can try the menu without asking the agent to download the file. The agent needs separate access to inspect its contents.

On Windows Desktop 26.1218.51550, Space's file menu and **Preview not available** screen lacked the viewer option. If **MDZ Viewer** is also missing from the chat preview menu, choose **Download file** in Space and [open the saved copy](#open-a-local-archive).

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

## Inspect an archive (0.6.0-alpha.2)

In the regular candidate or Dev viewer, open **Archive inspector** using the cube beside Search. Switch tabs with Left and Right, or press Esc to return to your reading position.

| Tab | What you can do |
| --- | --- |
| Overview | Check the entry point, page and image counts, archive and unpacked sizes, and available document metadata. Expand `manifest.json` to see the source for manifests up to 256 KiB. |
| Files | Expand folders or filter by path. View file sizes and small image thumbnails. Select a readable Markdown file to open it, then use Back to return. |
| Validation | Check the manifest, internal links, images, wiki links and section targets. Select a source path to open the page that contains a problem. |

**Try it with Inside-MDZ.** Expand `images` to see the map thumbnail. Filter for `contents` and open `notes/contents.md`. In Orbit Notes, a missing manifest warning is expected. The reader can still find `index.md`.

Validation runs locally when you select the tab. It skips root `AGENTS.md` and `CLAUDE.md` and pages over 2 MiB. It checks up to 20,000 references and displays the first 200 issues. It does not fetch external links, verify image decoding or follow whole chains of embeds. If a bad entry point prevents reading, try **Files** to open a page directly.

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

- **Archive previews aren't supported yet** or **Couldn't load this file** - Try [the ⋯ or ▾ menu beside Open in the chat preview](#open-a-chat-attachment-or-space-file). For an existing local file, ask for a direct Windows path link or [print one from PowerShell](#print-a-link-from-powershell).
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

This branch builds **0.6.0-alpha.2** for both the regular viewer and MDZ Viewer Dev. The regular candidate uses the same plugin ID as the stable viewer. Installing it updates that installation. Use the separate Dev plugin to test alongside 0.5.0.

From a source checkout, `bun run package` writes the regular candidate to `dist/candidates/` and `bun run package:dev` writes the Dev ZIP to `dist/dev/`. Stable versions use `dist/releases/`. Identical ZIPs stay untouched. A different ZIP at the same path stops packaging by default. See the [packaging instructions](https://github.com/arglebargle-sandbox/mdz-viewer/blob/feature/0.6.0-dev-thread/dev/webmcp/README.md#packaging) for replacement rules.

The [developer guide](https://github.com/arglebargle-sandbox/mdz-viewer/blob/feature/0.6.0-dev-thread/dev/webmcp/README.md) covers builds, tests and the separate `.mdzdev` file handler. Dev 0.6.0-alpha.2 also includes a [thread tab](https://github.com/arglebargle-sandbox/mdz-viewer/blob/feature/0.6.0-dev-thread/dev/webmcp/README.md#thread-tab) for manually selecting an archive. The tab shares the reader, keeps Library downloads disabled by default and does not register WebMCP tools.

[Roadmap](ROADMAP.md) · [Wishlist](https://github.com/arglebargle-sandbox/mdz-viewer/blob/main/WISHLIST.md) · [Third-party notices](plugin/THIRD_PARTY_NOTICES.txt)
