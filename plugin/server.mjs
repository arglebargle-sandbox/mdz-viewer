import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const html = readFileSync(new URL('./viewer.html', import.meta.url), 'utf8');
const target=JSON.parse(readFileSync(new URL('./target.json',import.meta.url),'utf8'));
const {name,version}=JSON.parse(readFileSync(new URL('./.codex-plugin/plugin.json',import.meta.url),'utf8'));
if(name!==target.name) throw Error('Incorrect viewer target');
const info = {name, version};
const resource = {uri:target.uri, name:target.title, mimeType:'text/html;profile=mcp-app'};
const tool = {
  name:target.tool, title:target.title,
  description:'Preview the '+target.extension+' document selected in Desktop.',
  inputSchema: {
    type: 'object', required: ['file'],
    properties: {file: {type:'object', required:['name','resourceUri'],
      properties: {name:{type:'string', minLength:1}, resourceUri:{type:'string', minLength:1}}}}
  },
  annotations: {readOnlyHint:true, destructiveHint:false, idempotentHint:true, openWorldHint:false},
  _meta: {ui:{resourceUri:resource.uri}, 'openai/ui':{entrypoints:[{type:'file',extensions:[target.extension]}]}}
};
const tools=[tool], resources=[resource];
const thread=target.thread;
if(thread) {
  tools.push({
    name:thread.tool, title:thread.title, description:'Choose an archive to read in this tab.',
    inputSchema:{type:'object',properties:{},additionalProperties:false},
    annotations:tool.annotations,
    _meta:{ui:{resourceUri:thread.uri,visibility:['app']},'openai/ui':{entrypoints:[{type:'thread'}]}}
  });
  resources.push({uri:thread.uri,name:thread.title,mimeType:resource.mimeType});
}
const capabilities = {tools:{}, resources:{}};
const versions = ['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
function fail(code, message) { throw Object.assign(new Error(message), {code}); }

function dispatch(method, p) {
  switch (method) {
    case 'initialize':
      return {protocolVersion:versions.includes(p.protocolVersion) ? p.protocolVersion : versions[0],
        capabilities, serverInfo:info};
    case 'ping': return {};
    case 'tools/list': return {tools};
    case 'resources/list': return {resources};
    case 'resources/templates/list': return {resourceTemplates:[]};
    case 'resources/read': {
      const tab=thread && p.uri===thread.uri;
      if (!tab && p.uri!==resource.uri) fail(-32002, 'Unknown UI resource');
      const text=tab?readFileSync(new URL('./thread.html',import.meta.url),'utf8'):html;
      const connectDomains=tab?thread.connectDomains:[];
      return {contents:[{uri:p.uri,mimeType:resource.mimeType,text,
        _meta:{'openai/ui':{preferredDisplayMode:'fullscreen', availableDisplayModes:['fullscreen']},
          ui:{csp:{connectDomains,resourceDomains:[]}}}}]};
    }
    case 'tools/call': {
      if (thread && p.name===thread.tool) {
        const args=p.arguments===undefined ? {} : p.arguments;
        if (!args || typeof args!=='object' || Array.isArray(args) || Object.keys(args).length)
          fail(-32602,'Expected empty arguments');
        return {content:[]};
      }
      if (p.name !== tool.name) fail(-32602,'Unknown tool');
      const f = p.arguments?.file;
      if (typeof f?.name !== 'string' || !f.name.toLowerCase().endsWith(target.extension) ||
          typeof f.resourceUri !== 'string' || !f.resourceUri.trim()) fail(-32602,'Expected a '+target.extension+' file and a host URI');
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
