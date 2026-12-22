import {chromium} from 'playwright-core';
import {zipSync,strToU8} from 'fflate';
import {readFileSync, mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
const page=await browser.newPage({viewport:{width:760,height:920}});
const html=readFileSync('plugin/viewer.html','utf8');
mkdirSync('test-results',{recursive:true});
const errors=[], requests=[];
page.setDefaultTimeout(5500);
page.on('pageerror',e=>{errors.push(e.message); console.error(e.message.slice(0,180));});
page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,240));});
await page.route('**/*',r=>{requests.push(r.request().url().slice(0,80));return r.abort()});
const fixture=name=>readFileSync(name).toString('base64');
const md=body=>Buffer.from(zipSync({'index.md':strToU8(body)})).toString('base64');
try {
  await page.route('https://fixture.invalid/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0}iframe{border:0;width:100%;height:100vh}</style><iframe sandbox="allow-scripts"></iframe>'}));
  await page.goto('https://fixture.invalid/');
  await page.evaluate(({html,blob})=>{
    const frame=document.querySelector('iframe');
    let i=0;
    window.blob=blob;
    window.send=data=>frame.contentWindow.postMessage({jsonrpc:'2.0',...data},'*');
    window.openDoc=base64=>{
      window.blob=base64;
      const file={name:'Example.mdz',resourceUri:'host-resource://fixture'+(++i)};
      send({method:'ui/notifications/tool-input',params:{arguments:{file}}});
      send({method:'ui/notifications/tool-result',params:{structuredContent:{file}}});
    };
    window.reads=0;
    window.addEventListener('message',({data:m})=>{
      if(m.method==='ui/initialize') send({id:m.id,result:{hostContext:{theme:'dark'}}});
      if(m.method==='ui/notifications/initialized') openDoc(blob);
      if(m.method==='resources/read'&&m.params._meta['openai/resource'].representation==='blob'){
        ++window.reads;
        send({id:m.id,result:{contents:[{uri:m.params.uri,blob:window.blob}]}});
      }
    });
    frame.srcdoc=html;
  },{html,blob:fixture('Inside-MDZ.mdz')});
  const frame=page.frameLocator('iframe');
  const at=s=>frame.locator(s);
  const exists=s=>at(s).first().waitFor({state:'visible'});
  const open=blob=>page.evaluate(b=>window.openDoc(b),blob);
  await exists('svg.pele-flowchart');
  await exists('.mermaid-zenuml');
  assert.equal(await page.evaluate(()=>window.reads),1);
  assert.match(await at('.bar span').last().textContent(),/fallback/);
  assert.equal(await at('.pele-edges').first().evaluate(e=>getComputedStyle(e).stroke),'rgb(121, 215, 194)');
  console.log('PASS  Host handoff, duplicate suppression, Pele and automatic Mermaid fallback');
  await page.screenshot({path:'test-results/dark.png'});
  await at('.bar button').first().click();
  assert.match(await at('.diagram pre').first().innerText(),/flowchart LR/);
  await at('.bar button').first().click();
  await at('select').first().selectOption('mermaid');
  await exists('.mermaid-flowchart');
  await at('select').first().selectOption('auto');
  await exists('svg.pele-flowchart');
  await page.evaluate(()=>send({method:'ui/notifications/host-context-changed',params:{theme:'light'}}));
  await page.setViewportSize({width:335,height:840});
  await exists('.mermaid-zenuml');
  assert.equal(await at('.pele-edges').first().evaluate(e=>getComputedStyle(e).stroke),'rgb(0, 109, 99)');
  await at('#bigger').click();
  await page.screenshot({path:'test-results/light.png'});
  assert.ok(await at('body').evaluate(b=>b.scrollWidth<=b.clientWidth));
  await at('#smaller').click();
  await at('#contents').click();
  await frame.getByRole('button',{name:'notes/contents.md'}).click();
  await exists('article img');
  await at('article img').evaluate(img=>img.decode());
  assert.equal(await at('article img').evaluate(img=>img.naturalWidth),640);
  await exists('.hljs-string');
  await at('article a').click();
  await exists('svg.pele-flowchart');
  await at('#reload').click();
  await page.waitForFunction(()=>window.reads===2);
  await exists('.mermaid-zenuml');
  console.log('PASS  Source toggle, manual engine switch, theme change, narrow layout, document links, packaged SVG, highlighting, reload');
  await open(fixture('routing-test.mdz'));
  await exists('h1:text("MDZ routing test")');
  await open(md('# Safety check\n\n![Hidden](https://example.invalid/test.png)\n\n<script>throw Error("executed")</script>\n\n<img src=x onerror="alert(1)">\n\n[Invalid](javascript:alert(1))\n\n```mermaid\nflowchart LR\nA[\n```\n\nAfter diagram.'));
  await exists('.diagram .error');
  assert.equal(await at('article script, article [onerror],article [href^="javascript"],article img').count(),0);
  assert.match(await at('article').textContent(),/After diagram/);
  await open(Buffer.from('not a zip').toString('base64'));
  await exists('#status.error');
  assert.deepEqual(requests,[]);
  assert.deepEqual(errors,[]);
  console.log('PASS  Probe fixture, manifest-free archive, active content and remote images blocked, diagram failure, non-ZIP rejected');
} catch(e) {
  console.error((await page.frameLocator('iframe').locator('body').innerText({timeout:1200}).catch(()=>'' )).slice(0,600));
  throw e;
} finally { await browser.close(); }
