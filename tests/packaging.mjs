import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,mkdtempSync,readdirSync,readFileSync,rmSync,statSync,utimesSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {unzipSync} from 'fflate';
import {packageFiles} from '../scripts/package-files.mjs';
import {targetFor} from '../scripts/targets.mjs';

const cwd=mkdtempSync(join(tmpdir(),'mdz packaging '));
const run=(args,expected,success=true)=>{
  const r=spawnSync(process.execPath,[resolve('package.mjs'),...args],{cwd,encoding:'utf8',windowsHide:true});
  if(r.error) throw r.error;
  assert.equal(r.status,success?0:1,r.stderr||r.stdout);
  assert.match(success?r.stdout:r.stderr,expected);
};
const put=(path,value)=>{
  mkdirSync(dirname(join(cwd,path)),{recursive:true});
  writeFileSync(join(cwd,path),typeof value==='string'||Buffer.isBuffer(value)?value:JSON.stringify(value));
};
const lock=version=>({version,packages:{'':{version}}});
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

try {
  // Use the CLI without a Git checkout and shrink large assets for repeated packaging.
  for(const dev of [false,true]) {
    const target=targetFor(dev);
    for(const [file,bytes] of Object.entries(packageFiles(target))) {
      put(join(target.root,file),bytes.length>100000?'fixture':bytes);
    }
  }
  put('dist/MDZ-Viewer-0.5.0.zip','previous release');
  for(const [channel,version] of [['releases','1.0.0'],['candidates','1.0.1-alpha.1'],['dev','1.0.1-alpha.1']]) {
    const dev=channel==='dev';
    const args=dev?['--dev']:[];
    const root=dev?'dist/dev':'.';
    const folder=dev?'plugin-dev':'plugin';
    const name=dev?'mdz-viewer-dev':'mdz-viewer';
    const manifest=join(root,folder,'.codex-plugin/plugin.json');
    if(dev) put('dev/target.json',{name,version,extension:'.mdzdev'});
    else {
      put('package.json',{version});
      put('package-lock.json',lock(version));
    }
    put(manifest,{name,version});
    const dir=join(cwd,'dist',channel);
    const file=join(dir,(dev?'MDZ-Viewer-Dev-':'MDZ-Viewer-')+version+'.zip');
    run(args,/Created/);
    const first=readFileSync(file);
    const stamp=new Date(2000,0,1);
    utimesSync(file,stamp,stamp);
    const before=statSync(file).mtimeMs;
    run(args,/Unchanged/);
    assert.equal(statSync(file).mtimeMs,before);
    put(join(root,'README.md'),'changed '+channel);
    run(args,new RegExp('Refusing to overwrite .*\\s+Existing SHA-256 '+digest(first)),false);
    assert.ok(readFileSync(file).equals(first));
    assert.equal(statSync(file).mtimeMs,before);
    if(channel==='releases') {
      run(['--replace'],/cannot be used for stable releases/,false);
      assert.ok(readFileSync(file).equals(first));
    } else {
      run([...args,'--replace'],/Replaced/);
      const updated=unzipSync(readFileSync(file));
      assert.equal(Buffer.from(updated['README.md']).toString(),'changed '+channel);
      run([...args,'--replace'],/Unchanged/);
    }
    assert.ok(!readdirSync(dir).some(f=>f.startsWith('.package-')));
    put(manifest,{name,version:'9.9.9'});
    run(args,/manifest does not match/,false);
    console.log('PASS ',channel,'ZIP path, SHA-256, no-op, collision, replacement policy and manifest check');
  }
  assert.equal(readFileSync(join(cwd,'dist/MDZ-Viewer-0.5.0.zip'),'utf8'),'previous release');
  run(['--force'],/Usage/,false);
  for(const key of ['root','entry']) {
    const data=lock('1.0.1-alpha.1');
    (key==='root'?data:data.packages['']).version='9.9.9';
    put('package-lock.json',data);
    run([],/Version mismatch/,false);
  }
  console.log('PASS  Legacy ZIP preserved, unknown flags and inconsistent lockfile versions rejected');
} finally {
  rmSync(cwd,{recursive:true,force:true});
}
