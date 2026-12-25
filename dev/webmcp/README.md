# MDZ Viewer Dev

Use this plugin to test the viewer with local MDZip archives in ChatGPT Desktop on Windows. The Dev 0.5.0-alpha.3 file handler claims only `.mdzdev` links. The separate thread prototype is outside this package. The regular viewer keeps handling `.mdz` files.

## Install and try it

1. Extract the entire development ZIP to a folder you can keep. For an upgrade, quit ChatGPT Desktop including the tray app and keep the old folder in place. With Bun and the Codex CLI on your PATH, open PowerShell in the new folder and run `bun .\check.mjs --install`. Starting with 0.4.1 this switches the development marketplace automatically. The production installation stays separate.
2. Restart ChatGPT Desktop. Ask ChatGPT to render either sample link printed by the installer and click it in the same local chat. Use a direct Windows path such as `[Inside-MDZ.mdzdev](C:/Tools/MDZ-Viewer-Dev/Inside-MDZ.mdzdev)`. A `sandbox:` prefix can route the request to a remote download instead. Run `bun .\check.mjs --link` in the extracted folder to print both links again. Choose **MDZ Viewer Dev** if prompted.
3. Check the **DEV** row. **WebMCP registered · 3** means the frame registered all three tools. If the host blocks WebMCP or lacks support, expand **DEV** to inspect the viewer manually.
4. Open **Orbit-Notes.mdzdev**. Confirm that the equation is typeset and the footnote opens in place. Ask the agent to search for `centripetal` and select the first result. The folded derivation should open with the word highlighted. Reload and verify that the embedded section still shows its own math and warning.
5. Open **Inside-MDZ.mdzdev**. Ask the agent to read the dev state, search for `illustration`, open the second match, inspect the embedded SVG, close it, and go back. Check that the original page and scroll position return. If the regular viewer is installed, open its `Inside-MDZ.mdz` separately to confirm it has no **DEV** row.

For your own test, copy an archive and change only the copy's extension, for example `Copy-Item .\example.mdz .\example.mdzdev`. Keep edited copies outside generated build folders. Use non-sensitive fixtures. An agent can see the page path and infer content from search matches, even though the tools omit document bodies and search snippets.

If the installer reports a discovery failure, run `codex plugin list -m mdz-viewer-dev-local` and retry `bun .\check.mjs --host`. Registration in the panel and tool discovery by the agent are separate checks.

## Preview links in 0.5.0-alpha.3

Keep the regular viewer installed to open `.mdz` links. The production plugin supplies local links starting with 0.5.0. The development plugin requires an explicit request for its separate attachment experiment. Upgrade older development builds to avoid competing automatic triggers.

1. In a fresh local Windows chat, ask for a preview link to a specific local `.mdz` using its full path. Try a folder and filename with spaces. Click the link and check the viewer breadcrumb. If automatic selection fails, try the explicit prompt `Use $preview-mdz-local to link this archive` with the production plugin.
2. In a separate test, select a non-sensitive Library archive and ask `Use $preview-mdz to test a preview link for this attachment`. If the host can retrieve it, the agent verifies the local copy and returns a link. This leaves a copy in the chat workspace. The original Library link still opens the host preview.
3. If transfer fails, expect an explanation without a link to an unrelated file. A local preview should still work offline.

Both builds use the same link helper. It checks the file type, 24 MiB size limit, ZIP header and end record. For a transferred file it checks the destination directory and optionally verifies a trusted SHA-256. It does not fetch URLs or extract files. The viewer checks archive contents when you click the link.

If Bun reports **Module not found** for the installed helper, try Node.js with the same script and arguments. In a source checkout, the shared script lives under `plugin/skills/preview-mdz-local/scripts/`. The development build copies it into the development package. Only the production package accepts an archive argument after `--link`.

## Chat attachment experiment

Test attachment delivery separately from clicking a link. On the tested Windows client, a Space link opened the built-in preview. An `@` selection supplied either a workspace path or a Library reference. Neither case demonstrated automatic delivery of a remote archive. See the [routing tests](https://github.com/arglebargle-sandbox/mdz-viewer/blob/main/research/chatgpt-file-routing.md) for the observations and remaining questions.

The [file entrypoint](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md) receives a name and an opaque resource URI. The [file input declaration](https://developers.openai.com/plugins/reference#define-file-inputs) asks ChatGPT to supply attachment metadata when calling a tool. It does not register a click handler.

1. Install this development build and restart Desktop. Attach the original `Orbit-Notes.mdz` from Library to a message. Use a non-sensitive sample.
2. Ask the agent to call `mdz_dev_file_params` once with that attachment. If the host cannot supply the file input, stop and report that fact. Never paste, fabricate or look up a download URL or file ID for this test.
3. Look for `fileIdPresent` and `httpsUrlPresent` both true and `bytesRead` equal to zero. The optional `mdzName` and `zipMime` flags are null when the host omits the corresponding metadata. This checks only the shape of the input. The separate `mdz-file-params` server never fetches the URL, opens a preview or returns the supplied identifiers, URL or filename.
4. Separately, open a local `.mdzdev` sample. Expand **DEV** or read `mdz_dev_state` to see whether the frame exposes `selectFiles` and `getFileDownloadUrl`. The viewer checks for these functions without calling them.

The attachment tool runs over MCP independently of the three WebMCP controls. The installer's host check verifies the viewer registration. Confirm attachment tool discovery separately in the chat.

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

- `bun run build` rebuilds the production reader in `plugin/`. `bun run package` rebuilds and verifies the release ZIP in `dist/`.
- `bun run build:dev` creates the unminified viewer. Use `node build.mjs --dev --minify` for a smaller bundle. The external `mdz-viewer-dev.js.map` can be attached manually to `mdz-viewer-dev.js` in a debugger.
- `bun run test` checks both builds in a simulated host. It verifies both handlers, the release file list, source maps and exclusion of development tools. It does not install plugins.
- `bun run package:dev` produces a standalone development ZIP with the samples and source map.

## Uninstall the development plugin

Fully quit ChatGPT Desktop, including the tray app, to release the plugin cache. Run these commands in a separate PowerShell window only for a full uninstall.

```powershell
codex plugin remove mdz-viewer-dev@mdz-viewer-dev-local
codex plugin marketplace remove mdz-viewer-dev-local
```
