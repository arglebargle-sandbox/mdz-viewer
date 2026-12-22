import {zipSync,strToU8} from 'fflate';
import {writeFileSync} from 'node:fs';
const manifest={spec:{name:'mdzip-spec',version:'1.2.0'},mode:'document',title:'Inside an MDZ archive',entryPoint:'index.md'};
const index=`# Inside an MDZ archive

A single file holds these notes, a second page and an illustration. The diagrams below are drawn from Markdown as you read.

## How a page opens

\`\`\`mermaid
flowchart LR
  A[Open archive] --> B{Manifest?}
  B -->|Yes| C[Read entry point]
  B -->|No| D[Find index.md]
  C --> E[Show page]
  D --> E
\`\`\`

Try narrowing the panel, or select **Source** to inspect the diagram.

## The file handoff

This sequence uses ZenUML. In Auto mode the viewer should switch to **Mermaid.js** for this block alone.

\`\`\`mermaid
zenuml
  Viewer->Desktop.read() {
    Desktop->Archive.bytes()
  }
\`\`\`

[See the archive contents →](notes/contents.md)

## Inspect the document

| Feature | Where to look |
| --- | --- |
| Page navigation | Contents menu at top left |
| Text size | A− and A+ |
| Diagram source | Source button above each diagram |

> A diagram can fail independently. The rest of the page stays readable.
`;
const second=`# Archive contents

![Archive structure with two Markdown pages and a shared graphic](../images/archive%20map.svg)

The illustration above is an SVG stored inside this archive. Its relative link starts one directory up.

## Manifest

\`\`\`json
${JSON.stringify(manifest,null,2)}
\`\`\`

[Return to the first page](../index.md#how-a-page-opens)
`;
const graphic='<svg xmlns="http://www.w3.org/2000/svg" width="640" height="196" viewBox="0 0 640 196"><rect width="640" height="196" rx="14" fill="#112f31"/><g font-family="Segoe UI,sans-serif" font-size="19" fill="#e4fff6"><path d="M206 98H277V40H324M277 98H324M277 98V156H324" stroke="#77d4bd" fill="none" stroke-width="2"/><rect x="24" y="72" width="182" height="52" rx="8" fill="#246158"/><text x="50" y="105">Archive.mdz</text><text x="344" y="47">index.md</text><text x="344" y="105">notes/contents.md</text><text x="344" y="163">images/archive map.svg</text></g></svg>';
const entries={'manifest.json':JSON.stringify(manifest),'index.md':index,'notes/contents.md':second,'images/archive map.svg':graphic};
writeFileSync('Inside-MDZ.mdz',zipSync(Object.fromEntries(Object.entries(entries).map(([k,v])=>[k,strToU8(v)])),{mtime:new Date(2026,11,22)}));
