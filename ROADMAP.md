# MDZ Viewer roadmap

Version 0.5.0 adds local preview links for ChatGPT Desktop on Windows. Checked items record completed work and tests. Unchecked items are proposals or outstanding verification.

The [privacy and permission policy](https://github.com/arglebargle-sandbox/mdz-viewer/blob/main/docs/POLICY.md) separates file acquisition, rendering and sharing. Acquiring a selected remote file may require a download. The [viewer](README.md) must render offline, leave the original unchanged and share content only on explicit request.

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

**Diagram evaluation.** [Viz.js](https://viz-js.com/api/) uses Graphviz compiled to WebAssembly. [D2.js](https://d2lang.com/tour/d2js/) uses WebAssembly and a browser worker. In Chrome 159 the release viewer's content security policy blocked both a minimal WebAssembly compilation and a blob worker. We tested those prerequisites only. Both engines remain deferred pending separate evaluations of WebAssembly and worker permissions with networking disabled.

## 0.4.1 - Installation and updates

- [x] Update a dedicated local marketplace from the new installation folder without a manual uninstall. Verify installed files and attempt rollback if the folder switch fails.

## 0.5.0 - ChatGPT integration

### Open archives from chat

**0.5.0 supports local files on Windows.** In a fresh Desktop chat, a request for a new two-page archive produced a working preview link to `Astronomy Notes/Lunar Eclipse.mdz`. The side panel opened the correct file and rendered its diagram. See [Open a local archive](README.md#open-a-local-archive) for examples.

- [x] Link existing and newly generated local archives using absolute Windows paths, including paths with spaces.
- [x] Check the file type, size and ZIP boundaries before printing a link. Support `bun .\check.mjs --link` with an optional absolute archive path.
- [x] Verify that an upgrade installs the link helper and restores the previous marketplace if the cached helper differs from the package.
- [ ] Confirm automatic helper invocation from a fresh chat's command record. The installed helper independently reproduced the link in the generation test.

### Space and remote attachments

A Space mention can supply an existing local file or just a Library reference. The regular 0.5.0 viewer also appears in the chat preview menu. See [Desktop attachment routing](#desktop-attachment-routing) for the 0.6.0 guidance and [routing tests](https://github.com/arglebargle-sandbox/mdz-viewer/blob/feature/0.6.0-dev-thread/research/chatgpt-file-routing.md) for the evidence.

- [x] Keep the attachment diagnostic and transfer experiment in the development package. Test metadata handling, destination checks and hash verification with simulated inputs.
- [x] Check the live panel for file selection and download APIs. Neither was exposed in the tested frame.
- [ ] Repeat the Space mention in a fresh chat with the same original item. Compare the supplied reference before attempting a download.
- [x] Verify a Library transfer by identity, version and digest (X). Desktop later rendered Orbit Notes from its own temporary preview path (Y).
- [ ] Click a genuinely cloud-generated `.mdz` link and record which preview opens. The generated archives tested so far were local.
- [ ] If Desktop supplies a native file input, test the handoff in the development plugin while preserving offline local viewing.

### Work with the open archive

**Proposed follow-up.** Verify how Desktop connects the active panel, the MCP server and the conversation. Keep local copy commands independent of that integration.

- [ ] Copy selected text as Markdown, preserving formatting.
- [ ] Copy a whole section, including its heading and subsections.
- [ ] Ask about a selection with its page name and enclosing heading.
- [ ] Ask about a diagram using the original Mermaid source.
- [ ] Let ChatGPT retrieve a requested page or section from the open archive.
- [ ] Let ChatGPT navigate the panel to a requested page, heading, or diagram.

## 0.6.0 — Web viewer investigation and archive inspection

### Desktop attachment routing

**All four Desktop sources have a preview route.** Local files and locally generated archives can open directly through a Windows path. Local `sandbox:` links and chat attachments can open through the chat preview menu. For a Space file, attach it with `@` first. The agent can guide the user through this menu without retrieving the archive.

On Windows Desktop 26.1218.51550, click the filename in chat. Click **⋯** or **▾** next to **Open** in the preview toolbar. Under **Open in ChatGPT**, choose **MDZ Viewer**. The main **Open** button and download icon have different actions.

- [x] Confirm manual viewer selection from a local `sandbox:` link (AB). Keep direct Windows links for one-click access. Cloud-generated links remain unverified.
- [x] Verify that Desktop can open a temporary copy in the regular viewer (Y). Space's own preview offered no viewer for either File or ZIP items (Z).
- [x] Confirm the menu remains available for an `@` attachment after the agent's reader fails (AA). Recommend that menu in both preview workflows before asking for a Windows path.
- [ ] Verify the revised guidance in a fresh chat with a failed attachment read. Record whether the chosen attachment renders and whether the agent can read it separately.

### Protect packaged builds

- [x] Set the regular viewer and Dev build to `0.6.0-alpha.1`. Check the regular package version against the lockfile and plugin manifest.
- [x] Separate stable, candidate and Dev ZIPs. Preserve identical files and require an explicit replacement for changed candidate or Dev builds. Refuse to replace stable ZIPs.
- [x] Test the packaging commands outside a Git checkout, including legacy ZIP preservation and version mismatches.

### Open a viewer tab in ChatGPT Web

The [platform matrix](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#platform-support) lists thread entrypoints on Web. File-click routing and host file resources are Desktop features. The proposed web flow starts with opening a tab, then choosing an archive. Dev 0.6.0-alpha.1 includes a manual thread tab. Production 0.5.0 and Dev 0.5.0-alpha.3 remain file-only for viewer entrypoints.

- [x] Test an empty thread launch against 0.5.0. The file handler expects a descriptor, and its offline policy blocks downloads.
- [x] Exercise an isolated prototype with a browser file picker and simulated [Library helpers](https://developers.openai.com/plugins/reference#file-apis). See [tests N and O](https://github.com/arglebargle-sandbox/mdz-viewer/blob/main/research/chatgpt-file-routing.md#web-viewer-investigation) for the build and test boundaries.
- [x] Integrate `mdz_dev_thread` as a separate development resource on the 0.5.0 codebase. The Desktop file handler stays offline. Library downloads require a user selection and a build configured for one HTTPS origin.
- [x] Find the Dev tab in fresh Windows Desktop chats in both modes. Verify local selection, search, reload, diagrams and SVG in Codex. Both modes lacked the two Library helpers (Q–W).
- [ ] Verify tab discovery and both pickers in live ChatGPT Web. Record versions, workspace, transport and helper availability. Test cancellation, ambiguous selection, expired URLs, redirects, size limits, CSP and CORS.
- [ ] Check the selected `Orbit-Notes.mdz` against the sample digest. Test math, embeds, search and reload, then check diagrams and SVG with `Inside-MDZ.mdz`.
- [ ] Evaluate hosted MCP distribution that serves the viewer without receiving archive bytes or download credentials. Decide on web release support after live testing.

### Archive inspection and portability

**Available for local testing in 0.6.0-alpha.2.** The [archive inspector](README.md#inspect-an-archive-060-alpha2) runs in the shared reader, including the Dev thread tab. The 0.5.0 release remains unchanged.

- [x] Show the manifest, resolved entry point, archive sizes and metadata.
- [x] Browse and filter a file tree with sizes and image thumbnails.
- [x] Report broken internal links, missing sections and missing images with their source pages.
- [x] Summarize validation results and compatibility warnings on demand.
- [ ] Verify inspector navigation, focus and scrolling in the live Windows Desktop side panel.
- [ ] Export individual assets without modifying the archive.
- [ ] Test whether Desktop can route `.md.zip` directly without claiming unrelated `.zip` files.

## Reading preferences — Unscheduled

Keep the toolbar compact and group preferences in a settings menu.

- [ ] Follow the Desktop theme by default and allow a light or dark override.
- [ ] Offer reading fonts such as Inter and Segoe UI, adjustable line height, and a maximum text width.
- [ ] Let readers choose a code font and syntax highlighting theme.
- [ ] Add a distraction-free reading mode.
- [ ] Set a preferred diagram engine while retaining per-diagram overrides.

Editing, synchronization, and persistent annotations are outside these milestones.
