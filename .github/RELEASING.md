# Publishing MDZ Viewer

1. Update the version in `package.json`, `package-lock.json` and `plugin/.codex-plugin/plugin.json`. Update the roadmap and installation notes. Check that the only tracked archives are the two public samples (`Inside-MDZ.mdz` and `Orbit-Notes.mdz`) and the `routing-test.mdz` fixture.
2. Run `npm ci`, `bun run test` and `bun run package`. Review changes to the bundled HTML and third-party notices. Extract the ZIP to a clean folder and run `bun .\check.mjs` there. Test the sample in Desktop using a direct Windows link. Follow the [development guide](../dev/webmcp/README.md) for the WebMCP checks.
3. Write release notes in `.github/releases/vX.Y.Z.md`. Record the SHA-256 of the verified ZIP in `.github/releases/vX.Y.Z.sha256` using two spaces between the lowercase hash and the filename without a directory. In PowerShell, use `Get-FileHash .\dist\MDZ-Viewer-X.Y.Z.zip`.
4. After approval, push a commit to `main` with the exact subject `Release MDZ Viewer X.Y.Z` that adds the release notes. The workflow packages the checked-in production bundle, checks its digest and creates the tag and release at that commit. Existing releases are never overwritten by the workflow.
5. Check the published tag, release notes and ZIP digest. The development ZIP stays local.
