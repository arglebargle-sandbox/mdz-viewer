# MDZ Viewer privacy and permission policy

**Opening a document authorizes reading it for display.** Sending any part of it to the conversation or to a viewer-operated service requires a separate, explicit user action. Render locally, leave the source unchanged and give each component only the access it needs.

This is the project's design policy. It applies to Desktop, proposed Web support and development builds. The [architecture guide](MDZ-Viewer-Architecture.md) describes the 0.5.0 implementation. The experimental thread tab described in the research log is separate from the production and alpha.3 packages. The [research log](../research/chatgpt-file-routing.md) records which host capabilities we have actually observed.

## Three decisions

| Operation | Allowed | Reason |
| --- | --- | --- |
| Acquire a file | Read the exact file the user chose or asked ChatGPT to create. A remote source may require an authorized download. | A filename alone cannot identify the intended file or grant access to it. |
| Render a file | Parse, search and display the supplied bytes locally. Keep the renderer offline and read-only. | A document can come from an untrusted author. Opening it should neither contact that author nor change the original. |
| Share content | Send only what the user explicitly requests to the stated destination. | Permission to read a file does not imply permission to disclose it. |

For example, **Open from Library** could authorize downloading one notebook to the panel. **Ask about this diagram** could send the chosen diagram source to ChatGPT. Neither action grants access to the rest of the Library or permission to upload the archive to our server.

## File acquisition

- Prefer a host-managed, read-only reference scoped to the selected file. The host controls authorization for its storage. Accept a local path from the user or host, or use the exact output just created. Never search for a substitute with the same name.
- Keep the local preview path usable offline. For an authorized remote selection, allow only the acquisition component to contact the required download origins. Restrict redirects, enforce the size limit during transfer and validate the bytes before rendering. Treat temporary URLs as credentials. Keep them out of logs, chat, persistent state and the renderer.
- If authorization, file identity or a required host capability is missing, explain the limitation and offer local selection. Canceling a picker should leave the current document alone. Never silently switch to an upload or server relay.

## Rendering

- Treat all archive content as untrusted, including Markdown, SVG, math, diagrams and embedded pages. Sanitize generated output, resolve internal paths within the archive and block automatic remote loads. An external link may open only through a deliberate user action.
- Bundle rendering code, fonts and other dependencies. Retain limits on compressed and expanded size, entry count, recursion and rendering work. An unsupported element should fall back to safe text or a local error where possible.
- Keep development instrumentation out of production. Diagnostics should record outcomes without capturing document contents, private paths or access credentials. The development WebMCP controls expose the archive-relative page name and search result counts to the testing agent. Use non-sensitive samples for these tests.

## Conversation and hosting

Opening, searching or navigating a document must not automatically add its contents to model context. A sharing action must make the scope and recipient clear. A request for a paragraph does not authorize sending its whole page. Do not include nearby text, paths or metadata unless the user requests them or they are disclosed as part of the action.

A hosted MCP server should distribute the application while the host and panel handle document bytes. Any proposal to send content to viewer-operated infrastructure needs a separate design review and explicit user consent. Review who can deploy the hosted JavaScript, since code running in the panel can observe the document. These commitments cover the viewer's behavior. Files already stored in Space and messages sent to ChatGPT are also subject to the host's own policies.

## Reviewing new permissions

Production 0.5.0 has no download client. Its [HTML policy](../src/index.html) blocks outbound fetches and its [MCP resource](../plugin/server.mjs) declares no connection domains. Dev 0.6.0-alpha.1 adds a thread tab with a separate HTML resource and content security policy (CSP). By default it has no download origin. An opt-in build can allow one reviewed HTTPS origin for a selected Library file. The picker and reader in that tab share a frame and its permissions. Only the acquisition code should contact the origin. The ordinary file handlers retain their offline policies.

Before considering production support, evaluate isolating acquisition in a separate execution context. A module boundary alone cannot give the reader a stricter CSP. Continue testing that archive-authored content cannot trigger requests, including to an allowed download origin.

Evaluate WebAssembly, workers and network access independently. For example, a bundled diagram engine may need a worker without needing remote assets. Test the smallest change that supports the feature.

Before expanding permissions, document the following in the [research log](../research/chatgpt-file-routing.md).

1. Which user action needs the permission, which component receives it and what data can leave the device?
2. What happens on cancellation, denial, expiry, an oversized input or an unexpected redirect?
3. Which tests demonstrate that local preview still works offline, archive content cannot initiate a network request and sharing stays within the requested scope?

Update this policy when a design decision changes. Keep proposed capabilities in the [wishlist](../WISHLIST.md) and scheduled work in the [roadmap](../ROADMAP.md).
