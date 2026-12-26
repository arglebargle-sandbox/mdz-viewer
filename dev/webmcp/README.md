# MDZ Viewer Dev

Use this plugin to test the viewer with local MDZip archives in ChatGPT Desktop on Windows. Dev 0.6.0-alpha.2 includes the archive inspector in the file handler and the manual [thread tab](#thread-tab). Its file handler still claims only `.mdzdev` links. The regular viewer keeps handling `.mdz` files.

## Install and try it

1. Extract the entire development ZIP to a folder you can keep. For an upgrade, quit ChatGPT Desktop including the tray app and keep the old folder in place. With Bun and the Codex CLI on your PATH, open PowerShell in the new folder and run `bun .\check.mjs --install`. Starting with 0.4.1 this switches the development marketplace automatically. The production installation stays separate.
2. Restart ChatGPT Desktop. Ask ChatGPT to render either sample link printed by the installer and click it in the same local chat. Use a direct Windows path such as `[Inside-MDZ.mdzdev](C:/Tools/MDZ-Viewer-Dev/Inside-MDZ.mdzdev)`. A `sandbox:` prefix can route the request to a remote download instead. Run `bun .\check.mjs --link` in the extracted folder to print both links again. Choose **MDZ Viewer Dev** if prompted.
3. Check the **DEV** row. **WebMCP registered · 3** means the frame registered all three tools. If the host blocks WebMCP or lacks support, expand **DEV** to inspect the viewer manually.
4. Open **Orbit-Notes.mdzdev**. Confirm that the equation is typeset and the footnote opens in place. Ask the agent to search for `centripetal` and select the first result. The folded derivation should open with the word highlighted. Reload and verify that the embedded section still shows its own math and warning.
5. Open **Inside-MDZ.mdzdev**. Ask the agent to read the dev state, search for `illustration`, open the second match, inspect the embedded SVG, close it, and go back. Check that the original page and scroll position return. If the regular viewer is installed, open its `Inside-MDZ.mdz` separately to confirm it has no **DEV** row.

For your own test, copy an archive and change only the copy's extension, for example `Copy-Item .\example.mdz .\example.mdzdev`. Keep edited copies outside generated build folders. Use non-sensitive fixtures. An agent can see the page path and infer content from search matches, even though the tools omit document bodies and search snippets.

If the installer reports a discovery failure, run `codex plugin list -m mdz-viewer-dev-local` and retry `bun .\check.mjs --host`. Registration in the panel and tool discovery by the agent are separate checks.

## Archive inspector

Try these checks with both the Dev file handler and **Open from computer** in the thread tab. The cube button beside Search opens **Archive inspector**.

1. Open `Inside-MDZ.mdzdev`. Check **Overview** for 4 files, 2 pages, 1 image and the entry point `index.md`. Expand the manifest. **Validation** should find no issues.
2. In **Files**, expand `images` for the thumbnail, then filter for `contents`. Open the Markdown result and press Back. Check the original reading position.
3. Switch to `Orbit-Notes.mdzdev`. The previous file list should be gone. Expect 3 pages and a single validation warning about the absent manifest.
4. Try the tab arrow keys, Esc and a narrow panel. Closing the inspector should return focus to the cube without navigating.

The reader loads visible thumbnails from supported archive images up to 2 MiB each with an 8 MiB source budget per file listing. Validation checks the core manifest and scans inert Markdown using the reader's link rules. It never requests external resources or hands document text to WebMCP. The browser tests include missing targets, invalid entry points, report limits and switching archives.

## Thread tab

In a host that exposes content tabs, look for **MDZ Viewer Dev · Open archive** in a thread. The development server advertises [a thread entrypoint](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#thread-entrypoint) named `mdz_dev_thread`. It accepts `{}` and never asks the host for a Desktop file URI. The tab uses the same reader as the file handler. It has its own diagnostics and does not register WebMCP tools.

On Windows Desktop 26.1218.51550, the tile appeared in fresh Codex and ChatGPT chats. Try a fresh chat if an existing one omits it. Both modes reported `selectFiles` and `getFileDownloadUrl` missing. **Open from computer** worked in Codex. Desktop's chat preview menu works independently of the Dev tab's **Open from Library** button.

1. Expand **DEV · Capabilities** to inspect the host, [Library helpers](https://developers.openai.com/plugins/reference#file-apis) and configured download origin. A missing helper disables **Open from Library**. Try **Open from computer** with the bundled samples. The tab accepts one `.mdz`, `.mdzdev` or `.md.zip` file up to 24 MiB and reads it locally. Reload reuses the selected local file. Reselect it to pick up changes on disk.
2. Where both helpers exist, use **Open from Library** with `Orbit-Notes.mdz`. By default the tab requests a temporary URL but blocks the download and shows only its origin. Verify that origin before enabling it. Never copy a signed URL into logs or a build setting.
3. To permit a download, set `MDZ_LIBRARY_ORIGIN` to one reviewed HTTPS origin without a path or trailing slash and rebuild the development plugin. Refresh the installed version and reopen the tab. The tab fetches directly, omits browser credentials, rejects redirects and obtains a new URL on Reload. Host CSP and CORS can still block the request. File handlers stay offline.
4. Check math and search for `centripetal`. Try cancelling, then reopen and reload. Close the tab and verify a new tab has no document. Record client and workspace details and the failing step, omitting IDs and signed URLs.

The optional download permission applies to the thread resource alone. Its picker and reader run in the same frame. Keep the origin unset for offline testing. Use only non-sensitive fixtures when evaluating downloads. Neither the file handlers nor the attachment diagnostic receives these permissions.

The local Bun server exercises the Desktop transport. A live web test needs a connection available to that web client. No web endpoint is deployed by these build commands. For a browser-only local check, open `dist/dev/plugin-dev/thread.html` after building. For a simulated Library test in a fresh PowerShell session, use the reserved test origin below. Playwright intercepts the fixture requests. Rebuild without the setting before packaging.

```powershell
$env:MDZ_LIBRARY_ORIGIN = 'https://files.example.invalid'
try {
    npm run build:dev
    node tests/thread.mjs
} finally {
    Remove-Item Env:MDZ_LIBRARY_ORIGIN
    npm run build:dev
}
```

## Preview links and attachments

Keep the regular viewer installed to open `.mdz` links. The production plugin supplies local links starting with 0.5.0. The development plugin requires an explicit request for its separate attachment experiment. Upgrade older development builds to avoid competing automatic triggers.

1. In a fresh local Windows chat, ask for a preview link to a specific local `.mdz` using its full path. Try a folder and filename with spaces. Click the link and check the viewer breadcrumb. If automatic selection fails, try the explicit prompt `Use $preview-mdz-local to link this archive` with the production plugin.
2. In a separate test, select a non-sensitive Library archive and ask `Use $preview-mdz to test a preview link for this attachment`. If the host can retrieve it, the agent verifies the local copy and returns a link. This leaves a copy in the chat workspace. The original Library link still opens the host preview.
3. If retrieval fails or only a remote reference is available, check that the agent briefly explains the limitation and recommends **⋯** or **▾** beside **Open**, then **MDZ Viewer** before requesting a local path. Expect no guessed link or claim that the agent read the file.

### Check the native Desktop menu

Use the regular `.mdz` handler for these Windows Desktop checks. Record the initial preview separately from the result after manual selection.

| Source | Check |
| --- | --- |
| Existing local file | Open a direct Windows link and check the path. |
| Locally generated archive | Compare a direct link and a `sandbox:` link to the same file. The latter can open the chat preview first. |
| Chat attachment | Click its name in the message, even if the agent's attachment reader failed. |
| Space file | Attach it with `@` and repeat the chat attachment check. Compare with the same file opened directly in Space. |

If the built-in preview opens, click **⋯** or **▾** next to **Open** in the preview toolbar. Under **Open in ChatGPT**, choose **MDZ Viewer**. Avoid the main button and the download icon. Record menu availability separately from successful rendering. Check the breadcrumb and first heading. Desktop may use a temporary copy.

A local `sandbox:` link does not test cloud-generated files. Repeat that check separately with an archive created in the cloud. On the tested Windows build, neither the Space file menu nor its preview offered the viewer. If the chat menu also lacks it, download the file and test the direct local link.

### Local link checks

Both builds use the same link helper. It checks the file type, 24 MiB size limit, ZIP header and end record. For a transferred file it checks the destination directory and optionally verifies a trusted SHA-256. It does not fetch URLs or extract files. The viewer checks archive contents when you click the link.

If Bun reports **Module not found** for the installed helper, try Node.js with the same script and arguments. In a source checkout, the shared script lives under `plugin/skills/preview-mdz-local/scripts/`. The development build copies it into the development package. Only the production package accepts an archive argument after `--link`.

## Chat attachment experiment

Test attachment delivery separately from clicking a link. On the tested Windows client, a Space link opened the built-in preview. An `@` selection supplied either a workspace path or a Library reference. Neither case demonstrated automatic delivery of a remote archive. See the [routing tests](https://github.com/arglebargle-sandbox/mdz-viewer/blob/feature/0.6.0-dev-thread/research/chatgpt-file-routing.md) for the observations and remaining questions.

The [file entrypoint](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md) receives a name and an opaque resource URI. The [file input declaration](https://developers.openai.com/plugins/reference#define-file-inputs) asks ChatGPT to supply attachment metadata when calling a tool. It does not register a click handler.

1. Install this development build and restart Desktop. Attach the original `Orbit-Notes.mdz` from Library to a message. Use a non-sensitive sample.
2. Ask the agent to call `mdz_dev_file_params` once with that attachment. If the host cannot supply the file input, stop and report that fact. Never paste, fabricate or look up a download URL or file ID for this test.
3. Look for `fileIdPresent` and `httpsUrlPresent` both true and `bytesRead` equal to zero. The optional `mdzName` and `zipMime` flags are null when the host omits the corresponding metadata. This checks only the shape of the input. The separate `mdz-file-params` server never fetches the URL, opens a preview or returns the supplied identifiers, URL or filename.
4. Separately, open a local `.mdzdev` sample. Expand **DEV** or read `mdz_dev_state` to see whether the frame exposes `selectFiles` and `getFileDownloadUrl`. The viewer checks for these functions without calling them.

The attachment tool runs over MCP independently of the three WebMCP controls. The installer's host check verifies the viewer and thread registrations. Confirm attachment tool discovery separately in the chat.

## WebMCP tools

| Tool | Example input | Result |
| --- | --- | --- |
| `mdz_dev_state` | `{}` | Current page, scroll offset, history, search focus, match and graphic counts, inspection state, last shortcut, clipboard policy, file picker and download API availability. |
| `mdz_dev_search` | `{"query":"illustration","result":2}` | Search all pages and open a match. Omit `result` for counts only. |
| `mdz_dev_action` | `{"action":"inspect_diagram","index":2}` | Activate a viewer control on the current page. |

Queries accept 1–128 characters. Result and graphic indices start at 1 and stop at 100. A graphic index defaults to 1. Available actions are `back`, `forward`, `reload`, `close_search`, `inspect_image`, `inspect_diagram`, `inspect_table`, `zoom_in`, `zoom_out`, `fit` and `close`. Close the inspection dialog before navigating.

To test native input, focus the viewer and press **/**. Check search focus and the last shortcut in **DEV**. Test **Copy** by pasting into a scratch editor. Clipboard policy alone cannot confirm that copying worked. The tools do not read or write the clipboard, simulate keypresses, or open arbitrary file paths.

## Desktop verification

For a production check, ask a fresh Desktop chat to generate a local archive with spaces in the folder and filename. Click the returned link, compare the breadcrumb with the requested path, and follow the internal links. In test M the live 0.5.0 panel showed the correct breadcrumb, first page and diagram. The simulated Chrome host verified the internal links and equation for that archive. To verify automatic helper invocation, inspect the command record separately. The link text alone cannot identify its producer.

In the Windows Desktop panel, the 0.3.0 sample registered all three tools. The live test covered both diagram renderers, renderer switching, table expansion, the packaged SVG, zoom, search highlighting, Back, Forward and Reload. Reload retained the reading position and cleared history.

Automated panel clicks opened search without giving the field focus. Test with a physical click and the slash shortcut before diagnosing keyboard routing. The simulated Chrome test checks focus after both a click and a keypress. Clipboard writes still need a manual paste check in Desktop.

## From a source checkout

CI uses Node.js 24 for packaging. With Node.js, npm, Bun, Chrome and the Codex CLI installed, run `npm ci` once, then `bun run install:dev` from the repository root instead of installing an extracted ZIP. Keep `dist/dev` in place while installed. Rebuilding updates that folder. Refresh the installed plugin to pick up changes in Desktop.

- `bun run build` rebuilds the regular reader in `plugin/`.
- `bun run build:dev` creates the unminified viewer. Use `node build.mjs --dev --minify` for a smaller bundle. The external `mdz-viewer-dev.js.map` can be attached manually to `mdz-viewer-dev.js` in a debugger.
- `bun run test` checks both builds in a simulated host. It verifies both handlers, the release file list, source maps and exclusion of development tools. It does not install plugins.

### Packaging

The build target and version select the ZIP path, even in an exported source tree. Each command rebuilds its viewer and verifies the ZIP entries. Packaging alone never installs or publishes a plugin.

| Build | Command | Example ZIP |
|---|---|---|
| Regular prerelease | `bun run package` | `dist/candidates/MDZ-Viewer-0.6.0-alpha.2.zip` |
| Separate Dev plugin | `bun run package:dev` | `dist/dev/MDZ-Viewer-Dev-0.6.0-alpha.2.zip` |
| Regular stable version | `bun run package` | `dist/releases/MDZ-Viewer-1.0.0.zip` |

The Dev ZIP includes the file handler, thread tab, attachment diagnostic, samples and file handler source map. The regular candidate shares its plugin ID with the stable installation. Use Dev for side-by-side testing.

The packager prints the SHA-256. Identical contents leave the file and its timestamp unchanged. If the contents differ, the command fails and prints both digests. Bump the version to keep both builds. To deliberately replace a local candidate or Dev ZIP after reviewing the change, run the matching command below.

```powershell
bun run package --replace
bun run package:dev --replace
```

Stable ZIPs reject `--replace`. Older ZIPs directly under `dist/` stay in place. These safeguards apply to ZIPs. Rebuilding still refreshes the unpacked files in `plugin/` or `dist/dev/`. Run `node tests/packaging.mjs` after building both targets to test the guards in a temporary directory.

## Uninstall the development plugin

Fully quit ChatGPT Desktop, including the tray app, to release the plugin cache. Run these commands in a separate PowerShell window only for a full uninstall.

```powershell
codex plugin remove mdz-viewer-dev@mdz-viewer-dev-local
codex plugin marketplace remove mdz-viewer-dev-local
```
