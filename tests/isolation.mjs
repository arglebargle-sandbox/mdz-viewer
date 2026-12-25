import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {targetFor,verifyRelease} from '../scripts/targets.mjs';
import {packageFiles} from '../scripts/package-files.mjs';
import {libraryDomains} from '../scripts/development.mjs';
import {checkFileParams} from './file-params.mjs';
import {checkPreviewLinks} from './preview-links.mjs';

const release=targetFor(false), dev=targetFor(true);
assert.deepEqual(libraryDomains(),[]);
assert.deepEqual(libraryDomains('https://files.example.invalid'),['https://files.example.invalid']);
for(const origin of ['http://example.org','https://*.example.org','https://user@example.org',
  'https://example.org/','https://example.org/file','https://example.org?token=test','https://example.org https://example.net'])
  assert.throws(()=>libraryDomains(origin),/exact HTTPS origin/);
for(const key of ['name','tool','uri','marketplace','extension']) assert.notEqual(release[key],dev[key]);
for(const marker of ['mdz_dev_state','mdz-diagnostics','document.modelContext.registerTool','sourceMappingURL=','.mdzdev'])
  assert.throws(()=>verifyRelease(marker,[]),/Development instrumentation/);
for(const input of ['dev/entry.js','node_modules/playwright-core/index.js','node_modules/esbuild/lib/main.js'])
  assert.throws(()=>verifyRelease('',[input]),/Non-runtime module/);
for(const target of [release,dev]) {
  const files=packageFiles(target);
  const sample='Inside-MDZ'+target.extension;
  const link=execFileSync(process.execPath,['check.mjs','--link'],{cwd:target.root,encoding:'utf8'}).trim();
  assert.equal(link,['Orbit-Notes'+target.extension,sample].map(file=>{
    const path=resolve(target.root,file).replaceAll('\\','/');
    return '['+file+']('+(/[\s()]/.test(path)?'<'+path+'>':path)+')';
  }).join('\n'));
  assert.deepEqual(files['Orbit-Notes'+target.extension],readFileSync('Orbit-Notes.mdz'));
  assert.deepEqual(files[sample],readFileSync('Inside-MDZ.mdz'));
  assert.deepEqual(files['routing-test'+target.extension],readFileSync('routing-test.mdz'));
  const json=key=>JSON.parse(files[key]);
  const marketplace=json('.agents/plugins/marketplace.json');
  const plugin=marketplace.plugins[0];
  assert.equal(marketplace.name,target.marketplace);
  assert.equal(marketplace.plugins.length,1);
  assert.equal(plugin.name,target.name);
  assert.equal(plugin.source.path,'./'+target.folder);
  const dir=target.folder+'/';
  assert.equal(json(dir+'.codex-plugin/plugin.json').name,target.name);
  assert.equal(json(dir+'.codex-plugin/plugin.json').version,target.version);
  assert.deepEqual(Object.keys(json(dir+'.mcp.json').mcpServers),target.dev?[target.name,'mdz-file-params']:[target.name]);
  assert.equal(json(dir+'target.json').extension,target.extension);
  assert.deepEqual(files[dir+'server.mjs'],readFileSync('plugin/server.mjs'));
  const html=files[dir+'viewer.html'].toString();
  assert.equal((html.match(/src:url\(data:font\/woff2;base64,/g)||[]).length,20);
  assert.match(files[dir+'THIRD_PARTY_NOTICES.txt'].toString(),/katex 0\.19\.1 \(MIT\)/);
  // The dev file handler reports helper presence but must never invoke the picker.
  assert.doesNotMatch(html,/Open from Library|(?:getFileDownloadUrl|selectFiles)\s*\(|connect-src/);
  assert.equal(html.includes('getFileDownloadUrl'),target.dev);
  assert.equal(json(dir+'target.json').thread?.tool,target.dev?'mdz_dev_thread':undefined);
  if(target.dev) {
    const thread=files[dir+'thread.html'].toString();
    assert.match(thread,/getFileDownloadUrl/);
    assert.doesNotMatch(thread,/mdz_dev_search|host-resource:|resources\/read/);
    const [origin]=json(dir+'target.json').thread.connectDomains;
    assert.equal(thread.includes('connect-src '),!!origin);
    if(origin) assert.ok(thread.includes('connect-src '+origin+';'));
  }
  assert.equal(html.includes('mdz_dev_search'),target.dev);
  assert.equal(html.includes('mdz-diagnostics'),target.dev);
  assert.equal(html.includes('sourceURL=mdz-viewer-dev.js'),target.dev);
  assert.equal(json(dir+'.codex-plugin/plugin.json').skills,'./skills/');
  checkPreviewLinks(target,files);
  if(target.dev) {
    assert.deepEqual(files[dir+'file-params.mjs'],readFileSync('dev/file-params.mjs'));
    checkFileParams(target,json(dir+'.mcp.json').mcpServers['mdz-file-params']);
    const map=json('mdz-viewer-dev.js.map');
    for(const file of ['src/app.js','dev/entry.js','dev/webmcp/tools.js']) {
      const index=map.sources.indexOf(file);
      assert.ok(index>=0 && map.sourcesContent[index]===readFileSync(file,'utf8'));
    }
  } else {
    const devMarkers=/openai\/fileParams|mdz-file-params|mdz_dev_file_params|window\.openai\.(?:selectFiles|getFileDownloadUrl)/;
    for(const [path,data] of Object.entries(files)) {
      // The roadmap documents the prototype. Only shipped code and configuration can activate it.
      if(path==='ROADMAP.md' || path==='README.md') continue;
      assert.ok(!devMarkers.test(data.toString('utf8')),'Development file input in '+path);
    }
    assert.deepEqual(Object.keys(files).sort(),[
      '.agents/plugins/marketplace.json','README.md','ROADMAP.md','check.mjs','install.mjs','Inside-MDZ.mdz','Orbit-Notes.mdz','routing-test.mdz',
      'plugin/.codex-plugin/plugin.json','plugin/.mcp.json','plugin/target.json',
      'plugin/server.mjs','plugin/viewer.html','plugin/THIRD_PARTY_NOTICES.txt',
      'plugin/skills/preview-mdz-local/SKILL.md','plugin/skills/preview-mdz-local/agents/openai.yaml',
      'plugin/skills/preview-mdz-local/scripts/link.mjs'
    ].sort());
    assert.ok(!Object.keys(files).some(key=>/dev\/|\.mdzdev$|\.map$/.test(key)));
  }
}
console.log('PASS  Build isolation, release rejection checks, source maps and package boundaries');
