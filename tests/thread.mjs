import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {zipSync,strToU8} from 'fflate';
import {fixture} from '../scripts/fixtures.mjs';

const root='dist/dev/plugin-dev/';
const html=readFileSync(root+'thread.html','utf8');
const {name,version,thread}=JSON.parse(readFileSync(root+'target.json'));
const [origin]=thread.connectDomains;
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
try {
  const page=await browser.newPage({viewport:{width:390,height:740}});
  page.setDefaultTimeout(10000);
  const requests=[],errors=[];
  let response=()=>({body:fixture('Orbit-Notes.mdz')});
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>{
    const url=route.request().url();
    if(url==='https://host.invalid/') return route.fulfill({contentType:'text/html',
      body:'<!doctype html><style>iframe{width:360px;height:680px}</style><iframe sandbox="allow-scripts"></iframe>'});
    requests.push(url);
    const result=response();
    return route.fulfill({...result,headers:{'Access-Control-Allow-Origin':'*',...result.headers}});
  });
  await page.goto('https://host.invalid/');
  await page.evaluate(html=>{
    const tab=document.querySelector('iframe');
    window.messages=[];
    window.send=data=>tab.contentWindow.postMessage({jsonrpc:'2.0',...data},'*');
    addEventListener('message',({data:m,source})=>{
      if(source!==tab.contentWindow) return;
      messages.push(m);
      if(m.method==='ui/initialize')
        send({id:m.id,result:{hostContext:{theme:'dark'},hostInfo:{name:'Fixture',version:'1'}}});
      if(m.method==='ui/notifications/initialized')
        send({method:'ui/notifications/tool-input',params:{arguments:{}}});
    });
    tab.srcdoc=html;
  },html);
  await page.waitForFunction(()=>messages.some(m=>m.method==='ui/notifications/initialized'));
  assert.deepEqual(await page.evaluate(()=>messages[0].params.appInfo),{name,version});
  const tab=page.frames().find(f=>f.parentFrame());
  const at=s=>tab.locator(s);
  const note=at('#mdz-thread [role=status]');
  const choose=async()=>{
    await at('#library').click();
    await tab.waitForFunction(()=>!document.querySelector('#local').disabled);
  };
  assert.ok(await at('#library').isDisabled());
  assert.equal(await tab.evaluate(()=>document.documentElement.style.colorScheme),'dark');
  await at('#mdz-thread summary').click();
  assert.match(await at('#mdz-thread output').innerText(),/Fixture 1.*selectFiles missing/);
  assert.ok(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const pick=async(name,buffer)=>at('input[type=file]').setInputFiles({name,mimeType:'application/zip',buffer});
  await pick('Example.MD.ZIP',fixture('Inside-MDZ.mdz'));
  await at('svg.pele-flowchart').first().waitFor();
  await at('.mermaid-zenuml').waitFor();
  await pick('bad.zip',fixture('Inside-MDZ.mdz'));
  await note.filter({hasText:'Choose an'}).waitFor();
  await pick('bad.mdz',Buffer.from('invalid'));
  await note.filter({hasText:'ZIP signature'}).waitFor();
  // Construct the oversized input in the tab to avoid a 32 MiB base64 transfer.
  await at('input[type=file]').evaluate(input=>{
    const data=new DataTransfer();
    data.items.add(new File([new Uint8Array(24*1048576+1)],'large.mdz'));
    input.files=data.files;
    input.dispatchEvent(new Event('change'));
  });
  await note.filter({hasText:'24 MiB'}).waitFor();
  assert.ok(await at('.mermaid-zenuml').isVisible());
  // Even the configured download origin cannot serve archive-authored images.
  const remote=origin||'https://blocked.invalid';
  await pick('Remote.mdz',Buffer.from(zipSync({'index.md':strToU8('![remote]('+remote+'/pixel.png)')})));
  await at('article .missing').waitFor();
  await pick('Orbit-Notes.mdzdev',fixture('Orbit-Notes.mdz'));
  await at('.embed .katex').first().waitFor();
  await at('#reload').click();
  await at('.embed .katex').first().waitFor();
  await at('#archive').click();
  await at('#overview .archive-stats').waitFor();
  assert.equal(await at('#archive-name').textContent(),'Orbit-Notes.mdzdev');
  await at('#validation-tab').click();
  await at('#validation:not([aria-busy]) .archive-result').waitFor();
  assert.match(await at('#validation').innerText(),/0 errors · 1 warning/);
  await at('#archive-close').click();
  assert.deepEqual(requests,[]);
  console.log('PASS  Thread initialization, local file, limits, diagrams, math, reload and offline rendering');

  await tab.evaluate(()=>{
    window.selection={fileName:'Orbit-Notes.mdz',fileId:'private-id'};
    window.files=[];
    window.openai={selectFiles:async()=>files};
    dispatchEvent(new Event('openai:set_globals'));
  });
  assert.ok(await at('#library').isDisabled());
  await tab.evaluate(()=>{
    window.downloads=0;
    openai.getFileDownloadUrl=async({fileId})=>{
      if(fileId!==selection.fileId) throw Error('Wrong file ID');
      return {downloadUrl:originForTest+'/file?secret='+(++window.downloads)};
    };
    dispatchEvent(new Event('openai:set_globals'));
  });
  const previous=await at('article').innerText();
  await choose();
  assert.equal(await note.innerText(),'');
  assert.equal(await at('article').innerText(),previous);
  await tab.evaluate(()=>{window.files=[selection,selection];});
  await choose();
  assert.match(await note.innerText(),/one archive/);
  await tab.evaluate(()=>{window.files=[{...selection,fileName:'bad.txt'}];});
  await choose();
  assert.match(await note.innerText(),/Choose an/);
  assert.equal(await tab.evaluate(()=>downloads),0);
  await tab.evaluate(blocked=>{
    window.originForTest=blocked;
    window.files=[selection];
  },origin==='https://blocked.invalid'?'https://other.invalid':'https://blocked.invalid');
  await choose();
  assert.match(await note.innerText(),/Download blocked/);
  assert.deepEqual(requests,[]);
  assert.ok(await at('.embed .katex').first().isVisible());
  if(origin) {
    await tab.evaluate(url=>{window.originForTest=url;},origin);
    response=()=>({status:403,body:'expired'});
    await choose();
    assert.match(await note.innerText(),/HTTP 403/);
    response=()=>({body:fixture('Orbit-Notes.mdz')});
    await choose();
    assert.equal(await note.innerText(),'');
    await at('.embed .katex').first().waitFor();
    await at('#reload').click();
    await tab.waitForFunction(()=>!document.querySelector('#reload').disabled);
    assert.deepEqual(requests,[2,3,4].map(i=>origin+'/file?secret='+i));
    response=()=>({status:302,headers:{location:'https://other.invalid/redirect'},body:''});
    await choose();
    assert.match(await note.innerText(),/download failed/);
    assert.deepEqual(requests.slice(3),[origin+'/file?secret=5']);
    // A chunked response can exceed the cap without providing Content-Length.
    await tab.evaluate(()=>{
      window.fetch=async(url,options)=>{
        window.policy=[options.credentials,options.redirect,options.referrerPolicy,options.cache];
        return new Response(new ReadableStream({
          pull(controller){ controller.enqueue(new Uint8Array(1048576)); },
          cancel(){window.stopped=true;}
        }));
      };
    });
    await choose();
    assert.match(await note.innerText(),/24 MiB/);
    assert.deepEqual(await tab.evaluate(()=>policy),['omit','error','no-referrer','no-store']);
    assert.ok(await tab.evaluate(()=>window.stopped));
    assert.ok(await at('.embed .katex').first().isVisible());
    console.log('PASS  Simulated Library HTTP failure, archive rendering, fresh URL on reload and size cap');
  }
  await tab.evaluate(()=>{
    openai.getFileDownloadUrl=async()=>({downloadUrl:'https://private-id:secret@files.example.invalid/'});
  });
  await choose();
  assert.match(await note.innerText(),/Expected an HTTPS/);
  await tab.evaluate(()=>{openai.getFileDownloadUrl=async()=>{throw Error('private-id?secret=123');};});
  await choose();
  assert.match(await note.innerText(),/download failed/);
  assert.doesNotMatch(await at('body').innerText(),/private-id|secret=/);
  await tab.evaluate(()=>{openai.selectFiles=()=>new Promise(resolve=>{window.finish=resolve;});});
  await at('#library').click();
  await page.evaluate(()=>send({id:99,method:'ui/resource-teardown'}));
  await page.waitForFunction(()=>messages.some(m=>m.id===99 && m.result));
  await tab.evaluate(()=>window.finish([selection]));
  assert.equal(await at('article').innerText(),'');
  assert.equal(await at('#mdz-thread').count(),0);
  assert.deepEqual(await page.evaluate(()=>messages.map(m=>m.method||m.id)),
    ['ui/initialize','ui/notifications/initialized',99]);
  assert.doesNotMatch(await page.evaluate(()=>JSON.stringify(messages)),/private-id|secret=|Orbit-Notes|centripetal/);
  assert.deepEqual(errors,[]);
  console.log('PASS  Missing helpers, cancel, multi-select, blocked origin, redaction, teardown and MCP isolation');
} finally { await browser.close(); }
