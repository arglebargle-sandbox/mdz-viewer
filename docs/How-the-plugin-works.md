# How the plugin works

MDZ Viewer 0.5.0  ·  Windows

**Read an `.mdz` from your PC, a locally generated chat file, a chat attachment or Space.** MDZ Viewer lets you read the notebook’s pages and see its pictures and diagrams without unpacking the file.

**First time here?** Install the Windows plugin from the [0.5.0 release](https://github.com/arglebargle-sandbox/mdz-viewer/releases/tag/v0.5.0). Extract the full `MDZ-Viewer-0.5.0.zip` into a permanent folder, open PowerShell there and run `bun .\check.mjs --install` with Bun and the Codex CLI installed. For an upgrade, quit Desktop including the tray app before running the installer. Restart Desktop after installation.

## Why does the file need to be on my computer?

ChatGPT Desktop can open a file on your PC directly or create a temporary copy when you choose MDZ Viewer from a chat preview. The plugin can’t fetch the file from Space on its own.

## Open a file from chat or Space

1. For a Space (Library) file, attach it to a chat using `@`. For an existing attachment or a file ChatGPT generated on this PC, use the message that already contains it.
2. Click the filename in the message. If the notebook opens, you're done.
3. Click **⋯** or **▾** next to **Open** in the preview toolbar. Under **Open in ChatGPT**, choose **MDZ Viewer**.

A direct Windows link can open the viewer in one click. A local `sandbox:` link can open the built-in preview first. Files generated in the cloud still need testing.

Use the menu even if the preview says **Archive previews aren't supported yet** or ChatGPT reports it couldn't read the attachment. Clicking **Open** itself can launch an external app. The download icon saves a copy.

## Get a preview link

**Already on your PC?** Find the file in File Explorer, right-click it and choose **Copy as path**. Paste that path into a request like this one.

> Give me a preview link for `C:\Notes\Lunar Eclipse.mdz`.

**No viewer in the chat menu?** Download the file from chat or Space and use the saved copy’s path as above.

**Want ChatGPT to make a new notebook?** Ask it to save the file on this PC and include the link in its reply.

> Make a two-page MDZ about lunar eclipses. Include a diagram on the first page and a worked example on the second. Link the pages together. Save it locally as `Astronomy Notes\Lunar Eclipse.mdz` and give me a preview link.

**Prefer PowerShell?** From the extracted installation folder, run the following command with your file’s full path. Paste the output into the local chat and ask ChatGPT to return it unchanged as a clickable link. Keep the angle brackets around a path containing spaces.

```powershell
bun .\check.mjs --link 'C:\Notes\Lunar Eclipse.mdz'
```

## What happens when you click?

```mermaid
flowchart TD
    B{"Where is the archive?"}
    B -->|"On this PC"| P["Click the direct Windows link"]
    B -->|"Generated on this PC"| L{"Link type?"}
    L -->|"Windows path"| P
    L -->|"Local sandbox link"| E["Click the filename in chat"]
    B -->|"Chat attachment"| E
    B -->|"Space"| D["Attach in chat using @"]
    D --> E
    E --> F["Use ⋯ or ▾ beside Open"]
    F -->|"MDZ Viewer"| C["Read in the side panel"]
    P --> C
```

With MDZ Viewer installed, click the filename in the reply. Desktop gives the viewer access to that file. The viewer finds the first page and draws the diagrams as you read.

> [!tip] First time opening an MDZ?
> Choose **MDZ Viewer** if Desktop asks. Check the folder and filename above the page. In the eclipse example, you should see **Astronomy Notes / Lunar Eclipse.mdz**.

**Keep locally linked files where they are.** If you move or rename it, ask for a new link. To share the notebook with a friend, send the file itself. The link only works where that file path exists.

---

## Reading in the side panel

If you opened the MDZ edition of this guide, you’re already using the viewer. Try **Contents** to switch pages or **Back** to return to the last place you read.

### Three things to try

- **Find a passage.** Open **Search** and type `eclipse`. Choose a result to jump to it, even if it’s on another page.
- **Zoom in on a diagram.** Choose **Expand** above it. Scroll to zoom, drag to move around and press Esc to return.
- **Make the text larger.** Click **A+**. If you edit the file in another app, save it and click **Reload** to see the changes.

### Can ChatGPT read what I’m looking at?

Opening the viewer alone doesn’t put the document into the conversation. The viewer renders the file locally. It blocks remote images and leaves the original unchanged. Your request and any file path you type are still part of the chat.

To ask about a passage, select and copy the words you want to share, then paste them into the conversation with your question. For example, “Explain this paragraph to a ten-year-old.”

### If the page doesn’t appear

**“Archive previews aren't supported yet”**

Click **⋯** or **▾** next to **Open** in the preview toolbar. Under **Open in ChatGPT**, choose **MDZ Viewer**.

**“Preview not available” in Space**

Attach the file in chat with `@` and click its name there. If the chat menu lacks MDZ Viewer, download the file and ask for a link to the saved copy.

**The link used to work**

Find the file in File Explorer. Right-click it, choose **Copy as path**, then paste the path into your request. If the file ends in `.md.zip` and is an MDZip notebook, make a copy ending in `.mdz`. Renaming an ordinary ZIP won’t turn it into a notebook.

**MDZ Viewer never appears as a choice**

Restart Desktop and try the **Orbit-Notes.mdz** sample that comes with the plugin. If the viewer still doesn’t appear, run `bun .\check.mjs --host` in the extracted folder to check registration. See the package README for troubleshooting.
