# Publishing MDZ Viewer

## Prepare and test

1. Match the version in `package.json`, the root entries in `package-lock.json` and `plugin/.codex-plugin/plugin.json`. The development version lives separately in `dev/target.json`.
2. Update the [README](../README.md) and [roadmap](../ROADMAP.md) before packaging. Both ship in the production ZIP. Check that the tracked archives are limited to `Inside-MDZ.mdz`, `Orbit-Notes.mdz` and `routing-test.mdz`.
3. With Node.js 24, npm, Bun and Chrome available, run `npm ci`, `bun run test` and `bun run package`. Review the bundled HTML, notices and package file list. Follow the [development guide](../dev/webmcp/README.md) for the separate WebMCP checks.
4. Extract the production ZIP into a clean Windows folder with spaces. Run the checks below there. Expect a passing handler test, two sample links, then one direct Windows link with angle brackets.

```powershell
bun .\check.mjs
bun .\check.mjs --link
bun .\check.mjs --link (Resolve-Path -LiteralPath '.\Orbit-Notes.mdz').Path
```

5. Test the [upgrade procedure](../README.md#install-or-update-on-windows) and restart Desktop. In a fresh chat, ask for a locally generated archive with spaces in its name and a preview link. Click it and verify the breadcrumb, page navigation, diagram and math. Record results in the [research log](../research/chatgpt-file-routing.md).

## Prepare release files

Write `.github/releases/vX.Y.Z.md` and `.github/releases/vX.Y.Z.sha256`. The checksum file uses the lowercase SHA-256, two spaces and the ZIP filename without its directory. Run this from the repository root to print the line for the current version.

```powershell
$version = (Get-Content -Raw .\package.json | ConvertFrom-Json).version
$zip = "MDZ-Viewer-$version.zip"
$hash = (Get-FileHash -LiteralPath ".\dist\$zip" -Algorithm SHA256).Hash.ToLowerInvariant()
"$hash  $zip"
```

Rebuild and recheck the digest after any change to [packaged files](../scripts/package-files.mjs), including documentation. Run `node package.mjs` to reproduce the ZIP from the checked-in production bundle as CI does.

## Publish after approval

The [release workflow](workflows/release.yml) requires a push to `main` that changes a release notes Markdown file and has the exact head commit subject `Release MDZ Viewer X.Y.Z`. It checks the package digest before creating the tag and release. Verify the published tag, notes and ZIP digest. Keep the development ZIP local.
