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

- [ ] Copy selected text as Markdown, preserving formatting.
- [ ] Copy a whole section, including its heading and subsections.
- [ ] Ask about a selection with its page name and enclosing heading.
- [ ] Ask about a diagram using the original Mermaid source.
- [ ] Let ChatGPT retrieve a requested page or section from the open archive.
- [ ] Let ChatGPT navigate the panel to a requested page, heading, or diagram.

Before adding conversation actions, verify how Desktop connects the active panel, the MCP server, and the conversation. Keep local copy commands independent of that integration.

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
