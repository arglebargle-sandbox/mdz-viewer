# Opening MDZ files from ChatGPT

**Last updated 2026-12-25 · 0.5.0 routing and 0.6.0 web investigation**

**For a file already on the Windows machine, use its absolute path in the chat link.** On the tested ChatGPT Desktop build, clicking that link opened MDZ Viewer in the side panel without a manual download or extraction. The same file linked with `sandbox:` opened Desktop's built-in archive preview.

## Results at 0.5.0

| Starting point | Observed behavior | Evidence |
| --- | --- | --- |
| Existing local file or archive generated on this PC | An absolute Windows link opened MDZ Viewer, including paths with spaces. | A, D, E, F, L, M |
| Same local file linked with `sandbox:` | Desktop showed its built-in archive preview. | B, D, J |
| Direct Space link | Space showed “Preview not available”. | C, G, J |
| Space item selected with `@` | One chat supplied an existing workspace path. A fresh chat with a different item supplied only a Library reference. | J, K |
| Remote-only archive | No verified transfer into the Windows workspace. Directory setup and DNS failed at different stages in different tests. | G–K |

In M, the fresh chat returned a working link without instructions about the plugin or link syntax. We reproduced the link with the installed helper, but the command used in that chat remains unknown. The entries below preserve observations from each build. See [Next checks](#next-checks) for outstanding tests.

## 2026-12-22 · Desktop link tests

Windows 11, ChatGPT Desktop with Codex, MDZ Viewer 0.4.1. The exact Desktop build number was not recorded. The user clicked the links in chat and supplied screenshots of the resulting tabs.

| Test | Link to `Orbit-Notes.mdz` | Observed side panel |
| --- | --- | --- |
| A | Absolute Windows path to the [repository sample](../Orbit-Notes.mdz) | MDZ Viewer rendered “A clock in the sky” |
| B | `sandbox:` link to a copy generated locally in the chat workspace | “Archive previews aren't supported yet” |
| C | ChatGPT Library link to the uploaded sample | “Preview not available” with download and attachment options |
| D | Absolute Windows path to the **same file as B** | MDZ Viewer rendered “A clock in the sky” |

**B and D isolate the effect of the link format.** D's breadcrumb ended in `outputs/mdz-routing-050/Orbit-Notes.mdz`, confirming that Desktop opened the generated file. The experiment shows which preview appeared. It does not establish how Desktop internally selects a handler.

### Reproduce the comparison

1. Use a local chat with the production viewer enabled. Copy the sample into a local output directory and verify both files with `Get-FileHash`.
2. Present the links separately. In the first attempt, two links with the same filename appeared as blank table cells. The cause remains unknown.
3. For B and D, substitute the same real path into both examples below. Click each link manually, then record the tab title, breadcrumb and visible heading or error. For C, open the Library link without downloading the file.

~~~markdown
B · [Generated archive](sandbox:/C:/example/Orbit-Notes.mdz)

D · [Orbit-Notes.mdz](C:/example/Orbit-Notes.mdz)
~~~

The original and generated copies were each 1,326 bytes with SHA-256 `19a91ba6faa20fa4d8e1cd8067b09b16b0fee4ace62de39e36044d9711d348ff`. Library accepted the same upload as `application/zip`. DNS restrictions prevented an independent hash check of the stored copy. B used a Windows workspace file. A cloud-generated attachment still needs its own test.

## 2026-12-22 · Attachment experiment

The [file extension entrypoint](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#file-extension-entrypoint) supplies a filename and an opaque `resourceUri` when Desktop opens a file with the viewer. The [production handler](../plugin/server.mjs) uses this contract. The [OpenAI file input declaration](https://developers.openai.com/plugins/reference#define-file-inputs) describes how ChatGPT supplies file metadata to a tool. A successful tool call alone would leave the original click behavior unresolved.

The development build `0.5.0-alpha.1` adds [a separate MCP tool](../dev/file-params.mjs), `mdz_dev_file_params`. It validates the shape of a file ID and HTTPS URL, reports whether optional metadata matches MDZ and ZIP, and reads zero archive bytes. It never echoes the supplied ID, URL or filename. The [development panel](../dev/diagnostics.js) also checks for `selectFiles` and `getFileDownloadUrl` without invoking them.

| Verification | Result |
| --- | --- |
| [Simulated attachment inputs](../tests/file-params.mjs) | Passed metadata, rejection and redaction checks |
| Browser and package tests | Full suite passed. All 14 production files matched 0.4.1 byte for byte |
| Temporary Codex profile | CLI installed and enabled the dev plugin. Cached runtime files matched the package |
| App-server discovery in that profile | Both MCP servers reported Windows error 5, “Access is denied”. Live Desktop delivery remains unverified |

## 2026-12-22 · E — Spaces in Windows paths

**Passed in Desktop with MDZ Viewer 0.4.1.** A byte-identical copy of the sample opened from a direct Markdown link with the destination in angle brackets. The screenshot showed the breadcrumb ending in `MDZ Link Tests / Orbit Notes.mdz` and the heading “A clock in the sky”.

~~~markdown
[Orbit Notes.mdz](<C:/example/MDZ Link Tests/Orbit Notes.mdz>)
~~~

Use literal spaces inside the angle brackets. This test covered a manually composed link in the current chat. A fresh chat using a bundled skill remains a separate check.

## 2026-12-22 · Development upgrade rehearsal

Codex CLI 0.178.0 switched the development marketplace from 0.4.1 to 0.5.0-alpha.1 in an isolated Windows profile using the CLI marketplace commands. Only the new version was listed as installed and enabled. The six checked runtime files matched the extracted package, and the cached tool passed simulated attachment, redaction and rejection tests.

The package's `--link` output round-tripped through a Markdown parser in a directory with spaces and parentheses. Desktop click behavior for parentheses is unverified. The simulated Chrome host passed the WebMCP checks with file helpers absent and with stub helpers present.

The live Desktop profile still had both viewers at 0.4.1 during E. The absence of the alpha attachment tool in that session says nothing about Desktop support for `openai/fileParams`. Cloud environment discovery failed, so no cloud-generated link was tested.

## 2026-12-22 · Live development panel and Library mention

The active Windows profile listed MDZ Viewer Dev 0.5.0-alpha.1 as enabled. The chat exposed `mdz_dev_file_params` with required `file_id` and `download_url` fields. Tool discovery succeeded despite the earlier error in the isolated profile.

| Check | Observed result |
| --- | --- |
| Local Orbit Notes development panel | “A clock in the sky” rendered. Three WebMCP tools registered and `mdz_dev_state` returned `ready: true` on `index.md`. |
| File helpers | `filePicker: false` and `fileDownloadUrl: false`. This frame exposed neither helper at the time of the check. |
| Library `@Orbit-Notes.mdz` mention | The verified reference supplied a filename and `library_file_id`. No host file object with `file_id` and `download_url` was available to pass to the diagnostic. |

The mention did not provide a valid tool input. No diagnostic call was made and no signed URL was requested. A direct attachment may behave differently. Compare it with a mention before drawing conclusions about Desktop support for file inputs.

## 2026-12-22 · Direct attachment compared with a Library mention

The direct upload appeared as `Orbit-Notes(1).mdz` with a different Library ID from the earlier mention. Both messages exposed the same two fields to the agent, a filename and `library_file_id`. Neither supplied the `file_id` and `download_url` pair required by `mdz_dev_file_params`. The tool remained discoverable. No valid call could be made in this session, so host-side argument injection remains untested. The separate chat attachment listing failed with error −32000.

As a separate fallback, the Library connector prepared the newly uploaded item for a local copy. The transfer failed during DNS resolution before the archive could be verified or opened. No transfer credentials were forwarded to the plugin. A successful copy would allow the agent to offer a direct Windows link, but would still require an agent action before the click.

## 2026-12-22 · Agent-assisted preview in 0.5.0-alpha.2

The development plugin now bundles [preview-mdz](../dev/skills/preview-mdz/SKILL.md). The agent can link an existing Windows file or request a private workspace copy through the host's authorized Library transfer. The regular viewer handles the resulting `.mdz` link. Selecting a Library link directly still follows Desktop's own routing.

The [shared link helper](../plugin/skills/preview-mdz-local/scripts/link.mjs) checks the local drive path, file type, 24 MiB limit, ZIP header and end record. The transfer workflow passes the destination directory for a containment check and a trusted SHA-256 when available. The helper has no network client. An incomplete transfer or an ambiguous file selection must never fall back to another file with the same name.

- **Verified locally.** Codex CLI 0.178.0 upgraded alpha.1 to alpha.2 in an isolated profile. The app server listed the bundled skill as enabled. The installed helper emitted the same space-containing link format as E. All 18 staged files matched the ZIP. The production runtime matched 0.4.1.
- **Simulated.** [Transfer checks](../tests/preview-links.mjs) used a local copy of the known sample. They covered destination containment, matching and incorrect checksums, truncated files, long ZIP comments and invalid paths. A separate dry run of the DNS failure produced an explanation without a guessed link.
- **At the time of the alpha.2 rehearsal**, the Windows executor reported networking disabled. The prior Library transfer failed at DNS resolution. Tests F and M later confirmed working local links from fresh chats.

## 2026-12-22 · F — Fresh Desktop chat with an existing local file

**Passed.** With MDZ Viewer Dev 0.5.0-alpha.2 enabled, the user asked a new chat for a preview link using the sample's absolute Windows path. The chat returned one clickable filename. The second screenshot showed the production MDZ Viewer, the breadcrumb ending in `MDZ-Viewer-0.4.1 / Orbit-Notes.mdz`, and `index.md` rendered with “A clock in the sky” and the orbital period equation.

The screenshots establish the user-visible result. They do not show which helper produced the link. This was an existing local archive. A Space retrieval needs its own evidence, especially because the chat already knows the local sample path.

## 2026-12-22 · G — Find a Space archive by name in a fresh chat

The user asked “Give me a preview link for Orbit-Notes.mdz in my ChatGPT Space.” The prompt included neither a local path nor an attachment.

| Stage | Observed result |
| --- | --- |
| Discovery | The chat returned an “Open in Space” link for the requested filename. |
| Retrieval | The chat reported a DNS failure while downloading the archive and requested a local path. No local preview link was produced. |
| Click | The Space tab showed “Preview not available” and a download button, as in C. MDZ Viewer did not open. |

The screenshots confirm filename discovery and the fallback destination. They do not establish the cause of the DNS failure or verify the remote bytes. Test H changes how the file is selected so we can see whether explicit selection also changes delivery.

## 2026-12-22 · H — Explicit Space attachment in a fresh chat

The message showed an attachment labeled `Orbit-Notes(1)` and asked for a preview link. The chat reported that it could not create a local preview copy and asked for a full Windows path. It returned no link, so there was no click or viewer rendering to assess.

Neither G nor H produced a local preview. Only G reported a DNS failure. H used a different displayed filename from G's `Orbit-Notes.mdz`. The screenshots do not establish that the underlying items or failure causes were identical. For a controlled comparison, repeat both routes with the same Space item in a workspace where file transfers work.

## 2026-12-22 · Network controls for the next transfer test

The Windows shell in the investigation chat reported `CODEX_SANDBOX_NETWORK_DISABLED=1`. This is consistent with the DNS failure in G, but does not establish the effective policy in either fresh chat. No user or workspace settings were changed.

- The [sandbox documentation](https://learn.chatgpt.com/docs/sandboxing#how-permissions-work) described an optional **Settings → Data controls → Work network access → Allow public internet access** switch for cloud execution. Its effect on local Windows commands was unverified.
- [Windows sandbox permissions](https://learn.chatgpt.com/docs/windows/windows-sandbox) apply to the local command and its children. Where the Codex permission picker is available, prefer one-time approval for the transfer or a [named workspace profile](https://learn.chatgpt.com/docs/permissions) with network access. Browser permissions and app approvals are separate.
- [Local managed policy](https://learn.chatgpt.com/docs/enterprise/chatgpt-work-local-security#local-networking-and-private-resources) can restrict command networking. An admin domain rule alone cannot enable networking in an offline sandbox.

### 2026-12-22 · Desktop permission change deferred

The user found no network override in the Windows Desktop interface. The investigation session still reports `CODEX_SANDBOX_NETWORK_DISABLED=1`, and its managed approval policy disables requests to run commands outside the sandbox. No supported user override has been established for this session. The cloud control and Codex profiles above apply in other contexts and should not be prerequisites for using MDZ Viewer.

Treat restricted shell networking as the baseline. Keep the local preview path independent of network access. Verify the exact source item, digest and viewer breadcrumb before marking Space preview as working.

## 2026-12-22 · I — Codex with default permissions

The user supplied the complete response from a separate Codex chat. These observations apply to that session.

| Check | Reported result |
| --- | --- |
| DNS for `chatgpt.com` | Failed in the sandbox and resolved after escalation. HTTPS access to the archive host was untested. |
| Space connector | Available, with zero visible Spaces and Pages. The Page reference reader excludes arbitrary archives. |
| Library access | No direct retrieval tool was available and the in-app browser was signed out. |
| Viewer | Production `mdz_open` was discoverable. No archive was downloaded and no rendering test ran. |

The Desktop chat could identify the item in G. Codex could resolve a hostname after escalation in I. Neither demonstrated an authorized transfer of the requested bytes into the Windows workspace. Broader network permissions alone cannot supply the missing Library tool. Revisit remote preview when a supported file transfer is available.

## 2026-12-22 — J - Windows Desktop update

The user updated Desktop and opened the local Orbit Notes development sample. The exact client build was unavailable. The development package was 0.5.0-alpha.2. The local sample, repository archive and file used in B and D still matched the original SHA-256.

| Check | Result after restart |
| --- | --- |
| Live development viewer | The panel showed "A clock in the sky" and the orbital equation. All three WebMCP tools registered. The state tool returned `ready: true` on `index.md`. |
| Host file APIs | Both `filePicker` and `fileDownloadUrl` remained false in this frame. |
| Desktop chat shell | `CODEX_SANDBOX_NETWORK_DISABLED=1`. Resolving `chatgpt.com` returned "No such host is known." |
| Original Space item from C | Library prepared a transfer for the 1,326-byte archive. The transfer required a download and failed at DNS resolution. No local file was installed or verified. |
| Attachment diagnostic | Desktop exposed `mdz_dev_file_params`. The message contained no new attachment. The separate Library transfer cannot establish a native `openai/fileParams` handoff. |

Bun reported "Module not found" for the installed link helper and diagnostic in the Desktop chat shell. Six files in the extracted development package matched the installed cache byte for byte, including both scripts. Running that package produced the direct link for D and passed simulated metadata, redaction and rejection checks. Direct execution from the cache remains unresolved.

### 2026-12-22 - J follow-up - Production link routing

The user identified three screenshots in order. All three outcomes matched the original Windows Desktop tests.

| Test | Result after the update |
| --- | --- |
| B - Generated workspace file via `sandbox:` | Desktop showed "Archive previews aren't supported yet". |
| C - Original Space link | Space showed "Preview not available" and offered a download. |
| D - Absolute Windows path to B | MDZ Viewer opened the file under `outputs/mdz-routing-050/`. Live inspection confirmed `index.md`, "A clock in the sky", the orbital equation and the embedded note. |

### 2026-12-22 - J follow-up - Space mention with an existing workspace copy

The user confirmed selecting the archive from Space via `@`. The message exposed the archive as a relative link to the existing B/D workspace file. Only the three screenshots carried separate attachment metadata. No host file object reached the chat for `mdz_dev_file_params`, so no diagnostic call ran.

The local file predates the mention. Its Windows `user.library-file-id` stream matches the original Space item in C and differs from the duplicate used in H. The local `user.library-file-version` stream reads `0`. Library search confirmed the original name and size but returned no version to compare. The local file matched the 1,326-byte sample by SHA-256. The repository sample had identical bytes and neither Library stream.

This establishes a usable local reference for this Space selection. It does not establish how Desktop matched the file, whether it fetched bytes again or whether the update changed this behavior. A direct Space link still opened the native preview in C.

## 2026-12-22 - K - Space mention in a fresh Desktop chat

The user repeated the Space attachment test in a fresh chat. The reply reported a Library reference with no local path. The attachment reader failed to reserve a workspace directory before downloading. No preview link was created. This trial did not reach DNS, archive validation or rendering.

J and K show that a Space mention can arrive in different forms. J used `Orbit-Notes.mdz`. The fresh chat's prompt in K shows `Orbit-Notes(1).mdz`. Both the selected filename and chat changed, so this comparison cannot isolate workspace reuse. K did not independently verify the selected item's ID, the workspace contents, the client build or the plugin version. Prefer a verified local reference when supplied. Never assume a file with a matching name is the selected item.

### K follow-up - Windows attachment reader diagnostics

The fresh chat reported that workspace parent validation and directory creation succeeded. Its reader generated a POSIX heredoc in PowerShell. The parser rejected the command before Python could run, and the reader reported a generic directory reservation failure. No network request or MDZ viewer call occurred.

| Stage | Evidence |
| --- | --- |
| Command parsing | In the original workspace, PowerShell 7.7.0 reproduced `MissingFileSpecification` and `RedirectionNotSupported` with the same heredoc syntax and a harmless Python body. This is the first failure. |
| Interpreter startup | In both chats, the WindowsApps aliases `python3`, `python` and `py` failed with Win32 error 1920. Explicit paths to the installed `python.exe` and `python3.exe` worked. Both ran Python 3.14.11, read JSON from a PowerShell pipeline and created and removed temporary directories in the original workspace. |
| Directory receipt | The fresh chat reported that the reader requires a leading slash and a Unix-style directory suffix. Both local probes returned drive-qualified paths without a leading slash. The reader did not reach this check in K. |

The alias and receipt issues would remain after fixing the shell syntax alone. A Windows-compatible reader should pass stdin without POSIX shell syntax, resolve a runnable interpreter and validate containment using native paths. Preserve the first underlying error. These are host-side concerns. Keep them separate from the DNS failure during J's Library transfer and from the viewer's offline file handler.

## 2026-12-22 - Local preview integration in 0.5.0

The release package now includes [local preview instructions](../plugin/skills/preview-mdz-local/SKILL.md) and a [shared link helper](../plugin/skills/preview-mdz-local/scripts/link.mjs). The regular MCP server still exposes only `mdz_open`. Development package 0.5.0-alpha.3 marks the attachment experiment for explicit invocation. No viewer code fetches a Library URL.

| Check | Observed result |
| --- | --- |
| Existing plugin cache | Bun 1.4.2 could not load the helper from the installed alpha.2 cache. Node 24.24.0 ran the same script against the sample. The packaged instructions include this fallback. |
| Automated tests | Both packages passed the link checks, installer rollback tests and simulated browser suite. The production HTML differed from 0.4.1 only in the reported version. |
| Isolated Codex CLI 0.178.0 profile | The installer upgraded 0.4.1 to 0.5.0 and installed alpha.3 alongside it. Both plugins were enabled. The app server listed both preview workflows from the isolated cache. |
| Handler registration | Both installed servers passed direct MCP tests. The separate app-server host check returned Windows error 5 for both, including a retry with the Bun installation directory first on PATH. Live tests L and M below subsequently verified the production viewer. They did not test activation of the alpha.3 attachment workflow. |
| Generated archive | The installed production helper and the extracted package's `--link` command produced identical links to `MDZ Link Tests/First Light.mdz`. The extracted viewer rendered both pages and math in a simulated Chrome host with no external requests. |

### 2026-12-22 - L - Live production preview of First Light

All nine files in the production plugin matched their installed 0.5.0 counterparts by SHA-256. Bun 1.4.2 reported "Module not found" for the installed link helper in the Desktop chat shell. Node ran the same helper successfully and returned the direct link to `MDZ Link Tests/First Light.mdz`.

The live MDZ Viewer panel showed "First light" on `index.md`. Following "Follow the light to Mars" opened `mars.md` with the rendered equation and its result of approximately 760 seconds. "Back to Earth" returned to `index.md`. No development WebMCP tools were exposed. The earlier isolated app-server error did not prevent this live preview.

This archive was created in the existing investigation chat. Test M covers generation in a fresh chat.

### 2026-12-22 - M - Fresh chat generation and one-click preview

**Passed for the user-visible workflow.** A fresh Windows Desktop chat received a plain-language request for a two-page lunar eclipse archive, a diagram, an equation, internal links and a local preview link. The prompt specified the folder and filename without naming the plugin or prescribing link syntax.

The chat returned a direct Windows link with angle brackets around the destination. The user's screenshot showed the production MDZ Viewer breadcrumb ending in `Astronomy Notes / Lunar Eclipse.mdz`, the heading "When Earth shadows the Moon" on `index.md` and the diagram rendered by Pele in Auto mode.

The installed 0.5.0 helper independently produced the same link for the 1,823-byte file. A simulated Desktop handoff in Chrome using the installed viewer and that exact archive passed both Pele and Mermaid.js rendering, display math on `magnitude.md` and all four internal links. No external requests or page errors occurred.

The matching output does not establish which command the fresh chat ran. The test covers a locally generated archive. Space retrieval and cloud-generated links remain separate cases.

## Web viewer investigation

### 2026-12-25 - N - Web entrypoint assessment and simulated thread launch

**For Web, test opening the viewer first and selecting the archive second.** The [platform matrix](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#platform-support) lists global and thread entrypoints on Web. File entrypoints, host file resources and WebMCP are Desktop-only. The [plugin reference](https://developers.openai.com/plugins/reference) documents optional Library selection via `window.openai.selectFiles()` and temporary URLs via `getFileDownloadUrl({ fileId })`. The negative results in the Desktop file panel do not establish which helpers a Web thread panel receives.

In headless Chrome 159.0.8154.113, a simulated parent initialized the production 0.5.0 bundle and sent `ui/notifications/tool-input` with the empty arguments used by a thread launch. The panel reported a missing file and URI and made zero file reads. A test script appended to the in-memory HTML attempted a fetch to a dummy origin. Chrome blocked it under `connect-src`, which inherits `default-src 'none'`. The server also advertises an empty `connectDomains` list. As a control, supplying a Desktop file descriptor and the local `Orbit-Notes.mdz` bytes rendered “A clock in the sky”. No requests left the test page.

No live ChatGPT Web picker or download was tested. Use a separate development thread tool with empty input and visible diagnostics. Verify selection, download origin, CSP and CORS before passing size-limited bytes to `src/reader.js`. Keep the production Desktop viewer offline. A successful picker would establish manual selection only.

### 2026-12-25 - O - Separate development thread prototype

The experimental patch used the public 0.4.0 source at `45e4f3b`. It is separate from 0.5.0 and Dev 0.5.0-alpha.3. In an isolated Codex profile, the app server discovered the existing development file handler and the new `mdz_dev_thread` tool. The latter accepted empty arguments and used a dedicated UI resource.

A simulated parent in Chromium 158 exercised the computer picker and mocked Library selection with intercepted fixture responses. The reader displayed the Orbit Notes math and Inside MDZ diagrams. Tests covered missing helpers, cancellation, multiple selections, blocked origins, HTTP failure, the 24 MiB cap, fresh URLs on reload and teardown. The default build allowed no download origin. A second build allowed one test HTTPS origin. The separate WebMCP suite reported an invalid origin on both the prototype and its unchanged 0.4.0 baseline.

No live ChatGPT Web tab or Library download was verified. The [0.6.0 roadmap](../ROADMAP.md#open-a-viewer-tab-in-chatgpt-web) tracks integration and live checks.

### 2026-12-25 - Windows release verification

The Windows 0.5.0 checkout passed the production and Dev 0.5.0-alpha.3 suites with Node.js 26.15.1, Bun 1.5.0 and Chrome 159.0.8154.113. The simulated host covered file handoff, WebMCP, rendering and navigation. The installer tests used simulated marketplace operations. These results concern the 0.5.0 codebase and do not establish live web support.

### 2026-12-25 - P - Development thread integration

Dev 0.6.0-alpha.1 builds on `v0.5.0`. The existing development server lists two UI resources. `mdz_dev_open` still accepts a Desktop file descriptor. `mdz_dev_thread` accepts empty arguments. The attachment diagnostic remains on its own server. The thread tab sends no archive content to either server and does not register the file panel’s WebMCP tools.

On Windows, Chrome 159 exercised the local picker, both diagram engines, math, cancellation, multiple selections, missing helpers and teardown in a simulated thread. The opt-in test used an intercepted HTTPS fixture. The tab rejected an off-origin URL, a redirect and an oversized streamed response. Reload requested a new URL. An archive image aimed at the configured download origin produced a placeholder without a request. The thread and file resources have separate network policies. The picker and reader share the thread resource's permissions.

The packaged build installed in an isolated Windows profile. Direct MCP checks against the installed copy passed. Codex app-server returned `Access is denied. (os error 5)` during startup for both development servers, before tool discovery. The cause remains unresolved.

Actual ChatGPT Web registration, file selection and download remain unverified. See the [thread test instructions](../dev/webmcp/README.md#thread-tab).

## Next checks

- [x] Verify live tool discovery and inspect the metadata supplied by a Library mention.
- [x] Open a local `.mdzdev` sample and record the `filePicker` and `fileDownloadUrl` flags.
- [x] Compare the direct upload with the Library mention. Both surfaced Library references.
- [x] Request the Space sample by name in a fresh chat. Discovery succeeded, retrieval remained blocked.
- [x] Request a preview of an explicitly selected Space attachment in a fresh chat. Local copy creation failed without a reported cause.
- [x] Compare the default Codex session with the Desktop chat. Record DNS, connector visibility and binary transfer availability separately.
- [x] Repeat B, C and D after the Desktop update. Only D opened MDZ Viewer.
- [x] Verify the Space mention in the original workspace. The supplied path carried the original item's Library ID.
- [x] Repeat the Space mention in a fresh Desktop chat. K received a Library reference without a local path.
- [x] Isolate K's first failure. PowerShell rejected the reader command before Python started.
- [ ] Select the original `Orbit-Notes.mdz` via `@` in a fresh Desktop chat. Record the supplied reference before any download and compare it with J.
- [ ] In a workspace with working Library transfers, verify the retrieved archive against the sample hash and test a direct link to that local copy.
- [ ] Repeat B with a genuinely cloud-generated MDZ and record the preview that opens.
- [x] Confirm a plain-language request in a fresh Desktop chat opens the existing local sample.
- [x] Verify the generated First Light archive in the production side panel, including both internal links and the equation.
- [x] Test [generating a new archive](../ROADMAP.md#open-archives-from-chat) in a fresh Desktop chat and verify the viewer breadcrumb with spaces in both path components.
- [ ] Verify automatic helper invocation from a fresh chat's execution record.
- [ ] In a Web thread panel, check both Library helpers, select the known MDZ sample and verify its bytes and first page without relaying the file through our MCP server.

## Updating this record

When new evidence arrives, update the recommendation and checkboxes above and add a dated entry with the client and plugin versions, file origin, action, observed result and remaining uncertainty. Preserve earlier results when behavior changes. Keep account identifiers, signed URLs and private paths out of the record.
