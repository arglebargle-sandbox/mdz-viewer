import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync,mkdirSync,readFileSync,rmSync,truncateSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fixture} from '../scripts/fixtures.mjs';
import {zipSync,strToU8} from 'fflate';

export function checkPreviewLinks(target,files) {
  const skill=target.dev?'preview-mdz':'preview-mdz-local';
  const prefix='skills/'+skill+'/';
  const doc=files[target.folder+'/'+prefix+'SKILL.md'].toString();
  assert.ok(doc.startsWith('---\nname: '+skill+'\n'));
  // Both packages should point to the chat preview even if the agent cannot retrieve the file.
  assert.match(doc,/⋯.*▾.*Open/);
  assert.match(doc,/Open in ChatGPT.*MDZ Viewer/);
  const ui=files[target.folder+'/'+prefix+'agents/openai.yaml'].toString();
  assert.ok(ui.includes('$'+skill+' '));
  assert.equal(ui.includes('allow_implicit_invocation: false'),target.dev);
  for(const name of ['SKILL.md','agents/openai.yaml','scripts/link.mjs']) {
    const entry=prefix+name;
    const source=name==='scripts/link.mjs'?'plugin/skills/preview-mdz-local/'+name:(target.dev?'dev/':'plugin/')+entry;
    assert.deepEqual(files[target.folder+'/'+entry],readFileSync(source));
  }
  const helper=resolve(target.dir,prefix,'scripts/link.mjs');
  const run=(...args)=>spawnSync('bun',[helper,...args],{encoding:'utf8',windowsHide:true,timeout:10000});
  function reject(...args) {
    const r=run(...args);
    assert.equal(r.status,1,r.error?.message);
    assert.equal(r.stdout,'');
    assert.ok(r.stderr.trim());
  }
  if(process.platform!=='win32') {
    reject(resolve('Orbit-Notes.mdz'));
    return;
  }
  const tmp=mkdtempSync(resolve('dist','mdz-links-'));
  try {
    const root=join(tmp,'Received (1)');
    mkdirSync(root);
    const bytes=fixture('Orbit-Notes.mdz');
    const hash=createHash('sha256').update(bytes).digest('hex');
    const name='Orbit Notes(1).MDZ', copy=join(root,name);
    writeFileSync(copy,bytes);
    const received=run(copy,'--within',root,'--sha256',hash);
    assert.equal(received.status,0,received.stderr);
    assert.equal(received.stdout.trim(),'['+name+'](<'+copy.replaceAll('\\','/')+'>)');
    assert.deepEqual(readFileSync(copy),bytes);
    const sample=resolve('Orbit-Notes.mdz');
    const local=run(sample);
    assert.equal(local.status,0,local.stderr);
    const dest=sample.replaceAll('\\','/');
    assert.equal(local.stdout.trim(),'[Orbit-Notes.mdz]('+(/[\s()]/.test(dest)?'<'+dest+'>':dest)+')');
    if(!target.dev) {
      const generated=join(root,"Today's Notes.mdz");
      const archive=Buffer.from(zipSync({'index.md':strToU8('# Generated locally')}));
      writeFileSync(generated,archive);
      const expected="[Today's Notes.mdz](<"+generated.replaceAll('\\','/')+'>)';
      for(const [exe,args] of [['bun',[helper]],[process.execPath,[helper]],['bun',['check.mjs','--link']]]) {
        const r=spawnSync(exe,[...args,generated],{encoding:'utf8',windowsHide:true,timeout:10000});
        assert.equal(r.status,0,r.stderr);
        assert.equal(r.stdout.trim(),expected);
      }
      assert.deepEqual(readFileSync(generated),archive);
      for(const args of [[copy,copy],['Orbit-Notes.mdz'],[join(tmp,'missing.mdz')]]) {
        const r=spawnSync('bun',['check.mjs','--link',...args],{encoding:'utf8',windowsHide:true,timeout:10000});
        assert.equal(r.status,1);
        assert.equal(r.stdout,'');
      }
      console.log('PASS  Generated MDZ in a path with spaces, Node, Bun and standalone --link');
    }
    const sibling=root+'-other';
    mkdirSync(sibling);
    writeFileSync(join(sibling,name),bytes);
    reject(join(sibling,name),'--within',root);
    reject(copy,'--sha256','0'.repeat(64));
    reject(copy,'--sha256','');
    reject(copy,'--within',join(tmp,'missing'));
    reject(copy,copy);
    reject();
    for(const path of ['Orbit-Notes.mdz','https://example.invalid/x.mdz','\\\\host\\share\\x.mdz',
      'sandbox:/C:/x.mdz',join(root,'absent.mdz'),copy+':part.mdz']) reject(path);
    for(const name of ['file.mdzdev','file.zip','a#b.mdz','a%20b.mdz']) {
      const file=join(root,name);
      writeFileSync(file,bytes);
      reject(file);
    }
    const folder=join(root,'folder.mdz');
    mkdirSync(folder);
    reject(folder);
    const brackets=join(root,'notes[1].mdz');
    writeFileSync(brackets,bytes);
    assert.ok(run(brackets).stdout.startsWith('[notes\\[1\\].mdz](<'));
    writeFileSync(copy,'incomplete');
    reject(copy);
    writeFileSync(copy,bytes.subarray(0,-1));
    reject(copy);
    const commented=Buffer.concat([bytes,Buffer.alloc(65535,65)]);
    commented.writeUInt16LE(65535,bytes.length-2);
    writeFileSync(copy,commented);
    assert.equal(run(copy,'--within',root,'--sha256',createHash('sha256').update(commented).digest('hex')).status,0);
    truncateSync(copy,24*1048576+1);
    reject(copy);
    console.log('PASS  Windows preview links, simulated transfer, hash, containment and rejected inputs');
  } finally {
    rmSync(tmp,{recursive:true,force:true});
  }
}
