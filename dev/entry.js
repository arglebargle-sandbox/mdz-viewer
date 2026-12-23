import '../src/app.js';
import {diagnostics} from './diagnostics.js';
import {register} from './webmcp/tools.js';

const controller=new AbortController();
const signal=controller.signal;
const ui=diagnostics(signal);
register(ui,controller);
window.addEventListener('message',event=>{
  if(event.source!==window.parent || event.data?.jsonrpc!=='2.0') return;
  if(event.data.method==='ui/resource-teardown') controller.abort();
},{signal});
window.addEventListener('pagehide',event=>{
  if(!event.persisted) controller.abort();
},{signal});
