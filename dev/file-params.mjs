// Separate development-only MCP server. Check the shape of an attachment
// before considering any transport. Never echo filenames, URLs, IDs or errors.
import {createInterface} from 'node:readline';
import {readFileSync} from 'node:fs';

const {version}=JSON.parse(readFileSync(new URL('./.codex-plugin/plugin.json',import.meta.url),'utf8'));
const tool={
  name:'mdz_dev_file_params',
  description:'Test ChatGPT file handoff for one explicitly attached MDZ sample. Use only a real host file input. Never invent an ID or URL. Checks metadata without opening the file.',
  inputSchema:{type:'object',additionalProperties:false,required:['file'],properties:{
    file:{type:'object',additionalProperties:false,required:['download_url','file_id'],properties:{
      download_url:{type:'string'},file_id:{type:'string'},file_name:{type:'string'},mime_type:{type:'string'}
    }}
  }},
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
  _meta:{'openai/fileParams':['file']}
};
const fields=tool.inputSchema.properties.file.properties;
function inspect(file) {
  if(!file || typeof file.file_id!=='string' || !file.file_id.trim() ||
     typeof file.download_url!=='string' || !file.download_url.trim() ||
     Object.keys(file).some(k=>!Object.hasOwn(fields,k) || typeof file[k]!=='string')) return;
  let url;
  try { url=new URL(file.download_url); } catch { return; }
  if(url.protocol!=='https:' || url.username || url.password) return;
  const report={
    fileIdPresent:true,httpsUrlPresent:true,
    mdzName:file.file_name===undefined?null:/\.mdz$/i.test(file.file_name),
    zipMime:file.mime_type===undefined?null:file.mime_type.toLowerCase()==='application/zip',
    bytesRead:0
  };
  return {content:[{type:'text',text:JSON.stringify(report)}],structuredContent:report};
}

function send(id,body) { process.stdout.write(JSON.stringify({jsonrpc:'2.0',id,...body})+'\n'); }
const versions=['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})) {
  let msg;
  try { msg=JSON.parse(line); }
  catch { send(null,{error:{code:-32700,message:'Invalid JSON'}}); continue; }
  if(msg?.id===undefined) continue;
  const {id,method,params}=msg;
  if(method==='initialize') send(id,{result:{
    protocolVersion:versions.includes(params?.protocolVersion)?params.protocolVersion:versions[0],
    capabilities:{tools:{}},serverInfo:{name:'mdz-file-params',version}
  }});
  else if(method==='ping') send(id,{result:{}});
  else if(method==='tools/list') send(id,{result:{tools:[tool]}});
  else if(method==='tools/call') {
    const args=params?.arguments;
    const result=params?.name===tool.name && args && Object.keys(args).length===1 && inspect(args.file);
    send(id,result?{result}:{error:{code:-32602,message:'Expected a ChatGPT file ID and HTTPS download URL'}});
  } else send(id,{error:{code:-32601,message:'Method not found'}});
}
