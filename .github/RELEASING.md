# Publishing MDZ Viewer

## Choose the output

The regular plugin uses `package.json` to select the output directory. Prerelease versions such as `0.6.0-alpha.1` use `dist/candidates/`. Only stable `X.Y.Z` versions use `dist/releases/`. The separate Dev target always uses `dist/dev/`. Existing ZIPs directly under `dist/` are left alone.

Packaging creates a new ZIP exclusively or leaves a byte-identical one untouched. When the SHA-256 differs, packaging stops and reports both digests. Use a new version to preserve both builds. Only candidates and Dev builds accept [explicit replacement](../dev/webmcp/README.md#packaging). Stable ZIPs cannot be replaced by the packager. Finish changes on a prerelease version before staging a stable build.

## Prepare and test

1. Match the version in `package.json`, the root entries in `package-lock.json` and `plugin/.codex-plugin/plugin.json`. The development version lives separately in `dev/target.json`. Rebuild and commit the generated `plugin/viewer.html` when the regular version changes. CI packages the checked-in reader.
2. Update the [README](../README.md) and [roadmap](../ROADMAP.md) before packaging. Both ship in the production ZIP. The production ZIP includes only three sample archives, `Inside-MDZ.mdz`, `Orbit-Notes.mdz` and `routing-test.mdz`. Keep the two published guides, `docs/How-the-plugin-works.mdz` and `docs/MDZ-Viewer-Architecture.mdz`, in the repository alongside their Markdown editions. Check `git ls-files "*.mdz"` for unexpected files.
3. With Node.js 24, npm, Bun and Chrome available, run `npm ci`, `bun run test` and `bun run package`. Review the bundled HTML, notices and package file list. Follow the [development guide](../dev/webmcp/README.md) for the separate WebMCP checks.
4. Extract the production ZIP into a clean Windows folder with spaces. Run the checks below there. Expect a passing handler test, two sample links, then one direct Windows link with angle brackets.

```powershell
bun .\check.mjs
bun .\check.mjs --link
bun .\check.mjs --link (Resolve-Path -LiteralPath '.\Orbit-Notes.mdz').Path
```

5. Test the [upgrade procedure](../README.md#install-or-update-on-windows) and restart Desktop. In a fresh chat, ask for a locally generated archive with spaces in its name and a preview link. Click it and verify the breadcrumb, page navigation, diagram and math. Record results in the [research log](../research/chatgpt-file-routing.md).

## Check the documentation

Review the user guide, architecture guide, policy, routing log and development instructions against the target version. Keep historical results tied to the build tested. If a guide changes, update the corresponding MDZ pages, preserving their page names, navigation and entry point. Open both archives with the production viewer and check internal links, diagrams and search. Verify the guide links in the README and release notes point at the intended tag.

## Prepare release files

Use a stable version for this step. Write `.github/releases/vX.Y.Z.md` and `.github/releases/vX.Y.Z.sha256`. The checksum file uses the lowercase SHA-256, two spaces and the ZIP filename without its directory. Run this from the repository root to print the line for the current version.

```powershell
$version = (Get-Content -Raw .\package.json | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Expected a stable version' }
$zip = "MDZ-Viewer-$version.zip"
$hash = (Get-FileHash -LiteralPath ".\dist\releases\$zip" -Algorithm SHA256).Hash.ToLowerInvariant()
"$hash  $zip"
```

Recheck the digest after any change to [packaged files](../scripts/package-files.mjs), including documentation. Run `node package.mjs` to reproduce the ZIP from the checked-in production bundle as CI does. CI checks the digest in `dist/releases/` before uploading that same ZIP. Leave published checksums and tags intact.

## Publish after approval

The [release workflow](workflows/release.yml) requires a push to `main` that changes a release notes Markdown file and has the exact head commit subject `Release MDZ Viewer X.Y.Z`. It checks the package digest before creating the tag and release. Verify the published tag, notes and ZIP digest. Keep the development ZIP local.
