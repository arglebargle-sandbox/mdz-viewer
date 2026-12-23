import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {zipSync,strToU8} from 'fflate';

const html=readFileSync('dist/dev/plugin-dev/viewer.html','utf8');
const sample=readFileSync('dist/dev/Inside-MDZ.mdzdev').toString('base64');
const release=readFileSync('plugin/viewer.html','utf8');
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',args:['--enable-blink-features=WebMCP']});
const base='https://fixture.invalid';
const names=frame=>frame.evaluate(async()=>(await document.modelContext.getTools()).map(t=>t.name).sort());
async function call(frame,name,input={}) {
  const value=await frame.evaluate(async({name,input})=>{
    const api=document.modelContext;
    const tool=(await api.getTools()).find(t=>t.name===name);
    if(!tool) throw Error('Cannot discover '+name);
    return api.executeTool(tool,input);
  },{name,input});
  return typeof value==='string'?JSON.parse(value):value;
}

try {
  const page=await browser.newPage({viewport:{width:643,height:839}});
  page.setDefaultTimeout(8000);
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{
    const url=r.request().url();
    const body=new Map([[base+'/','<!doctype html><style>body{margin:0}iframe{border:none;width:100vw;height:100vh}</style>'],
      [base+'/panel',html],[base+'/release',release]]).get(url);
    if(!body) {requests.push(url.slice(0,80));return r.abort();}
    return r.fulfill({contentType:'text/html',body});
  });
  async function host(allowed) {
    await page.goto(base+'/');
    await page.evaluate(({sample,allowed})=>{
      const frame=document.createElement('iframe');
      frame.sandbox='allow-scripts';
      if(allowed) frame.allow='tools *';
      let file,blob,serial=0;
      window.reads=0;
      window.send=msg=>frame.contentWindow.postMessage({jsonrpc:'2.0',...msg},'*');
      window.openArchive=(value,name='Sample.mdzdev')=>{
        blob=value;
        file={name,resourceUri:'host-resource://archive'+(++serial)};
        send({method:'ui/notifications/tool-input',params:{arguments:{file}}});
        send({method:'ui/notifications/tool-result',params:{structuredContent:{file}}});
      };
      window.addEventListener('message',({source,data:m})=>{
        if(source!==frame.contentWindow) return;
        if(m.method==='ui/initialize') {
          window.info=m.params.appInfo;
          send({id:m.id,result:{hostContext:{theme:'dark'}}});
        }
        if(m.method==='ui/notifications/initialized') openArchive(sample);
        if(m.method==='resources/read') {
          ++window.reads;
          if(m.params.uri!==file.resourceUri || m.params._meta['openai/resource'].representation!=='blob')
            throw Error('Unexpected resource request');
          send({id:m.id,result:{contents:[{uri:file.resourceUri,blob}]}});
        }
        if(m.id===99 && m.result) window.closedPanel=true;
      });
      frame.src='/panel';
      document.body.append(frame);
    },{sample,allowed});
    await page.frameLocator('iframe').locator('.mermaid-zenuml').waitFor();
    assert.equal(await page.evaluate(()=>window.info.name),'mdz-viewer-dev');
    assert.equal(await page.evaluate(()=>window.reads),1);
    return page.frames().find(f=>f.parentFrame());
  }

  const frame=await host(true);
  assert.deepEqual(await names(frame),['mdz_dev_action','mdz_dev_search','mdz_dev_state']);
  const state=()=>call(frame,'mdz_dev_state');
  const action=(action,index=1)=>call(frame,'mdz_dev_action',{action,index});
  const search=input=>call(frame,'mdz_dev_search',input);
  assert.equal((await state()).page,'index.md');
  assert.equal((await state()).filePicker,false);
  assert.equal((await state()).fileDownloadUrl,false);
  await frame.evaluate(()=>{window.openai={selectFiles(){throw Error()},getFileDownloadUrl(){throw Error()}};});
  assert.equal((await state()).filePicker,true);
  assert.equal((await state()).fileDownloadUrl,true);
  await frame.evaluate(()=>{delete window.openai;});
  assert.ok((await action('inspect_image')).error);
  for(const index of [1,2]) {
    assert.ok((await action('inspect_diagram',index)).inspection);
    assert.equal((await action('zoom_in')).zoom,'125%');
    assert.equal((await action('fit')).zoom,'Fit');
    await action('close');
  }
  assert.ok((await action('inspect_table')).inspection);
  assert.ok((await action('fit')).error);
  await action('close');
  await frame.locator('#contents').click();
  await frame.locator('nav button:text-is("The file handoff")').click();
  const original=(await state()).y;
  assert.ok(original>0);
  const hit=await search({query:'illustration',result:2});
  assert.equal(hit.found,2);
  assert.equal(hit.page,'notes/contents.md');
  assert.ok(hit.highlighted);
  assert.equal(await frame.locator('article mark.match').textContent(),'illustration');
  assert.ok((await action('inspect_image')).inspection);
  assert.equal((await action('zoom_in')).zoom,'125%');
  assert.equal((await action('fit')).zoom,'Fit');
  assert.equal((await action('close')).inspection,false);
  assert.equal((await action('back')).page,'index.md');
  await frame.locator('.mermaid-zenuml').waitFor();
  await frame.waitForFunction(y=>Math.abs(scrollY-y)<=2,original);
  assert.equal((await action('forward')).page,'notes/contents.md');
  assert.equal((await action('reload')).page,'notes/contents.md');
  assert.equal(await page.evaluate(()=>window.reads),2);
  console.log('PASS',browser.version(),'handoff, tools, reload, search, two renderers, table, SVG and history at',original);

  const other=Buffer.from(zipSync({'index.md':strToU8('No heading here. **Test** phrase.')})).toString('base64');
  await page.evaluate(blob=>openArchive(blob,'Second.MDZDEV'),other);
  await frame.getByText('No heading here.',{exact:false}).waitFor();
  assert.equal((await state()).back,false);
  assert.equal((await search({query:'illustration'})).matches,0);
  assert.ok((await search({query:'Test phrase',result:2})).error);
  assert.equal((await search({query:'Test phrase',result:1})).highlighted,true);
  assert.ok((await search({query:' '})).error);
  await page.evaluate(blob=>openArchive(blob,'Release.mdz'),other);
  await frame.locator('#status.error').waitFor();
  assert.equal(await page.evaluate(()=>window.reads),3);
  const orbit=readFileSync('dist/dev/Orbit-Notes.mdzdev').toString('base64');
  await page.evaluate(blob=>openArchive(blob,'Orbit-Notes.mdzdev'),orbit);
  await frame.locator('.formula.display .katex-html').waitFor();
  assert.equal((await search({query:'centripetal',result:1})).highlighted,true);
  await frame.locator('details[open] mark.match').waitFor();
  assert.equal((await action('reload')).page,'index.md');
  await frame.locator('.embed .katex').waitFor();
  console.log('PASS math, search inside a collapsed callout and embedded notes after reload');
  await page.evaluate(()=>openArchive(btoa('No ZIP')));
  await frame.locator('#status.error').filter({hasText:'Missing ZIP signature'}).waitFor();
  assert.match(await frame.locator('#status').textContent(),/Missing ZIP signature/);
  assert.ok(!(await state()).ready);
  await page.evaluate(()=>send({method:'ui/resource-teardown',id:99}));
  await page.waitForFunction(()=>window.closedPanel);
  assert.deepEqual(await names(frame),[]);
  console.log('PASS independent archive, mixed-case extension, no H1, wrong extension, invalid ZIP, teardown');

  const blocked=await host(false);
  assert.match(await blocked.locator('#mdz-diagnostics summary').textContent(),/blocked/);
  await blocked.locator('#mdz-diagnostics summary').click();
  await blocked.locator('#mdz-diagnostics output').filter({hasText:'Clipboard policy'}).waitFor();
  assert.match(await blocked.locator('#mdz-diagnostics output').textContent(),/Clipboard policy/);
  await blocked.locator('#contents').click();
  await blocked.locator('nav button:text-is("notes/contents.md")').click();
  await blocked.locator('article img').waitFor();
  await page.goto(base+'/release');
  assert.deepEqual(await names(page),[]);
  assert.deepEqual(errors,[]);
  assert.deepEqual(requests,[]);
  console.log('PASS blocked registration leaves diagnostics and reader usable, release has no tools or external requests');
} finally {await browser.close();}
