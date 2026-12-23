# MDZ Viewer roadmap

Version 0.4.0 adds offline math and support for Obsidian notes. Checked items describe implemented work. Later milestones are proposals. The [viewer](README.md) should keep working offline and leave the original archive unchanged. Any action that shares content with ChatGPT should be explicit.

## 0.3.0 — Reading and navigation

- [x] **Search the archive.** Show matching pages, headings, and snippets. Jump to a result and highlight the match.
- [x] **Navigate back and forward.** Remember the page and scroll position when following links or opening search results.
- [x] **Follow the outline.** Highlight the current section as the reader scrolls and let them collapse heading groups.
- [x] **Resume reading.** Restore the last page and position after a reload.
- [x] **Enlarge images and diagrams.** Offer a full-panel view with pan, zoom, and reset for images and both diagram engines.
- [x] **Read wide tables.** Expand a table without losing the surrounding reading position.
- [x] **Control code blocks.** Copy code, toggle line wrapping, and collapse long blocks.
- [x] **Add keyboard shortcuts** for common reading actions where Desktop allows them.

The [development plugin](https://github.com/arglebargle-sandbox/mdz-viewer/blob/main/dev/webmcp/README.md) supports live Desktop testing with WebMCP. Search, navigation, inspection and position restoration passed in the Windows side panel. Native shortcut routing, focus after opening search and clipboard writes still need manual confirmation.

## 0.4.0 — Markdown and Obsidian compatibility

- [x] Render inline and display math with bundled KaTeX and offline fonts.
- [x] Support Obsidian callouts, including collapsible notes, warnings, and tips.
- [x] Resolve `[[Page]]` and `[[Page#Heading]]` within the archive.
- [x] Embed pages and sections with `![[Page#Section]]`. Detect circular references and limit nesting.
- [x] Preview footnotes on hover or click without moving the reader away from the text.
- [x] Show YAML frontmatter in a collapsible metadata panel.
- [x] Render `==highlighted text==`.
- [x] Evaluate Graphviz and D2 as optional offline diagram engines.

**Verification.** Both builds passed the Chrome test host checks. In ChatGPT Desktop on Windows, the development build opened `Orbit-Notes.mdzdev` and registered all three WebMCP tools. Inline and display math, highlights, YAML, click-to-preview footnotes, section embeds, wiki links and table expansion worked. Searching for `centripetal` opened the folded derivation. Reload preserved the match, fold state and scroll position. Footnote hover was tested in Chrome only.

**Diagram evaluation.** [Viz.js](https://viz-js.com/api/) uses Graphviz compiled to WebAssembly. [D2.js](https://d2lang.com/tour/d2js/) uses WebAssembly and a browser worker. In Chrome 159 the release viewer's content security policy blocked both a minimal WebAssembly compilation and a blob worker. We tested those prerequisites only. Both engines are deferred to keep the current policy intact.

## 0.5.0 — ChatGPT integration

### Open archives from chat

Start with one-click preview in the Desktop side panel, without manual downloads or extraction. Record test results in `research/chatgpt-file-routing.md` in the source repository.

**Locally generated archives**

- [x] Compare two links to the same generated `.mdz` on Windows. The absolute Windows path opened MDZ Viewer 0.4.1. The `sandbox:` link opened Desktop's built-in archive preview.
- [x] Verify a direct link with spaces in both the folder and filename. Desktop opened the correct archive when the Markdown destination was wrapped in angle brackets.
- [x] Bundle a local link skill in MDZ Viewer Dev 0.5.0-alpha.2. Check the Windows path, size and ZIP structure before returning a direct Markdown link.
- [x] Ask for an existing local archive in a fresh Desktop chat. The returned link opened the requested file in MDZ Viewer.
- [x] Include offline local preview links in the 0.5.0 production package. Support newly generated archives, existing files and local paths supplied by Desktop. Keep remote attachment experiments in the development package.
- [x] Accept one absolute Windows archive path with `bun .\check.mjs --link`. Test generated files in paths with spaces, invalid inputs and installer verification of the packaged helper.
- [x] Generate a new archive in a fresh Desktop chat using a path with spaces. The link opened the correct file in MDZ Viewer. The installed helper independently reproduced the link.
- [ ] Confirm from a fresh chat's execution record whether it invoked the bundled helper automatically.

**Cloud-generated archives and ChatGPT Library**

- [x] Test a Library link. Desktop showed “Preview not available”.
- [x] Add a development-only `openai/fileParams` diagnostic and test it with simulated inputs. It reads no archive bytes.
- [ ] Click a genuinely cloud-generated `.mdz` link and record which preview opens.
- [x] Verify that Desktop discovers `mdz_dev_file_params`. A Library mention supplied a reference without the required file ID and download URL.
- [x] Check the live development frame for `selectFiles` and `getFileDownloadUrl`. Neither was exposed in the tested session.
- [x] Compare a direct upload with a Library mention. Both exposed a filename and Library ID. Neither supplied a usable diagnostic input in the tested chat.
- [x] Add an agent-assisted Library workflow to the development build. Use the host transfer receipt, verify the destination and check the source hash when available. Test with a simulated transfer.
- [x] Find the Space archive by name in a fresh chat. The fallback link opened the native Space preview.
- [x] Test explicit Space attachment in a fresh chat. The chat reported it could not create a local copy and returned no preview link.
- [x] Check Codex with default permissions. DNS resolved after escalation, but the tested session lacked a direct Library retrieval tool.
- [x] Retest after the Windows Desktop update. Local development preview worked, both viewer file APIs remained unavailable and the original Space transfer still failed at DNS resolution.
- [x] Repeat the three production link tests after the update. Only the absolute Windows path opened MDZ Viewer.
- [x] Verify a Space `@` mention in the original chat. The supplied workspace path pointed to a pre-existing file with the original item's Library ID.
- [x] Test a Space mention in a fresh Desktop chat. K used `Orbit-Notes(1).mdz` and received a Library reference. J used the original `Orbit-Notes.mdz`.
- [x] Isolate K's setup failure. PowerShell rejected the attachment reader's heredoc before Python started. Record interpreter and path compatibility separately from DNS.
- [ ] Repeat J with the original Space item in a fresh Desktop chat. Compare references before downloading, then verify retrieval and preview by name and by mention when the host supports the transfer.
- [ ] If Desktop supports a handoff, prototype it in the development plugin. Document which routes work in one click and which require an explicit action. Keep local viewing offline.

### Work with the open archive

Before adding conversation actions, verify how Desktop connects the active panel, the MCP server, and the conversation. Keep local copy commands independent of that integration.

- [ ] Copy selected text as Markdown, preserving formatting.
- [ ] Copy a whole section, including its heading and subsections.
- [ ] Ask about a selection with its page name and enclosing heading.
- [ ] Ask about a diagram using the original Mermaid source.
- [ ] Let ChatGPT retrieve a requested page or section from the open archive.
- [ ] Let ChatGPT navigate the panel to a requested page, heading, or diagram.

## 0.6.0 — Archive inspection and portability

- [ ] Show the manifest, entry point, and archive metadata.
- [ ] Browse a file tree with sizes and image thumbnails.
- [ ] Report broken internal links and missing assets with their source pages.
- [ ] Export individual assets without modifying the archive.
- [ ] Summarize validation results and compatibility issues.
- [ ] Test whether Desktop can route `.md.zip` directly without claiming unrelated `.zip` files.

## Reading preferences — Unscheduled

Keep the toolbar compact and group preferences in a settings menu.

- [ ] Follow the Desktop theme by default and allow a light or dark override.
- [ ] Offer reading fonts such as Inter and Segoe UI, adjustable line height, and a maximum text width.
- [ ] Let readers choose a code font and syntax highlighting theme.
- [ ] Add a distraction-free reading mode.
- [ ] Set a preferred diagram engine while retaining per-diagram overrides.

Editing, synchronization, and persistent annotations are outside these milestones.
