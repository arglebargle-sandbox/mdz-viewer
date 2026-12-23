import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';

export function checkFileParams(target,config) {
  const name='mdz_dev_file_params';
  const minimal={file_id:'canary-id',download_url:'https://example.invalid/archive?signature=canary-url'};
  const sample={...minimal,file_name:'canary-name.MDZ',mime_type:'application/zip'};
  const inputs=[sample,minimal,{...sample,file_name:'other.zip',mime_type:'text/plain'},
    {name:'canary-name.mdz',resourceUri:'file:///canary-local'},null,
    {file_id:minimal.file_id},{download_url:minimal.download_url},{...sample,file_id:' '},
    {...sample,mime_type:1},{...sample,extra:'canary-extra'},
    ...['invalid','file:///canary-local','http://example.invalid','https://canary-auth@example.invalid']
      .map(download_url=>({...sample,download_url}))];
  const requests=[{method:'initialize',params:{protocolVersion:'2025-11-25'}},{method:'tools/list'},
    ...inputs.map(file=>({method:'tools/call',params:{name,arguments:{file}}})),
    {method:'tools/call',params:{name,arguments:{file:sample,extra:true}}},
    {method:'tools/call',params:{name:target.tool,arguments:{file:sample}}}];
  const input=requests.map((r,id)=>JSON.stringify({jsonrpc:'2.0',id,...r})).join('\n')+'\n';
  const output=execFileSync(config.command,config.args,{
    input,cwd:resolve(target.dir,config.cwd),encoding:'utf8',timeout:10000,windowsHide:true
  });
  assert.doesNotMatch(output,/canary-|example\.invalid/);
  const replies=output.trim().split('\n').map(line=>JSON.parse(line));
  assert.deepEqual(replies.map(r=>r.id),requests.map((_,i)=>i));
  assert.equal(replies[0].result.serverInfo.version,target.version);
  const [tool]=replies[1].result.tools;
  assert.equal(tool.name,name);
  assert.deepEqual(tool._meta,{'openai/fileParams':['file']});
  const schema=tool.inputSchema.properties.file;
  assert.deepEqual(schema.required,['download_url','file_id']);
  assert.deepEqual(Object.keys(schema.properties).sort(),Object.keys(sample).sort());
  for(const [index,value] of [true,null,false].entries()) {
    const result=replies[index+2].result;
    assert.deepEqual(result.structuredContent,{
      fileIdPresent:true,httpsUrlPresent:true,mdzName:value,zipMime:value,bytesRead:0
    });
    assert.deepEqual(JSON.parse(result.content[0].text),result.structuredContent);
  }
  for(const response of replies.slice(5)) assert.equal(response.error.code,-32602);
  console.log('PASS  Development attachment metadata, redaction and input rejection');
}
