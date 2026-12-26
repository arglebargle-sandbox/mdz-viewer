---
name: preview-mdz-local
description: Give a clickable local .mdz preview link in ChatGPT Desktop on Windows. Use for local and newly generated .mdz files and to guide users opening .mdz chat attachments or Space files when retrieval fails.
---

# Preview an MDZ archive on Windows

Use the exact file selected by the user or just saved on the Windows machine running Desktop. Resolve a workspace-relative path against this chat's workspace, including a local path supplied by the host for an attachment. Preserve required save and delivery steps. Leave the file in place for the click.

Never search for a namesake, guess a path, fetch a URL or pass attachment credentials to the helper. Leave other archive formats alone. If you have only a remote reference, follow the instructions below and skip the link helper.

If a local `sandbox:` link already exists, the user can open it through the chat preview menu below. Prefer a direct drive link when creating a new local preview link. Cloud-generated `sandbox:` links remain unverified.

## Open an existing chat link or attachment

For a Windows Desktop `.mdz` preview, briefly explain any retrieval failure. If there is no usable local copy, recommend the following before asking for a path.

1. If the file is only in Space (Library), attach that exact file to a chat with `@`. Skip this step if the chat already contains the attachment or file link.
2. Click the filename in the chat. If it opens the built-in preview, continue even if it says “Archive previews aren't supported yet”.
3. Click **⋯** or **▾** next to **Open** in the preview toolbar. Under **Open in ChatGPT**, choose **MDZ Viewer**. Avoid the main **Open** button and the separate download icon.

Space's own preview may lack this menu. If the chat preview also lacks the viewer, suggest downloading the selected archive and providing its full Windows path. Do not invent a link, reuse a temporary preview path or claim the file opened. Opening the viewer does not give the agent the contents. If asked to inspect the file, say what remains unread.

## Return a verified local link

Resolve `scripts/link.mjs` beside this file. Pass the absolute path as one literal argument. In PowerShell, single-quote both paths and double any embedded apostrophes. Treat names as data. Do not extract the archive.

```powershell
bun 'C:\path to this skill\scripts\link.mjs' 'C:\Notes\Orbit Notes.mdz'
```

If Bun cannot load the installed script, retry with `node` and the same arguments if available. On validation failure, explain the error without offering an unverified link.

Return the single Markdown link from stdout unchanged on a line of its own. Preserve the drive letter, forward slashes and any angle brackets. Adding `sandbox:` can route the click to Desktop's archive preview. The helper checks the local file and ZIP boundaries. Only the viewer can confirm rendering.
