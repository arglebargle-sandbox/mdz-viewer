// No dependency install. Run with Bun from the unpacked folder.
import { strict as assert } from 'node:assert';
import { spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {installViewer,previewFiles} from './install.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const marketplace=JSON.parse(readFileSync(join(root,'.agents/plugins/marketplace.json'),'utf8'));
const source=marketplace.plugins[0];
const dir=resolve(process.env.MDZ_TEST_PLUGIN || join(root,source.source.path));
const readJSON=path=>JSON.parse(readFileSync(join(dir,path),'utf8'));
const {name,tool,extension,uri,thread}=readJSON('target.json');
const manifest=readJSON('.codex-plugin/plugin.json');
const development=name==='mdz-viewer-dev';
assert.equal(source.name,name);
assert.equal(extension,development?'.mdzdev':'.mdz');
assert.equal(!!thread,development,'Unexpected thread configuration');
const sample = readFileSync(join(root,'routing-test'+extension));
const file = {name:'routing-test'+extension, resourceUri:'host-resource://fixture'};
const rpc = (id,method,params={}) => ({jsonrpc:'2.0',id,method,params});
const config = readJSON('.mcp.json').mcpServers[name];
const cmd = process.platform === 'win32' ? 'codex.exe' : 'codex';
function printLink(args=[]) {
  if(args.length) {
    if(development || args.length!==1) throw Error('Use --link alone for samples or --link <absolute .mdz path> in the regular viewer.');
    const helper=join(dir,'skills/preview-mdz-local/scripts/link.mjs');
    const result=spawnSync(process.execPath,[helper,args[0]],{encoding:'utf8',windowsHide:true,timeout:10000});
    if(result.error) throw result.error;
    if(result.status!==0) throw Error(result.stderr.trim() || 'Could not verify the local archive.');
    console.log(result.stdout.trimEnd());
    return;
  }
  for(const base of ['Orbit-Notes','Inside-MDZ']) printSample(base+extension);
}
function printSample(sampleName) {
  const path=join(root,sampleName).replaceAll('\\','/');
  if(!existsSync(path)) throw Error('Missing '+sampleName+'. Extract the whole package.');
  const destination=/[\s()]/.test(path)?'<'+path+'>':path;
  console.log('['+sampleName+']('+destination+')');
}

function checkServer() {
  assert.equal(sample.length,405);
  assert.equal(createHash('sha256').update(sample).digest('hex'),'30013f3e34514a00426715477ca06f03a228300fd16c9b5de41209f7df218c19');
  assert.equal(manifest.name,name);
  assert.equal(manifest.skills,'./skills/');
  for(const path of previewFiles(development))
    assert.ok(readFileSync(join(dir,path)).length,'Missing preview file: '+path);
  const messages = [
    rpc(1,'initialize',{protocolVersion:'2025-11-25',clientInfo:{name:'smoke-test',version:'1'},capabilities:{}}),
    rpc(undefined,'notifications/initialized'),rpc(2,'tools/list'),rpc(3,'resources/list'),
    rpc(4,'resources/read',{uri}),rpc(5,'tools/call',{name:tool,arguments:{file}}),
    rpc(6,'resources/read',{uri:file.resourceUri}),
    rpc(7,'tools/call',{name:tool,arguments:{file:{...file,name:development?'other.mdz':'other.mdzdev'}}}),
    rpc(8,'tools/call',{name:tool,arguments:{file:{...file,name:'ordinary.zip'}}}),rpc(9,'ping')
  ];
  if(development) messages.push(
    rpc(10,'tools/call',{name:thread.tool,arguments:{}}),
    rpc(11,'tools/call',{name:thread.tool,arguments:{file}}),
    rpc(12,'resources/read',{uri:thread.uri})
  );
  const child = spawnSync(config.command,config.args,{
    input:messages.map(m=>JSON.stringify(m)).join('\n')+'\n', cwd:resolve(dir,config.cwd),
    encoding:'utf8',windowsHide:true,timeout:15000,maxBuffer:32*1024*1024
  });
  if (child.error) throw child.error;
  assert.equal(child.status,0,child.stderr);
  const rows=child.stdout.trim().split(/\r?\n/).map(line=>JSON.parse(line));
  assert.deepEqual(rows.map(x=>x.id),messages.filter(m=>m.id).map(m=>m.id));
  assert.ok(rows[0].result.capabilities.resources);
  assert.deepEqual(rows[0].result.serverInfo,{name,version:manifest.version});
  const handler=rows[1].result.tools[0];
  assert.equal(handler.name,tool);
  assert.equal(handler._meta.ui.resourceUri,uri);
  assert.deepEqual(handler._meta['openai/ui'].entrypoints,[{type:'file',extensions:[extension]}]);
  assert.equal(rows[2].result.resources[0].uri,uri);
  const page=rows[3].result.contents[0];
  assert.deepEqual(page._meta.ui.csp,{connectDomains:[],resourceDomains:[]});
  assert.equal(rows[1].result.tools.length,development?2:1);
  assert.equal(rows[2].result.resources.length,development?2:1);
  if(development) {
    const tab=rows[1].result.tools[1];
    assert.equal(tab.name,thread.tool);
    assert.deepEqual(tab.inputSchema,{type:'object',properties:{},additionalProperties:false});
    assert.equal(tab._meta.ui.resourceUri,thread.uri);
    assert.deepEqual(tab._meta.ui.visibility,['app']);
    assert.deepEqual(tab._meta['openai/ui'].entrypoints,[{type:'thread'}]);
    assert.equal(rows[2].result.resources[1].uri,thread.uri);
    assert.deepEqual(rows[9].result,{content:[]});
    assert.equal(rows[10].error.code,-32602);
    const panel=rows[11].result.contents[0];
    assert.equal(panel.uri,thread.uri);
    assert.equal(panel.mimeType,page.mimeType);
    assert.deepEqual(panel._meta.ui.csp,{connectDomains:thread.connectDomains,resourceDomains:[]});
    assert.match(panel.text,/Open from Library/);
    console.log('PASS  Thread discovery, empty launch, input rejection and separate UI policy');
  }
  assert.equal(page.mimeType,'text/html;profile=mcp-app');
  assert.deepEqual(rows[4].result.structuredContent.file,file);
  assert.equal(rows[5].error.code,-32002);
  assert.equal(rows[6].error.code,-32602);
  assert.equal(rows[7].error.code,-32602);
  console.log('PASS  MCP startup, '+extension+' registration, UI resource, tool call and rejection checks');
  return page.text;
}

function cli(args,json=false) {
  const r=spawnSync(cmd,json?[...args,'--json']:args,{cwd:root,windowsHide:true,timeout:60000,
    stdio:json?['ignore','pipe','pipe']:'inherit',encoding:'utf8',maxBuffer:4*1024*1024});
  if(r.error) throw r.error;
  if(r.status!==0) throw Error('Codex command failed: '+args.join(' ')+'\n'+(r.stderr||'').trim());
  if(json) return JSON.parse(r.stdout);
}
function checkDesktop() {
  if(process.platform!=='win32') return;
  // A standalone codex.exe CLI or app-server is not the Electron desktop app.
  const script=String.raw`
    $desktop=Get-Process -Name ChatGPT,Codex -ErrorAction SilentlyContinue |
      Where-Object { $_.ProcessName -eq 'ChatGPT' -or $_.MainWindowHandle -ne 0 -or $_.Path -match '\\app\\Codex\.exe$' }
    if ($desktop) { exit 10 }
    exit 0`;
  const shell=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
  const r=spawnSync(shell,['-NoProfile','-NonInteractive','-Command',script],
    {windowsHide:true,timeout:10000,stdio:'ignore'});
  const hint='Fully quit ChatGPT Desktop, including the tray app, before switching plugins.';
  if(r.status===10) throw Error(hint+' Run this command again in a separate PowerShell window. No plugin changes made.');
  if(r.status!==0) throw Error('Could not check for ChatGPT Desktop. No plugin changes made.');
}
function removeOldPlugin(id) {
  try { cli(['plugin','remove',id]); }
  catch(e) {
    throw Error(e.message+'\nThe replacement was installed. Fully quit ChatGPT Desktop, including the tray app. '+
      'Check codex plugin list. If the old plugin is still installed, retry only this command:\n  codex plugin remove '+id);
  }
}
async function hostCheck() {
  const child=spawn(cmd,['app-server','--listen','stdio://'],{cwd:root,windowsHide:true,stdio:['pipe','pipe','ignore']});
  const closed=new Promise(resolve=>child.once('close',resolve));
  const send=m=>child.stdin.write(JSON.stringify(m)+'\n');
  const stop=setTimeout(()=>child.kill(),30000);
  try {
    const lines=createInterface({input:child.stdout});
    send({id:1,method:'initialize',params:{clientInfo:{name:'mdz_viewer_check',version:manifest.version},capabilities:{experimentalApi:true}}});
    for await (const line of lines) {
      const m=JSON.parse(line);
      if(m.error) throw Error(m.error.message);
      if(m.id===1) {
        send({method:'initialized'});
        send({id:2,method:'mcpServerStatus/list',params:{serverName:name}});
      } else if(m.id===2) {
        const server=m.result.data.find(s=>s.name===name);
        if(!server) throw Error('Plugin absent from Codex. Check the active profile.');
        if(server.toolsError) throw Error(server.toolsError);
        const found=Object.values(server.tools).find(t=>t.name===tool);
        if(!found) throw Error('Missing '+tool+' tool.');
        assert.equal(found._meta?.ui?.resourceUri,uri,'Unexpected viewer resource. Check the installed version.');
        assert.deepEqual(found._meta?.['openai/ui']?.entrypoints,[{type:'file',extensions:[extension]}],
          'Unexpected file handler. Check the installed version.');
        if(development) {
          const tab=Object.values(server.tools).find(t=>t.name===thread.tool);
          assert.equal(tab?._meta?.ui?.resourceUri,thread.uri,'Missing development thread resource');
          assert.deepEqual(tab._meta['openai/ui'].entrypoints,[{type:'thread'}]);
          console.log('PASS  Codex app-server discovered '+thread.tool);
        }
        console.log('PASS  Codex app-server discovered '+tool,JSON.stringify(found._meta));
        return;
      }
    }
    throw Error('App server stopped or timed out.');
  } finally {
    clearTimeout(stop);
    child.stdin.end();
    child.stdout.resume();
    // Let the temporary app server release Windows cache handles before removal.
    const shutdown=setTimeout(()=>child.kill(),10000);
    try { await closed; } finally { clearTimeout(shutdown); }
  }
}

async function main() {
  const action=process.argv[2];
  if(action==='--link') return printLink(process.argv.slice(3));
  assert.match(checkServer(),/MDZ Viewer/);
  if(development && action && !['--install','--host'].includes(action)) throw Error('Use --install or --host.');
  if(action==='--replace-probe'||action==='--restore-probe') checkDesktop();
  const viewer=name+'@'+marketplace.name, probe='mdz-probe@mdz-local';
  if(action==='--restore-probe'){
    cli(['plugin','add',probe]);
    removeOldPlugin(viewer);
    console.log('Probe restored. Restart Desktop.');
  } else if(action==='--install'||action==='--replace-probe'){
    for(const base of ['Orbit-Notes','Inside-MDZ'])
      if(!existsSync(join(root,base+extension))) throw Error('Missing '+base+extension+'. Extract the whole package first.');
    const path=installViewer({root,name,version:manifest.version,checkDesktop,
      run:(...args)=>cli(['plugin',...args],true)});
    console.log('PASS  Installed and verified '+viewer+' '+manifest.version+' at '+path);
    try { await hostCheck(); }
    catch(e) { throw Error(e.message+'\nThe plugin files are installed. Retry discovery with bun ./check.mjs --host.'); }
    if(action==='--replace-probe') removeOldPlugin(probe);
    console.log('Restart Desktop. Ask ChatGPT to render either sample link and open it in the chat.');
    printLink();
  } else if(action==='--host') await hostCheck();
  else if(action) throw Error('Use --install, --replace-probe, --host or --restore-probe.');
}

try { await main(); }
catch(e) {
  console.error('FAIL ',e.message);
  process.exit(1);
}
