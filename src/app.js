import {read,loading,status,theme,clear} from './reader.js';
const {name,extension,version}=__MDZ_TARGET__;
const send = data=>window.parent.postMessage({jsonrpc:'2.0',...data},'*');
const reload=document.querySelector('#reload');
let ready=false, current, sequence=1, timer, pending=false;
function deadline(message) {
  clearTimeout(timer);
  timer=setTimeout(()=>status(message,true),20000);
}
function open(file, force=false) {
  if(!file || typeof file.name!=='string' || !file.name.toLowerCase().endsWith(extension) ||
     typeof file.resourceUri!=='string'||!file.resourceUri.trim()) {
    status('Desktop did not supply a '+extension+' file and resource URI.',true);
    return;
  }
  if(!force && file.resourceUri===current?.resourceUri) return;
  current=file;
  pending=true;
  reload.disabled=false;
  loading(file.name,force);
  deadline('No binary reply from Desktop. Try Reload archive.');
  send({id:++sequence,method:'resources/read',params:{uri:file.resourceUri,
    _meta:{'openai/resource':{representation:'blob'}}}});
}
async function receive(m) {
  clearTimeout(timer);
  pending=false;
  try {
    if(m.error) throw Error(m.error.message || 'Desktop declined the file read.');
    const items=m.result?.contents||[];
    const item=items.find(x=>x.uri===current.resourceUri)??(items.length===1 && !items[0].uri?items[0]:null);
    if(typeof item?.blob!=='string') throw Error('Desktop did not return a binary file.');
    if(item.blob.length>4*Math.ceil(24*1048576/3)) throw Error('Maximum archive size is 24 MiB.');
    const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(item.blob):Uint8Array.from(atob(item.blob),c=>c.charCodeAt(0));
    if(bytes.length<4 || bytes[0]!==80 || bytes[1]!==75) throw Error('Missing ZIP signature.');
    await read(bytes);
  } catch(e) { if(sequence===m.id) status('Cannot open archive. '+e.message,true); }
}
reload.onclick=()=>open(current,true);
window.addEventListener('message',e=>{
  const m=e.data;
  if(e.source!==window.parent || m?.jsonrpc!=='2.0') return;
  if(m.method==='ui/resource-teardown') {
    clearTimeout(timer); clear(); ++sequence; ready=pending=false; reload.disabled=true; current=null; send({id:m.id,result:{}}); return;
  }
  if(!m.method && m.id===1 && !ready) {
    clearTimeout(timer);
    if(m.error || !m.result) return status('Desktop connection failed.',true);
    ready=true;
    theme(m.result.hostContext);
    status('Waiting for the selected file…');
    deadline('Open a local '+extension+' link in Desktop to start reading.');
    send({method:'ui/notifications/initialized',params:{}});
    return;
  }
  if(!ready) return;
  if(m.method==='ui/notifications/host-context-changed') theme(m.params);
  if(m.method==='ui/notifications/tool-input') open(m.params?.arguments?.file);
  if(m.method==='ui/notifications/tool-result' && !current && m.params?.structuredContent?.file)
    open(m.params.structuredContent.file);
  if(!m.method && pending && m.id===sequence) receive(m);
});
if(window.parent===window) status('Open a '+extension+' file through ChatGPT Desktop.',true);
else {
  deadline('Desktop did not initialize the panel. Try reopening the file.');
  send({id:1,method:'ui/initialize',params:{protocolVersion:'2026-01-26',
    appInfo:{name,version},appCapabilities:{}}});
}
