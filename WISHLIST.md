# MDZ Viewer wishlist

Evaluate each proposal against the [privacy and permission policy](docs/POLICY.md).

## A shared file handler for ChatGPT Desktop and Web

The [0.6.0 investigation](ROADMAP.md#open-a-viewer-tab-in-chatgpt-web) starts with a manually opened tab and an explicit file selection. The [current platform matrix](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#platform-support) lists native file entrypoints and file resources only on Desktop. The proposal below depends on further host support.

We’d like to separate viewer distribution from file access. A shared MCP server would advertise `mdz_open` for `.mdz` through `openai/ui` and serve the same `ui://` app to ChatGPT Desktop and Web. The host would resolve a user-selected local file, attachment, generated file or Space item into an opaque, read-only `file.resourceUri` scoped to that preview. The panel would call `resources/read` on the host to obtain the archive bytes and render them locally. The MCP server would serve the viewer without receiving the archive or any storage credentials.

Today a local Bun process serves the app over stdio. We could expose the same tool and UI resource remotely over Streamable HTTP. We haven’t verified whether either client discovers file handlers from remote MCP servers. Even with discovery, ChatGPT would need to route each file source through the same handler registry. In our [Windows tests](research/chatgpt-file-routing.md), direct paths reached the handler while `sandbox:` and Space links opened built-in previews. Those previews could offer **Open with MDZ Viewer** as a fallback if the host supplied the same scoped reference and handled the panel’s read request.
