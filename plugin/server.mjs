import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const html = readFileSync(new URL('./viewer.html', import.meta.url), 'utf8');
const info = {name:'mdz-viewer', version:'0.2.0'};
const resource = {uri:'ui://mdz-viewer/viewer-v2', name:'MDZ Viewer', mimeType:'text/html;profile=mcp-app'};
const tool = {
  name: 'mdz_open', title: 'MDZ Viewer',
  description: 'Preview the .mdz document selected in Desktop.',
  inputSchema: {
    type: 'object', required: ['file'],
    properties: {file: {type:'object', required:['name','resourceUri'],
      properties: {name:{type:'string', minLength:1}, resourceUri:{type:'string', minLength:1}}}}
  },
  annotations: {readOnlyHint:true, destructiveHint:false, idempotentHint:true, openWorldHint:false},
  _meta: {ui:{resourceUri:resource.uri}, 'openai/ui':{entrypoints:[{type:'file',extensions:['.mdz']}]}}
};
const capabilities = {tools:{}, resources:{}};
const versions = ['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
function fail(code, message) { throw Object.assign(new Error(message), {code}); }

function dispatch(method, p) {
  switch (method) {
    case 'initialize':
      return {protocolVersion:versions.includes(p.protocolVersion) ? p.protocolVersion : versions[0],
        capabilities, serverInfo:info};
    case 'ping': return {};
    case 'tools/list': return {tools:[tool]};
    case 'resources/list': return {resources:[resource]};
    case 'resources/templates/list': return {resourceTemplates:[]};
    case 'resources/read':
      if (p.uri !== resource.uri) fail(-32002, 'Unknown UI resource');
      return {contents:[{uri:resource.uri, mimeType:resource.mimeType, text:html,
        _meta:{'openai/ui':{preferredDisplayMode:'fullscreen', availableDisplayModes:['fullscreen']},
          ui:{csp:{connectDomains:[],resourceDomains:[]}}}}]};
    case 'tools/call': {
      if (p.name !== tool.name) fail(-32602,'Unknown tool');
      const f = p.arguments?.file;
      if (typeof f?.name !== 'string' || !/\.mdz$/i.test(f.name) ||
          typeof f.resourceUri !== 'string' || !f.resourceUri.trim()) fail(-32602,'Expected an .mdz file and a host URI');
      // Only Desktop can resolve the opaque URI. No path from the caller is opened here.
      return {content:[], structuredContent:{file:{name:f.name, resourceUri:f.resourceUri}}};
    }
    default: fail(-32601,'Method not found');
  }
}

function send(response) { process.stdout.write(JSON.stringify({jsonrpc:'2.0', ...response}) + '\n'); }
const input = createInterface({input:process.stdin, crlfDelay:Infinity});
input.on('line', line => {
  let msg;
  try { msg = JSON.parse(line); }
  catch { return send({id:null,error:{code:-32700,message:'Invalid JSON'}}); }
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string')
    return send({id:null,error:{code:-32600,message:'Invalid request'}});
  if (msg.id === undefined) return;
  const {id,method,params} = msg;
  try { send({id,result:dispatch(method,params ?? {})}); }
  catch (e) { send({id,error:{code:Number.isInteger(e.code) ? e.code : -32603,message:e.message}}); }
});
