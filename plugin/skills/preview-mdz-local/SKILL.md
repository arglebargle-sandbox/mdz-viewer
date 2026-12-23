---
name: preview-mdz-local
description: Give a clickable local .mdz preview link in ChatGPT Desktop on Windows. Use for requests to open, link or preview an existing local MDZ archive and when returning a newly generated .mdz on this computer.
---

# Preview a local MDZ archive

Use the exact file selected by the user or just saved on the Windows machine running Desktop. Resolve a workspace-relative path against this chat's workspace, including a local path supplied by the host for an attachment. Preserve required save and delivery steps. Leave the file in place for the click.

If there is only a remote reference, explain that local preview needs a file on this computer and ask for its Windows path. Never search for a namesake, guess a path, fetch a URL or pass attachment credentials to the helper. Leave other archive formats alone.

Resolve `scripts/link.mjs` beside this file. Pass the absolute path as one literal argument. In PowerShell, single-quote both paths and double any embedded apostrophes. Treat names as data. Do not extract the archive.

```powershell
bun 'C:\path to this skill\scripts\link.mjs' 'C:\Notes\Orbit Notes.mdz'
```

If Bun cannot load the installed script, retry with `node` and the same arguments if available. On validation failure, explain the error without offering an unverified link.

Return the single Markdown link from stdout unchanged on a line of its own. Preserve the drive letter, forward slashes and any angle brackets. Adding `sandbox:` can route the click to Desktop's archive preview. The helper checks the local file and ZIP boundaries. Only the viewer can confirm rendering.
