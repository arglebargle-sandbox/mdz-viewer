# How the plugin works

MDZ Viewer 0.5.0  ·  Windows

**To open an `.mdz` file beside your chat, you need a copy on the Windows PC running ChatGPT Desktop and a link to that copy.** MDZ Viewer lets you read the notebook’s pages and see its pictures and diagrams without unpacking the file.

**First time here?** Install the Windows plugin from the [0.5.0 release](https://github.com/arglebargle-sandbox/mdz-viewer/releases/tag/v0.5.0). Extract the full `MDZ-Viewer-0.5.0.zip` into a permanent folder, open PowerShell there and run `bun .\check.mjs --install` with Bun and the Codex CLI installed. For an upgrade, quit Desktop including the tray app before running the installer. Restart Desktop after installation.

## Why does the file need to be on my computer?

ChatGPT Desktop looks at **where the link goes** when you click it. A link to a file on your PC lets Desktop open it in MDZ Viewer. In our Windows tests, a direct Space link opened the built-in preview. Selecting a file with `@` sometimes supplied a usable local copy. If ChatGPT receives only a Library reference, the viewer still needs a local file. The plugin can’t fetch the file from Space on its own.

**You can keep the original in Space.** If the file is already on your PC, or ChatGPT saves it here for you, there’s nothing to download.

## Get a preview link

**Already on your PC?** Find the file in File Explorer, right-click it and choose **Copy as path**. Paste that path into a request like this one.

> Give me a preview link for `C:\Notes\Lunar Eclipse.mdz`.

**Only in Space?** Open the file in Space and choose **Download file**. Find the saved copy in File Explorer and follow the steps above.

**Want ChatGPT to make a new notebook?** Ask it to save the file on this PC and include the link in its reply.

> Make a two-page MDZ about lunar eclipses. Include a diagram on the first page and a worked example on the second. Link the pages together. Save it locally as `Astronomy Notes\Lunar Eclipse.mdz` and give me a preview link.

**Prefer PowerShell?** From the extracted installation folder, run the following command with your file’s full path. Paste the output into the local chat and ask ChatGPT to return it unchanged as a clickable link. Keep the angle brackets around a path containing spaces.

```powershell
bun .\check.mjs --link 'C:\Notes\Lunar Eclipse.mdz'
```

## What happens when you click?

```mermaid
flowchart TD
    B{"Where does the link go?"}
    B -->|"This PC"| C["MDZ Viewer opens beside your chat"]
    B -->|"Space"| D["Space opens its own preview"]
    D --> E["Save a copy to this PC if needed"]
    E --> F["Ask for a link to the saved copy"]
    F -->|"Click the new link"| C
```

With MDZ Viewer installed, click the filename in the reply. Desktop gives the viewer access to that file. The viewer finds the first page and draws the diagrams as you read.

> [!tip] First time opening an MDZ?
> Choose **MDZ Viewer** if Desktop asks. Check the folder and filename above the page. In the eclipse example, you should see **Astronomy Notes / Lunar Eclipse.mdz**.

**Keep the file where it is.** If you move or rename it, ask for a new link. To share the notebook with a friend, send the file itself. The link only works where that file path exists.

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

Desktop opened its built-in preview. Ask ChatGPT for a **direct Windows preview link** using the full path to the file. Click the new filename in the reply.

**“Preview not available” in Space**

Use the path to your saved copy. If you need a copy, choose **Download file** in Space first.

**The link used to work**

Find the file in File Explorer. Right-click it, choose **Copy as path**, then paste the path into your request. If the file ends in `.md.zip` and is an MDZip notebook, make a copy ending in `.mdz`. Renaming an ordinary ZIP won’t turn it into a notebook.

**MDZ Viewer never appears as a choice**

Restart Desktop and try the **Orbit-Notes.mdz** sample that comes with the plugin. If the viewer still doesn’t appear, run `bun .\check.mjs --host` in the extracted folder to check registration. See the package README for troubleshooting.
