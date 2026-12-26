# MDZ Viewer architecture

Developer guide  ·  MDZ Viewer 0.5.0

## Why the file needs to be local

**Desktop chooses the preview before the plugin sees the file.** MDZ Viewer 0.5.0 relies on the local file handler route we verified on Windows. The local-copy requirement comes from that integration. Neither the archive format nor the Markdown renderer needs a Windows path.

When the user clicks a direct Windows path, Desktop can select `mdz_open` and supply an opaque `file.resourceUri`. The iframe sends that reference back to Desktop to request the bytes. The Model Context Protocol (MCP) server supplies the viewer app and echoes the file descriptor. It has no Space download client.

On Windows Desktop 26.1218.51550, the built-in chat preview offered a second route to the registered handler. Click **⋯** or **▾** next to **Open** in the preview toolbar. Under **Open in ChatGPT**, choose **MDZ Viewer**. In the Orbit Notes test, Desktop opened a temporary copy and the viewer rendered the first page. The agent’s workspace copy and Desktop’s temporary file had different paths.

## From a chat reply to a rendered page

For `Lunar Eclipse.mdz`, ChatGPT can save the archive directly on the user’s PC and return a local preview link. For an archive stored in Space, attach it using `@` and open its filename in chat. The Space preview itself lacked the viewer menu in our tests. If the host already supplies a verified local path for the selected attachment, reuse it. A Library ID or a matching filename alone cannot establish that path.

```mermaid
flowchart TD
    A["Local preview helper"] -->|"Windows link"| B["Chat"]
    B -->|"Direct Windows link"| D["Desktop"]
    A2["Space file"] -->|"Attach with @"| C2["Chat attachment"]
    C2 --> H["Chat preview"]
    L["Local sandbox link"] --> H
    H -->|"Choose MDZ Viewer beside Open"| D
    S["Bun MCP server"] -->|"Handler and UI"| D
    D -->|"Selected file reference"| V["Viewer iframe"]
    V -->|"Read this reference"| D
    D -->|"Archive bytes"| R["Reader in the iframe"]
    R --> P["Interactive page"]
```

The reader and its transport run in the same iframe. The helper can prepare a link. A valid direct link also works without it. The successful fresh-chat preview established the result, but the command record did not establish which helper ran. Once the panel has the bytes, changing pages, searching and expanding diagrams all run inside the iframe.

## Three names for three jobs

| Identifier | Owner and meaning |
| --- | --- |
| `C:/Astronomy Notes/Lunar Eclipse.mdz` | A location on the Windows machine. Desktop interprets it when the user clicks. |
| `ui://mdz-viewer/viewer-v4` | The MCP server’s HTML resource. Every production archive uses the same app. |
| `file.resourceUri` | An opaque reference supplied by Desktop for the selected file. The iframe passes it back unchanged. |

The two URIs can both appear in a `resources/read` request. **Identify the caller and destination before debugging the payload.** A request for the archive sent to the Bun server will always fail.

## Reading this guide

