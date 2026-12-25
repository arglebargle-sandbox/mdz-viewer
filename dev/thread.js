import {read,loading,status,theme,clear} from '../src/reader.js';

const limit=24*1048576;
const {name,version}=__MDZ_TARGET__;
const controller=new AbortController();
const {signal}=controller;
const bar=document.createElement('section');
bar.id='mdz-thread';
bar.setAttribute('aria-label','Open archive');
bar.innerHTML=`
  <button id="library">Open from Library</button>
  <button id="local">Open from computer</button>
  <input hidden type="file" accept=".mdz,.mdzdev,.md.zip">
  <details><summary>DEV · Capabilities</summary><output></output></details>
  <div role="status" aria-live="polite"></div>`;
document.querySelector('header').after(bar);
const library=bar.querySelector('#library'), local=bar.querySelector('#local');
const input=bar.querySelector('input'), note=bar.querySelector('[role=status]');
const reload=document.querySelector('#reload');
let current, busy=false, initialized=false, host='Standalone';

function capabilities() {
  const picker=typeof window.openai?.selectFiles==='function';
  const download=typeof window.openai?.getFileDownloadUrl==='function';
  library.disabled=busy || !picker || !download;
  library.title=picker && download?'':'This host does not provide both Library helpers.';
  local.disabled=busy;
  reload.disabled=busy || !current;
  bar.querySelector('output').textContent=[
    version,host,'selectFiles '+(picker?'available':'missing'),'getFileDownloadUrl '+(download?'available':'missing'),
    'Download origin '+(__LIBRARY_ORIGIN__ || 'unconfigured')
  ].join(' · ');
}
function checkName(name) {
  if(typeof name!=='string' || !/\.(mdz|mdzdev|md\.zip)$/i.test(name))
    throw new SelectionError('Choose an .mdz, .mdzdev or .md.zip file.');
}
class SelectionError extends Error {}
function checkSize(size) {
  if(size>limit) throw new SelectionError('Maximum archive size is 24 MiB.');
}
async function download(fileId) {
  // Keep the file ID in memory for Reload. Never retain the temporary URL.
  const {downloadUrl}=await window.openai.getFileDownloadUrl({fileId});
  signal.throwIfAborted();
  const url=new URL(downloadUrl);
  if(url.protocol!=='https:' || url.username || url.password)
    throw new SelectionError('Expected an HTTPS download URL.');
  if(!__LIBRARY_ORIGIN__ || url.origin!==__LIBRARY_ORIGIN__)
    throw new SelectionError('Download blocked. Review the origin before rebuilding: '+url.origin);
  const response=await fetch(url,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
    cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(30000)])});
  if(!response.ok || !response.body) {
    await response.body?.cancel();
    throw new SelectionError('Download failed (HTTP '+response.status+'). Select the file again.');
  }
  // Content-Length can be absent or refer to the compressed transfer.
  const reader=response.body.getReader();
  const chunks=[];
  let size=0;
  try {
    checkSize(Number(response.headers.get('content-length')));
    for(;;) {
      const {value,done}=await reader.read();
      if(done) break;
      size+=value.length;
      checkSize(size);
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(()=>{}); }
  const bytes=new Uint8Array(size);
  let offset=0;
  for(const chunk of chunks) { bytes.set(chunk,offset); offset+=chunk.length; }
  return bytes;
}
async function open(source,again=false) {
  if(busy || signal.aborted) return;
  busy=true;
  capabilities();
  let failure='The Library picker could not open. Try a local file.';
  note.textContent='';
  try {
    if(!source) {
      const files=await window.openai.selectFiles();
      signal.throwIfAborted();
      if(files==null || (Array.isArray(files) && !files.length)) return;
      if(!Array.isArray(files) || files.length!==1)
        throw new SelectionError('Select one archive at a time.');
      const {fileName:name,fileId}=files[0];
      if(typeof fileId!=='string' || !fileId.trim()) throw new SelectionError('Missing Library file reference.');
      source={name,fileId};
    }
    checkName(source.name);
    note.textContent='Opening archive…';
    failure=source.file?'Could not read the local file.':'Library download failed. Check access and the host network policy.';
    if(source.file) checkSize(source.file.size);
    const bytes=source.file?new Uint8Array(await source.file.arrayBuffer()):await download(source.fileId);
    signal.throwIfAborted();
    checkSize(bytes.length);
    if(bytes.length<4 || bytes[0]!==80 || bytes[1]!==75)
      throw new SelectionError('Missing ZIP signature.');
    note.textContent='';
    current=source;
    loading(source.name,again);
    try { await read(bytes); }
    catch { if(!signal.aborted) status('Cannot read this MDZip archive. Check its contents and size limits.',true); }
  } catch(error) {
    // Host exceptions may contain a signed URL or an opaque file ID.
    if(!signal.aborted) {
      if(error instanceof SelectionError) note.textContent=error.message;
      else note.textContent=error?.name==='AbortError'?'':failure;
    }
  } finally {
    busy=false;
    if(!signal.aborted) capabilities();
  }
}
library.onclick=()=>open();
local.onclick=()=>input.click();
input.onchange=()=>{
  const file=input.files[0];
  input.value='';
  if(file) open({name:file.name,file});
};
reload.onclick=()=>open(current,true);
bar.querySelector('details').ontoggle=capabilities;
window.addEventListener('openai:set_globals',capabilities,{signal});
window.addEventListener('focus',capabilities,{signal});
function teardown() {
  controller.abort();
  current=null;
  reload.disabled=true;
  reload.onclick=null;
  clear();
  bar.remove();
  document.querySelector('#name').textContent='MDZ Viewer';
  document.querySelector('#name').removeAttribute('title');
  status('');
}
window.addEventListener('pagehide',e=>{if(!e.persisted) teardown();},{signal});
const send=data=>window.parent.postMessage({jsonrpc:'2.0',...data},'*');
if(window.parent!==window) {
  host='Waiting for host';
  window.addEventListener('message',event=>{
    const m=event.data;
    if(event.source!==window.parent || m?.jsonrpc!=='2.0') return;
    if(m.method==='ui/resource-teardown') {
      teardown();
      send({id:m.id,result:{}});
    } else if(!m.method && m.id===1 && !initialized) {
      initialized=true;
      const info=m.result?.hostInfo;
      host=m.result?[info?.name,info?.version].filter(Boolean).join(' ')||'Connected':'Initialization failed';
      theme(m.result?.hostContext);
      capabilities();
      if(m.result) send({method:'ui/notifications/initialized',params:{}});
    } else if(m.method==='ui/notifications/host-context-changed') {
      theme(m.params);
      capabilities();
    }
  },{signal});
  send({id:1,method:'ui/initialize',params:{protocolVersion:'2026-01-26',appInfo:{name,version},appCapabilities:{}}});
}
capabilities();
