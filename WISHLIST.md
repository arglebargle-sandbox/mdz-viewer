# MDZ Viewer wishlist

Evaluate each proposal against the [privacy and permission policy](docs/POLICY.md).

## A shared file handler for ChatGPT Desktop and Web

The [0.6.0 investigation](ROADMAP.md#open-a-viewer-tab-in-chatgpt-web) starts with a manually opened tab and an explicit file selection. The [current platform matrix](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#platform-support) lists native file entrypoints and file resources only on Desktop. The proposal below depends on further host support.

We’d like to separate viewer distribution from file access. A shared MCP server would advertise `mdz_open` for `.mdz` through `openai/ui` and serve the same `ui://` app to ChatGPT Desktop and Web. The host would resolve a user-selected local file, attachment, generated file or Space item into an opaque, read-only `file.resourceUri` scoped to that preview. The panel would call `resources/read` on the host to obtain the archive bytes and render them locally. The MCP server would serve the viewer without receiving the archive or any storage credentials.

Today a local Bun process serves the app over stdio. We could expose the same tool and UI resource remotely over Streamable HTTP. We haven’t verified whether either client discovers file handlers from remote MCP servers.

Our [Windows tests](research/chatgpt-file-routing.md) found a route for each of the four sources. Direct paths opened existing and locally generated archives in one click. Local `sandbox:` links and chat attachments offered **MDZ Viewer** through **⋯** or **▾** beside **Open** in the chat preview. Space files first needed an `@` attachment in chat.

We’d like the same menu in Space, a default viewer preference for `.mdz` links and equivalent support for cloud-generated archives once their current routing has been tested.