1. [Registration and link routing](#registration-and-link-routing)
2. [Two resource reads](#two-resource-reads)
3. [Keeping the right file on screen](#keeping-the-right-file-on-screen)
4. [From ZIP bytes to a page](#from-zip-bytes-to-a-page)
5. [Rendering untrusted content](#rendering-untrusted-content)
6. [Building and diagnosing the plugin](#building-and-diagnosing-the-plugin)

This guide describes [MDZ Viewer 0.5.0 on Windows](https://github.com/arglebargle-sandbox/mdz-viewer/tree/v0.5.0). The [privacy and permission policy](https://github.com/arglebargle-sandbox/mdz-viewer/blob/v0.5.0/docs/POLICY.md) separates acquiring bytes, displaying them and sharing content. Paths refer to the project root. Example file references are illustrative. The iframe uses the request IDs shown for its first two file reads. Desktop behavior comes from the project’s local preview trials, including the fresh-chat eclipse test. Other hosts can implement different routing policies.

---

## Registration and link routing

There are two inputs to a successful preview. Desktop needs a registered handler, and the click must arrive through a route that uses it. You can test those conditions separately.

### What the host discovers

The local marketplace points at `plugin/`. Its manifest identifies the plugin. The production `.mcp.json` starts `bun ./server.mjs` in that directory. At startup the server reads `target.json`, the manifest and the built `viewer.html`, and checks that the names agree. It holds the HTML in memory for subsequent reads.

The server handles one JSON-RPC message per line over stdio. It advertises tools and resources, answers `ping`, lists one static UI resource and exposes no resource templates. Here is the routing subset of the single descriptor returned by `tools/list`.

```json
{
  "name": "mdz_open",
  "_meta": {
    "ui": {
      "resourceUri": "ui://mdz-viewer/viewer-v4"
    },
    "openai/ui": {
      "entrypoints": [
        { "type": "file", "extensions": [".mdz"] }
      ]
    }
  }
}
```

The `ui` field binds a tool to an MCP App. The OpenAI extension advertises the file type to Desktop. A generic MCP client can discover the tool without offering file-click routing. This also leaves Windows Explorer associations untouched.

### What the helper checks

For a new or existing file, the caller passes one literal absolute Windows drive path to `plugin/skills/preview-mdz-local/scripts/link.mjs`. The helper rejects UNC paths, device names, relative segments, `#` and percent-encoded octets. It also rejects a final path component that is a symbolic link. It checks for a regular `.mdz` file of at most 24 MiB and opens it read-only.

It checks the four-byte ZIP local header signature, then scans up to 65,557 bytes from the end. It requires an end-of-central-directory signature with a comment length that reaches the end of the file. This catches common truncations cheaply. It cannot prove that the notebook has a readable first page, or that the same bytes will still be there at click time.

The output is one Markdown link. The angle brackets preserve spaces in the destination.

```text
[Lunar Eclipse.mdz](<C:/Astronomy Notes/Lunar Eclipse.mdz>)
```

### A useful control experiment

Tests B and D used the same locally generated `Orbit-Notes.mdz`. The `sandbox:` link opened Desktop’s built-in archive preview. The direct Windows path opened MDZ Viewer, as it did for existing local archives and the eclipse notebook in M.

Test AB followed a local `sandbox:` link to the repository sample and confirmed manual selection through **▾** beside **Open**. A `sandbox:` prefix alone does not establish where a file was generated. Cloud-generated links remain unverified.

Tests C and Z found no viewer option in Space. Attaching a Space file with `@` makes it available through the chat attachment route. Desktop can manage a temporary copy for display (Y) independently of an agent-assisted transfer (X).

**Check the chat preview menu even when the agent cannot read the attachment.** In test AA, the agent failed to reserve a workspace directory. The chat still offered MDZ Viewer. A remote reference alone supplies no local path. Never substitute an unrelated file with the same name.

**Source** · `plugin/.mcp.json`, `plugin/server.mjs`, `plugin/target.json`, `tests/preview-links.mjs` and the [OpenAI file extension entrypoint](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#file-extension-entrypoint).

---

## Two resource reads

The server and iframe speak JSON-RPC on separate transports. The first read retrieves the software. The second retrieves the user’s document. Only Desktop participates in both.

```mermaid
sequenceDiagram
    participant S as Bun server
    participant D as Desktop
    participant V as Viewer
    D->>S: tools/list
    S-->>D: mdz_open and UI URI
    D->>S: resources/read for UI
    S-->>D: HTML in text
    D->>S: tools/call with file
    S-->>D: structuredContent.file
    D->>V: Mount HTML
    V->>D: ui/initialize
    D-->>V: Host context
    V->>D: Initialized
    D->>V: File notification
    V->>D: resources/read for file
    D-->>V: Base64 in blob
```

This is one possible order. Desktop can preload the UI, and the iframe can receive the tool input before the result. An implementation that always waits for both notifications adds an unnecessary dependency.

### Desktop to server over stdio

On `initialize` the server accepts MCP revisions `2025-11-25`, `2025-06-18`, `2025-03-26` and `2024-11-05`. It proposes the first for an unrecognized version. The UI read returns `contents[0].text` with MIME type `text/html;profile=mcp-app`, fullscreen display metadata and empty connect and resource domain lists.

At `tools/call` the input schema requires `arguments.file.name` and `arguments.file.resourceUri`. The runtime checks the tool name, a case-insensitive `.mdz` suffix and a nonblank URI string. It copies just those fields into the result. This is the full shape of that result, with an illustrative URI.

```json
{
  "content": [],
  "structuredContent": {
    "file": {
      "name": "Lunar Eclipse.mdz",
      "resourceUri": "host-resource://example/42"
    }
  }
}
```

The server neither interprets the URI scheme nor opens an arbitrary path. A successful tool call proves only that the descriptor passed those checks.

### Iframe to Desktop over postMessage

The panel sends `ui/initialize` with ID 1 and Apps protocol version `2026-01-26`. It applies the host theme, then sends `ui/notifications/initialized`. This handshake is separate from MCP version negotiation on stdio.

The preferred input is `ui/notifications/tool-input` at `params.arguments.file`. A `ui/notifications/tool-result` can supply `params.structuredContent.file` if no file is current. The panel repeats the file checks and asks its parent for binary data.

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "resources/read",
  "params": {
    "uri": "host-resource://example/42",
    "_meta": {
      "openai/resource": { "representation": "blob" }
    }
  }
}
```

Desktop resolves the reference. The panel looks for a matching URI in `result.contents`, accepting a single item without a URI as a compatibility fallback. It requires a string `blob`, checks encoded length, decodes base64 and checks for at least four bytes beginning with `PK`. The archive library handles the actual ZIP structure.

**Source** · `plugin/server.mjs` and `src/app.js`. See [MCP stdio transport](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) and [MCP Apps overview](https://modelcontextprotocol.io/extensions/apps/overview).

---

## Keeping the right file on screen

Imagine opening the eclipse notebook, then picking a second one while the first is still loading. Even if Desktop returns both files correctly, rendering them in arrival order can put the wrong document on screen.

### Which reply wins?

```mermaid
sequenceDiagram
    participant V as Viewer
    participant D as Desktop
    D->>V: Select A
    V->>D: Read A, id 2
    D->>V: Select B
    V->>D: Read B, id 3
    D-->>V: A, id 2
    Note over V: Discard stale reply
    D-->>V: B, id 3
    Note over V: Accept and decode B
    D-->>V: Duplicate B, id 3
    Note over V: No read pending
```

The panel accepts a methodless response only while `pending` is true and `id === sequence`. It clears `pending` before decoding. A second notification for the current URI does nothing, even if the descriptor came through the other notification type. A forced reload deliberately generates a fresh ID for the same URI.

### How work becomes stale

| Scope | What invalidates it |
| --- | --- |
| File reply in `app.js` | A new read or teardown advances `sequence`. |
| Page in `reader.js` | Clearing the reader or starting another visit increments `generation`. Asynchronous work checks its ticket before committing the page. |
| Diagram in `diagrams.js` | A new render or disposal makes an earlier completion obsolete. |
| Query in `search.js` | Closing search or editing the query invalidates the job, including one paused at “Show more results.” |

The request ID check alone is insufficient. If A has already started parsing before B is selected, the old read has passed the transport check. The reader’s ticket then prevents A from replacing B’s page.

### Timeouts and teardown

There are separate 20-second status timers for initialization, finding a selection and waiting for the blob. A timeout updates the message. A matching late reply can still succeed until a new request supersedes it.

**Reload** snapshots the current position, clears the archive and both history stacks, and requests fresh bytes. It revisits the saved path if that page still exists and fits the page limit. Otherwise it uses the archive’s entry point.

On `ui/resource-teardown` the app clears the timer, invalidates work, disposes the current view, disables reload, forgets the selected file and acknowledges the request. Reading history lives in the panel.

**Source** · `src/app.js` handles the transport. `src/reader.js` owns `loading`, `read`, `visit` and `clear`.

---

## From ZIP bytes to a page

A visit starts with an archive-relative path. The reader prepares a detached document fragment, checks that the visit is still current, and only then replaces the visible article. An ordinary page change reuses the archive already in the iframe.

```mermaid
flowchart TD
    A["Open archive and check entries"] --> B["Select a Markdown page"]
    B --> C["Parse into an inert template"]
    C --> D["Resolve links, images and embeds"]
    D --> E["Render math"]
    E --> F{"Still the current visit?"}
    F -->|"No"| G["Discard fragment"]
    F -->|"Yes"| H["Replace article"]
    H --> I["Mount diagrams and controls"]
    H --> J["Restore reading position"]
```

### Archive and page selection

`MdzArchiveCore.open(bytes)` opens the ZIP in memory. The reader checks the entry list and calls `resolveEntryPoint()`. The eclipse archive opens at `index.md`. The implementation delegates that choice to the archive library. It also builds a Markdown index that excludes root-level `AGENTS.md` and `CLAUDE.md` from search, the page list and wiki lookup. Direct Markdown links can still reach these files.

### Relative paths survive embedding

Suppose `index.md` contains `![[lessons/geometry#Umbra]]` and `lessons/geometry.md` references `images/shadow.svg`. The viewer looks up `lessons/images/shadow.svg` because it resolves each page in its own directory before nesting it. The selected section runs from the matching heading up to the next heading of the same or higher level. Embedded IDs are stripped to avoid collisions with parent anchors.

- **Markdown links** use `archive.resolveLink`. Internal Markdown targets call `visit` with a path and optional fragment. External HTTP(S) links retain a deliberate outbound action.
- **Wiki links** use an index of NFC-normalized, lowercased names without Markdown extensions. Lookup tries a sibling path, then a root path, then a unique short name. A collision remains ambiguous. A path climbing above the root fails.
- **Embeds** track the chain of ancestor paths. A cycle, missing section or exhausted budget produces an inline explanation so the surrounding page remains readable.

### Why search can highlight a formatted phrase

For the Markdown `Earth’s **dark** shadow`, searching for “dark shadow” spans two text nodes. Search groups text by block, records a block index plus character offsets, then rechecks the matched text on the destination page before marking each affected node.

The scanner escapes the query for a literal, case-insensitive Unicode match against paths and parsed page text. It waits 160 ms after typing, yields between pages when needed and pauses every 100 results. It scans the underlying pages before embed expansion, so reused content is found at its source.

### What Back restores

Each direction keeps up to 100 snapshots. They include the page, search hit, open sections, code and diagram settings, scroll position and first visible block offset. For up to 3.5 seconds a resize observer compensates for late changes in layout, such as an image loading above the target. User input stops the adjustment.

**Source** · `src/reader.js`, `src/markdown.js`, `src/pages.js`, `src/search.js` and `src/outline.js`.

---

## Rendering untrusted content

Treat the archive as data throughout the pipeline. The server’s read-only annotations describe intended behavior. The concrete checks live in the transport, parser and individual renderers.

### Where the boundaries are

**Host messages.** The iframe posts to `window.parent` with a wildcard target origin. It checks `event.source === window.parent` and `jsonrpc === "2.0"` on incoming messages. That checks the sending window, without authenticating the parent’s origin. The design relies on Desktop to embed the app and authorize reads.

**Markdown.** The viewer protects math spans before calling `renderMdzipMarkdown` with sanitization enabled. It parses the result into a template and removes active elements and alternate resource attributes such as `srcset` and `poster`. Front matter is displayed as text.

**Images.** An image must resolve inside the archive, have an allowed extension and yield a `data:image/` URI. This includes SVG files used as images. A remote image becomes a placeholder. HTTP(S) hyperlinks can still be opened intentionally with `noopener noreferrer`.

**Network policy.** The app’s HTML sets `default-src 'none'`, admits inline scripts and styles for the bundle, allows data images and fonts, and disables base URLs and form submissions. Markdown sanitization still matters because the app itself runs inline code. Offline rendering does not imply that the surrounding ChatGPT conversation is offline.

### Picking a diagram engine

```mermaid
flowchart TD
    A["Auto mode"] --> B["Try Pele"]
    B -->|"Success"| C["Sanitize SVG"]
    B -->|"Ordinary error"| D["Try Mermaid.js"]
    B -->|"Limit reached"| E["Show error and source"]
    D -->|"Success"| C
    D -->|"Failure"| E
    C --> F["Show diagram"]
```

The diagram shows **Auto** after the source-length check. Selecting **Pele** disables fallback. Selecting **Mermaid.js** skips Pele. The official renderer initializes lazily from the local bundle with strict security enabled. A limit error in Pele stops the automatic retry, so an expensive diagram cannot simply spend a second rendering budget.

Generated SVG passes through DOMPurify. The viewer forbids scripts, foreign objects, images and several animation elements and removes link destinations. This path is separate from displaying an archived SVG as an image. **Expand** clones the rendered graphic into a dialog, leaving the original in place.

### Limits enforced by 0.5.0

| Scope | Rule |
| --- | --- |
| Transport | 24 MiB file cap in the helper. The iframe rejects blobs longer than 33,554,432 base64 characters before decoding. |
| ZIP directory | At most 4,096 entries, 16 MiB per file and 64 MiB in total, using declared sizes. |
| Markdown | 2 MiB per page. Search skips oversized pages. |
| Embeds | Three levels, 24 inclusions and 4 MiB of additional source per prepared view. |
| Images | Up to 67,108,864 data URI characters per view. Repeat uses count even when the URI is cached. |
| Diagrams | First 64 blocks per view. Limits per diagram are 48,000 source characters, 800 edges and 4,000,000 output characters. Mermaid.js also limits nodes to 1,000. |
| Math | Up to 256 expressions per assembled view. KaTeX uses `maxSize: 20`, `maxExpand: 400`, strict errors and a trust callback that denies requests. |

These limits measure different things. ZIP sizes describe entries, string limits use JavaScript length, and neither predicts peak browser memory. A bad formula retains its TeX. A failed diagram exposes its source. An archive that exceeds the directory limits fails before the reader selects a page.

**Source** · `src/index.html`, `src/markdown.js`, `src/pages.js`, `src/diagrams.js` and `src/inspect.js`.

---

## Building and diagnosing the plugin

Start with the smallest test that crosses the boundary where the failure occurred. A registered server can pass every stdio test while Desktop sends a particular link to a different preview.

### Production and development

| Setting | Production | Development |
| --- | --- | --- |
| Version | `0.5.0` | `0.5.0-alpha.3` |
| Plugin | `mdz-viewer` | `mdz-viewer-dev` |
| Extension | `.mdz` | `.mdzdev` |
| Tool | `mdz_open` | `mdz_dev_open` |
| UI URI | `ui://mdz-viewer/viewer-v4` | `ui://mdz-viewer-dev/viewer-v5` |

`build.mjs` injects the selected name, version and extension. esbuild targets Chrome 125 and emits an IIFE. The script, stylesheet and KaTeX WOFF2 fonts go into one HTML resource. A production check rejects development-only imports, instrumentation markers and source-map references. The server reads the bundle at startup, so restarting a stale server matters after a rebuild.

The development entry point adds three **WebMCP** controls in the panel. `mdz_dev_state` inspects the view, `mdz_dev_search` locates text and `mdz_dev_action` operates the UI. They are separate from the plugin’s stdio handler.

The development-only `mdz_dev_file_params` diagnostic declares `openai/fileParams` for a file argument containing `file_id` and `download_url`. It checks the input shape and HTTPS URL, reports flags and returns `bytesRead: 0`. It never fetches the archive. A positive diagnostic would establish attachment delivery to a tool, leaving click routing as a separate question.

### What a web tab would change

The production tool requires a file descriptor. An empty thread launch supplies none, so the existing panel cannot use that input to open a document. Its policy also blocks direct downloads. The [web investigation](https://github.com/arglebargle-sandbox/mdz-viewer/blob/v0.5.0/research/chatgpt-file-routing.md#web-viewer-investigation) covers a separate prototype that obtains bytes after a user selection. Neither build in the table includes that prototype. A successful simulated picker does not verify ChatGPT Web access.

### Reproduce the layers

Use npm, Bun and Chrome with Node.js. CI packages with Node.js 24. The Windows release checks also passed with Node.js 26.15.1 and Chrome 159. Install the locked dependencies once. The test script builds both targets, runs protocol, isolation and installer checks, then runs browser and WebMCP tests.

```powershell
npm ci
bun run test
bun run package
bun run package:dev
```

From an extracted production package, these checks exercise the package, installed handler discovery and local link generation respectively. The host check requires an installed plugin and the Codex CLI. Substitute a real file path in the final command.

```powershell
bun .\check.mjs
bun .\check.mjs --host
bun .\check.mjs --link 'C:\Astronomy Notes\Lunar Eclipse.mdz'
```

The installer uses `bun .\check.mjs --install`. Fully quit Desktop, including its tray process, before an upgrade. Keep the extracted folder in place as the local marketplace. When changing folders, keep the old folder intact. The installer checks the dedicated local marketplace and compares the cached runtime and preview helper with the package. If registration or verification fails during a switch, it attempts to restore the previous marketplace and installation. A discovery-only failure leaves the new files installed so you can retry `--host`.

### Find the first failing step

| Symptom | Check first |
| --- | --- |
| Built-in archive message in chat | Check **⋯** or **▾** beside **Open** for **MDZ Viewer** under **Open in ChatGPT**. |
| Space preview | Attach the file in chat with `@` and click its filename there. If needed, try a direct drive link to a verified local copy. |
| No handler in Desktop | Run `--host`. Check `mcpServerStatus/list` for the tool, extension and UI URI together. |
| Server error `-32602` | Inspect the tool name, extension and nonempty file URI. |
| Server error `-32002` | Check for a stale UI URI or an archive read incorrectly sent to the UI server. |
| Panel waits for a file | Trace initialization and both tool notification shapes. |
| “No binary reply” | Match the parent response ID, the requested URI and the blob representation. |
| “Cannot open archive” | Check base64, ZIP structure, declared sizes and entry point. |
| A single diagram fails | Inspect **Source**, compare engines and check limits before changing the parser. |

**Final acceptance test.** Generate a two-page notebook in a fresh Windows chat, using spaces in the directory and filename. Click the direct link and confirm the folder in the breadcrumb. Follow an internal link, go back, search for a phrase and reload. Record host routing separately from the renderer results. A mocked parent can exercise the iframe but cannot prove that Desktop routes a real click.

**Source** · `build.mjs`, `scripts/targets.mjs`, `check.mjs`, `install.mjs`, `dev/file-params.mjs`, `dev/webmcp/README.md`, `test.mjs` and `research/chatgpt-file-routing.md`.
